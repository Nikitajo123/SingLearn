import type { Song } from '@/data/songs';
import type { CefrLevel } from './model';

/**
 * Priporočila in filtri za domačo stran (Član 3).
 * Namesto starostnih skupin (7–15 let) razvrščamo po ravni CEFR in jeziku.
 */

export const CEFR_LEVELS: CefrLevel[] = ['A2', 'B1', 'B2'];

const FROM_DIFFICULTY: Record<Song['difficulty'], CefrLevel> = { easy: 'A2', medium: 'B1', hard: 'B2' };

/** Raven pesmi: oznaka CEFR (član 2), dokler je ni, pa ocena iz težavnosti. */
export function songLevel(song: Song): CefrLevel {
  return song.level ?? FROM_DIFFICULTY[song.difficulty] ?? 'B1';
}

/** Ali je raven pesmi le ocenjena iz težavnosti (za oznako »≈« v UI). */
export function isLevelEstimated(song: Song): boolean {
  return !song.level;
}

const levelIndex = (l: CefrLevel) => CEFR_LEVELS.indexOf(l);

export interface RecommendInput {
  targetLanguage: string | null;
  level: CefrLevel | null;
  /** id-ji nedavno igranih pesmi, najnovejša prva */
  recentSongIds: string[];
  /** jezik iz zgodovine brskanja, ko učni profil ni izpolnjen */
  fallbackLanguage?: string | null;
}

/**
 * Priporočene pesmi: v ciljnem jeziku, najprej točno na dijakovi ravni, nato sosednji ravni
 * (najprej ena višja – izziv, nato nižja); pesmi, ki jih je pravkar igral, gredo na konec.
 */
export function recommendSongs(songs: Song[], input: RecommendInput, limit = 4): Song[] {
  const lang = input.targetLanguage ?? input.fallbackLanguage ?? null;
  if (!lang) return [];
  const recentRank = (id: string) => {
    const i = input.recentSongIds.indexOf(id);
    return i === -1 ? -1 : input.recentSongIds.length - i; // novejše = večja kazen
  };
  const distance = (s: Song) => {
    if (!input.level) return 0;
    const d = levelIndex(songLevel(s)) - levelIndex(input.level);
    if (d === 0) return 0;
    if (d === 1) return 1; // eno raven višje: primeren izziv
    if (d === -1) return 2;
    return 3 + Math.abs(d);
  };
  return songs
    .filter(s => s.language === lang)
    .map((s, i) => ({ s, i, played: recentRank(s.id), dist: distance(s) }))
    .sort((a, b) =>
      (a.played > -1 ? 1 : 0) - (b.played > -1 ? 1 : 0) ||
      a.dist - b.dist ||
      a.played - b.played ||
      a.i - b.i,
    )
    .slice(0, limit)
    .map(x => x.s);
}

export interface SongFilter {
  query: string;
  language: string; // 'all' ali koda
  level: CefrLevel | 'all';
  genre: string; // 'all' ali žanr
}

export function filterSongs(songs: Song[], f: SongFilter): Song[] {
  const q = f.query.trim().toLocaleLowerCase();
  return songs.filter(s =>
    (q === '' || s.title.toLocaleLowerCase().includes(q) || s.artist.toLocaleLowerCase().includes(q)) &&
    (f.language === 'all' || s.language === f.language) &&
    (f.level === 'all' || songLevel(s) === f.level) &&
    (f.genre === 'all' || s.genre === f.genre),
  );
}

/** Žanri, ki obstajajo med pesmimi, po abecedi. */
export function genresOf(songs: Song[]): string[] {
  return [...new Set(songs.map(s => s.genre).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'sl'));
}

/** Pesmi, razvrščene po ravneh A2 → B2. */
export function groupByLevel(songs: Song[]): { level: CefrLevel; songs: Song[] }[] {
  return CEFR_LEVELS.map(level => ({ level, songs: songs.filter(s => songLevel(s) === level) }));
}
