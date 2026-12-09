import { collection, doc, getDocs, query, updateDoc, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { AttemptDoc, WeeklyChallenge } from '@/lib/model';
import { startOfWeek } from '@/lib/gamification';

/**
 * Tedenski izziv razreda (Član 3, povezanost po teoriji samodeterminacije):
 * učitelj za tekoči teden izbere pesem in ciljni rezultat, dijaki ga poskušajo doseči.
 */

export const CHALLENGE_SCORES = [60, 80, 100] as const;

/** Ponedeljek tedna kot YYYY-MM-DD (lokalni čas). */
export function weekKey(date: Date): string {
  const d = startOfWeek(date);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

/** Izziv velja samo v tednu, v katerem ga je učitelj nastavil. */
export function isChallengeActive(ch: WeeklyChallenge | null | undefined, now: Date): ch is WeeklyChallenge {
  return !!ch && typeof ch === 'object' && !!ch.songId && ch.weekStart === weekKey(now);
}

export interface ChallengeAttempt {
  songId: string;
  mode: string;
  correct: number;
  total: number;
  date: Date;
}

export interface ChallengeProgress {
  tries: number;
  /** najboljši rezultat v % ali null, če še ni poskusa */
  best: number | null;
  done: boolean;
}

/** Napredek enega dijaka: šteje samo vaje na izbrani pesmi od začetka tedna izziva. */
export function challengeProgress(ch: WeeklyChallenge, attempts: ChallengeAttempt[]): ChallengeProgress {
  const relevant = attempts.filter(
    a => a.songId === ch.songId && a.mode !== 'vocab' && a.total > 0 && weekKey(a.date) === ch.weekStart,
  );
  const best = relevant.length
    ? Math.max(...relevant.map(a => Math.round((a.correct / a.total) * 100)))
    : null;
  return { tries: relevant.length, best, done: best !== null && best >= ch.minScore };
}

export function newChallenge(songId: string, minScore: number, now: Date): WeeklyChallenge {
  return { songId, minScore, weekStart: weekKey(now) };
}

/** Učitelj nastavi ali odstrani izziv (pravila dovolijo samo učitelju razreda). */
export async function setWeeklyChallenge(classId: string, challenge: WeeklyChallenge | null) {
  await updateDoc(doc(db, 'classes', classId), { weeklyChallenge: challenge });
}

/** Za učitelja: napredek vseh dijakov razreda pri izzivu (uid → napredek). */
export async function getChallengeResults(classId: string, ch: WeeklyChallenge): Promise<Map<string, ChallengeProgress>> {
  const snap = await getDocs(
    query(collection(db, 'attempts'), where('classId', '==', classId), where('songId', '==', ch.songId)),
  );
  const byUid = new Map<string, ChallengeAttempt[]>();
  snap.docs.forEach(d => {
    const a = d.data() as AttemptDoc;
    const list = byUid.get(a.uid) ?? [];
    list.push({ songId: a.songId, mode: a.mode, correct: a.correct, total: a.total, date: a.createdAt?.toDate() ?? new Date(0) });
    byUid.set(a.uid, list);
  });
  const result = new Map<string, ChallengeProgress>();
  byUid.forEach((list, uid) => result.set(uid, challengeProgress(ch, list)));
  return result;
}
