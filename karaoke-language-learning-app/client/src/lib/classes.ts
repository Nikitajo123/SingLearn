import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  setDoc,
  serverTimestamp,
  writeBatch,
  deleteDoc,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { ClassDoc, UserDoc, AttemptDoc } from '@/lib/model';

export type ClassWithId = ClassDoc & { id: string };

// Brez znakov, ki jih je lahko zamenjati (0/O, 1/I/L)
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 6;

const randomCode = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH));
  return Array.from(bytes, b => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
};

export const normalizeCode = (code: string) => code.trim().toUpperCase().replace(/\s+/g, '');

interface ClassCodeDoc {
  classId: string;
  name: string;
  teacherUid: string;
}

/** Poišče razred po kodi prek classCodes/{koda} (seznama kod ni mogoče brati). */
export async function findClassByCode(code: string): Promise<ClassWithId | null> {
  const normalized = normalizeCode(code);
  if (normalized.length !== CODE_LENGTH) return null;
  const snap = await getDoc(doc(db, 'classCodes', normalized));
  if (!snap.exists()) return null;
  const c = snap.data() as ClassCodeDoc;
  return {
    id: c.classId,
    code: normalized,
    name: c.name,
    teacherUid: c.teacherUid,
    weeklyChallenge: null,
    leaderboardEnabled: false,
    createdAt: null as unknown as ClassDoc['createdAt'],
  };
}

/** Učitelj ustvari razred z unikatno 6-mestno kodo (razred + koda v enem batchu). */
export async function createClass(teacherUid: string, name: string): Promise<ClassWithId> {
  let code = randomCode();
  for (let i = 0; i < 5 && (await getDoc(doc(db, 'classCodes', code))).exists(); i++) code = randomCode();

  const classRef = doc(collection(db, 'classes'));
  const batch = writeBatch(db);
  batch.set(classRef, {
    code,
    teacherUid,
    name: name.trim(),
    weeklyChallenge: null,
    leaderboardEnabled: false,
    createdAt: serverTimestamp(),
  });
  batch.set(doc(db, 'classCodes', code), { classId: classRef.id, name: name.trim(), teacherUid });
  batch.update(doc(db, 'users', teacherUid), { role: 'teacher' });
  await batch.commit();

  const created = await getDoc(classRef);
  return { id: classRef.id, ...(created.data() as ClassDoc) };
}

export async function getTeacherClasses(teacherUid: string): Promise<ClassWithId[]> {
  const snap = await getDocs(query(collection(db, 'classes'), where('teacherUid', '==', teacherUid)));
  const classes = snap.docs.map(d => ({ id: d.id, ...(d.data() as ClassDoc) }));

  // razredi, ustvarjeni pred uvedbo classCodes, dobijo zapis kode
  await Promise.all(classes.map(async c => {
    const codeRef = doc(db, 'classCodes', c.code);
    if (!(await getDoc(codeRef)).exists()) {
      await setDoc(codeRef, { classId: c.id, name: c.name, teacherUid });
    }
  }));

  return classes;
}

export async function getClass(classId: string): Promise<ClassWithId | null> {
  const snap = await getDoc(doc(db, 'classes', classId));
  return snap.exists() ? { id: snap.id, ...(snap.data() as ClassDoc) } : null;
}

/** Nastavi classId dijaku in vsem njegovim dosedanjim poskusom (da jih učitelj vidi). */
async function setStudentClass(uid: string, classId: string | null) {
  const attempts = await getDocs(query(collection(db, 'attempts'), where('uid', '==', uid)));
  const docs = [doc(db, 'users', uid), ...attempts.docs.map(d => d.ref)];
  // Firestore batch ima omejitev 500 operacij
  for (let i = 0; i < docs.length; i += 450) {
    const batch = writeBatch(db);
    docs.slice(i, i + 450).forEach(ref =>
      batch.update(ref, ref.path.startsWith('users/')
        ? { classId, showOnLeaderboard: false } // v novem razredu se dijak ponovno sam odloči
        : { classId }),
    );
    await batch.commit();
  }
}

/** Dijak se pridruži razredu s kodo. Vrne razred ali null, če koda ne obstaja. */
export async function joinClass(uid: string, code: string): Promise<ClassWithId | null> {
  const cls = await findClassByCode(code);
  if (!cls) return null;
  await setStudentClass(uid, cls.id);
  return cls;
}

export async function leaveClass(uid: string, currentClassId: string | null) {
  if (currentClassId) {
    // odstrani vnos z lestvice, dokler je še član razreda
    await deleteDoc(doc(db, 'classes', currentClassId, 'leaderboard', uid)).catch(() => {});
  }
  await setStudentClass(uid, null);
}

export interface StudentProgress {
  uid: string;
  nickname: string;
  attempts: number;
  avgScore: number | null;
  bestScore: number | null;
  lastActivity: Date | null;
  xp: number;
  streak: number;
}

/** Osnovni pregled napredka razreda za učitelja. */
export async function getClassProgress(classId: string): Promise<StudentProgress[]> {
  const [studentsSnap, attemptsSnap] = await Promise.all([
    getDocs(query(collection(db, 'users'), where('classId', '==', classId))),
    getDocs(query(collection(db, 'attempts'), where('classId', '==', classId))),
  ]);

  const byUid = new Map<string, AttemptDoc[]>();
  attemptsSnap.docs.forEach(d => {
    const a = d.data() as AttemptDoc;
    byUid.set(a.uid, [...(byUid.get(a.uid) ?? []), a]);
  });

  return studentsSnap.docs
    .map(d => {
      const u = d.data() as UserDoc;
      const list = byUid.get(d.id) ?? [];
      const scores = list.map(a => a.score);
      const lastAttempt = list
        .map(a => a.createdAt?.toDate())
        .filter(Boolean)
        .sort((a, b) => b!.getTime() - a!.getTime())[0];
      return {
        uid: d.id,
        nickname: u.nickname,
        attempts: list.length,
        avgScore: scores.length ? Math.round(scores.reduce((s, x) => s + x, 0) / scores.length) : null,
        bestScore: scores.length ? Math.max(...scores) : null,
        lastActivity: u.lastActivity?.toDate() ?? lastAttempt ?? null,
        xp: u.xp ?? 0,
        streak: u.streak ?? 0,
      };
    })
    .sort((a, b) => a.nickname.localeCompare(b.nickname));
}
