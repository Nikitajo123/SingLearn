import { describe, it, expect } from 'vitest';
import { levenshtein, firstDifference, checkAnswerDetailed, checkAnswer } from '@/lib/scoring';

describe('levenshtein', () => {
  it('enaki besedi imata razdaljo 0', () => {
    expect(levenshtein('smile', 'smile')).toBe(0);
  });
  it('manjkajoča, odvečna in zamenjana črka so razdalja 1', () => {
    expect(levenshtein('smle', 'smile')).toBe(1);
    expect(levenshtein('smiile', 'smile')).toBe(1);
    expect(levenshtein('smole', 'smile')).toBe(1);
  });
  it('dve napaki sta razdalja 2', () => {
    expect(levenshtein('smlie', 'smile')).toBe(2);
  });
  it('dela s šumniki kot z eno črko', () => {
    expect(levenshtein('življenje', 'življenja')).toBe(1);
  });
});

describe('firstDifference', () => {
  it('najde mesto napake', () => {
    expect(firstDifference('smle', 'smile')).toBe(2);
    expect(firstDifference('music', 'music')).toBe(5);
  });
});

describe('tipkarske napake v odgovorih', () => {
  it('ena manjkajoča črka je skoraj pravilno in pove, kje je napaka', () => {
    expect(checkAnswerDetailed('smle', 'smile')).toEqual({ result: 'almost', reason: 'typo', expected: 'smile', errorIndex: 2 });
  });
  it('manjkajoč apostrof je skoraj pravilno', () => {
    expect(checkAnswer('cant', "can't")).toBe('almost');
  });
  it('naglas ima prednost pred tipkarsko napako', () => {
    expect(checkAnswerDetailed('mirandote', 'mirándote').reason).toBe('accent');
  });
  it('naglas in tipkarska napaka hkrati sta še vedno skoraj pravilno', () => {
    expect(checkAnswer('mirndote', 'mirándote')).toBe('almost');
  });
  it('kratke besede morajo biti točne (cat ni hat)', () => {
    expect(checkAnswer('hat', 'cat')).toBe('wrong');
  });
  it('dve napaki sta napačen odgovor', () => {
    expect(checkAnswer('smlie', 'smile')).toBe('wrong');
  });
});