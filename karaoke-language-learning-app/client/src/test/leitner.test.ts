import { describe, it, expect } from 'vitest';
import { reviewCard, newCard, isDue, dueCards, isMastered, boxCounts, nextReviewDate, clampBox, MAX_BOX } from '@/lib/leitner';

const now = new Date('2026-12-08T10:00:00Z');
const daysLater = (d: number) => new Date(now.getTime() + d * 24 * 60 * 60 * 1000);

describe('Leitner: premikanje med škatlami', () => {
  it('pravilen odgovor premakne besedo v naslednjo škatlo', () => {
    expect(reviewCard(1, true, now).box).toBe(2);
    expect(reviewCard(3, true, now).box).toBe(4);
  });
  it('napačen odgovor vrne besedo v škatlo 1', () => {
    expect(reviewCard(4, false, now).box).toBe(1);
  });
  it('škatla 5 je najvišja', () => {
    expect(reviewCard(MAX_BOX, true, now).box).toBe(MAX_BOX);
  });
  it('višja škatla pomeni daljši premor', () => {
    expect(reviewCard(1, true, now).nextReview).toEqual(daysLater(2));
    expect(reviewCard(4, true, now).nextReview).toEqual(daysLater(14));
    expect(reviewCard(3, false, now).nextReview).toEqual(daysLater(1));
  });
  it('neveljavna škatla se omeji na 1–5', () => {
    expect(clampBox(0)).toBe(1);
    expect(clampBox(9)).toBe(5);
    expect(nextReviewDate(9, now)).toEqual(daysLater(14));
  });
});

describe('Leitner: kaj je na vrsti', () => {
  it('nova beseda je v škatli 1 in na vrsti takoj', () => {
    const card = newCard('smile', now);
    expect(card.box).toBe(1);
    expect(isDue(card, now)).toBe(true);
  });
  it('beseda s prihodnjim datumom ni na vrsti', () => {
    expect(isDue({ nextReview: daysLater(1) }, now)).toBe(false);
  });
  it('najprej slabše znane besede, največ limit', () => {
    const cards = [
      { word: 'a', box: 3, nextReview: now },
      { word: 'b', box: 1, nextReview: now },
      { word: 'c', box: 2, nextReview: daysLater(3) },
      { word: 'd', box: 1, nextReview: daysLater(-2) },
    ];
    expect(dueCards(cards, now).map(c => c.word)).toEqual(['d', 'b', 'a']);
    expect(dueCards(cards, now, 2)).toHaveLength(2);
  });
});

describe('Leitner: napredek', () => {
  it('beseda v škatli 5 je naučena', () => {
    expect(isMastered({ box: 5 })).toBe(true);
    expect(isMastered({ box: 4 })).toBe(false);
  });
  it('prešteje besede po škatlah', () => {
    expect(boxCounts([{ box: 1 }, { box: 1 }, { box: 3 }, { box: 5 }])).toEqual([2, 0, 1, 0, 1]);
  });
});