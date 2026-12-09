import { describe, it, expect } from 'vitest';
import { songs, LANGUAGES } from '@/data/songs';
import { publicDomainSongs } from '@/data/publicDomainSongs';

describe('pesmi za srednješolce', () => {
  it('vsaj 10 pesmi', () => {
    expect(songs.length).toBeGreaterThanOrEqual(10);
  });
  it('vsaka pesem ima raven CEFR in podatek o licenci besedila', () => {
    songs.forEach(s => {
      expect(['A2', 'B1', 'B2'], s.id).toContain(s.level);
      expect(s.lyricsLicense, s.id).toBeTruthy();
    });
  });
  it('id-ji so edinstveni', () => {
    expect(new Set(songs.map(s => s.id)).size).toBe(songs.length);
  });
  it('jezik vsake pesmi je v seznamu jezikov', () => {
    const codes = LANGUAGES.map(l => l.code);
    songs.forEach(s => expect(codes, s.id).toContain(s.language));
  });
  it('nove pesmi imajo prevod vsake vrstice', () => {
    publicDomainSongs.forEach(s => s.lyrics.forEach(l => expect(l.translation.trim(), s.id).not.toBe('')));
  });
  it('vrstice imajo besedilo in naraščajoče čase', () => {
    songs.forEach(s => {
      expect(s.lyrics.length, s.id).toBeGreaterThanOrEqual(4);
      s.lyrics.forEach((l, i) => {
        expect(l.text.trim(), s.id).not.toBe('');
        if (i > 0) expect(l.time, `${s.id} vrstica ${i}`).toBeGreaterThan(s.lyrics[i - 1].time);
      });
    });
  });
  it('vse tri ravni CEFR so zastopane', () => {
    expect(new Set(songs.map(s => s.level))).toEqual(new Set(['A2', 'B1', 'B2']));
  });
});