import { useState, useRef, useMemo } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useSongs } from '@/context/SongsContext';
import { INSTRUCTION_LANGUAGES, type SchoolYear } from '@/lib/model';
import { Link, useNavigate } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  CalendarCheck, Compass, Flame, Lock, Mic, Music, Sparkles, Star, Trophy, type LucideIcon,
} from 'lucide-react';
import Y2KHeader from '@/components/Y2KHeader';
import Y2KFooter from '@/components/Y2KFooter';
import { BADGES, displayedStreak, levelFromXp, weakWords, weeklyProgress } from '@/lib/gamification';
import { describeProfile, needsOnboarding } from '@/lib/learnerProfile';
import { LANGUAGES } from '@/data/songs';
import Onboarding from '@/components/Onboarding';

const BADGE_ICONS: Record<string, LucideIcon> = {
  Music, Sparkles, Flame, CalendarCheck, Compass, Mic, Trophy, Star,
};

const Profile = () => {
  const { user, loading, logout, toggleFavorite, updateSchoolInfo } = useAuth();
  const { songs } = useSongs();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'favorites' | 'history'>('favorites');
  const [sliding, setSliding] = useState(false);
  const [slideDir, setSlideDir] = useState<'left' | 'right'>('left');
  const contentRef = useRef<HTMLDivElement>(null);
  const [editingProfile, setEditingProfile] = useState(false);

  const stats = useMemo(() => {
    if (!user) return null;
    const now = new Date();
    return {
      level: levelFromXp(user.xp),
      streak: displayedStreak(user.streak, user.lastActivity, now),
      weeks: weeklyProgress(user.attempts, now, 8),
      weak: weakWords(user.attempts, 10),
    };
  }, [user]);
  const [editingSchool, setEditingSchool] = useState(false);
  const [yearInput, setYearInput] = useState('');
  const [langInput, setLangInput] = useState('sl');

  if (loading) return null;
  if (!user || !stats) { navigate('/'); return null; }

  const { level, streak, weeks, weak } = stats;
  const earned = new Set(user.badges);
  const weekXp = weeks[weeks.length - 1].xp;
  const hasWeeklyData = weeks.some(w => w.exercises > 0);

  const favoriteSongs = songs.filter(s => user.favorites.includes(s.id));

  const handleLogout = () => { logout(); navigate('/'); };

  const langName = (code: string | null) =>
    INSTRUCTION_LANGUAGES.find(l => l.code === code)?.name ?? code ?? '';

  const startEditSchool = () => {
    setYearInput(user.schoolYear ? String(user.schoolYear) : '');
    setLangInput(user.instructionLanguage ?? 'sl');
    setEditingSchool(true);
  };

  const saveSchool = async () => {
    if (!yearInput) return;
    await updateSchoolInfo(Number(yearInput) as SchoolYear, langInput);
    setEditingSchool(false);
  };

  const switchTab = (tab: 'favorites' | 'history') => {
    if (tab === activeTab || sliding) return;
    const dir = tab === 'history' ? 'left' : 'right';
    setSlideDir(dir);
    setSliding(true);
    setTimeout(() => {
      setActiveTab(tab);
      setSliding(false);
    }, 300);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Y2KHeader />
      <main className="flex-1 max-w-3xl mx-auto w-full px-4 py-6 space-y-4">

        {/* User info */}
        <div className="bevel-box p-4">
          <div className="flex justify-between items-start flex-wrap gap-3">
            <div>
              <h2 className="font-pixel text-sm text-y2k-yellow">👾 {user.username}</h2>
              <p className="font-retro text-y2k-cyan mt-1">{user.email}</p>
              <p className="text-muted-foreground text-sm">
                {needsOnboarding(user)
                  ? 'Učni profil še ni izpolnjen.'
                  : describeProfile(user, code => LANGUAGES.find(l => l.code === code)?.name ?? code)}
                {' '}
                <button
                  type="button"
                  onClick={() => setEditingProfile(true)}
                  className="text-y2k-purple font-semibold underline underline-offset-2 min-h-0"
                >
                  {needsOnboarding(user) ? 'Izpolni' : 'Uredi'}
                </button>
              </p>
              {editingSchool ? (
                <div className="flex gap-2 flex-wrap mt-1">
                  <select
                    value={yearInput}
                    onChange={e => setYearInput(e.target.value)}
                    className="bevel-box-inset px-2 py-1 font-retro text-y2k-cyan bg-background focus:outline-none cursor-pointer"
                  >
                    <option value="">Letnik ...</option>
                    {[1, 2, 3, 4].map(y => <option key={y} value={y}>{y}. letnik</option>)}
                  </select>
                  <select
                    value={langInput}
                    onChange={e => setLangInput(e.target.value)}
                    className="bevel-box-inset px-2 py-1 font-retro text-y2k-cyan bg-background focus:outline-none cursor-pointer"
                  >
                    {INSTRUCTION_LANGUAGES.map(l => <option key={l.code} value={l.code}>{l.name}</option>)}
                  </select>
                  <button onClick={saveSchool} className="bevel-box px-2 py-1 font-pixel text-[8px] text-y2k-lime hover:text-y2k-yellow">
                    SHRANI
                  </button>
                </div>
              ) : (
                <p className="font-retro text-muted-foreground text-sm">
                  {user.schoolYear
                    ? `${user.schoolYear}. letnik · jezik pouka: ${langName(user.instructionLanguage)}`
                    : 'Letnik ni nastavljen'}{' '}
                  <button onClick={startEditSchool} className="text-y2k-cyan hover:text-y2k-yellow">✎ uredi</button>
                </p>
              )}
              <p className="font-retro text-sm mt-1">
                <span className="text-y2k-lime">{user.history.length}</span>
                <span className="text-muted-foreground"> odigranih pesmi · </span>
                <span className="text-y2k-yellow">{user.favorites.length}</span>
                <span className="text-muted-foreground"> priljubljenih</span>
              </p>
            </div>
            <button
              onClick={handleLogout}
              className="bevel-box px-3 py-1 font-pixel text-[9px] text-y2k-pink hover:text-y2k-yellow transition-colors"
            >
              ODJAVA
            </button>
          </div>
        </div>

        {/* Raven, niz, XP */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-3" aria-label="Napredek">
          <div className="bevel-box p-4 sm:col-span-1">
            <div className="flex items-baseline justify-between">
              <h3 className="font-pixel text-[10px] text-y2k-purple">RAVEN</h3>
              <span className="font-pixel text-lg text-y2k-purple">{level.level}</span>
            </div>
            <div
              className="mt-3 h-3 w-full bevel-box-inset overflow-hidden"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={level.xpForNext}
              aria-valuenow={level.xpIntoLevel}
              aria-label={`Napredek do ravni ${level.level + 1}`}
            >
              <div className="h-full bg-y2k-purple transition-all" style={{ width: `${Math.round(level.progress * 100)}%` }} />
            </div>
            <p className="text-sm text-muted-foreground mt-2">
              {level.xpIntoLevel} / {level.xpForNext} XP do ravni {level.level + 1}
            </p>
          </div>

          <div className="bevel-box p-4 flex items-center gap-3">
            <Flame
              className={`h-8 w-8 shrink-0 ${streak > 0 ? 'text-y2k-orange' : 'text-muted-foreground'}`}
              aria-hidden
            />
            <div>
              <h3 className="font-pixel text-[10px] text-y2k-orange">NIZ</h3>
              <p className="text-2xl font-semibold leading-tight">
                {streak} {streak === 1 ? 'dan' : streak === 2 ? 'dneva' : streak <= 4 && streak > 0 ? 'dnevi' : 'dni'}
              </p>
              <p className="text-sm text-muted-foreground">
                {streak > 0 ? 'Vadi tudi jutri, da ga ohraniš.' : 'Opravi vajo in začni nov niz.'}
              </p>
            </div>
          </div>

          <div className="bevel-box p-4">
            <h3 className="font-pixel text-[10px] text-y2k-lime">XP</h3>
            <p className="text-2xl font-semibold leading-tight mt-1">{user.xp}</p>
            <p className="text-sm text-muted-foreground">+{weekXp} ta teden</p>
          </div>
        </section>

        {/* Graf napredka po tednih */}
        <section className="bevel-box p-4" aria-labelledby="weekly-heading">
          <h3 id="weekly-heading" className="font-pixel text-[10px] text-y2k-cyan mb-3">NAPREDEK PO TEDNIH</h3>
          {hasWeeklyData ? (
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeks} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
                  <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} stroke="hsl(var(--muted-foreground))" />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={12} stroke="hsl(var(--muted-foreground))" />
                  <Tooltip
                    cursor={{ fill: 'hsl(var(--muted))' }}
                    contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 4 }}
                    formatter={(value: number, _name, item) => [`${value} XP · ${item.payload.exercises} vaj`, `Teden od ${item.payload.label}`]}
                    labelFormatter={() => ''}
                  />
                  <Bar dataKey="xp" fill="hsl(var(--y2k-cyan))" radius={[3, 3, 0, 0]} maxBarSize={32} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-muted-foreground">Ko opraviš prve vaje, bo tukaj tvoj napredek po tednih.</p>
          )}
        </section>

        {/* Značke */}
        <section className="bevel-box p-4" aria-labelledby="badges-heading">
          <div className="flex items-baseline justify-between mb-3">
            <h3 id="badges-heading" className="font-pixel text-[10px] text-y2k-yellow">ZNAČKE</h3>
            <span className="text-sm text-muted-foreground">{earned.size} / {BADGES.length}</span>
          </div>
          <ul className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {BADGES.map(badge => {
              const has = earned.has(badge.id);
              const Icon = has ? BADGE_ICONS[badge.icon] ?? Star : Lock;
              return (
                <li
                  key={badge.id}
                  className={`bevel-box-inset p-3 text-center ${has ? '' : 'opacity-60'}`}
                  title={badge.description}
                >
                  <Icon
                    className={`h-6 w-6 mx-auto ${has ? 'text-y2k-yellow' : 'text-muted-foreground'}`}
                    aria-hidden
                  />
                  <p className="text-sm font-semibold mt-1">{badge.name}</p>
                  <p className="text-xs text-muted-foreground">{badge.description}</p>
                  <span className="sr-only">{has ? 'Pridobljena' : 'Še ni pridobljena'}</span>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Šibke besede */}
        <section className="bevel-box p-4" aria-labelledby="weak-heading">
          <h3 id="weak-heading" className="font-pixel text-[10px] text-y2k-pink mb-3">ŠIBKE BESEDE</h3>
          {weak.length === 0 ? (
            <p className="text-muted-foreground">Tukaj se bodo pokazale besede, ki ti pri vajah najpogosteje uidejo.</p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {weak.map(w => (
                <li key={w.word} className="bevel-box-inset px-2 py-1">
                  <span className="font-medium">{w.word}</span>
                  <span className="text-muted-foreground text-sm"> ×{w.count}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Tab switcher */}
        <div className="bevel-box p-1 flex gap-1">
          <button
            onClick={() => switchTab('favorites')}
            className={`flex-1 py-2 font-pixel text-[9px] transition-colors bevel-box
              ${activeTab === 'favorites' ? 'text-y2k-yellow' : 'text-muted-foreground hover:text-y2k-cyan'}`}
          >
            ⭐ PRILJUBLJENE ({favoriteSongs.length})
          </button>
          <button
            onClick={() => switchTab('history')}
            className={`flex-1 py-2 font-pixel text-[9px] transition-colors bevel-box
              ${activeTab === 'history' ? 'text-y2k-yellow' : 'text-muted-foreground hover:text-y2k-cyan'}`}
          >
            🕹️ ZGODOVINA ({user.history.length})
          </button>
        </div>

        {/* Sliding content */}
        <div className="overflow-hidden">
          <div
            ref={contentRef}
            className="bevel-box p-4 transition-all duration-300"
            style={{
              transform: sliding
                ? `translateX(${slideDir === 'left' ? '-60px' : '60px'})`
                : 'translateX(0)',
              opacity: sliding ? 0 : 1,
            }}
          >
            {activeTab === 'favorites' ? (
              <>
                <h3 className="font-pixel text-[10px] text-y2k-pink mb-3">⭐ PRILJUBLJENE PESMI</h3>
                {favoriteSongs.length === 0 ? (
                  <p className="font-retro text-muted-foreground">Še nimaš priljubljenih pesmi. Dodaj jih s klikom na zvezdico.</p>
                ) : (
                  <div className="space-y-2">
                    {favoriteSongs.map(song => (
                      <div key={song.id} className="bevel-box-inset p-2 flex justify-between items-center gap-2">
                        <span className="font-retro text-y2k-cyan">
                          {song.languageFlag} {song.title}
                          <span className="text-muted-foreground"> — {song.artist}</span>
                        </span>
                        <button
                          onClick={() => toggleFavorite(song.id)}
                          className="bevel-box px-2 py-0.5 font-pixel text-[8px] text-y2k-pink hover:text-y2k-yellow transition-colors shrink-0"
                        >
                          ODSTRANI
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <>
                <h3 className="font-pixel text-[10px] text-y2k-cyan mb-3">🕹️ ZGODOVINA IGRANJA</h3>
                {user.history.length === 0 ? (
                  <p className="font-retro text-muted-foreground">Še nisi igral/a nobene pesmi.</p>
                ) : (
                  <div className="space-y-2">
                    {user.history.map((entry, i) => {
                      const song = songs.find(s => s.id === entry.songId);
                      const scoreColor =
                        entry.score === 100 ? 'text-y2k-yellow' :
                        entry.score >= 70  ? 'text-y2k-lime' :
                        entry.score >= 40  ? 'text-y2k-cyan' : 'text-y2k-pink';
                      return (
                        <div key={i} className="bevel-box-inset p-2 flex justify-between items-center gap-2 flex-wrap">
                          <div>
                            <span className="font-retro text-foreground">
                              {song?.languageFlag} {song?.title ?? entry.songId}
                            </span>
                            <span className="font-retro text-muted-foreground text-sm block">
                              {entry.date}
                            </span>
                          </div>
                          <div className="text-right">
                            <span className={`font-pixel text-[10px] ${scoreColor}`}>
                              {entry.score}%
                            </span>
                            <span className="font-retro text-muted-foreground text-sm block">
                              {entry.correctGaps}/{entry.totalGaps} besed
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        <Link to="/" className="block text-center font-pixel text-[9px] text-y2k-cyan hover:text-y2k-yellow transition-colors">
          ← NAZAJ NA ZAČETEK
        </Link>
      </main>
      <Y2KFooter />
      {editingProfile && <Onboarding onClose={() => setEditingProfile(false)} />}
    </div>
  );
};

export default Profile;
