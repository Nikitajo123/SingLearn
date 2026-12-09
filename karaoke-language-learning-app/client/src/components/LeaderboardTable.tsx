import { useEffect, useState } from 'react';
import { getLeaderboard, type LeaderboardRow } from '@/lib/leaderboard';

interface Props {
  classId: string;
  highlightUid?: string;
  refreshKey?: number;
}

const MEDALS = ['🥇', '🥈', '🥉'];

const LeaderboardTable = ({ classId, highlightUid, refreshKey = 0 }: Props) => {
  const [rows, setRows] = useState<LeaderboardRow[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    setRows(null);
    setError(false);
    getLeaderboard(classId)
      .then(setRows)
      .catch(err => { console.error(err); setError(true); });
  }, [classId, refreshKey]);

  if (error) return <p className="font-pixel text-[8px] text-y2k-pink">Lestvice ni bilo mogoče naložiti.</p>;
  if (!rows) return <p className="font-pixel text-[9px] text-muted-foreground">NALAGANJE LESTVICE ...</p>;
  if (rows.length === 0) {
    return <p className="font-retro text-muted-foreground">Na lestvici še ni nikogar. Dijaki se vpišejo sami.</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full font-retro text-sm">
        <thead>
          <tr className="text-y2k-lime text-left">
            <th className="py-1 pr-3">#</th>
            <th className="py-1 pr-3">Vzdevek</th>
            <th className="py-1 pr-3">XP</th>
            <th className="py-1 pr-3">Niz</th>
            <th className="py-1 pr-3">Vaje</th>
            <th className="py-1">Povprečje</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr
              key={r.uid}
              className={`border-t border-border ${r.uid === highlightUid ? 'text-y2k-yellow' : 'text-y2k-cyan'}`}
            >
              <td className="py-1 pr-3">{MEDALS[i] ?? i + 1}</td>
              <td className="py-1 pr-3">{r.nickname}{r.uid === highlightUid ? ' (ti)' : ''}</td>
              <td className="py-1 pr-3">{r.xp}</td>
              <td className="py-1 pr-3">{r.streak} 🔥</td>
              <td className="py-1 pr-3">{r.attempts}</td>
              <td className="py-1">{r.avgScore !== null ? `${r.avgScore} %` : '–'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default LeaderboardTable;
