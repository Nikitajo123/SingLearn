/**
 * Pravila za način petja (SingMode, Član 2).
 * Ocena vrstice uporablja isto Unicode normalizacijo in toleranco kot GapMode,
 * zato šumniki, naglasi in manjše napake prepoznavanja govora ne pokvarijo ocene.
 */
import { checkAnswer, normalizeWord } from './scoring';

/** Jezik pesmi → jezik prepoznavanja govora (Web Speech API, oznaka BCP 47). */
export const SPEECH_LANGS: Record<string, string> = {
  en: 'en-US',
  es: 'es-ES',
  fr: 'fr-FR',
  de: 'de-DE',
  it: 'it-IT',
  pt: 'pt-BR',
  sl: 'sl-SI',
  ja: 'ja-JP',
  ko: 'ko-KR',
};

export function speechLang(language: string | undefined): string {
  return SPEECH_LANGS[(language ?? 'en').toLowerCase()] ?? 'en-US';
}

/** Hitrosti predvajanja: počasnejše predvajanje pomaga pri težjih pesmih. */
export const PLAYBACK_SPEEDS = [1, 0.75] as const;

/** Vrstica šteje za uspešno odpeto pri vsaj toliko odstotkih. */
export const LINE_PASS_SCORE = 60;

function words(text: string): string[] {
  return normalizeWord(text).split(' ').filter(Boolean);
}

/**
 * Oceni odpeto vrstico: delež besed iz besedila, ki jih je prepoznavanje govora slišalo.
 * Beseda šteje, če je enaka ali "skoraj" enaka (naglas, ena tipkarska napaka).
 */
export function scoreLine(expectedText: string, spokenText: string): { score: number; missed: string[] } {
  const expected = words(expectedText);
  if (expected.length === 0) return { score: 0, missed: [] };
  const spoken = words(spokenText);
  const missed = expected.filter(e => !spoken.some(s => checkAnswer(s, e) !== 'wrong'));
  const score = Math.round(((expected.length - missed.length) / expected.length) * 100);
  return { score, missed };
}

/** Indeks vrstice, ki se poje ob času t (sekunde); -1 pred prvo vrstico. */
export function lineAt(times: number[], t: number): number {
  for (let i = times.length - 1; i >= 0; i--) {
    if (times[i] <= t) return i;
  }
  return -1;
}

/** Povzetek petja za ExerciseResult: koliko vrstic je uspešnih od ocenjenih. */
export function summarizeSinging(scores: Record<number, number>): { correct: number; total: number } {
  const values = Object.values(scores);
  return { correct: values.filter(s => s >= LINE_PASS_SCORE).length, total: values.length };
}