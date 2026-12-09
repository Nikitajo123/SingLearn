import { describe, it, expect } from 'vitest';
import { speechLang, scoreLine, lineAt, summarizeSinging } from '@/lib/sing';

describe('speechLang', () => {
  it('jezik pesmi določi jezik prepoznavanja govora', () => {
    expect(speechLang('es')).toBe('es-ES');
    expect(speechLang('sl')).toBe('sl-SI');
    expect(speechLang('it')).toBe('it-IT');
  });
  it('neznan ali manjkajoč jezik je angleščina', () => {
    expect(speechLang('xx')).toBe('en-US');
    expect(speechLang(undefined)).toBe('en-US');
  });
});

describe('scoreLine', () => {
  it('vse besede odpete = 100 %', () => {
    expect(scoreLine('I want to see you smile', 'i want to see you smile')).toEqual({ score: 100, missed: [] });
  });
  it('vrne manjkajoče besede', () => {
    const r = scoreLine('I want to see you smile', 'I want to see you');
    expect(r.score).toBe(83);
    expect(r.missed).toEqual(['smile']);
  });
  it('naglasi in šumniki ne pokvarijo ocene', () => {
    expect(scoreLine('Sí, sabes que ya llevo un rato mirándote', 'si sabes que ya llevo un rato mirandote').score).toBe(100);
  });
  it('ena napaka prepoznavanja v dolgi besedi še šteje', () => {
    expect(scoreLine('everything', 'everythin').score).toBe(100);
  });
  it('tišina je 0 %', () => {
    expect(scoreLine('Try everything', '').score).toBe(0);
  });
});

describe('lineAt', () => {
  const times = [0, 4.5, 9, 13.2];
  it('najde vrstico za dani čas', () => {
    expect(lineAt(times, 5)).toBe(1);
    expect(lineAt(times, 13.2)).toBe(3);
  });
  it('pred prvo vrstico vrne -1', () => {
    expect(lineAt([2, 5], 1)).toBe(-1);
  });
});

describe('summarizeSinging', () => {
  it('prešteje uspešne vrstice (vsaj 60 %)', () => {
    expect(summarizeSinging({ 0: 100, 1: 60, 2: 40 })).toEqual({ correct: 2, total: 3 });
  });
});