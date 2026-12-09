/**
 * Leitnerjev sistem za način "Besedni zaklad" (Član 2).
 * Vsaka beseda je v eni od 5 škatel. Pravilen odgovor jo premakne v naslednjo škatlo,
 * napačen nazaj v škatlo 1. Višja škatla = beseda se ponovi kasneje.
 * Čisti funkciji brez Firebasea, zato jih lahko testiramo.
 */

export const MAX_BOX = 5;

/** Čez koliko dni se beseda v posamezni škatli spet pokaže. */
export const BOX_INTERVAL_DAYS: Record<number, number> = { 1: 1, 2: 2, 3: 4, 4: 7, 5: 14 };

const DAY_MS = 24 * 60 * 60 * 1000;

export interface LeitnerCard {
  word: string;
  box: number;
  nextReview: Date;
}

/** Datum naslednje ponovitve za besedo v dani škatli. */
export function nextReviewDate(box: number, now: Date): Date {
  const days = BOX_INTERVAL_DAYS[clampBox(box)];
  return new Date(now.getTime() + days * DAY_MS);
}

export function clampBox(box: number): number {
  return Math.min(MAX_BOX, Math.max(1, Math.round(box)));
}

/** Rezultat ponovitve: pravilno → škatla višje (največ 5), napačno → nazaj v škatlo 1. */
export function reviewCard(box: number, correct: boolean, now: Date): { box: number; nextReview: Date } {
  const newBox = correct ? Math.min(MAX_BOX, clampBox(box) + 1) : 1;
  return { box: newBox, nextReview: nextReviewDate(newBox, now) };
}

/** Nova beseda gre v škatlo 1 in je na vrsti takoj. */
export function newCard(word: string, now: Date): LeitnerCard {
  return { word, box: 1, nextReview: now };
}

/** Ali je beseda danes na vrsti za ponavljanje. */
export function isDue(card: Pick<LeitnerCard, 'nextReview'>, now: Date): boolean {
  return card.nextReview.getTime() <= now.getTime();
}

/** Besede za današnjo vajo: najprej nižje škatle (slabše znane), nato najstarejše; največ `limit`. */
export function dueCards<T extends LeitnerCard>(cards: T[], now: Date, limit = 10): T[] {
  return cards
    .filter(c => isDue(c, now))
    .sort((a, b) => a.box - b.box || a.nextReview.getTime() - b.nextReview.getTime())
    .slice(0, limit);
}

/** Beseda je naučena, ko je v zadnji škatli. */
export function isMastered(card: Pick<LeitnerCard, 'box'>): boolean {
  return card.box >= MAX_BOX;
}

/** Koliko besed je v vsaki škatli (za prikaz napredka). */
export function boxCounts(cards: Pick<LeitnerCard, 'box'>[]): number[] {
  const counts = Array(MAX_BOX).fill(0);
  cards.forEach(c => counts[clampBox(c.box) - 1]++);
  return counts;
}