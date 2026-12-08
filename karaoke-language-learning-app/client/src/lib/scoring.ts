/**
 * Ocenjevanje odgovorov v učnih načinih (Član 2).
 * Normalizacija dela z Unicode (\p{L}), zato šumniki in naglasi ostanejo:
 * "mirándote" ostane "mirándote" (prej je regex [^\w\s] naredil "mirndote").
 * Tipkarske napake (Levenshteinova razdalja ≤ 1) štejejo kot "skoraj pravilno".
 */

export type AnswerCheck = 'correct' | 'almost' | 'wrong';

/** Zakaj je odgovor "skoraj pravilen": manjka/napačen naglas ali ena tipkarska napaka. */
export type AlmostReason = 'accent' | 'typo';

export interface AnswerFeedback {
  result: AnswerCheck;
  reason?: AlmostReason;
  /** pravilna beseda (normalizirana), da jo pokažemo dijaku */
  expected: string;
  /** pri tipkarski napaki: indeks črke v pravilni besedi, kjer je napaka */
  errorIndex?: number;
}

/** Tipkarsko napako toleriramo samo pri besedah z vsaj toliko črkami (pri "cat"/"hat" bi bila to druga beseda). */
export const MIN_TYPO_LENGTH = 4;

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
 * Levenshteinova razdalja: najmanjše število vstavljanj, brisanj ali zamenjav črk,
 * da iz besede a dobimo besedo b. "smle" -> "smile" = 1.
 */
export function levenshtein(a: string, b: string): number {
  const x = [...a];
  const y = [...b];
  let prev = Array.from({ length: y.length + 1 }, (_, j) => j);
  for (let i = 1; i <= x.length; i++) {
    const cur = [i];
    for (let j = 1; j <= y.length; j++) {
      const cost = x[i - 1] === y[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
    }
    prev = cur;
  }
  return prev[y.length];
}

/** Prvi indeks (v pravilni besedi), kjer se odgovor razlikuje; če se ne razlikuje, dolžina besede. */
export function firstDifference(answer: string, expected: string): number {
  const a = [...answer];
  const e = [...expected];
  let i = 0;
  while (i < a.length && i < e.length && a[i] === e[i]) i++;
  return i;
}

/** Podrobna ocena odgovora s povratno informacijo, kaj je narobe. */
export function checkAnswerDetailed(answer: string, expected: string): AnswerFeedback {
  const a = normalizeWord(answer);
  const e = normalizeWord(expected);
  if (!a) return { result: 'wrong', expected: e };
  if (a === e) return { result: 'correct', expected: e };

  const plainA = stripAccents(a);
  const plainE = stripAccents(e);
  if (plainA === plainE) return { result: 'almost', reason: 'accent', expected: e };

  if ([...plainE].length >= MIN_TYPO_LENGTH && levenshtein(plainA, plainE) <= 1) {
    return { result: 'almost', reason: 'typo', expected: e, errorIndex: firstDifference(plainA, plainE) };
  }
  return { result: 'wrong', expected: e };
}

/**
 * Primerja odgovor z besedo iz pesmi.
 * - correct: enako po normalizaciji
 * - almost: razlikuje se samo v naglasu ali v eni tipkarski napaki
 * - wrong: vse ostalo (prazen odgovor je vedno wrong)
 */
export function checkAnswer(answer: string, expected: string): AnswerCheck {
  return checkAnswerDetailed(answer, expected).result;
}

/** Ali odgovor šteje za točko (skoraj pravilno = pravilno, a z opozorilom). */
export function isAccepted(check: AnswerCheck): boolean {
  return check !== 'wrong';
}