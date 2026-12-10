import { useState, useMemo, useRef, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useSongs } from '@/context/SongsContext';
import { useAudioUrl } from '@/hooks/use-audio-url';
import { useAuth } from '@/context/AuthContext';
import Y2KHeader from '@/components/Y2KHeader';
import Y2KFooter from '@/components/Y2KFooter';
import { checkAnswer, checkAnswerDetailed, isAccepted, normalizeWord, type AnswerFeedback } from '@/lib/scoring';

/** Namig pod vrzeljo pri "skoraj pravilno": pri tipkarski napaki podčrta črko, kjer je napaka. */
function AlmostHint({ feedback }: { feedback: AnswerFeedback }) {
  const letters = [...feedback.expected];
  if (feedback.reason === 'accent') {
    return <span className="text-sm font-semibold text-y2k-yellow mt-0.5">naglas: {feedback.expected}</span>;
  }
  const i = feedback.errorIndex ?? letters.length;
  return (
      <span className="text-sm font-semibold text-y2k-yellow mt-0.5">
        tipkarska napaka: {letters.slice(0, i).join('')}
        {i < letters.length && <u className="text-y2k-pink">{letters[i]}</u>}
        {letters.slice(i + 1).join('')}
        {i >= letters.length && <span className="text-y2k-pink"> (odvečna črka)</span>}
      </span>
  );
}
import { addWrongWords, type WrongWord } from '@/lib/vocab';
import { pickGaps, DIFFICULTY_LABELS, DIFFICULTY_HINTS, type GapDifficulty } from '@/lib/gaps';

const newSeed = () => Math.floor(Math.random() * 1e9);

const GapMode = () => {
  const { songId } = useParams();
  const { songs } = useSongs();
  const song = songs.find(s => s.id === songId);
  const { url: audioUrl, error: audioError } = useAudioUrl(songId);
  const { user, addToHistory, toggleFavorite } = useAuth();
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [difficulty, setDifficulty] = useState<GapDifficulty>('easy');
  const [seed, setSeed] = useState(newSeed);   // novo seme = nove vrzeli ob ponovnem poskusu
  const startedAt = useRef(Date.now());
  const audioRef = useRef<HTMLAudioElement>(null);
  const lineRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const handleTimeUpdate = () => setCurrentTime(audio.currentTime);
    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);
    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('play', handlePlay);
    audio.addEventListener('pause', handlePause);
    return () => {
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('pause', handlePause);
    };
  }, []);

  const gapData = useMemo(() => {
    if (!song) return [];
    return song.lyrics.map((line, lineIdx) => {
      const words = line.text.split(/\s+/).filter(Boolean);
      const gapIndices = pickGaps(words, difficulty, song.language, seed + lineIdx * 7919);
      return { lineIdx, time: line.time, text: line.text, translation: line.translation, words, gapIndices };
    });
  }, [song, difficulty, seed]);

  const allGapKeys = useMemo(() => {
    return gapData.flatMap(line =>
        line.gapIndices.map(gi => `${line.lineIdx}-${gi}`)
    );
  }, [gapData]);

  const handleKeyDown = (e: React.KeyboardEvent, key: string) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const currentIdx = allGapKeys.indexOf(key);
      const nextKey = allGapKeys[currentIdx + 1];
      if (nextKey && inputRefs.current[nextKey]) {
        inputRefs.current[nextKey]?.focus();
      } else {
        // Last gap — submit
        handleSubmit();
      }
    }
  };

  const activeLineIdx = useMemo(() => {
    if (!song) return -1;
    let active = -1;
    for (let i = 0; i < song.lyrics.length; i++) {
      if (currentTime >= song.lyrics[i].time) active = i;
      else break;
    }
    return active;
  }, [currentTime, song]);

  useEffect(() => {
    if (activeLineIdx >= 0 && lineRefs.current[activeLineIdx]) {
      lineRefs.current[activeLineIdx]?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }
  }, [activeLineIdx]);

  const activeWordIdx = useMemo(() => {
    if (!song || activeLineIdx < 0) return -1;
    const line = gapData[activeLineIdx];
    const nextLineTime = song.lyrics[activeLineIdx + 1]?.time ?? (song.lyrics[activeLineIdx].time + 10);
    const lineDuration = nextLineTime - song.lyrics[activeLineIdx].time;
    const timeIntoLine = currentTime - song.lyrics[activeLineIdx].time;
    const wordIndex = Math.floor((timeIntoLine / lineDuration) * line.words.length);
    return Math.min(wordIndex, line.words.length - 1);
  }, [currentTime, activeLineIdx, gapData, song]);

  const handleChange = (key: string, value: string) => {
    setAnswers(prev => ({ ...prev, [key]: value }));
  };

  // Count gaps before handleSubmit so it's available inside it
  let totalGaps = 0;
  let correctGaps = 0;
  const wrongWords: string[] = [];
  const wrongItems: WrongWord[] = [];
  gapData.forEach(line => {
    line.gapIndices.forEach(gi => {
      totalGaps++;
      const key = `${line.lineIdx}-${gi}`;
      if (isAccepted(checkAnswer(answers[key] || '', line.words[gi]))) correctGaps++;
      else {
        wrongWords.push(normalizeWord(line.words[gi]));
        wrongItems.push({ word: line.words[gi], context: line.text, translation: line.translation ?? null });
      }
    });
  });

  const handleSubmit = () => {
    setSubmitted(true);
    if (user && song) {
      addToHistory(song.id, correctGaps, totalGaps, {
        mode: 'gap',
        difficulty,
        wrongWords: [...new Set(wrongWords)],   // napačne besede gredo kasneje v Besedni zaklad
        durationSec: Math.round((Date.now() - startedAt.current) / 1000),
      });
      // napačne besede gredo v osebni slovarček (način Besedni zaklad)
      addWrongWords(user.uid, song.id, wrongItems)
        .catch(err => console.error('Napaka pri shranjevanju v slovarček', err));
    }
  };

  const handleReset = () => {
    setAnswers({});
    setSubmitted(false);
    setSeed(newSeed());
    startedAt.current = Date.now();
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setCurrentTime(0);
    }
  };

  // Start playback at the first missing word.
  const handleStart = async () => {
    const audio = audioRef.current;
    if (!audio || !gapData.length) return;

    const firstGapKey = allGapKeys[0];
    if (!firstGapKey) return;

    const firstGapLineIdx = Number(firstGapKey.split('-')[0]);
    const firstGapLine = gapData[firstGapLineIdx];
    if (!firstGapLine) return;

    if (submitted) {
      setSubmitted(false);
    }

    audio.currentTime = firstGapLine.time;
    setCurrentTime(firstGapLine.time);

    lineRefs.current[firstGapLineIdx]?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });

    try {
      await audio.play();
    } catch (error) {
      console.error('Predvajanja ni bilo mogoče začeti:', error);
    }
  };

  // Stop playback and return the audio to the beginning.
  const handleStop = () => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    audio.currentTime = 0;
    setCurrentTime(0);
  };

  const isFavorite = user?.favorites.includes(song?.id ?? '') ?? false;

  if (!song) {
    return (
        <div className="min-h-screen flex flex-col">
          <Y2KHeader />
          <main className="flex-1 flex items-center justify-center">
            <div className="bevel-box p-8 text-center">
              <p className="font-pixel text-sm text-y2k-pink">Pesmi ni bilo mogoče najti</p>
              <Link to="/" className="text-y2k-cyan mt-4 block">← Nazaj na začetek</Link>
            </div>
          </main>
          <Y2KFooter />
        </div>
    );
  }

  return (
      <div className="min-h-screen flex flex-col">
        <Y2KHeader />
        <main className="flex-1 max-w-3xl mx-auto w-full px-4 py-6">

          {/* Song info */}
          <div className="bevel-box p-4 mb-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h2 className="font-pixel text-sm text-y2k-yellow">
                  {song.languageFlag} {song.title}
                </h2>
                <p className="text-y2k-pink">{song.artist}</p>
              </div>
              <div className="flex items-center gap-2">
                {/* Favorite button — only shown when logged in */}
                {user && (
                    <button
                        onClick={() => toggleFavorite(song.id)}
                        className="bevel-box px-2 py-1 font-semibold text-sm transition-colors hover:text-y2k-yellow"
                        style={{ color: isFavorite ? 'hsl(var(--y2k-yellow))' : 'hsl(var(--muted-foreground))' }}
                        title={isFavorite ? 'Odstrani iz priljubljenih' : 'Dodaj med priljubljene'}
                    >
                      {isFavorite ? '⭐ SHRANJENO' : '☆ SHRANI'}
                    </button>
                )}
                <Link to="/" className="bevel-box px-3 py-1 text-sm font-semibold text-y2k-cyan no-underline">
                  ← NAZAJ
                </Link>
              </div>
            </div>
          </div>

          {audioError && (
            <p className="text-sm text-muted-foreground mb-4" role="status">
              {audioError} Vaja deluje tudi brez zvoka.
            </p>
          )}
          {/* Audio player (sticky) */}
          <div className="sticky top-2 z-30 bevel-box p-3 mb-4 flex items-center gap-3 flex-wrap bg-background/95 backdrop-blur-sm shadow-[0_4px_12px_rgba(0,0,0,0.25)]">
            <span className="font-semibold text-sm text-y2k-yellow">🎵 PREDVAJANJE:</span>
            <audio ref={audioRef} controls className="flex-1 h-8 min-w-[160px]" src={audioUrl}>
              Tvoj brskalnik ne podpira predvajanja zvoka.
            </audio>
            <button
                onClick={handleStart}
                disabled={submitted}
                className="bevel-box px-3 py-2 font-semibold text-sm text-y2k-lime hover:text-y2k-yellow disabled:opacity-50 transition-colors"
            >
              ▶ START
            </button>
            <button
                onClick={handleStop}
                className="bevel-box px-3 py-2 font-semibold text-sm text-y2k-pink hover:text-y2k-yellow transition-colors"
            >
              ■ STOP
            </button>
            {isPlaying && (
                <span className="font-semibold text-sm text-y2k-lime blink">▶ PREDVAJA SE</span>
            )}
          </div>

          {/* Mode banner */}
          <div className="y2k-gradient p-1 mb-4">
            <div className="bg-background p-2 text-center">
              <span className="font-semibold text-sm text-y2k-yellow">✏️ DOPOLNI MANJKAJOČE BESEDE ✏️</span>
            </div>
          </div>

          {/* Instructions */}
          <div className="bevel-box p-3 mb-4 text-center">
            <p className="text-y2k-cyan">
              Dopolni manjkajoče besede! Pri tem si pomagaj s prevodom 💡
            </p>
          </div>

          {/* Težavnostna stopnja */}
          <div className="bevel-box p-3 mb-4 flex items-center justify-center gap-2 flex-wrap">
            <span className="font-semibold text-sm text-y2k-yellow">TEŽAVNOST:</span>
            {(Object.keys(DIFFICULTY_LABELS) as GapDifficulty[]).map(level => (
                <button
                    key={level}
                    onClick={() => { setDifficulty(level); handleReset(); }}
                    title={DIFFICULTY_HINTS[level]}
                    aria-pressed={difficulty === level}
                    className={`bevel-box px-3 py-1 font-semibold text-sm transition-colors ${
                        difficulty === level ? 'text-y2k-yellow border-y2k-yellow' : 'text-muted-foreground hover:text-y2k-cyan'
                    }`}
                >
                  {DIFFICULTY_LABELS[level]}
                </button>
            ))}
            <span className="text-sm text-muted-foreground">{DIFFICULTY_HINTS[difficulty]}</span>
          </div>

          {/* Lyrics with gaps */}
          <div className="bevel-box p-4 mb-4 space-y-4">
            {gapData.map((line) => {
              const isActiveLine = line.lineIdx === activeLineIdx;
              return (
                  <div
                      key={line.lineIdx}
                      ref={(el) => (lineRefs.current[line.lineIdx] = el)}
                      className={`bevel-box-inset scroll-mt-24 p-3 transition-all duration-300 ${
                          isActiveLine ? 'border-y2k-yellow shadow-[0_0_8px_2px_rgba(255,220,0,0.3)]' : ''
                      }`}
                  >
                    <div className="flex flex-wrap items-center gap-1 text-lg">
                      {line.words.map((word, wi) => {
                        const key = `${line.lineIdx}-${wi}`;
                        const isPastWord = isActiveLine && wi <= activeWordIdx;

                        if (line.gapIndices.includes(wi)) {
                          const answer = answers[key] || '';
                          const feedback = checkAnswerDetailed(answer, word);
                          const check = feedback.result;
                          const isCorrect = submitted && check === 'correct';
                          const isAlmost = submitted && check === 'almost';
                          const isWrong = submitted && check === 'wrong';

                          return (
                              <span key={wi} className="inline-flex flex-col items-center">
                          <input
                              ref={(el) => (inputRefs.current[key] = el)}
                              onKeyDown={(e) => handleKeyDown(e, key)}
                              type="text"
                              aria-label={`Manjkajoča beseda ${wi + 1} v vrstici ${line.lineIdx + 1}`}
                              value={answer}
                              onChange={(e) => handleChange(key, e.target.value)}
                              disabled={submitted}
                              className={`w-24 px-1 py-0.5 text-center text-lg bevel-box-inset 
                              ${isCorrect ? 'text-y2k-lime border-y2k-lime' : ''}
                              ${isAlmost ? 'text-y2k-yellow border-y2k-yellow' : ''}
                              ${isWrong ? 'text-y2k-pink border-y2k-pink' : ''}
                              ${!submitted && isPastWord ? 'text-y2k-yellow border-y2k-yellow' : ''}
                              ${!submitted && !isPastWord ? 'text-y2k-cyan' : ''}
                              bg-background focus:outline-none transition-colors duration-200`}
                              placeholder="___"
                          />
                                {isWrong && (
                                    <span className="text-sm font-semibold text-y2k-lime mt-0.5">{word}</span>
                                )}
                                {isAlmost && <AlmostHint feedback={feedback} />}
                        </span>
                          );
                        }

                        return (
                            <span
                                key={wi}
                                className={`transition-colors duration-200 ${
                                    isActiveLine && wi === activeWordIdx
                                        ? 'text-y2k-yellow font-bold scale-110 inline-block'
                                        : isActiveLine && wi < activeWordIdx
                                            ? 'text-y2k-lime'
                                            : 'text-foreground'
                                }`}
                            >
                        {word}
                      </span>
                        );
                      })}
                    </div>
                    {line.translation && (
                      <p className="text-sm text-muted-foreground mt-1">
                        💡 {line.translation}
                      </p>
                    )}
                  </div>
              );
            })}
          </div>

          {/* Actions */}
          <div className="bevel-box p-4 flex items-center justify-center gap-4">
            {!submitted ? (
                <button onClick={handleSubmit} className="bevel-box px-6 py-2 font-semibold text-sm text-y2k-lime hover:text-y2k-yellow transition-colors">
                  ✓ PREVERI ODGOVORE
                </button>
            ) : (
                <button onClick={handleReset} className="bevel-box px-6 py-2 font-semibold text-sm text-y2k-cyan hover:text-y2k-yellow transition-colors">
                  ↻ POSKUSI ZNOVA
                </button>
            )}
          </div>

          {/* Score */}
          {submitted && (
              <div aria-live="polite" aria-atomic="true" className="bevel-box p-4 mt-4 text-center">
                <h3 className="font-pixel text-sm text-y2k-yellow mb-2">
                  {correctGaps === totalGaps ? '🌟 POPOLNO! 🌟' : correctGaps >= totalGaps * 0.7 ? '👍 ODLIČNO TI GRE!' : '💪 POSKUSI ŠE ENKRAT!'}
                </h3>
                <p className="font-pixel text-2xl text-y2k-cyan">
                  {correctGaps}/{totalGaps}
                </p>
                <p className="text-muted-foreground mt-1">pravilnih besed</p>
              </div>
          )}
        </main>
        <Y2KFooter />
      </div>
  );
};

export default GapMode;