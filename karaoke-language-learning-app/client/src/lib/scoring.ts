/**
 * Ocenjevanje odgovorov v učnih načinih (Član 2).
 * Normalizacija dela z Unicode (\p{L}), zato šumniki in naglasi ostanejo:
 * "mirándote" ostane "mirándote" (prej je regex [^\w\s] naredil "mirndote").
 */

export type AnswerCheck = 'correct' | 'almost' | 'wrong';

/** Male črke, enotni apostrofi, brez ločil; črke vseh jezikov (č, ž, é, ñ, ü …) ostanejo. */
export function normalizeWord(text: string): string {
  return text
    .normalize('NFC')                     // "é" kot en znak, ne "e" + naglas
    .toLowerCase()
    .replace(/[’‘`´]/g, "'")              // kodrasti apostrofi -> '
    .replace(/[^\p{L}\p{N}\s']/gu, '')    // odstrani ločila (, . ! ? " …), črke ostanejo
    .replace(/^'+|'+$/g, '')              // apostrof na začetku/koncu besede ni del besede
    .replace(/\s+/g, ' ')
    .trim();
}

/** Odstrani naglase in strešice: "mirándote" -> "mirandote", "čaj" -> "caj". */
export function stripAccents(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').normalize('NFC');
}

/**
 * Primerja odgovor z besedo iz pesmi.
 * - correct: enako po normalizaciji
 * - almost: razlikuje se samo v naglasu/strešici (npr. "mirandote" namesto "mirándote")
 * - wrong: vse ostalo (prazen odgovor je vedno wrong)
 */
export function checkAnswer(answer: string, expected: string): AnswerCheck {
  const a = normalizeWord(answer);
  const e = normalizeWord(expected);
  if (!a) return 'wrong';
  if (a === e) return 'correct';
  if (stripAccents(a) === stripAccents(e)) return 'almost';
  return 'wrong';
}

/** Ali odgovor šteje za točko (skoraj pravilno = pravilno, a z opozorilom). */
export function isAccepted(check: AnswerCheck): boolean {
  return check !== 'wrong';
}