import { describe, it, expect } from 'vitest';
import { pickGaps, isContentWord, seededRandom } from '@/lib/gaps';

const line = 'I want to see you smile when the music starts'.split(' ');

describe('isContentWord', () => {
  it('vsebinske besede so vrzeli', () => {
    expect(isContentWord('music', 'en')).toBe(true);
    expect(isContentWord('smile,', 'en')).toBe(true);
  });
  it('funkcijske besede in vzkliki niso', () => {
    expect(isContentWord('the', 'en')).toBe(false);
    expect(isContentWord('yeah', 'en')).toBe(false);
    expect(isContentWord('Oh!', 'es')).toBe(false);
  });
  it('upošteva jezik pesmi', () => {
    expect(isContentWord('para', 'es')).toBe(false);
    expect(isContentWord('corazón', 'es')).toBe(true);
  });
});

describe('pickGaps', () => {
  it('lahko: ena vrzel na vsebinski besedi', () => {
    const gaps = pickGaps(line, 'easy', 'en', 1);
    expect(gaps).toHaveLength(1);
    expect(isContentWord(line[gaps[0]], 'en')).toBe(true);
  });
  it('srednje: 3 vrzeli v dolgi vrstici, vse vsebinske', () => {
    const gaps = pickGaps(line, 'medium', 'en', 2);
    expect(gaps).toHaveLength(3);
    gaps.forEach(i => expect(isContentWord(line[i], 'en')).toBe(true));
  });
  it('srednje: 2 vrzeli v kratki vrstici', () => {
    expect(pickGaps('Bailando en la noche oscura'.split(' '), 'medium', 'es', 3)).toHaveLength(2);
  });
  it('težko: zaporedna fraza z vsaj eno vsebinsko besedo', () => {
    const gaps = pickGaps(line, 'hard', 'en', 4);
    expect(gaps).toHaveLength(4);
    gaps.forEach((g, k) => k > 0 && expect(g).toBe(gaps[k - 1] + 1));
    expect(gaps.some(i => isContentWord(line[i], 'en'))).toBe(true);
  });
  it('težko: kratka vrstica je cela vrzel', () => {
    expect(pickGaps(['Try', 'everything'], 'hard', 'en', 5)).toEqual([0, 1]);
  });
  it('vrstica brez vsebinskih besed vzame srednjo besedo', () => {
    expect(pickGaps(['oh', 'oh', 'oh'], 'easy', 'en', 6)).toEqual([1]);
  });
  it('vrstica z eno besedo nima vrzeli', () => {
    expect(pickGaps(['Yeah'], 'easy', 'en', 7)).toEqual([]);
  });
  it('isto seme da iste vrzeli, drugo seme lahko druge', () => {
    expect(pickGaps(line, 'medium', 'en', 42)).toEqual(pickGaps(line, 'medium', 'en', 42));
    const variants = new Set([1, 2, 3, 4, 5, 6, 7, 8].map(s => pickGaps(line, 'easy', 'en', s).join()));
    expect(variants.size).toBeGreaterThan(1);
  });
  it('generator vrača števila med 0 in 1', () => {
    const r = seededRandom(9);
    for (let i = 0; i < 20; i++) {
      const x = r();
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });
});