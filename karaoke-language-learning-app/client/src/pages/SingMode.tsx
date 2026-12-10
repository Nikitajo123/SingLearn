import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useSongs } from '@/context/SongsContext';
import { useAudioUrl } from '@/hooks/use-audio-url';
import Y2KHeader from '@/components/Y2KHeader';
import Y2KFooter from '@/components/Y2KFooter';
import { useAuth } from '@/context/AuthContext';
import { speechLang, scoreLine, lineAt, summarizeSinging, PLAYBACK_SPEEDS, LINE_PASS_SCORE } from '@/lib/sing';

// Minimalni tipi za Web Speech API (ni v privzetih lib.dom tipih)
interface SpeechResultEvent {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}
interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: SpeechResultEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

const SingMode = () => {
  const { songId } = useParams();
  const { songs } = useSongs();
  const song = songs.find(s => s.id === songId);
  const { url: audioUrl, error: audioError } = useAudioUrl(songId);
  const [currentLine, setCurrentLine] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [scores, setScores] = useState<Record<number, number>>({});
  const [missed, setMissed] = useState<Record<number, string[]>>({});
  const [speed, setSpeed] = useState<number>(1);
  const { user, addToHistory } = useAuth();
  // kopije stanja v ref-ih, da jih handleStop prebere tudi iz časovnika
  const scoresRef = useRef<Record<number, number>>({});
  const missedRef = useRef<Record<number, string[]>>({});
  const savedRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimeRef = useRef<number>(0);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const isPlayingRef = useRef(false);
  const prevLineRef = useRef(0);
  const audioRef = useRef<HTMLAudioElement>(null);
  const lyricsContainerRef = useRef<HTMLDivElement>(null);
  const activeLineRef = useRef<HTMLDivElement>(null);

  // Speech recognition in continuous mode keeps ALL results of the session.
  // We remember the full text and how much of it belongs to earlier lines,
  // so the transcript box only shows what was sung on the current line.
  const fullTranscriptRef = useRef('');
  const consumedLengthRef = useRef(0);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    setIsListening(false);
  }, []);

  const startListening = useCallback(() => {
    const w = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) return;

    if (recognitionRef.current) return;
    const recognition = new SR();
    recognition.continuous = true;
    recognition.interimResults = true;

    // A new recognition session starts with an empty results list.
    fullTranscriptRef.current = '';
    consumedLengthRef.current = 0;

    // jezik prepoznavanja govora = jezik pesmi (es-ES, sl-SI …), privzeto en-US
    recognition.lang = speechLang(song?.language);
    recognition.onresult = (event: SpeechResultEvent) => {
      let full = '';
      for (let i = 0; i < event.results.length; i++) {
        full += event.results[i][0].transcript;
      }
      fullTranscriptRef.current = full;

      // Show only the part sung since the current line started.
      const lineText = full.slice(consumedLengthRef.current).trim();
      setTranscript(lineText);
    };

    recognition.onerror = (e: { error: string }) => {

      if (e.error === "not-allowed") {
        stopListening();
      }

      if (e.error === "network") {
        recognitionRef.current = null;

        if (isPlayingRef.current) {
          setTimeout(() => {
            startListening();
          }, 1000);
        }
      }
    };
    recognition.onend = () => {

      recognitionRef.current = null;

      if (isPlayingRef.current) {
        setTimeout(() => {
          startListening();
        }, 500);
      } else {
        setIsListening(false);
      }
    };
    recognition.start();
    recognitionRef.current = recognition;
    setIsListening(true);
  }, [song?.language, stopListening]);

  const handlePlay = async () => {
    if (!song) {
      return;
    }

    // Sing mode needs at least one timed lyric line.
    if (!song.lyrics || song.lyrics.length === 0) {
      console.warn("Cannot start singing: this song has no timed lyrics yet.");
      return;
    }


    // reset audio to beginning
    if (audioRef.current) {
      audioRef.current.currentTime = 0;

      try {
        await audioRef.current.play();
      } catch {
        // brskalnik je blokiral samodejno predvajanje; govor se vseeno ocenjuje
      }
    }

    setIsPlaying(true);
    isPlayingRef.current = true;
    setCurrentLine(0);
    prevLineRef.current = 0;
    lyricsContainerRef.current?.scrollTo({ top: 0, behavior: 'auto' });
    setTranscript('');
    setScores({});
    setMissed({});
    scoresRef.current = {};
    missedRef.current = {};
    savedRef.current = false;
    fullTranscriptRef.current = '';
    consumedLengthRef.current = 0;
    startTimeRef.current = Date.now();

    startListening();

    const times = song.lyrics.map(l => l.time);
    timerRef.current = setInterval(() => {
      // čas vzamemo iz predvajalnika, zato besedilo sledi tudi pri počasnejšem predvajanju in ponavljanju vrstice
      const audio = audioRef.current;
      const elapsed = audio && audio.readyState > 0
          ? audio.currentTime
          : ((Date.now() - startTimeRef.current) / 1000) * audioSpeed();

      const lineIndex = lineAt(times, elapsed);
      if (lineIndex >= 0) setCurrentLine(lineIndex);

      if (elapsed > song.lyrics[song.lyrics.length - 1].time + 8) {
        handleStop();
      }
    }, 200);
  };

  const audioSpeed = () => audioRef.current?.playbackRate || 1;

  /** Oceni vrstico in si zapomni manjkajoče besede. */
  const recordLine = useCallback((lineIdx: number, spoken: string) => {
    if (!song || !spoken) return;
    const line = song.lyrics[lineIdx];
    if (!line) return;
    const result = scoreLine(line.text, spoken);
    scoresRef.current = { ...scoresRef.current, [lineIdx]: result.score };
    missedRef.current = { ...missedRef.current, [lineIdx]: result.missed };
    setScores(scoresRef.current);
    setMissed(missedRef.current);
  }, [song]);

  const handleStop = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);

    // oceni še zadnjo vrstico in shrani rezultat (ExerciseResult, mode 'sing')
    if (isPlayingRef.current && song) {
      const lastText = fullTranscriptRef.current.slice(consumedLengthRef.current).trim();
      recordLine(prevLineRef.current, lastText);
      const { correct, total } = summarizeSinging(scoresRef.current);
      if (user && total > 0 && !savedRef.current) {
        savedRef.current = true;
        addToHistory(song.id, correct, total, {
          mode: 'sing',
          wrongWords: [...new Set(Object.values(missedRef.current).flat())],
          durationSec: Math.round((Date.now() - startTimeRef.current) / 1000),
        });
      }
    }

    // stop audio
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }

    setIsPlaying(false);
    isPlayingRef.current = false;

    stopListening();
  }, [stopListening, song, user, addToHistory, recordLine]);

  /** Skoči na začetek vrstice (ponovi vrstico ali se vrni na prejšnjo). */
  const seekToLine = (lineIdx: number) => {
    if (!song || !isPlaying) return;
    const i = Math.max(0, Math.min(lineIdx, song.lyrics.length - 1));
    const t = Math.max(0, song.lyrics[i].time - 0.3);
    if (audioRef.current) audioRef.current.currentTime = t;
    startTimeRef.current = Date.now() - (t * 1000) / audioSpeed();
    // ta vrstica se oceni na novo, staro besedilo govora ne šteje več
    consumedLengthRef.current = fullTranscriptRef.current.length;
    setTranscript('');
    prevLineRef.current = i;
    setCurrentLine(i);
  };

  // hitrost predvajanja (1× ali 0,75×)
  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = speed;
  }, [speed, audioUrl]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      stopListening();
    };
  }, [stopListening]);

  // Keep the active lyric centred INSIDE the lyrics box only.
  // (scrollIntoView would also scroll the whole page, so we scroll the
  // container manually instead.)
  useEffect(() => {
    if (!isPlaying) return;

    const container = lyricsContainerRef.current;
    const activeLine = activeLineRef.current;
    if (!container || !activeLine) return;

    // offsetTop is relative to the container because it is `relative`.
    const target =
        activeLine.offsetTop -
        container.clientHeight / 2 +
        activeLine.clientHeight / 2;

    container.scrollTo({ top: Math.max(0, target), behavior: 'smooth' });
  }, [currentLine, isPlaying]);

  useEffect(() => {
    if (!isPlaying || !song) return;

    const prevLine = prevLineRef.current;

    // if we moved to a new line → score the previous one
    if (currentLine !== prevLine) {
      if (transcript) {
        // Unicode normalizacija in toleranca kot v GapMode (lib/sing.ts)
        recordLine(prevLine, transcript);
      }

      // Everything heard so far belongs to the previous line(s);
      // start the new line with an empty transcript.
      consumedLengthRef.current = fullTranscriptRef.current.length;
      setTranscript('');
      prevLineRef.current = currentLine;
    }
  }, [currentLine, isPlaying, transcript, song, recordLine]);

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

  const avgScore = Object.values(scores).length > 0
      ? Math.round(Object.values(scores).reduce((a, b) => a + b, 0) / Object.values(scores).length)
      : null;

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
                {'schoolGroup' in song && song.schoolGroup && (
                    <p className="text-xs text-muted-foreground">
                      {song.schoolGroup} · {song.ageRange}
                    </p>
                )}
              </div>
              <Link to="/" className="bevel-box px-3 py-1 text-sm font-semibold text-y2k-cyan no-underline">
                ← NAZAJ
              </Link>
            </div>
          </div>

          {/* Mode banner */}
          <div className="y2k-gradient p-1 mb-4">
            <div className="bg-background p-2 text-center">
              <span className="font-semibold text-sm text-y2k-yellow">🎤 PETJE 🎤</span>
            </div>
          </div>

          {/* Controls */}
          {/* Audio player */}
          <div className="bevel-box p-3 mb-4 flex items-center gap-3">
            <span className="font-semibold text-sm text-y2k-yellow">🎵 PREDVAJANJE:</span>
            <audio
                ref={audioRef}
                controls
                className="flex-1 h-8"
                src={audioUrl}
            >
              Tvoj brskalnik ne podpira predvajanja zvoka.
            </audio>
            {isPlaying && (
                <span className="font-semibold text-sm text-y2k-lime blink">▶ PREDVAJA SE</span>
            )}
          </div>
          {audioError && (
            <p className="text-sm text-muted-foreground mb-4" role="status">
              {audioError} Vaja deluje tudi brez zvoka.
            </p>
          )}
          <div className="bevel-box p-4 mb-4 flex items-center justify-center gap-4">
            {!isPlaying ? (
                <button onClick={handlePlay} className="bevel-box px-6 py-2 font-semibold text-sm text-y2k-lime hover:text-y2k-yellow transition-colors">
                  ▶ ZAČNI PETI
                </button>
            ) : (
                <>
                  <button onClick={handleStop} className="bevel-box px-6 py-2 font-semibold text-sm text-y2k-pink hover:text-y2k-yellow transition-colors">
                    ■ USTAVI
                  </button>
                  <button onClick={() => seekToLine(currentLine - 1)} disabled={currentLine === 0}
                          className="bevel-box px-3 py-2 font-semibold text-sm text-y2k-cyan hover:text-y2k-yellow disabled:opacity-50 transition-colors">
                    ⏮ PREJŠNJA
                  </button>
                  <button onClick={() => seekToLine(currentLine)}
                          className="bevel-box px-3 py-2 font-semibold text-sm text-y2k-cyan hover:text-y2k-yellow transition-colors">
                    🔁 PONOVI VRSTICO
                  </button>
                </>
            )}
            {isListening && (
                <span className="font-semibold text-sm text-y2k-pink blink">● POSLUŠAM</span>
            )}
          </div>

          {/* Hitrost predvajanja */}
          <div className="bevel-box p-3 mb-4 flex items-center justify-center gap-2 flex-wrap">
            <span className="font-semibold text-sm text-y2k-yellow">HITROST:</span>
            {PLAYBACK_SPEEDS.map(s => (
                <button
                    key={s}
                    onClick={() => setSpeed(s)}
                    aria-pressed={speed === s}
                    className={`bevel-box px-3 py-1 font-semibold text-sm transition-colors ${
                        speed === s ? 'text-y2k-yellow border-y2k-yellow' : 'text-muted-foreground hover:text-y2k-cyan'
                    }`}
                >
                  {s === 1 ? '1×' : '0,75×'}
                </button>
            ))}
            <span className="text-sm text-muted-foreground">počasneje = lažje slediti besedilu</span>
          </div>

          {/* Lyrics + transcript (transcript sits directly under the lyrics) */}
          <div className="bevel-box p-4 mb-4">
            <h3 className="font-pixel text-xs text-y2k-cyan mb-3">BESEDILO PESMI</h3>

            {/* `relative` is required so offsetTop is measured from this box */}
            <div
                ref={lyricsContainerRef}
                className="relative space-y-2 h-[min(45vh,380px)] min-h-[200px] overflow-y-auto overscroll-contain pr-2"
            >
              {song.lyrics.length > 0 ? song.lyrics.map((line, i) => (
                  <div
                      key={i}
                      ref={i === currentLine ? activeLineRef : null}
                      className={`p-3 rounded-md transition-all duration-300 ${
                          i === currentLine && isPlaying
                              ? 'bevel-box border-2 border-y2k-cyan scale-[1.02]'
                              : 'opacity-100'
                      }`}
                  >
                    <p className={`text-xl ${
                        i === currentLine && isPlaying ? 'text-y2k-yellow' : 'text-foreground'
                    }`}>
                      {line.text}
                    </p>
                    {line.translation && (
                      <p className="text-sm text-muted-foreground">{line.translation}</p>
                    )}
                    {scores[i] !== undefined && (
                        <span className={`font-semibold text-sm ${
                            scores[i] >= 70 ? 'text-y2k-lime' : scores[i] >= 40 ? 'text-y2k-yellow' : 'text-y2k-pink'
                        }`}>
                    TOČK: {scores[i]}%
                  </span>
                    )}
                    {scores[i] !== undefined && scores[i] < LINE_PASS_SCORE && (missed[i]?.length ?? 0) > 0 && (
                        <p className="text-xs text-y2k-pink">manjka: {missed[i].join(', ')}</p>
                    )}
                  </div>
              )) : (
                  <p className="text-muted-foreground">
                    Besedilo s časovnimi oznakami še ni dodano.
                  </p>
              )}
            </div>

            {/* Transcript */}
            <div className="mt-4">
              <h3 className="font-pixel text-xs text-y2k-pink mb-2">TVOJ GLAS 📝</h3>
              <div className="bevel-box-inset p-3 min-h-[60px]">
                <p className="text-y2k-lime">
                  {transcript || (isListening ? 'Poslušam ...' : 'Pritisni »Začni peti« za začetek!')}
                </p>
              </div>
            </div>

            {'lyricsSource' in song && song.lyricsSource && (
                <p className="text-xs text-muted-foreground mt-3">
                  Vir besedila: <a href={song.lyricsSource} target="_blank" rel="noreferrer" className="underline">
                  {song.lyricsSource}
                </a>
                  {'lyricsLicense' in song && song.lyricsLicense && ` · Licenca: ${song.lyricsLicense}`}
                </p>
            )}
          </div>

          {/* Score summary */}
          {avgScore !== null && !isPlaying && (
              <div className="bevel-box p-4 text-center">
                <h3 className="font-pixel text-sm text-y2k-yellow mb-2">
                  {avgScore >= 70 ? '🌟 ODLIČNO! 🌟' : avgScore >= 40 ? '👍 LEPO POSKUŠAŠ!' : '💪 VADI ŠE NAPREJ!'}
                </h3>
                <p className="font-pixel text-2xl text-y2k-cyan">{avgScore}%</p>
                <p className="text-muted-foreground mt-1">povprečna uspešnost</p>
              </div>
          )}
        </main>
        <Y2KFooter />
      </div>
  );
};

export default SingMode;