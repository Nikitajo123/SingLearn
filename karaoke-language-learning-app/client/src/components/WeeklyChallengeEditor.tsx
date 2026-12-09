import { useEffect, useState } from 'react';
import { CheckCircle2, Circle } from 'lucide-react';
import { useSongs } from '@/context/SongsContext';
import {
  CHALLENGE_SCORES,
  getChallengeResults,
  isChallengeActive,
  newChallenge,
  setWeeklyChallenge,
  type ChallengeProgress,
} from '@/lib/challenge';
import type { ClassWithId, StudentProgress } from '@/lib/classes';

interface Props {
  cls: ClassWithId;
  students: StudentProgress[] | null;
  onChange: (cls: ClassWithId) => void;
}

/** Učitelj nastavi tedenski izziv razreda in vidi, kdo ga je že opravil. */
const WeeklyChallengeEditor = ({ cls, students, onChange }: Props) => {
  const { songs } = useSongs();
  const active = isChallengeActive(cls.weeklyChallenge, new Date()) ? cls.weeklyChallenge : null;

  const [songId, setSongId] = useState(active?.songId ?? '');
  const [minScore, setMinScore] = useState<number>(active?.minScore ?? 80);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState<Map<string, ChallengeProgress> | null>(null);

  useEffect(() => {
    setSongId(active?.songId ?? '');
    setMinScore(active?.minScore ?? 80);
    setResults(null);
    if (!active) return;
    getChallengeResults(cls.id, active)
      .then(setResults)
      .catch(err => { console.error(err); setError('Rezultatov izziva ni bilo mogoče naložiti.'); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cls.id, active?.songId, active?.minScore, active?.weekStart]);

  const save = async (remove = false) => {
    setError('');
    if (!remove && !songId) return setError('Izberi pesem.');
    setSaving(true);
    try {
      const challenge = remove ? null : newChallenge(songId, minScore, new Date());
      await setWeeklyChallenge(cls.id, challenge);
      onChange({ ...cls, weeklyChallenge: challenge });
    } catch (err) {
      console.error(err);
      setError('Izziva ni bilo mogoče shraniti.');
    } finally {
      setSaving(false);
    }
  };

  const activeSong = active ? songs.find(s => s.id === active.songId) : undefined;
  const doneCount = students?.filter(s => results?.get(s.uid)?.done).length ?? 0;

  return (
    <div className="rounded-2xl border-2 border-border p-4 space-y-3">
      <h4 className="font-semibold text-foreground">Tedenski izziv</h4>

      {active ? (
        <p className="text-sm text-foreground">
          Ta teden: <strong>{activeSong ? `${activeSong.languageFlag} ${activeSong.title}` : active.songId}</strong>, vsaj {active.minScore} %.
          {students && results && (
            <span className="text-muted-foreground"> Opravilo: {doneCount} / {students.length} dijakov.</span>
          )}
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">
          Za ta teden izziv še ni nastavljen. Izziv velja do nedelje, nato ga nastaviš znova.
        </p>
      )}

      <div className="flex flex-wrap gap-2 items-end">
        <label className="flex flex-col gap-1 text-sm flex-1 min-w-[200px]">
          Pesem
          <select
            value={songId}
            onChange={e => setSongId(e.target.value)}
            className="min-h-11 rounded-xl border-2 border-border bg-background px-3 text-foreground"
          >
            <option value="">Izberi pesem ...</option>
            {songs.map(s => (
              <option key={s.id} value={s.id}>
                {s.languageFlag} {s.title} – {s.artist}{s.level ? ` (${s.level})` : ''}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Cilj
          <select
            value={minScore}
            onChange={e => setMinScore(Number(e.target.value))}
            className="min-h-11 rounded-xl border-2 border-border bg-background px-3 text-foreground"
          >
            {CHALLENGE_SCORES.map(v => <option key={v} value={v}>vsaj {v} %</option>)}
          </select>
        </label>
        <button
          type="button"
          onClick={() => save()}
          disabled={saving}
          className="min-h-11 px-4 rounded-2xl bg-y2k-purple text-background font-semibold disabled:opacity-50"
        >
          {active ? 'Posodobi izziv' : 'Nastavi za ta teden'}
        </button>
        {active && (
          <button
            type="button"
            onClick={() => save(true)}
            disabled={saving}
            className="min-h-11 px-4 rounded-2xl border-2 border-border text-foreground font-semibold disabled:opacity-50"
          >
            Odstrani
          </button>
        )}
      </div>
      {error && <p className="text-sm text-destructive" role="alert">{error}</p>}

      {active && students && students.length > 0 && results && (
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-sm">
          {students.map(s => {
            const r = results.get(s.uid);
            return (
              <li key={s.uid} className="flex items-center gap-2">
                {r?.done ? (
                  <CheckCircle2 className="h-4 w-4 text-y2k-lime shrink-0" aria-label="opravil/a" />
                ) : (
                  <Circle className="h-4 w-4 text-muted-foreground shrink-0" aria-label="še ni opravil/a" />
                )}
                <span className="text-foreground">{s.nickname}</span>
                <span className="text-muted-foreground">
                  {r?.best != null ? `${r.best} % (${r.tries}×)` : '–'}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export default WeeklyChallengeEditor;
