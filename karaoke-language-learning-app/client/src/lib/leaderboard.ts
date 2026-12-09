import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  updateDoc,
  writeBatch,
  increment,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { AttemptDoc, LeaderboardEntry, UserDoc } from '@/lib/model';

/**
 * Lestvica razreda (Član 1)
 * - učitelj jo vklopi za razred (classes/{id}.leaderboardEnabled, privzeto false)
 * - dijak se sam odloči za prikaz (users/{uid}.showOnLeaderboard, privzeto false)
 * - prikazan je samo vzdevek (psevdonim), XP, niz in rezultati – brez e-pošte, letnika ...
 */

const entryRef = (classId: string, uid: string) => doc(db, 'classes', classId, 'leaderboard', uid);

export interface LeaderboardRow extends LeaderboardEntry {
  avgScore: number | null;
}

export async function getLeaderboard(classId: string): Promise<LeaderboardRow[]> {
  const snap = await getDocs(collection(db, 'classes', classId, 'leaderboard'));
  return snap.docs
    .map(d => {
      const e = d.data() as LeaderboardEntry;
      return { ...e, avgScore: e.attempts ? Math.round(e.totalScore / e.attempts) : null };
    })
    .sort((a, b) =>
      b.xp - a.xp
      || (b.avgScore ?? -1) - (a.avgScore ?? -1)
      || b.attempts - a.attempts);
}

/** Učitelj vklopi/izklopi lestvico za razred. */
export async function setLeaderboardEnabled(classId: string, enabled: boolean) {
  await updateDoc(doc(db, 'classes', classId), { leaderboardEnabled: enabled });
}

/** Dijak se vpiše na lestvico (izračun iz vseh njegovih poskusov) ali se izpiše (vnos se izbriše). */
export async function setLeaderboardOptIn(uid: string, classId: string, optIn: boolean) {
  const batch = writeBatch(db);
  batch.update(doc(db, 'users', uid), { showOnLeaderboard: optIn });

  if (optIn) {
    const [userSnap, attemptsSnap] = await Promise.all([
      getDoc(doc(db, 'users', uid)),
      getDocs(query(collection(db, 'attempts'), where('uid', '==', uid))),
    ]);
    const user = userSnap.data() as UserDoc;
    const attempts = attemptsSnap.docs.map(d => d.data() as AttemptDoc);
    batch.set(entryRef(classId, uid), {
      uid,
      nickname: user.nickname,
      xp: user.xp ?? 0,
      streak: user.streak ?? 0,
      attempts: attempts.length,
      totalScore: attempts.reduce((sum, a) => sum + (a.score ?? 0), 0),
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.delete(entryRef(classId, uid));
  }

  await batch.commit();
}

/** Po vsaki vaji posodobi vnos na lestvici (samo če je dijak vpisan). */
export async function recordLeaderboardAttempt(uid: string, classId: string, score: number) {
  await updateDoc(entryRef(classId, uid), {
    attempts: increment(1),
    totalScore: increment(score),
    updatedAt: serverTimestamp(),
  });
}

/** Za člana 3: po spremembi XP, niza ali vzdevka uskladi vnos na lestvici. */
export async function syncLeaderboardEntry(uid: string) {
  const userSnap = await getDoc(doc(db, 'users', uid));
  const user = userSnap.data() as UserDoc | undefined;
  if (!user?.classId || !user.showOnLeaderboard) return;
  await updateDoc(entryRef(user.classId, uid), {
    nickname: user.nickname,
    xp: user.xp ?? 0,
    streak: user.streak ?? 0,
    updatedAt: serverTimestamp(),
  });
}
