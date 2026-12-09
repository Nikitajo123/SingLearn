import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import Y2KHeader from '@/components/Y2KHeader';
import Y2KFooter from '@/components/Y2KFooter';
import LeaderboardTable from '@/components/LeaderboardTable';
import WeeklyChallengeCard from '@/components/WeeklyChallengeCard';
import WeeklyChallengeEditor from '@/components/WeeklyChallengeEditor';
import { isChallengeActive } from '@/lib/challenge';
import { setLeaderboardEnabled, setLeaderboardOptIn } from '@/lib/leaderboard';
import {
  createClass,
  getTeacherClasses,
  getClass,
  joinClass,
  leaveClass,
  getClassProgress,
  type ClassWithId,
  type StudentProgress,
} from '@/lib/classes';

const inputCls = 'w-full bevel-box-inset px-3 py-2 text-y2k-cyan bg-background focus:outline-none';
const btnCls = 'bevel-box px-3 py-2 font-semibold text-sm transition-colors disabled:opacity-50';

const Classroom = () => {
  const { user, loading, setClassId, setShowOnLeaderboard } = useAuth();

  const [teacherClasses, setTeacherClasses] = useState<ClassWithId[]>([]);
  const [studentClass, setStudentClass] = useState<ClassWithId | null>(null);
  const [selected, setSelected] = useState<ClassWithId | null>(null);
  const [progress, setProgress] = useState<StudentProgress[] | null>(null);

  const [joinCode, setJoinCode] = useState('');
  const [newName, setNewName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const [lbRefresh, setLbRefresh] = useState(0);

  // Naloži razrede, ki jih uporabnik vodi, in razred, v katerega je včlanjen
  useEffect(() => {
    if (!user) return;
    setReady(false);
    Promise.all([
      getTeacherClasses(user.uid),
      user.classId ? getClass(user.classId) : Promise.resolve(null),
    ])
      .then(([owned, joined]) => {
        setTeacherClasses(owned);
        setStudentClass(joined);
        if (owned.length) setSelected(owned[0]);
      })
      .catch(err => { console.error(err); setError('Razredov ni bilo mogoče naložiti.'); })
      .finally(() => setReady(true));
  }, [user?.uid, user?.classId]);

  // Pregled napredka izbranega razreda
  useEffect(() => {
    if (!selected) return;
    setProgress(null);
    getClassProgress(selected.id)
      .then(setProgress)
      .catch(err => { console.error(err); setError('Napredka razreda ni bilo mogoče naložiti.'); });
  }, [selected?.id]);

  const handleJoin = async () => {
    if (!user) return;
    setError('');
    if (joinCode.trim().length !== 6) return setError('Koda mora imeti 6 znakov.');
    setBusy(true);
    try {
      const cls = await joinClass(user.uid, joinCode);
      if (!cls) return setError('Razred s to kodo ne obstaja.');
      setStudentClass(cls);
      setClassId(cls.id);
      setJoinCode('');
    } catch (err) {
      console.error(err);
      setError('Pridružitev ni uspela.');
    } finally {
      setBusy(false);
    }
  };

  const handleLeave = async () => {
    if (!user) return;
    setBusy(true);
    try {
      await leaveClass(user.uid, user.classId);
      setStudentClass(null);
      setClassId(null);
    } catch (err) {
      console.error(err);
      setError('Izstop iz razreda ni uspel.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreate = async () => {
    if (!user) return;
    setError('');
    if (newName.trim().length < 2) return setError('Vpiši ime razreda (npr. 3.B angleščina).');
    setBusy(true);
    try {
      const cls = await createClass(user.uid, newName);
      setTeacherClasses(prev => [...prev, cls]);
      setSelected(cls);
      setNewName('');
    } catch (err) {
      console.error(err);
      setError('Razreda ni bilo mogoče ustvariti.');
    } finally {
      setBusy(false);
    }
  };

  const handleOptIn = async (optIn: boolean) => {
    if (!user || !studentClass) return;
    setBusy(true);
    try {
      await setLeaderboardOptIn(user.uid, studentClass.id, optIn);
      setShowOnLeaderboard(optIn);
      setLbRefresh(k => k + 1);
    } catch (err) {
      console.error(err);
      setError('Nastavitve lestvice ni bilo mogoče shraniti.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleLeaderboard = async () => {
    if (!selected) return;
    const enabled = !selected.leaderboardEnabled;
    setBusy(true);
    try {
      await setLeaderboardEnabled(selected.id, enabled);
      const updated = { ...selected, leaderboardEnabled: enabled };
      setSelected(updated);
      setTeacherClasses(prev => prev.map(c => (c.id === updated.id ? updated : c)));
    } catch (err) {
      console.error(err);
      setError('Lestvice ni bilo mogoče vklopiti/izklopiti.');
    } finally {
      setBusy(false);
    }
  };

  const formatDate = (d: Date | null) => (d ? d.toLocaleDateString() : '–');

  return (
    <div className="min-h-screen flex flex-col">
      <Y2KHeader />
      <main className="flex-1 max-w-4xl mx-auto w-full px-4 py-6 space-y-4">
        <h2 className="font-pixel text-sm text-y2k-yellow">🏫 RAZRED</h2>

        {loading ? null : !user ? (
          <div className="bevel-box p-4 text-y2k-cyan">
            Za razrede se moraš prijaviti (gumb LOGIN zgoraj).
          </div>
        ) : !ready ? (
          <div className="bevel-box p-4 font-semibold text-sm text-muted-foreground">NALAGANJE ...</div>
        ) : (
          <>
            {error && <p className="font-semibold text-sm text-y2k-pink">{error}</p>}

            {/* ---------- Dijak ---------- */}
            <section className="bevel-box p-4 space-y-3">
              <h3 className="font-pixel text-xs text-y2k-lime">🎒 MOJ RAZRED</h3>
              {studentClass ? (
                <div className="flex items-center justify-between flex-wrap gap-3">
                  <p className="text-y2k-cyan">
                    Včlanjen/a si v razred <span className="text-y2k-yellow">{studentClass.name}</span>
                  </p>
                  <button onClick={handleLeave} disabled={busy} className={`${btnCls} text-y2k-pink hover:text-y2k-yellow`}>
                    IZSTOPI
                  </button>
                </div>
              ) : null}

              {studentClass && isChallengeActive(studentClass.weeklyChallenge, new Date()) && (
                <WeeklyChallengeCard challenge={studentClass.weeklyChallenge} className={studentClass.name} />
              )}

              {studentClass && (
                <div className="space-y-2 pt-2 border-t border-border">
                  <h4 className="font-pixel text-xs text-y2k-yellow">🏆 LESTVICA RAZREDA</h4>
                  {studentClass.leaderboardEnabled ? (
                    <>
                      <label className="flex items-center gap-2 text-y2k-cyan cursor-pointer">
                        <input
                          type="checkbox"
                          checked={user.showOnLeaderboard}
                          disabled={busy}
                          onChange={e => handleOptIn(e.target.checked)}
                        />
                        Prikaži me na lestvici (samo z vzdevkom »{user.username}«)
                      </label>
                      <LeaderboardTable classId={studentClass.id} highlightUid={user.uid} refreshKey={lbRefresh} />
                    </>
                  ) : (
                    <p className="text-muted-foreground">Učitelj lestvice za ta razred ni vklopil.</p>
                  )}
                </div>
              )}

              {studentClass ? null : (
                <div className="flex gap-2 flex-wrap">
                  <input
                    value={joinCode}
                    onChange={e => { setJoinCode(e.target.value.toUpperCase()); setError(''); }}
                    placeholder="Koda razreda (6 znakov) ..."
                    maxLength={6}
                    className={`${inputCls} flex-1 min-w-[180px] tracking-widest uppercase`}
                  />
                  <button onClick={handleJoin} disabled={busy} className={`${btnCls} text-y2k-lime hover:text-y2k-yellow`}>
                    → PRIDRUŽI SE
                  </button>
                </div>
              )}
            </section>

            {/* ---------- Učitelj ---------- */}
            <section className="bevel-box p-4 space-y-3">
              <h3 className="font-pixel text-xs text-y2k-purple">👩‍🏫 RAZREDI, KI JIH VODIM</h3>

              <div className="flex gap-2 flex-wrap">
                <input
                  value={newName}
                  onChange={e => { setNewName(e.target.value); setError(''); }}
                  placeholder="Ime novega razreda (npr. 3.B angleščina) ..."
                  className={`${inputCls} flex-1 min-w-[180px]`}
                />
                <button onClick={handleCreate} disabled={busy} className={`${btnCls} text-y2k-cyan hover:text-y2k-yellow`}>
                  + USTVARI RAZRED
                </button>
              </div>

              {teacherClasses.length > 0 && (
                <div className="flex gap-2 flex-wrap">
                  {teacherClasses.map(c => (
                    <button
                      key={c.id}
                      onClick={() => setSelected(c)}
                      className={`${btnCls} ${selected?.id === c.id ? 'text-y2k-yellow' : 'text-muted-foreground hover:text-y2k-cyan'}`}
                    >
                      {c.name}
                    </button>
                  ))}
                </div>
              )}

              {selected && (
                <div className="space-y-3">
                  <p className="text-y2k-cyan">
                    Koda za pridružitev:{' '}
                    <span className="font-pixel text-sm text-y2k-yellow tracking-widest select-all">{selected.code}</span>
                  </p>

                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="text-y2k-cyan">
                      🏆 Lestvica razreda: {selected.leaderboardEnabled ? 'vklopljena' : 'izklopljena'}
                    </span>
                    <button
                      onClick={handleToggleLeaderboard}
                      disabled={busy}
                      className={`${btnCls} ${selected.leaderboardEnabled ? 'text-y2k-pink' : 'text-y2k-lime'} hover:text-y2k-yellow`}
                    >
                      {selected.leaderboardEnabled ? 'IZKLOPI' : 'VKLOPI'}
                    </button>
                  </div>
                  {selected.leaderboardEnabled && <LeaderboardTable classId={selected.id} />}

                  <WeeklyChallengeEditor
                    cls={selected}
                    students={progress}
                    onChange={updated => {
                      setSelected(updated);
                      setTeacherClasses(prev => prev.map(c => (c.id === updated.id ? updated : c)));
                    }}
                  />

                  {progress === null ? (
                    <p className="font-semibold text-sm text-muted-foreground">NALAGANJE NAPREDKA ...</p>
                  ) : progress.length === 0 ? (
                    <p className="text-muted-foreground">
                      V razredu še ni dijakov. Deli kodo, da se pridružijo.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="text-y2k-lime text-left">
                            <th className="py-1 pr-3">Dijak</th>
                            <th className="py-1 pr-3">Vaje</th>
                            <th className="py-1 pr-3">Povprečje</th>
                            <th className="py-1 pr-3">Najboljše</th>
                            <th className="py-1 pr-3">XP</th>
                            <th className="py-1 pr-3">Niz</th>
                            <th className="py-1">Zadnja aktivnost</th>
                          </tr>
                        </thead>
                        <tbody>
                          {progress.map(s => (
                            <tr key={s.uid} className="border-t border-border text-y2k-cyan">
                              <td className="py-1 pr-3 text-y2k-yellow">{s.nickname}</td>
                              <td className="py-1 pr-3">{s.attempts}</td>
                              <td className="py-1 pr-3">{s.avgScore !== null ? `${s.avgScore} %` : '–'}</td>
                              <td className="py-1 pr-3">{s.bestScore !== null ? `${s.bestScore} %` : '–'}</td>
                              <td className="py-1 pr-3">{s.xp}</td>
                              <td className="py-1 pr-3">{s.streak}</td>
                              <td className="py-1">{formatDate(s.lastActivity)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </section>
          </>
        )}
      </main>
      <Y2KFooter />
    </div>
  );
};

export default Classroom;
