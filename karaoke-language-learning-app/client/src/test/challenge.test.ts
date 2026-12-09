import { describe, it, expect } from 'vitest';
import { challengeProgress, isChallengeActive, newChallenge, weekKey } from '@/lib/challenge';

// sreda, 9. 12. 2026 → ponedeljek 7. 12. 2026
const wed = new Date(2026, 11, 9, 14, 0);
const ch = newChallenge('song-1', 80, wed);
const at = (songId: string, correct: number, total: number, date: Date, mode = 'gap') =>
  ({ songId, correct, total, date, mode });

describe('tedenski izziv razreda', () => {
  it('teden se začne v ponedeljek', () => {
    expect(weekKey(wed)).toBe('2026-12-07');
    expect(weekKey(new Date(2026, 11, 7, 0, 5))).toBe('2026-12-07');
    expect(weekKey(new Date(2026, 11, 13, 23, 59))).toBe('2026-12-07'); // nedelja
    expect(weekKey(new Date(2026, 11, 14))).toBe('2026-12-14');
  });

  it('izziv velja samo v svojem tednu', () => {
    expect(isChallengeActive(ch, wed)).toBe(true);
    expect(isChallengeActive(ch, new Date(2026, 11, 14))).toBe(false);
    expect(isChallengeActive(null, wed)).toBe(false);
  });

  it('brez poskusov ni opravljen', () => {
    expect(challengeProgress(ch, [])).toEqual({ tries: 0, best: null, done: false });
  });

  it('šteje najboljši rezultat na izbrani pesmi v tem tednu', () => {
    const p = challengeProgress(ch, [
      at('song-1', 6, 10, wed),
      at('song-1', 9, 10, new Date(2026, 11, 10)),
      at('song-2', 10, 10, wed),                    // druga pesem
      at('song-1', 10, 10, new Date(2026, 11, 4)),  // prejšnji teden
      at('song-1', 10, 10, wed, 'vocab'),           // besedni zaklad
    ]);
    expect(p).toEqual({ tries: 2, best: 90, done: true });
  });

  it('pod ciljnim rezultatom ni opravljen', () => {
    expect(challengeProgress(ch, [at('song-1', 7, 10, wed)]).done).toBe(false);
    expect(challengeProgress(ch, [at('song-1', 8, 10, wed)]).done).toBe(true);
  });
});
