import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Flame, Play, Search } from 'lucide-react';
import { LANGUAGES } from '@/data/songs';
import { useSongs } from '@/context/SongsContext';
import { useAuth } from '@/context/AuthContext';
import SongCard from '@/components/SongCard';
import Y2KHeader from '@/components/Y2KHeader';
import Y2KFooter from '@/components/Y2KFooter';
import Onboarding from '@/components/Onboarding';
import { displayedStreak, levelFromXp } from '@/lib/gamification';
import { needsOnboarding } from '@/lib/learnerProfile';
import { CEFR_LEVELS, filterSongs, genresOf, groupByLevel, recommendSongs } from '@/lib/recommend';
import type { CefrLevel } from '@/lib/model';
import WeeklyChallengeCard from '@/components/WeeklyChallengeCard';
import { isChallengeActive } from '@/lib/challenge';
import { getClass, type ClassWithId } from '@/lib/classes';

const LEVEL_TEXT: Record<CefrLevel, string> = {
  A2: 'osnove, jasna in počasnejša besedila',
  B1: 'srednje, vsakdanje teme',
  B2: 'napredno, hitrejše petje in sleng',
};

const readLangHistory = (): string | null => {
  try {
    const list = JSON.parse(localStorage.getItem('lang-history') || '[]') as string[];
    return list[0] ?? null;
  } catch {
    return null;
  }
};

const chip = (active: boolean) =>
  `rounded-full px-3 min-h-10 text-sm font-semibold transition-colors ${
    active ? 'bg-y2k-purple text-background' : 'bg-muted text-foreground hover:bg-border'
  }`;

/**
 * Domača stran (Član 3): »Nadaljuj, kjer si ostal« in priporočila po ravni CEFR
 * namesto starostnih skupin 7–15 let.
 */
const Index = () => {
  const { songs } = useSongs();
  const { user } = useAuth();
  const [query, setQuery] = useState('');
  const [language, setLanguage] = useState('all');
  const [level, setLevel] = useState<CefrLevel | 'all'>('all');
  const [genre, setGenre] = useState('all');
  const [editingProfile, setEditingProfile] = useState(false);
  const [myClass, setMyClass] = useState<ClassWithId | null>(null);

  // razred dijaka – za tedenski izziv
  useEffect(() => {
    if (!user?.classId) { setMyClass(null); return; }
    getClass(user.classId).then(setMyClass).catch(() => setMyClass(null));
  }, [user?.classId]);

  const languageName = (code: string | null) => LANGUAGES.find(l => l.code === code)?.name ?? '';

  // zadnja vaja na pesmi (vaje besednega zaklada niso vezane na eno pesem)
  const last = user?.attempts.find(a => a.mode !== 'vocab' && songs.some(s => s.id === a.songId));
  const lastSong = last ? songs.find(s => s.id === last.songId) : undefined;
  const hasPracticed = (user?.attempts.length ?? 0) > 0;

  const recommended = useMemo(
    () =>
      recommendSongs(
        songs,
        {
          targetLanguage: user?.targetLanguage ?? null,
          level: user?.level ?? null,
          recentSongIds: (user?.attempts ?? []).map(a => a.songId),
          fallbackLanguage: readLangHistory(),
        },
        4,
      ),
    [songs, user],
  );
  const recLanguage = user?.targetLanguage ?? recommended[0]?.language ?? null;

  const genres = useMemo(() => genresOf(songs), [songs]);
  const visible = useMemo(() => filterSongs(songs, { query, language, level, genre }), [songs, query, language, level, genre]);
  const groups = groupByLevel(visible).filter(g => g.songs.length > 0);
  const filtersActive = query !== '' || language !== 'all' || level !== 'all' || genre !== 'all';

  const resetFilters = () => { setQuery(''); setLanguage('all'); setLevel('all'); setGenre('all'); };

  return (
    <div className="min-h-screen flex flex-col">
      <Y2KHeader />

      <main className="flex-1 max-w-5xl mx-auto w-full px-4 py-6 sm:py-8 space-y-6">
        {/* Pozdrav / nadaljuj */}
        {user ? (
          <section aria-labelledby="hello" className="space-y-3">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="text-muted-foreground">Živjo, {user.username}</p>
                <h1 id="hello" className="font-pixel text-2xl sm:text-3xl text-foreground">
                  {hasPracticed ? 'Nadaljuj, kjer si ostal/a' : 'Začni s prvo pesmijo'}
                </h1>
              </div>
              <Link to="/profile" className="flex items-center gap-3 text-sm no-underline text-foreground">
                <span className="flex items-center gap-1 rounded-full border-2 border-border px-3 py-1">
                  <Flame className="h-4 w-4 text-y2k-orange" aria-hidden />
                  Niz {displayedStreak(user.streak, user.lastActivity, new Date())}
                </span>
                <span className="rounded-full border-2 border-border px-3 py-1">Raven {levelFromXp(user.xp).level}</span>
              </Link>
            </div>

            {lastSong && last && (
              <div className="bevel-box p-4 flex items-center gap-4">
                <span className="text-3xl shrink-0" aria-hidden>{lastSong.languageFlag}</span>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-foreground truncate">{lastSong.title}</p>
                  <p className="text-sm text-muted-foreground truncate">
                    {lastSong.artist} · {last.mode === 'sing' ? 'petje' : 'vrzeli'} · zadnjič {last.correct}/{last.total}
                  </p>
                  <div className="mt-2 h-1.5 rounded-full bg-muted" aria-hidden>
                    <div
                      className="h-1.5 rounded-full bg-y2k-purple"
                      style={{ width: `${last.total ? Math.round((last.correct / last.total) * 100) : 0}%` }}
                    />
                  </div>
                </div>
                <Link
                  to={`/${last.mode === 'sing' ? 'sing' : 'gaps'}/${lastSong.id}`}
                  className="shrink-0 flex items-center gap-2 min-h-11 px-4 rounded-2xl bg-y2k-purple text-background font-semibold no-underline"
                >
                  <Play className="h-4 w-4" aria-hidden /> Vadi znova
                </Link>
              </div>
            )}

            {myClass && isChallengeActive(myClass.weeklyChallenge, new Date()) && (
              <WeeklyChallengeCard challenge={myClass.weeklyChallenge} className={myClass.name} />
            )}

            {needsOnboarding(user) && user.role !== 'teacher' && (
              <div className="rounded-2xl border-2 border-dashed border-border p-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-foreground">
                  Povej nam jezik, raven in cilj, pa ti bomo priporočali pesmi zate.
                </p>
                <button type="button" onClick={() => setEditingProfile(true)} className="min-h-11 px-4 rounded-2xl border-2 border-y2k-purple text-y2k-purple font-semibold">
                  Izpolni (1 min)
                </button>
              </div>
            )}
          </section>
        ) : (
          <section className="bevel-box p-6 sm:p-8">
            <h1 className="font-pixel text-2xl sm:text-3xl text-foreground">Uči se jezikov s pesmimi, ki jih poslušaš</h1>
            <p className="text-muted-foreground mt-2 max-w-prose">
              Poj zraven ali dopolnjuj manjkajoče besede, zbiraj XP in spremljaj napredek. Vaje trajajo do 5 minut, primerne so tudi za odmor.
            </p>
            <p className="text-sm text-muted-foreground mt-3">Prijavi se, da shraniš napredek in dobiš priporočila za svojo raven.</p>
          </section>
        )}

        {/* Priporočila */}
        {recommended.length > 0 && (
          <section aria-labelledby="for-you">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
              <h2 id="for-you" className="font-pixel text-xl text-foreground">
                Zate{recLanguage ? ` · ${languageName(recLanguage)}` : ''}{user?.level ? ` · ${user.level}` : ''}
              </h2>
              {!user?.level && <span className="text-sm text-muted-foreground">po jeziku zadnjih pesmi</span>}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {recommended.map(song => <SongCard key={song.id} song={song} />)}
            </div>
          </section>
        )}

        {/* Iskanje in filtri */}
        <section aria-labelledby="all-songs" className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="all-songs" className="font-pixel text-xl text-foreground">
              Vse pesmi <span className="text-base font-retro text-muted-foreground">({visible.length})</span>
            </h2>
            {filtersActive && (
              <button type="button" onClick={resetFilters} className="text-sm font-semibold text-y2k-purple min-h-0">
                Počisti filtre
              </button>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <label className="relative flex-1">
              <span className="sr-only">Išči pesmi ali izvajalce</span>
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" aria-hidden />
              <input
                type="search"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Išči pesmi ali izvajalce …"
                className="w-full bevel-box-inset pl-10 pr-4 py-3 text-foreground bg-background focus:outline-none focus:border-y2k-purple placeholder:text-muted-foreground"
              />
            </label>
            <label>
              <span className="sr-only">Jezik</span>
              <select
                value={language}
                onChange={e => setLanguage(e.target.value)}
                className="w-full sm:w-auto bevel-box-inset px-4 py-3 text-foreground bg-background focus:outline-none cursor-pointer"
              >
                <option value="all">Vsi jeziki</option>
                {LANGUAGES.map(l => <option key={l.code} value={l.code}>{l.flag} {l.name}</option>)}
              </select>
            </label>
          </div>

          <div className="flex flex-wrap gap-2" role="group" aria-label="Raven">
            <button type="button" aria-pressed={level === 'all'} onClick={() => setLevel('all')} className={chip(level === 'all')}>Vse ravni</button>
            {CEFR_LEVELS.map(l => (
              <button key={l} type="button" aria-pressed={level === l} onClick={() => setLevel(l)} className={chip(level === l)}>{l}</button>
            ))}
          </div>
          {genres.length > 1 && (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Žanr">
              <button type="button" aria-pressed={genre === 'all'} onClick={() => setGenre('all')} className={chip(genre === 'all')}>Vsi žanri</button>
              {genres.map(g => (
                <button key={g} type="button" aria-pressed={genre === g} onClick={() => setGenre(g)} className={chip(genre === g)}>{g}</button>
              ))}
            </div>
          )}

          {groups.length === 0 ? (
            <div className="bevel-box p-6 text-center text-muted-foreground">
              Ni pesmi za izbrane filtre.{' '}
              <button type="button" onClick={resetFilters} className="text-y2k-purple font-semibold underline min-h-0">Počisti filtre</button>
            </div>
          ) : (
            groups.map(g => (
              <div key={g.level} className="space-y-3">
                <h3 className="text-base font-semibold text-foreground">
                  {g.level} <span className="font-normal text-muted-foreground">· {LEVEL_TEXT[g.level]} ({g.songs.length})</span>
                </h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  {g.songs.map(song => <SongCard key={song.id} song={song} />)}
                </div>
              </div>
            ))
          )}
        </section>
      </main>

      <Y2KFooter />
      {editingProfile && <Onboarding onClose={() => setEditingProfile(false)} />}
    </div>
  );
};

export default Index;
