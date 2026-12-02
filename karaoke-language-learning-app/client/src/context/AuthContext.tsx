import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
} from 'firebase/auth';
import { FirebaseError } from 'firebase/app';
import { auth } from '@/lib/firebase';

export interface HistoryEntry {
  songId: string;
  date: string;
  score: number;
  totalGaps: number;
  correctGaps: number;
}

export interface User {
  uid: string;
  username: string;
  email: string;
  age: number;
  nationality: string;
  favorites: string[];
  history: HistoryEntry[];
}

// Profile data (no password!) – temporary local layer until Firestore model (next task)
type ProfileData = Omit<User, 'uid' | 'email' | 'username'>;

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<string | null>;
  register: (username: string, password: string, email: string, age: number, nationality: string) => Promise<string | null>;
  logout: () => Promise<void>;
  toggleFavorite: (songId: string) => void;
  addToHistory: (songId: string, correctGaps: number, totalGaps: number) => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

const profileKey = (uid: string) => `profile-${uid}`;

const loadProfile = (uid: string): ProfileData => {
  const saved = localStorage.getItem(profileKey(uid));
  return saved
    ? JSON.parse(saved)
    : { age: 0, nationality: '', favorites: [], history: [] };
};

const saveProfile = (uid: string, data: ProfileData) =>
  localStorage.setItem(profileKey(uid), JSON.stringify(data));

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

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // Remove old insecure data (plain-text passwords) from previous version
  useEffect(() => {
    localStorage.removeItem('users');
    localStorage.removeItem('current-user');
  }, []);

  // Firebase keeps the session; restore user on page reload
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, fbUser => {
      if (fbUser) {
        setUser({
          uid: fbUser.uid,
          email: fbUser.email ?? '',
          username: fbUser.displayName ?? fbUser.email?.split('@')[0] ?? '',
          ...loadProfile(fbUser.uid),
        });
      } else {
        setUser(null);
      }
      setLoading(false);
    });
    return unsub;
  }, []);

  const register = async (username: string, password: string, email: string, age: number, nationality: string) => {
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(cred.user, { displayName: username });
      const profile: ProfileData = { age, nationality, favorites: [], history: [] };
      saveProfile(cred.user.uid, profile);
      setUser({ uid: cred.user.uid, email, username, ...profile });
      return null;
    } catch (err) {
      return errorMessage(err);
    }
  };

  const login = async (email: string, password: string) => {
    try {
      await signInWithEmailAndPassword(auth, email, password);
      return null; // onAuthStateChanged sets the user
    } catch (err) {
      return errorMessage(err);
    }
  };

  const logout = async () => {
    await signOut(auth);
  };

  const updateUser = (updated: User) => {
    setUser(updated);
    const { uid, email, username, ...profile } = updated;
    saveProfile(uid, profile);
  };

  const toggleFavorite = (songId: string) => {
    if (!user) return;
    const favs = user.favorites.includes(songId)
      ? user.favorites.filter(id => id !== songId)
      : [...user.favorites, songId];
    updateUser({ ...user, favorites: favs });
  };

  const addToHistory = (songId: string, correctGaps: number, totalGaps: number) => {
    if (!user) return;
    const score = Math.round((correctGaps / totalGaps) * 100);
    const entry: HistoryEntry = {
      songId,
      score,
      correctGaps,
      totalGaps,
      date: new Date().toLocaleDateString(),
    };
    updateUser({ ...user, history: [entry, ...user.history].slice(0, 20) });
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, toggleFavorite, addToHistory }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};