import { Link } from 'react-router-dom';
import { CheckCircle2, Target } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useSongs } from '@/context/SongsContext';
import { challengeProgress } from '@/lib/challenge';
import type { WeeklyChallenge } from '@/lib/model';

/** Tedenski izziv razreda za dijaka (domača stran in stran Razred). */
const WeeklyChallengeCard = ({ challenge, className }: { challenge: WeeklyChallenge; className: string }) => {
  const { user } = useAuth();
  const { songs } = useSongs();
  if (!user) return null;

  const song = songs.find(s => s.id === challenge.songId);
  const { tries, best, done } = challengeProgress(challenge, user.attempts);

  return (
    <section
      aria-labelledby="challenge-heading"
      className={`bevel-box p-4 flex flex-wrap items-center gap-4 ${done ? 'border-y2k-lime' : ''}`}
    >
      {done ? (
        <CheckCircle2 className="h-8 w-8 shrink-0 text-y2k-lime" aria-hidden />
      ) : (
        <Target className="h-8 w-8 shrink-0 text-y2k-orange" aria-hidden />
      )}
      <div className="flex-1 min-w-[200px]">
        <p className="text-sm text-muted-foreground">Izziv razreda {className} · ta teden</p>
        <h2 id="challenge-heading" className="font-semibold text-foreground">
          {song ? `${song.languageFlag} ${song.title}` : 'Pesem ni več na voljo'}
          <span className="text-muted-foreground font-normal"> · doseži vsaj {challenge.minScore} %</span>
        </h2>
        <p className="text-sm text-muted-foreground">
          {done
            ? `Opravljeno! Najboljši rezultat: ${best} %.`
            : tries > 0
              ? `Poskusov: ${tries} · najboljši rezultat ${best} %. Še malo!`
              : 'Še nisi poskusil/a.'}
        </p>
      </div>
      {song && (
        <Link
          to={`/gaps/${song.id}`}
          className={`shrink-0 flex items-center min-h-11 px-4 rounded-2xl font-semibold no-underline ${
            done ? 'border-2 border-y2k-lime text-y2k-lime' : 'bg-y2k-orange text-background'
          }`}
        >
          {done ? 'Izboljšaj rezultat' : 'Sprejmi izziv'}
        </Link>
      )}
    </section>
  );
};

export default WeeklyChallengeCard;
