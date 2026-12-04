import { describe, it, expect } from 'vitest';
import type { Song } from '@/data/songs';
import { filterSongs, genresOf, groupByLevel, isLevelEstimated, recommendSongs, songLevel } from '@/lib/recommend';

const song = (id: string, over: Partial<Song> = {}): Song => ({
  id, title: id, artist: 'Izvajalec', language: 'es', languageFlag: '', difficulty: 'medium',
  bpm: 100, lyrics: [], genre: 'Pop', ...over,
});

describe('raven pesmi', () => {
  it('uporabi oznako CEFR, če obstaja', () => {
    expect(songLevel(song('a', { level: 'B2', difficulty: 'easy' }))).toBe('B2');
    expect(isLevelEstimated(song('a', { level: 'B2' }))).toBe(false);
  });
  it('sicer oceni iz težavnosti', () => {
    expect(songLevel(song('a', { difficulty: 'easy' }))).toBe('A2');
    expect(songLevel(song('a', { difficulty: 'hard' }))).toBe('B2');
    expect(isLevelEstimated(song('a'))).toBe(true);
  });
});

describe('priporočila', () => {
  const songs = [
    song('en-b1', { language: 'en' }),
    song('es-a2', { difficulty: 'easy' }),
    song('es-b2', { difficulty: 'hard' }),
    song('es-b1'),
    song('es-b1-2'),
  ];

  it('samo ciljni jezik, najprej ista raven, nato višja, nato nižja', () => {
    const r = recommendSongs(songs, { targetLanguage: 'es', level: 'B1', recentSongIds: [] }, 10).map(s => s.id);
    expect(r).toEqual(['es-b1', 'es-b1-2', 'es-b2', 'es-a2']);
  });
  it('pravkar igrane pesmi gredo na konec', () => {
    const r = recommendSongs(songs, { targetLanguage: 'es', level: 'B1', recentSongIds: ['es-b1'] }, 10).map(s => s.id);
    expect(r[r.length - 1]).toBe('es-b1');
  });
  it('brez profila uporabi jezik iz zgodovine, brez jezika ne priporoča ničesar', () => {
    expect(recommendSongs(songs, { targetLanguage: null, level: null, recentSongIds: [], fallbackLanguage: 'en' }).map(s => s.id)).toEqual(['en-b1']);
    expect(recommendSongs(songs, { targetLanguage: null, level: null, recentSongIds: [] })).toEqual([]);
  });
  it('upošteva omejitev števila', () => {
    expect(recommendSongs(songs, { targetLanguage: 'es', level: 'A2', recentSongIds: [] }, 2)).toHaveLength(2);
  });
});

describe('filtri in skupine', () => {
  const songs = [
    song('Despacito', { artist: 'Luis Fonsi', genre: 'Pop Latino', difficulty: 'easy' }),
    song('Happy', { language: 'en', artist: 'Pharrell', genre: 'Pop' }),
    song('Hall of Fame', { language: 'en', genre: 'Pop Rock', difficulty: 'hard' }),
  ];
  it('išče po naslovu in izvajalcu, ne glede na velike črke', () => {
    expect(filterSongs(songs, { query: 'pharr', language: 'all', level: 'all', genre: 'all' }).map(s => s.id)).toEqual(['Happy']);
  });
  it('kombinira jezik, raven in žanr', () => {
    expect(filterSongs(songs, { query: '', language: 'en', level: 'B2', genre: 'all' }).map(s => s.id)).toEqual(['Hall of Fame']);
    expect(filterSongs(songs, { query: '', language: 'all', level: 'all', genre: 'Pop' }).map(s => s.id)).toEqual(['Happy']);
  });
  it('žanri brez ponovitev in razvrstitev po ravneh', () => {
    expect(genresOf(songs)).toEqual(['Pop', 'Pop Latino', 'Pop Rock']);
    expect(groupByLevel(songs).map(g => [g.level, g.songs.length])).toEqual([['A2', 1], ['B1', 1], ['B2', 1]]);
  });
});
