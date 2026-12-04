import { Link } from 'react-router-dom';
import { Song } from '@/data/songs';
import { isLevelEstimated, songLevel } from '@/lib/recommend';

interface SongCardProps {
  song: Song;
  onSelect?: (song: Song) => void;
}

const SongCard = ({ song, onSelect }: SongCardProps) => {
  const handleClick = () => {
    // Save to recent searches
    const recent = JSON.parse(localStorage.getItem('recent-songs') || '[]') as string[];
    const updated = [song.id, ...recent.filter((id: string) => id !== song.id)].slice(0, 10);
    localStorage.setItem('recent-songs', JSON.stringify(updated));
    // Save language preference
    const langs = JSON.parse(localStorage.getItem('lang-history') || '[]') as string[];
    const updatedLangs = [song.language, ...langs.filter((l: string) => l !== song.language)].slice(0, 5);
    localStorage.setItem('lang-history', JSON.stringify(updatedLangs));
    onSelect?.(song);
  };

  return (
    <div className="bevel-box p-4 sm:p-5 hover:border-y2k-purple transition-all group" onClick={handleClick}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-lg">{song.languageFlag}</span>
            <h3 className="font-pixel text-base sm:text-lg text-foreground truncate group-hover:text-y2k-purple transition-colors">
              {song.title}
            </h3>
          </div>
          <p className="text-sm font-retro text-muted-foreground">{song.artist}</p>
          <div className="flex items-center gap-3 mt-3 text-xs font-retro">
            <span
              className="rounded-full border-2 border-y2k-purple px-2 py-0.5 font-semibold text-y2k-purple"
              title={isLevelEstimated(song) ? 'Raven je ocenjena iz težavnosti pesmi' : 'Raven CEFR'}
            >
              {isLevelEstimated(song) ? '≈ ' : ''}{songLevel(song)}
            </span>
            <span className="rounded-full bg-muted px-2 py-1 text-muted-foreground">{song.genre}</span>
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <Link
            to={`/sing/${song.id}`}
            className="bevel-box px-3 py-2 text-xs font-pixel text-y2k-lime hover:text-y2k-purple no-underline text-center transition-colors"
            onClick={(e) => { e.stopPropagation(); handleClick(); }}
          >
            🎤 Zapoj
          </Link>
          <Link
            to={`/gaps/${song.id}`}
            className="bevel-box px-3 py-2 text-xs font-pixel text-y2k-cyan hover:text-y2k-purple no-underline text-center transition-colors"
            onClick={(e) => { e.stopPropagation(); handleClick(); }}
          >
            ✏️ Vrzeli
          </Link>
        </div>
      </div>
    </div>
  );
};

export default SongCard;
