import type { Timestamp } from 'firebase/firestore';

/**
 * Firestore podatkovni model (Član 1).
 * Zbirke: users, songs, attempts, classes, vocab
 */

export type ExerciseMode = 'gap' | 'sing' | 'vocab';
export type SchoolYear = 1 | 2 | 3 | 4;

/** Jeziki pouka v slovenskih srednjih šolah (narodnostno mešana območja). */
export const INSTRUCTION_LANGUAGES = [
  { code: 'sl', name: 'slovenščina' },
  { code: 'it', name: 'italijanščina' },
  { code: 'hu', name: 'madžarščina' },
  { code: 'other', name: 'drugo' },
] as const;
export type CefrLevel = 'A2' | 'B1' | 'B2';
/** cilj učenja, izbran v uvodnem vprašalniku */
export type LearningGoal = 'matura' | 'ocena' | 'zabava';

/** Skupni rezultat vaje – vsak učni način ga vrne (dogovor M2 s članoma 2 in 3). */
export interface ExerciseResult {
  mode: ExerciseMode;
  correct: number;
  total: number;
  wrongWords: string[];
  durationSec: number;
  /** težavnostna stopnja vaje (GapMode); član 3 da bonus XP za težjo stopnjo */
  difficulty?: 'easy' | 'medium' | 'hard';
}

/** users/{uid} */
export interface UserDoc {
  uid: string;
  nickname: string;            // vzdevek
  email: string;
  schoolYear: SchoolYear | null;        // letnik (namesto starosti – minimizacija podatkov, GDPR)
  instructionLanguage: string | null;   // jezik pouka (namesto narodnosti)
  targetLanguage: string | null;
  level: CefrLevel | null;
  goal: LearningGoal | null;   // matura / ocena / zabava
  classId: string | null;      // razred, v katerega je dijak včlanjen
  role: 'student' | 'teacher';
  xp: number;
  streak: number;
  lastActivity: Timestamp | null;
  badges: string[];
  favorites: string[];
  showOnLeaderboard: boolean;           // dijak se sam odloči za prikaz na lestvici (privzeto ne)
  createdAt: Timestamp;
}

/** songs/{songId} */
export interface SongDoc {
  id: string;
  title: string;
  artist: string;
  language: string;
  level: CefrLevel | null;
  genre: string | null;
  audioKey: string | null;     // ključ datoteke na Cloudflare R2
  lyrics: { time: number; text: string }[];
}

/** attempts/{autoId} */
export interface AttemptDoc extends ExerciseResult {
  uid: string;
  classId: string | null;      // razred dijaka ob poskusu (za pregled učitelja)
  songId: string;
  score: number;               // 0–100
  createdAt: Timestamp;
}

/** Tedenski izziv razreda (član 3): učitelj izbere pesem in ciljni rezultat za tekoči teden. */
export interface WeeklyChallenge {
  songId: string;
  minScore: number;            // ciljni rezultat v % (npr. 80)
  weekStart: string;           // ponedeljek tedna, YYYY-MM-DD – izziv velja samo ta teden
}

/** classes/{classId} */
export interface ClassDoc {
  code: string;                // 6-mestna koda za pridružitev
  teacherUid: string;
  name: string;
  weeklyChallenge: WeeklyChallenge | null;
  leaderboardEnabled: boolean; // učitelj vklopi lestvico razreda (privzeto izklopljena)
  createdAt: Timestamp;
}

/** classes/{classId}/leaderboard/{uid} – samo dijaki, ki so se odločili za prikaz */
export interface LeaderboardEntry {
  uid: string;
  nickname: string;            // psevdonim (vzdevek), brez imena in e-pošte
  xp: number;
  streak: number;
  attempts: number;
  totalScore: number;          // vsota rezultatov → povprečje = totalScore / attempts
  updatedAt: Timestamp;
}

/** vocab/{autoId} */
export interface VocabDoc {
  uid: string;
  word: string;
  translation: string | null;
  songId: string;
  box: number;                 // Leitnerjeva škatla 1–5
  nextReview: Timestamp;
  context?: string | null;     // vrstica pesmi z besedo (član 2)
}