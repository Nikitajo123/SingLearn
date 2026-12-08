/**
 * Izbira vrzeli v GapMode (Član 2).
 * Tri težavnostne stopnje in vrzeli na vsebinskih besedah (glagoli, samostalniki …)
 * namesto vedno srednje besede v vrstici.
 */
import { normalizeWord } from './scoring';

export type GapDifficulty = 'easy' | 'medium' | 'hard';

export const DIFFICULTY_LABELS: Record<GapDifficulty, string> = {
  easy: 'LAHKO',
  medium: 'SREDNJE',
  hard: 'TEŽKO',
};

export const DIFFICULTY_HINTS: Record<GapDifficulty, string> = {
  easy: '1 beseda v vrstici',
  medium: '2–3 besede v vrstici',
  hard: 'cela fraza',
};

/** Vzklici v pesmih, ki niso vredni vrzeli (v vseh jezikih). */
const FILLERS = ['oh', 'ooh', 'ah', 'yeah', 'yeh', 'hey', 'la', 'na', 'da', 'uh', 'whoa', 'woah', 'mm', 'eh', 'ay', 'ey', 'oye'];

/**
 * Pogoste funkcijske besede (členi, predlogi, vezniki, zaimki, pomožni glagoli).
 * V vrzel ne damo teh, ker ne preverjajo besedišča.
 */
export const STOP_WORDS: Record<string, string[]> = {
  en: ['the', 'a', 'an', 'and', 'or', 'but', 'so', 'to', 'of', 'in', 'on', 'at', 'for', 'with', 'from', 'by', 'up',
    'out', 'off', 'is', 'am', 'are', 'was', 'were', 'be', 'been', 'do', 'does', 'did', "don't", "can't", "won't",
    'i', "i'm", "i'll", "i've", "i'd", 'you', "you're", 'he', 'she', 'it', "it's", 'we', 'they', 'me', 'him', 'her',
    'us', 'them', 'my', 'your', 'his', 'its', 'our', 'their', 'this', 'that', 'these', 'those', 'what', 'when',
    'where', 'who', 'how', 'if', 'than', 'then', 'there', 'just', 'not', 'no', 'all', 'can', 'will', 'would',
    'could', 'gonna', 'wanna', 'got', 'get', 'like', 'too', 'yes', 'baby', "'cause", 'cause'],
  es: ['el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas', 'y', 'o', 'pero', 'que', 'de', 'del', 'a', 'al', 'en',
    'con', 'por', 'para', 'sin', 'se', 'me', 'te', 'le', 'lo', 'les', 'nos', 'mi', 'tu', 'su', 'mis', 'tus', 'sus',
    'yo', 'tú', 'él', 'ella', 'es', 'soy', 'eres', 'son', 'está', 'estoy', 'no', 'sí', 'si', 'ya', 'muy', 'más',
    'como', 'cuando', 'qué', 'porque', 'pa', 'hay'],
  fr: ['le', 'la', 'les', 'un', 'une', 'des', 'et', 'ou', 'mais', 'de', 'du', 'à', 'au', 'aux', 'en', 'dans', 'sur',
    'pour', 'par', 'avec', 'je', "j'", 'tu', 'il', 'elle', 'on', 'nous', 'vous', 'ils', 'elles', 'me', 'te', 'se',
    'ma', 'ta', 'sa', 'mon', 'ton', 'son', 'mes', 'tes', 'ses', 'ne', 'pas', 'que', 'qui', 'est', 'suis', 'es',
    'ce', "c'est", 'oui', 'si'],
  de: ['der', 'die', 'das', 'den', 'dem', 'des', 'ein', 'eine', 'einen', 'und', 'oder', 'aber', 'zu', 'in', 'im',
    'an', 'auf', 'mit', 'von', 'für', 'ich', 'du', 'er', 'sie', 'es', 'wir', 'ihr', 'mich', 'dich', 'mein', 'dein',
    'ist', 'bin', 'bist', 'sind', 'nicht', 'so', 'ja', 'nein', 'wie', 'was', 'wenn', 'dass'],
  it: ['il', 'lo', 'la', 'i', 'gli', 'le', 'un', 'uno', 'una', 'e', 'o', 'ma', 'di', 'a', 'da', 'in', 'con', 'su',
    'per', 'tra', 'io', 'tu', 'lui', 'lei', 'noi', 'voi', 'mi', 'ti', 'si', 'ci', 'mio', 'tuo', 'è', 'sono', 'che',
    'non', 'sì', 'come'],
  sl: ['in', 'ali', 'pa', 'a', 'da', 'ki', 'je', 'so', 'sem', 'si', 'smo', 'ste', 'bo', 'bom', 'na', 'v', 'z', 's',
    'za', 'po', 'od', 'do', 'pri', 'o', 'jaz', 'ti', 'on', 'ona', 'mi', 'vi', 'me', 'te', 'se', 'ne', 'še', 'že',
    'tudi', 'kot', 'ko', 'to', 'ta', 'tega'],
};

/** Ali je beseda dovolj vsebinska za vrzel: ni funkcijska beseda, ni vzklik, ima vsaj 3 črke. */
export function isContentWord(word: string, language: string): boolean {
  const w = normalizeWord(word);
  if (w.length < 3 || !/\p{L}/u.test(w)) return false;
  if (FILLERS.includes(w)) return false;
  const stop = STOP_WORDS[language] ?? STOP_WORDS.en;
  return !stop.includes(w);
}

/** Majhen generator naključnih števil s semenom: isto seme = iste vrzeli (testi, ponovno nalaganje). */
export function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: T[], random: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Vrne indekse besed v vrstici, ki postanejo vrzeli.
 * - easy: 1 vsebinska beseda
 * - medium: 2 vsebinski besedi (3, če ima vrstica vsaj 8 besed)
 * - hard: cela fraza – 3 do 4 zaporedne besede, med njimi vsaj ena vsebinska
 * Če vrstica nima vsebinskih besed, vzamemo srednjo besedo (kot prej).
 */
export function pickGaps(words: string[], difficulty: GapDifficulty, language: string, seed: number): number[] {
  if (words.length <= 1) return [];
  const random = seededRandom(seed);
  const content = words.map((w, i) => i).filter(i => isContentWord(words[i], language));
  const middle = [Math.floor(words.length / 2)];

  if (difficulty === 'hard') {
    if (words.length <= 3) return words.map((_, i) => i);
    const length = words.length >= 6 ? 4 : 3;
    const starts: number[] = [];
    for (let s = 0; s + length <= words.length; s++) {
      if (content.some(i => i >= s && i < s + length)) starts.push(s);
    }
    const start = starts.length ? starts[Math.floor(random() * starts.length)] : Math.floor((words.length - length) / 2);
    return Array.from({ length }, (_, k) => start + k);
  }

  if (content.length === 0) return middle;
  const count = difficulty === 'easy' ? 1 : words.length >= 8 ? 3 : 2;
  return shuffle(content, random).slice(0, count).sort((a, b) => a - b);
}