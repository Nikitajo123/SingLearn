import { createContext, useContext, useState, useEffect, useRef, ReactNode } from 'react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
  signInWithPopup,
  GoogleAuthProvider,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  addDoc,
  collection,
  query,
  where,
  getDocs,
  arrayUnion,
  arrayRemove,
  serverTimestamp,
  Timestamp,
  writeBatch,
  deleteField,
} from 'firebase/firestore';
import { FirebaseError } from 'firebase/app';
import { auth, db } from '@/lib/firebase';
import { toast } from 'sonner';
import type { UserDoc, AttemptDoc, ExerciseResult, SchoolYear } from '@/lib/model';
import { applyResult, BADGES, type AttemptRecord, type Difficulty } from '@/lib/gamification';
import type { LearnerProfile } from '@/lib/learnerProfile';
import { recordLeaderboardAttempt, syncLeaderboardEntry } from '@/lib/leaderboard';

export interface HistoryEntry {
  songId: string;
  date: string;
  score: number;
  totalGaps: number;
  correctGaps: number;
}

export interface User extends LearnerProfile {
  uid: string;
  username: string;
  email: string;
  schoolYear: SchoolYear | null;
  instructionLanguage: string | null;
  favorites: string[];
  history: HistoryEntry[];
  classId: string | null;
  role: 'student' | 'teacher';
  // gamifikacija (član 3)
  xp: number;
  streak: number;
  lastActivity: Date | null;
  badges: string[];
  /** vsi poskusi (ne samo zadnjih 20) – za značke in graf napredka */
  attempts: AttemptRecord[];
  showOnLeaderboard: boolean;
}

/** Dodatni podatki o vaji; difficulty doda član 2 (GapMode stopnje). */
export type ExtraResult = Partial<ExerciseResult> & { difficulty?: Difficulty };

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<string | null>;
  loginWithGoogle: () => Promise<string | null>;
  register: (username: string, password: string, email: string, schoolYear: SchoolYear, instructionLanguage: string) => Promise<string | null>;
  updateSchoolInfo: (schoolYear: SchoolYear, instructionLanguage: string) => Promise<void>;
  logout: () => Promise<void>;
  toggleFavorite: (songId: string) => void;
  addToHistory: (songId: string, correctGaps: number, totalGaps: number, extra?: ExtraResult) => void;
  setClassId: (classId: string | null) => void;
  /** Shrani učni profil iz uvodnega vprašalnika (jezik, raven, letnik, cilj). */
  updateLearnerProfile: (profile: LearnerProfile) => Promise<boolean>;
  setShowOnLeaderboard: (value: boolean) => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

const HISTORY_LIMIT = 20;

// ---------- Selitev starih podatkov iz localStorage ----------

interface LegacyData {
  favorites: string[];
  history: HistoryEntry[];
  // stara verzija je hranila tudi starost in narodnost – teh NE selimo (minimizacija podatkov)
}

/** Stara verzija je hranila uporabnike z gesli v čistem besedilu. Gesla odstranimo, podatke obdržimo za selitev. */
const stripLegacyPasswords = () => {
  const raw = localStorage.getItem('users');
  if (raw) {
    const old = JSON.parse(raw) as Record<string, { password?: string; data: LegacyData }>;
    const legacy = JSON.parse(localStorage.getItem('legacy-users') || '{}');
    for (const [name, entry] of Object.entries(old)) legacy[name] = entry.data;
    localStorage.setItem('legacy-users', JSON.stringify(legacy));
    localStorage.removeItem('users');
  }
  localStorage.removeItem('current-user');
};

/** Poišče lokalne podatke uporabnika: začasni sloj (profile-<uid>) ali stari račun z istim uporabniškim imenom. */
const takeLegacyData = (uid: string, username: string): LegacyData | null => {
  const profile = localStorage.getItem(`profile-${uid}`);
  if (profile) {
    localStorage.removeItem(`profile-${uid}`);
    return JSON.parse(profile);
  }
  const legacy = JSON.parse(localStorage.getItem('legacy-users') || '{}');
  if (legacy[username]) {
    const data = legacy[username] as LegacyData;
    delete legacy[username];
    localStorage.setItem('legacy-users', JSON.stringify(legacy));
    return data;
  }
  return null;
};

/** Zapiše stare priljubljene in zgodovino v Firestore (en batch). */
const migrateLegacy = async (uid: string, data: LegacyData) => {
  const batch = writeBatch(db);
  if (data.favorites?.length) {
    batch.update(doc(db, 'users', uid), { favorites: arrayUnion(...data.favorites) });
  }
  for (const h of data.history ?? []) {
    const parsed = new Date(h.date);
    batch.set(doc(collection(db, 'attempts')), {
      uid,
      classId: null,
      songId: h.songId,
      mode: 'gap',
      correct: h.correctGaps,
      total: h.totalGaps,
      score: h.score,
      wrongWords: [],
      durationSec: 0,
      createdAt: isNaN(parsed.getTime()) ? Timestamp.now() : Timestamp.fromDate(parsed),
    });
  }
  await batch.commit();
};

// ---------- Firestore ----------

const createUserDoc = async (
  fbUser: FirebaseUser,
  username: string,
  schoolYear: SchoolYear | null,
  instructionLanguage: string | null,
) => {
  const data: Omit<UserDoc, 'createdAt' | 'lastActivity'> & { createdAt: unknown; lastActivity: null } = {
    uid: fbUser.uid,
    nickname: username,
    email: fbUser.email ?? '',
    schoolYear,
    instructionLanguage,
    targetLanguage: null,
    level: null,
    grade: null,
    goal: null,
    classId: null,
    role: 'student',
    xp: 0,
    streak: 0,
    lastActivity: null,
    badges: [],
    favorites: [],
    showOnLeaderboard: false,
    createdAt: serverTimestamp(),
  };
  await setDoc(doc(db, 'users', fbUser.uid), data);
};

const loadAttempts = async (uid: string) => {
  const snap = await getDocs(query(collection(db, 'attempts'), where('uid', '==', uid)));
  const docs = snap.docs
    .map(d => d.data() as AttemptDoc & { difficulty?: Difficulty })
    .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));

  const history: HistoryEntry[] = docs.slice(0, HISTORY_LIMIT).map(a => ({
    songId: a.songId,
    score: a.score,
    correctGaps: a.correct,
    totalGaps: a.total,
    date: (a.createdAt?.toDate() ?? new Date()).toLocaleDateString(),
  }));

  const attempts: AttemptRecord[] = docs.map(a => ({
    songId: a.songId,
    mode: a.mode,
    correct: a.correct,
    total: a.total,
    difficulty: a.difficulty,
    date: a.createdAt?.toDate() ?? new Date(),
    wrongWords: a.wrongWords ?? [],
  }));

  return { history, attempts };
};

const loadUser = async (fbUser: FirebaseUser): Promise<User> => {
  const ref = doc(db, 'users', fbUser.uid);
  let snap = await getDoc(ref);
  const username = fbUser.displayName ?? fbUser.email?.split('@')[0] ?? '';

  if (!snap.exists()) {
    const legacy = takeLegacyData(fbUser.uid, username);
    await createUserDoc(fbUser, username, null, null);
    if (legacy) await migrateLegacy(fbUser.uid, legacy);
    snap = await getDoc(ref);
  }

  // Računi iz prejšnje verzije: odstrani starost in narodnost (minimizacija podatkov)
  const raw = snap.data() as Record<string, unknown>;
  if ('age' in raw || 'nationality' in raw) {
    await updateDoc(ref, { age: deleteField(), nationality: deleteField() });
  }

  const data = snap.data() as UserDoc;
  const { history, attempts } = await loadAttempts(fbUser.uid);
  return {
    uid: fbUser.uid,
    username: data.nickname,
    email: data.email,
    schoolYear: data.schoolYear ?? null,
    instructionLanguage: data.instructionLanguage ?? null,
    favorites: data.favorites ?? [],
    history,
    classId: data.classId ?? null,
    role: data.role ?? 'student',
    targetLanguage: data.targetLanguage ?? null,
    level: data.level ?? null,
    grade: data.grade ?? null,
    goal: data.goal ?? null,
    xp: data.xp ?? 0,
    streak: data.streak ?? 0,
    lastActivity: data.lastActivity?.toDate() ?? null,
    badges: data.badges ?? [],
    attempts,
    showOnLeaderboard: data.showOnLeaderboard ?? false,
  };
};

const errorMessage = (err: unknown): string => {
  const code = err instanceof FirebaseError ? err.code : '';
  switch (code) {
    case 'auth/email-already-in-use': return 'Ta e-poštni naslov je že registriran!';
    case 'auth/invalid-email': return 'Vnesi veljaven e-poštni naslov!';
    case 'auth/weak-password': return 'Geslo mora imeti vsaj 6 znakov!';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found': return 'Napačen e-poštni naslov ali geslo!';
    case 'auth/too-many-requests': return 'Preveč poskusov, poskusi kasneje.';
    case 'auth/network-request-failed': return 'Ni povezave z internetom.';
    default: return 'Prišlo je do napake. Poskusi znova.';
  }
};

// ---------- Provider ----------

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const registering = useRef(false); // med registracijo dokument ustvari register(), ne listener

  useEffect(() => {
    stripLegacyPasswords();
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async fbUser => {
      if (registering.current) return;
      try {
        setUser(fbUser ? await loadUser(fbUser) : null);
      } catch (err) {
        console.error('Napaka pri nalaganju uporabnika', err);
        setUser(null);
      } finally {
        setLoading(false);
      }
    });
    return unsub;
  }, []);

  const register = async (username: string, password: string, email: string, schoolYear: SchoolYear, instructionLanguage: string) => {
    registering.current = true;
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(cred.user, { displayName: username });
      const legacy = takeLegacyData(cred.user.uid, username);
      await createUserDoc(cred.user, username, schoolYear, instructionLanguage);
      if (legacy) await migrateLegacy(cred.user.uid, legacy);
      setUser(await loadUser(cred.user));
      return null;
    } catch (err) {
      return errorMessage(err);
    } finally {
      registering.current = false;
      setLoading(false);
    }
  };

  const login = async (email: string, password: string) => {
    try {
      await signInWithEmailAndPassword(auth, email, password);
      return null; // onAuthStateChanged naloži uporabnika
    } catch (err) {
      return errorMessage(err);
    }
  };

  const loginWithGoogle = async () => {
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
      return null; // onAuthStateChanged naloži uporabnika (ob prvi prijavi ustvari users/{uid})
    } catch (err) {
      if (err instanceof FirebaseError && err.code === 'auth/popup-closed-by-user') return ''; // uporabnik zaprl okno
      if (err instanceof FirebaseError && err.code === 'auth/account-exists-with-different-credential')
        return 'Ta e-poštni naslov je že registriran z geslom.';
      return errorMessage(err);
    }
  };

  const logout = async () => {
    await signOut(auth);
  };

  const toggleFavorite = (songId: string) => {
    if (!user) return;
    const isFav = user.favorites.includes(songId);
    const favorites = isFav ? user.favorites.filter(id => id !== songId) : [...user.favorites, songId];
    setUser({ ...user, favorites }); // takoj v UI
    updateDoc(doc(db, 'users', user.uid), {
      favorites: isFav ? arrayRemove(songId) : arrayUnion(songId),
    }).catch(err => console.error('Napaka pri shranjevanju priljubljene', err));
  };

  const addToHistory = (songId: string, correctGaps: number, totalGaps: number, extra: ExtraResult = {}) => {
    if (!user) return;
    const now = new Date();
    const mode = extra.mode ?? 'gap';
    const score = totalGaps > 0 ? Math.round((correctGaps / totalGaps) * 100) : 0;
    const entry: HistoryEntry = {
      songId,
      score,
      correctGaps,
      totalGaps,
      date: now.toLocaleDateString(),
    };

    // gamifikacija: XP, niz, značke
    const progress = applyResult(
      user,
      {
        songId,
        mode,
        correct: correctGaps,
        total: totalGaps,
        wrongWords: extra.wrongWords ?? [],
        durationSec: extra.durationSec ?? 0,
        difficulty: extra.difficulty,
      },
      now,
    );

    setUser({
      ...user,
      history: [entry, ...user.history].slice(0, HISTORY_LIMIT),
      xp: progress.xp,
      streak: progress.streak,
      lastActivity: now,
      badges: progress.badges,
      attempts: [
        {
          songId,
          mode,
          correct: correctGaps,
          total: totalGaps,
          difficulty: extra.difficulty,
          date: now,
          wrongWords: extra.wrongWords ?? [],
        },
        ...user.attempts,
      ],
    });

    if (progress.xpGained > 0) toast.success(`+${progress.xpGained} XP`);
    if (progress.leveledUp) toast.success(`Nova raven: ${progress.level}!`);
    for (const id of progress.newBadges) {
      const badge = BADGES.find(b => b.id === id);
      if (badge) toast(`Nova značka: ${badge.name}`, { description: badge.description });
    }

    addDoc(collection(db, 'attempts'), {
      uid: user.uid,
      classId: user.classId, // učitelj razreda lahko bere poskuse svojih dijakov
      songId,
      mode,
      correct: correctGaps,
      total: totalGaps,
      score,
      wrongWords: extra.wrongWords ?? [],
      durationSec: extra.durationSec ?? 0,
      ...(extra.difficulty ? { difficulty: extra.difficulty } : {}),
      createdAt: serverTimestamp(),
    }).catch(err => console.error('Napaka pri shranjevanju poskusa', err));

    updateDoc(doc(db, 'users', user.uid), {
      xp: progress.xp,
      streak: progress.streak,
      badges: progress.badges,
      lastActivity: serverTimestamp(),
    })
      .then(() => syncLeaderboardEntry(user.uid)) // XP in niz na lestvici razreda
      .catch(err => console.error('Napaka pri shranjevanju napredka', err));

    if (user.classId && user.showOnLeaderboard) {
      recordLeaderboardAttempt(user.uid, user.classId, score)
        .catch(err => console.error('Napaka pri posodobitvi lestvice', err));
    }
  };

  const updateSchoolInfo = async (schoolYear: SchoolYear, instructionLanguage: string) => {
    if (!user) return;
    await updateDoc(doc(db, 'users', user.uid), { schoolYear, instructionLanguage });
    setUser({ ...user, schoolYear, instructionLanguage });
  };

  const setClassId = (classId: string | null) => {
    // ob menjavi razreda je dijak odjavljen z lestvice
    setUser(prev => (prev ? { ...prev, classId, showOnLeaderboard: false } : prev));
  };

  const setShowOnLeaderboard = (value: boolean) => {
    setUser(prev => (prev ? { ...prev, showOnLeaderboard: value } : prev));
  };

  const updateLearnerProfile = async (profile: LearnerProfile) => {
    if (!user) return false;
    try {
      await updateDoc(doc(db, 'users', user.uid), { ...profile });
      setUser(prev => (prev ? { ...prev, ...profile } : prev));
      return true;
    } catch (err) {
      console.error('Napaka pri shranjevanju učnega profila', err);
      return false;
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, loginWithGoogle, register, logout, toggleFavorite, addToHistory, setClassId, setShowOnLeaderboard, updateSchoolInfo, updateLearnerProfile }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};