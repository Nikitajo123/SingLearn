import type { CefrLevel, LearningGoal, SchoolYear } from './model';

/**
 * Učni profil dijaka (Član 3): kar izbere v uvodnem vprašalniku.
 * Namesto starosti in narodnosti hranimo samo, kar aplikacija res potrebuje.
 */
export interface LearnerProfile {
  targetLanguage: string | null;
  level: CefrLevel | null;
  /** letnik – isto polje kot pri registraciji (član 1) */
  schoolYear: SchoolYear | null;
  goal: LearningGoal | null;
}

export const SCHOOL_YEARS: SchoolYear[] = [1, 2, 3, 4];

export const LEVELS: { value: CefrLevel; name: string; canDo: string }[] = [
  { value: 'A2', name: 'Osnove', canDo: 'Razumem preproste stavke in pogoste besede, npr. o sebi, družini in šoli.' },
  { value: 'B1', name: 'Srednje', canDo: 'Razumem bistvo pesmi, če je besedilo jasno izgovorjeno in o znanih temah.' },
  { value: 'B2', name: 'Napredno', canDo: 'Razumem večino besedila, tudi hitrejše petje in pogovorne izraze.' },
];

export const GOALS: { value: LearningGoal; name: string; description: string }[] = [
  { value: 'matura', name: 'Matura', description: 'Pripravljam se na maturo ali izpit.' },
  { value: 'ocena', name: 'Boljša ocena', description: 'Želim izboljšati oceno pri predmetu.' },
  { value: 'zabava', name: 'Zabava', description: 'Rad/a bi razumel/a pesmi, ki jih poslušam.' },
];

/** Vprašalnik prikažemo, dokler manjka katerikoli podatek. */
export function needsOnboarding(p: LearnerProfile): boolean {
  return !p.targetLanguage || !p.level || !p.schoolYear || !p.goal;
}

/** Kratek opis za profil, npr. "španščina · B1 · cilj: matura" (letnik je v profilu prikazan posebej). */
export function describeProfile(p: LearnerProfile, languageName: (code: string) => string): string {
  const parts: string[] = [];
  if (p.targetLanguage) parts.push(languageName(p.targetLanguage));
  if (p.level) parts.push(p.level);
  const goal = GOALS.find(g => g.value === p.goal);
  if (goal) parts.push(`cilj: ${goal.name.toLowerCase()}`);
  return parts.join(' · ');
}
