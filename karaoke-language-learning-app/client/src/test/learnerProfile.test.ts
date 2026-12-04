import { describe, it, expect } from 'vitest';
import { describeProfile, needsOnboarding, GOALS, GRADES, LEVELS } from '@/lib/learnerProfile';

const empty = { targetLanguage: null, level: null, grade: null, goal: null };
const full = { targetLanguage: 'es', level: 'B1' as const, grade: 3 as const, goal: 'matura' as const };
const name = (code: string) => ({ es: 'španščina', en: 'angleščina' }[code] ?? code);

describe('učni profil', () => {
  it('vprašalnik je potreben, dokler manjka katerikoli podatek', () => {
    expect(needsOnboarding(empty)).toBe(true);
    expect(needsOnboarding({ ...full, goal: null })).toBe(true);
    expect(needsOnboarding({ ...full, grade: null })).toBe(true);
    expect(needsOnboarding(full)).toBe(false);
  });

  it('opis za profil', () => {
    expect(describeProfile(full, name)).toBe('3. letnik · španščina · B1 · cilj: matura');
    expect(describeProfile({ ...empty, grade: 1 }, name)).toBe('1. letnik');
    expect(describeProfile(empty, name)).toBe('');
  });

  it('izbire pokrivajo letnike 1–4, ravni A2–B2 in tri cilje', () => {
    expect(GRADES).toEqual([1, 2, 3, 4]);
    expect(LEVELS.map(l => l.value)).toEqual(['A2', 'B1', 'B2']);
    expect(GOALS.map(g => g.value)).toEqual(['matura', 'ocena', 'zabava']);
  });
});
