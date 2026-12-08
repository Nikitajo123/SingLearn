import { describe, it, expect } from 'vitest';
import { normalizeWord, stripAccents, checkAnswer, isAccepted } from '@/lib/scoring';

describe('normalizeWord', () => {
  it('ohrani naglase (napaka s [^\\w\\s])', () => {
    expect(normalizeWord('mirándote')).toBe('mirándote');
  });
  it('ohrani šumnike', () => {
    expect(normalizeWord('Čaša')).toBe('čaša');
  });
  it('ohrani nemške in francoske črke', () => {
    expect(normalizeWord('Grüße')).toBe('grüße');
    expect(normalizeWord('été')).toBe('été');
  });
  it('odstrani ločila', () => {
    expect(normalizeWord('smile,')).toBe('smile');
    expect(normalizeWord('"Hola!"')).toBe('hola');
  });
  it("ohrani apostrof v besedi in poenoti kodrastega", () => {
    expect(normalizeWord("can't")).toBe("can't");
    expect(normalizeWord('can’t')).toBe("can't");
  });
  it('odstrani presledke na robu', () => {
    expect(normalizeWord('  Love  ')).toBe('love');
  });
});

describe('stripAccents', () => {
  it('odstrani naglase in strešice', () => {
    expect(stripAccents('mirándote')).toBe('mirandote');
    expect(stripAccents('čaj')).toBe('caj');
  });
});

describe('checkAnswer', () => {
  it('pravilno ne glede na velike črke in ločila', () => {
    expect(checkAnswer('Smile', 'smile,')).toBe('correct');
  });
  it('pravilno z naglasom', () => {
    expect(checkAnswer('mirándote', 'mirándote')).toBe('correct');
  });
  it('skoraj pravilno brez naglasa', () => {
    expect(checkAnswer('mirandote', 'mirándote')).toBe('almost');
  });
  it('skoraj pravilno brez strešice', () => {
    expect(checkAnswer('zivljenje', 'življenje')).toBe('almost');
  });
  it('napačno pri drugi besedi', () => {
    expect(checkAnswer('cry', 'smile')).toBe('wrong');
  });
  it('prazen odgovor je napačen', () => {
    expect(checkAnswer('   ', 'smile')).toBe('wrong');
  });
  it('skoraj pravilno šteje za točko, napačno ne', () => {
    expect(isAccepted('almost')).toBe(true);
    expect(isAccepted('wrong')).toBe(false);
  });
});