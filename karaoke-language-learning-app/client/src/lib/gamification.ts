import type { ExerciseMode, ExerciseResult } from './model';

/**
 * Gamifikacija (Član 3): XP, ravni, dnevni niz, značke.
 * Vse funkcije so čiste (brez Firestore), da jih lahko testiramo z Vitest
 * in jih kasneje pokličemo iz AuthContext.addToHistory().
 */

// ---------- XP ----------

/** Težavnostna stopnja vaje. Ko jo član 2 doda v ExerciseResult, se uporabi tukaj. */
export type Difficulty = 'easy' | 'medium' | 'hard';

export const XP_PER_CORRECT = 10;
export const PERFECT_BONUS = 25;
export const DIFFICULTY_MULTIPLIER: Record<Difficulty, number> = {
  easy: 1,
  medium: 1.5,
  hard: 2,
};

export type ScoredResult = ExerciseResult & { difficulty?: Difficulty };

/**
 * XP za eno vajo:
 *   XP = round(pravilni × 10 × množitelj težavnosti) + 25 (če brez napak)
 * Brez podane težavnosti velja 'easy'.
 */
export function xpForResult(result: ScoredResult): number {
  const correct = Math.max(0, Math.min(result.correct, result.total));
  if (result.total <= 0) return 0;
  const multiplier = DIFFICULTY_MULTIPLIER[result.difficulty ?? 'easy'];
  const base = Math.round(correct * XP_PER_CORRECT * multiplier);
  const perfect = correct === result.total ? PERFECT_BONUS : 0;
  return base + perfect;
}

// ---------- Ravni ----------

/** Skupni XP, potreben za raven L: 50 × L × (L − 1)  → 0, 100, 300, 600, 1000, … */
export function xpForLevel(level: number): number {
  if (level <= 1) return 0;
  return 50 * level * (level - 1);
}

export interface LevelInfo {
  level: number;
  /** XP, zbran znotraj trenutne ravni */
  xpIntoLevel: number;
  /** XP, potreben od začetka trenutne do naslednje ravni */
  xpForNext: number;
  /** 0–1, za progress bar */
  progress: number;
}

export function levelFromXp(xp: number): LevelInfo {
  const safeXp = Math.max(0, xp);
  let level = 1;
  while (xpForLevel(level + 1) <= safeXp) level++;
  const start = xpForLevel(level);
  const next = xpForLevel(level + 1);
  return {
    level,
    xpIntoLevel: safeXp - start,
    xpForNext: next - start,
    progress: (safeXp - start) / (next - start),
  };
}

// ---------- Dnevni niz ----------

/** Razlika v koledarskih dneh (lokalni čas), odporna na premik ure. */
export function daysBetween(a: Date, b: Date): number {
  const da = new Date(a.getFullYear(), a.getMonth(), a.getDate());
  const db = new Date(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((db.getTime() - da.getTime()) / 86_400_000);
}

/**
 * Nov niz po opravljeni vaji:
 *  - prva aktivnost ali premor > 1 dan → 1
 *  - isti dan → nespremenjen (vsaj 1)
 *  - naslednji dan → +1
 */
export function updateStreak(prevStreak: number, lastActivity: Date | null, now: Date): number {
  if (!lastActivity) return 1;
  const diff = daysBetween(lastActivity, now);
  if (diff <= 0) return Math.max(1, prevStreak);
  if (diff === 1) return prevStreak + 1;
  return 1;
}

/** Niz za prikaz: če dijak včeraj ni vadil, je niz že prekinjen. */
export function displayedStreak(streak: number, lastActivity: Date | null, now: Date): number {
  if (!lastActivity) return 0;
  return daysBetween(lastActivity, now) <= 1 ? streak : 0;
}

// ---------- Značke ----------

export interface AttemptSummary {
  songId: string;
  mode: ExerciseMode;
  correct: number;
  total: number;
  difficulty?: Difficulty;
}

export interface BadgeStats {
  attempts: AttemptSummary[];
  streak: number;
  xp: number;
}

export interface Badge {
  id: string;
  name: string;
  description: string;
  icon: string; // ime ikone lucide-react
  earned: (s: BadgeStats) => boolean;
}

const isPerfect = (a: AttemptSummary) => a.total > 0 && a.correct === a.total;
const score = (a: AttemptSummary) => (a.total > 0 ? a.correct / a.total : 0);

export const BADGES: Badge[] = [
  {
    id: 'first-song',
    name: 'Prvi korak',
    description: 'Opravi prvo vajo.',
    icon: 'Music',
    earned: s => s.attempts.length >= 1,
  },
  {
    id: 'flawless',
    name: 'Brez napake',
    description: 'Prva pesem brez ene same napake.',
    icon: 'Sparkles',
    earned: s => s.attempts.some(isPerfect),
  },
  {
    id: 'streak-3',
    name: 'Na valu',
    description: '3 dni zapored.',
    icon: 'Flame',
    earned: s => s.streak >= 3,
  },
  {
    id: 'streak-7',
    name: 'Cel teden',
    description: '7 dni zapored.',
    icon: 'CalendarCheck',
    earned: s => s.streak >= 7,
  },
  {
    id: 'explorer',
    name: 'Raziskovalec',
    description: 'Vadi na 5 različnih pesmih.',
    icon: 'Compass',
    // vaja v načinu Besedni zaklad ni pesem
    earned: s => new Set(s.attempts.filter(a => a.mode !== 'vocab').map(a => a.songId)).size >= 5,
  },
  {
    id: 'all-round',
    name: 'Vsestranski',
    description: 'Preizkusi vse tri načine: vrzeli, petje in besede.',
    icon: 'Mic',
    earned: s => {
      const modes = new Set(s.attempts.map(a => a.mode));
      return modes.has('gap') && modes.has('sing') && modes.has('vocab');
    },
  },
  {
    id: 'hard-mode',
    name: 'Težka kategorija',
    description: 'Vsaj 80 % na težki stopnji.',
    icon: 'Trophy',
    earned: s => s.attempts.some(a => a.difficulty === 'hard' && score(a) >= 0.8),
  },
  {
    id: 'level-5',
    name: 'Raven 5',
    description: 'Doseži raven 5.',
    icon: 'Star',
    earned: s => levelFromXp(s.xp).level >= 5,
  },
];

/** Vrne id-je značk, ki jih dijak na novo prejme (še niso v alreadyEarned). */
export function newBadges(stats: BadgeStats, alreadyEarned: string[]): string[] {
  const have = new Set(alreadyEarned);
  return BADGES.filter(b => !have.has(b.id) && b.earned(stats)).map(b => b.id);
}

// ---------- Statistika za profil ----------

/** Poskus z datumom in napačnimi besedami (za graf in šibke besede). */
export interface AttemptRecord extends AttemptSummary {
  date: Date;
  wrongWords: string[];
}

/** Ponedeljek (00:00, lokalni čas) tedna, v katerem je datum. */
export function startOfWeek(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const offset = (d.getDay() + 6) % 7; // ponedeljek = 0
  d.setDate(d.getDate() - offset);
  return d;
}

export interface WeekPoint {
  /** ponedeljek tedna */
  weekStart: Date;
  /** oznaka za graf, npr. "1. 12." */
  label: string;
  xp: number;
  exercises: number;
}

/** XP in število vaj po tednih za zadnjih `weeks` tednov (najstarejši najprej). */
export function weeklyProgress(attempts: AttemptRecord[], now: Date, weeks = 8): WeekPoint[] {
  const current = startOfWeek(now);
  const points: WeekPoint[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const weekStart = new Date(current);
    weekStart.setDate(current.getDate() - 7 * i);
    points.push({ weekStart, label: `${weekStart.getDate()}. ${weekStart.getMonth() + 1}.`, xp: 0, exercises: 0 });
  }
  for (const a of attempts) {
    const ws = startOfWeek(a.date).getTime();
    const point = points.find(p => p.weekStart.getTime() === ws);
    if (!point) continue;
    point.xp += xpForResult({ ...a, wrongWords: a.wrongWords, durationSec: 0 });
    point.exercises += 1;
  }
  return points;
}

/** Najpogostejše napačne besede (brez razlike med velikimi in malimi črkami). */
export function weakWords(attempts: AttemptRecord[], limit = 10): { word: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const a of attempts) {
    for (const raw of a.wrongWords) {
      const word = raw.trim().toLocaleLowerCase();
      if (word) counts.set(word, (counts.get(word) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word))
    .slice(0, limit);
}

// ---------- Vse skupaj ----------

export interface ProgressState {
  xp: number;
  streak: number;
  lastActivity: Date | null;
  badges: string[];
  attempts: AttemptSummary[];
}

export interface ProgressUpdate {
  xpGained: number;
  xp: number;
  streak: number;
  badges: string[];
  newBadges: string[];
  leveledUp: boolean;
  level: number;
}

/** Izračuna novo stanje po eni vaji. Kliče se iz addToHistory(). */
export function applyResult(
  state: ProgressState,
  result: ScoredResult & { songId: string },
  now: Date = new Date(),
): ProgressUpdate {
  const xpGained = xpForResult(result);
  const xp = state.xp + xpGained;
  const streak = updateStreak(state.streak, state.lastActivity, now);
  const attempts: AttemptSummary[] = [
    ...state.attempts,
    {
      songId: result.songId,
      mode: result.mode,
      correct: result.correct,
      total: result.total,
      difficulty: result.difficulty,
    },
  ];
  const earned = newBadges({ attempts, streak, xp }, state.badges);
  const before = levelFromXp(state.xp).level;
  const after = levelFromXp(xp).level;
  return {
    xpGained,
    xp,
    streak,
    badges: [...state.badges, ...earned],
    newBadges: earned,
    leveledUp: after > before,
    level: after,
  };
}
