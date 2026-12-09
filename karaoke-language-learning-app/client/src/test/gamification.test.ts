import { describe, it, expect } from 'vitest';
import {
  xpForResult,
  xpForLevel,
  levelFromXp,
  daysBetween,
  updateStreak,
  displayedStreak,
  newBadges,
  applyResult,
  startOfWeek,
  weeklyProgress,
  weakWords,
  BADGES,
  type AttemptSummary,
  type AttemptRecord,
} from '@/lib/gamification';

const res = (correct: number, total: number, extra = {}) => ({
  mode: 'gap' as const,
  correct,
  total,
  wrongWords: [],
  durationSec: 60,
  ...extra,
});

const d = (s: string) => new Date(s);

describe('xpForResult', () => {
  it('10 XP na pravilen odgovor (lahka stopnja)', () => {
    expect(xpForResult(res(3, 5))).toBe(30);
  });
  it('bonus 25 XP za vajo brez napak', () => {
    expect(xpForResult(res(5, 5))).toBe(75);
  });
  it('srednja stopnja ×1,5, težka ×2', () => {
    expect(xpForResult(res(3, 5, { difficulty: 'medium' }))).toBe(45);
    expect(xpForResult(res(3, 5, { difficulty: 'hard' }))).toBe(60);
  });
  it('0 XP za prazno vajo', () => {
    expect(xpForResult(res(0, 0))).toBe(0);
  });
  it('ne zaupa neveljavnim podatkom (correct > total, negativno)', () => {
    expect(xpForResult(res(9, 5))).toBe(75);
    expect(xpForResult(res(-2, 5))).toBe(0);
  });
});

describe('ravni', () => {
  it('pragovi 0, 100, 300, 600, 1000', () => {
    expect([1, 2, 3, 4, 5].map(xpForLevel)).toEqual([0, 100, 300, 600, 1000]);
  });
  it('0 XP = raven 1', () => {
    expect(levelFromXp(0)).toEqual({ level: 1, xpIntoLevel: 0, xpForNext: 100, progress: 0 });
  });
  it('točno na pragu preide na naslednjo raven', () => {
    expect(levelFromXp(99).level).toBe(1);
    expect(levelFromXp(100).level).toBe(2);
  });
  it('napredek znotraj ravni', () => {
    const info = levelFromXp(400); // raven 3: 300–600
    expect(info.level).toBe(3);
    expect(info.xpIntoLevel).toBe(100);
    expect(info.progress).toBeCloseTo(1 / 3);
  });
});

describe('dnevni niz', () => {
  it('daysBetween šteje koledarske dni, ne 24-urnih intervalov', () => {
    expect(daysBetween(d('2026-12-03T23:50'), d('2026-12-04T00:10'))).toBe(1);
    expect(daysBetween(d('2026-12-04T00:10'), d('2026-12-04T23:50'))).toBe(0);
  });
  it('prva aktivnost začne niz z 1', () => {
    expect(updateStreak(0, null, d('2026-12-04T10:00'))).toBe(1);
  });
  it('isti dan niza ne poveča', () => {
    expect(updateStreak(4, d('2026-12-04T08:00'), d('2026-12-04T20:00'))).toBe(4);
  });
  it('naslednji dan poveča niz', () => {
    expect(updateStreak(4, d('2026-12-03T20:00'), d('2026-12-04T08:00'))).toBe(5);
  });
  it('premor prekine niz', () => {
    expect(updateStreak(4, d('2026-12-01T20:00'), d('2026-12-04T08:00'))).toBe(1);
  });
  it('prikaz: niz je 0, če dijak včeraj in danes ni vadil', () => {
    expect(displayedStreak(5, d('2026-12-03T20:00'), d('2026-12-04T08:00'))).toBe(5);
    expect(displayedStreak(5, d('2026-12-02T20:00'), d('2026-12-04T08:00'))).toBe(0);
  });
});

describe('značke', () => {
  const a = (songId: string, correct: number, total: number, extra: Partial<AttemptSummary> = {}): AttemptSummary => ({
    songId, mode: 'gap', correct, total, ...extra,
  });

  it('ima 6–8 značk z enoličnimi id-ji', () => {
    expect(BADGES.length).toBeGreaterThanOrEqual(6);
    expect(BADGES.length).toBeLessThanOrEqual(8);
    expect(new Set(BADGES.map(b => b.id)).size).toBe(BADGES.length);
  });
  it('prva vaja in prva brez napak', () => {
    expect(newBadges({ attempts: [a('s1', 3, 5)], streak: 1, xp: 30 }, [])).toEqual(['first-song']);
    expect(newBadges({ attempts: [a('s1', 5, 5)], streak: 1, xp: 75 }, [])).toEqual(['first-song', 'flawless']);
  });
  it('že prejetih značk ne vrne ponovno', () => {
    expect(newBadges({ attempts: [a('s1', 5, 5)], streak: 1, xp: 75 }, ['first-song', 'flawless'])).toEqual([]);
  });
  it('raziskovalec potrebuje 5 RAZLIČNIH pesmi', () => {
    const same = Array.from({ length: 5 }, () => a('s1', 1, 5));
    const diff = ['s1', 's2', 's3', 's4', 's5'].map(id => a(id, 1, 5));
    expect(newBadges({ attempts: same, streak: 1, xp: 0 }, [])).not.toContain('explorer');
    expect(newBadges({ attempts: diff, streak: 1, xp: 0 }, [])).toContain('explorer');
  });
  it('vaje besednega zaklada se ne štejejo kot pesmi', () => {
    const four = ['s1', 's2', 's3', 's4'].map(id => a(id, 1, 5));
    const withVocab = [...four, a('besedni-zaklad', 3, 5, { mode: 'vocab' })];
    expect(newBadges({ attempts: withVocab, streak: 1, xp: 0 }, [])).not.toContain('explorer');
  });
  it('vsestranski zahteva vse tri načine', () => {
    const two = [a('s1', 1, 5), a('s2', 1, 5, { mode: 'sing' })];
    expect(newBadges({ attempts: two, streak: 1, xp: 0 }, [])).not.toContain('all-round');
  });
  it('vsestranski, težka kategorija, nizi in raven 5', () => {
    const got = newBadges(
      {
        attempts: [
          a('s1', 4, 5, { difficulty: 'hard' }),
          a('s2', 2, 5, { mode: 'sing' }),
          a('besedni-zaklad', 2, 5, { mode: 'vocab' }),
        ],
        streak: 7,
        xp: 1000,
      },
      [],
    );
    expect(got).toEqual(expect.arrayContaining(['all-round', 'hard-mode', 'streak-3', 'streak-7', 'level-5']));
  });
});

describe('statistika za profil', () => {
  const rec = (date: string, correct: number, total: number, wrongWords: string[] = []): AttemptRecord => ({
    songId: 's1', mode: 'gap', correct, total, date: d(date), wrongWords,
  });

  it('startOfWeek vrne ponedeljek', () => {
    expect(startOfWeek(d('2026-12-04T15:00')).getDate()).toBe(30); // pet 4. 12. → pon 30. 11.
    expect(startOfWeek(d('2026-12-06T23:00')).getDate()).toBe(30); // nedelja spada v isti teden
    expect(startOfWeek(d('2026-12-07T00:30')).getDate()).toBe(7);
  });
  it('weeklyProgress sešteje XP po tednih, najstarejši teden najprej', () => {
    const weeks = weeklyProgress(
      [rec('2026-12-01T10:00', 3, 5), rec('2026-12-03T10:00', 5, 5), rec('2026-11-24T10:00', 1, 5), rec('2025-01-01', 5, 5)],
      d('2026-12-04T12:00'),
      4,
    );
    expect(weeks.map(w => w.label)).toEqual(['9. 11.', '16. 11.', '23. 11.', '30. 11.']);
    expect(weeks.map(w => w.xp)).toEqual([0, 0, 10, 30 + 75]);
    expect(weeks[3].exercises).toBe(2);
  });
  it('weakWords šteje napačne besede ne glede na velikost črk', () => {
    const words = weakWords([rec('2026-12-01', 1, 3, ['Corazón', 'baila']), rec('2026-12-02', 1, 3, ['corazón', ' '])]);
    expect(words).toEqual([{ word: 'corazón', count: 2 }, { word: 'baila', count: 1 }]);
  });
});

describe('applyResult', () => {
  it('poveča XP, niz, doda značke in zazna novo raven', () => {
    const update = applyResult(
      { xp: 90, streak: 2, lastActivity: d('2026-12-03T18:00'), badges: ['first-song'], attempts: [] },
      { ...res(5, 5), songId: 'despacito' },
      d('2026-12-04T09:00'),
    );
    expect(update.xpGained).toBe(75);
    expect(update.xp).toBe(165);
    expect(update.streak).toBe(3);
    expect(update.newBadges).toEqual(['flawless', 'streak-3']);
    expect(update.badges).toEqual(['first-song', 'flawless', 'streak-3']);
    expect(update.leveledUp).toBe(true);
    expect(update.level).toBe(2);
  });
});
