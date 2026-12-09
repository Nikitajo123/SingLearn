import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import Y2KHeader from '@/components/Y2KHeader';
import Y2KFooter from '@/components/Y2KFooter';
import { getVocab, saveReview, type VocabItem } from '@/lib/vocab';
import { dueCards, boxCounts, isMastered, BOX_INTERVAL_DAYS } from '@/lib/leitner';
import { checkAnswerDetailed, normalizeWord, type AnswerFeedback } from '@/lib/scoring';

const SESSION_SIZE = 10;

/** Vrstica pesmi, v kateri je iskana beseda zamenjana s črtami. */
function blankOut(context: string | null, word: string): string {
  if (!context) return '_____';
  return context
    .split(/\s+/)
    .map(w => (normalizeWord(w) === word ? '_____' : w))
    .join(' ');
}

/**
 * Način "Besedni zaklad" (Član 2): ponavljanje besed, ki jih je dijak zgrešil v vajah,
 * po Leitnerjevem sistemu (5 škatel).
 */
const Vocabulary = () => {
  const { user, addToHistory } = useAuth();
  const [items, setItems] = useState<VocabItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<VocabItem[] | null>(null);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState('');
  const [feedback, setFeedback] = useState<AnswerFeedback | null>(null);
  const [results, setResults] = useState<{ word: string; correct: boolean }[]>([]);
  const startedAt = useRef(Date.now());
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!user) return;
    getVocab(user.uid)
      .then(setItems)
      .catch(err => console.error('Napaka pri nalaganju slovarčka', err))
      .finally(() => setLoading(false));
  }, [user]);

  const due = dueCards(items, new Date(), SESSION_SIZE);
  const counts = boxCounts(items);
  const mastered = items.filter(isMastered).length;
  const current = session?.[index];

  const start = () => {
    setSession(due);
    setIndex(0);
    setResults([]);
    setAnswer('');
    setFeedback(null);
    startedAt.current = Date.now();
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  const check = async () => {
    if (!current || feedback) return;
    const fb = checkAnswerDetailed(answer, current.word);
    setFeedback(fb);
    const correct = fb.result !== 'wrong';
    setResults(r => [...r, { word: current.word, correct }]);
    try {
      const updated = await saveReview(current, correct);
      setItems(list => list.map(i => (i.id === updated.id ? updated : i)));
    } catch (err) {
      console.error('Napaka pri shranjevanju ponovitve', err);
    }
  };

  const next = () => {
    if (!session) return;
    if (index + 1 < session.length) {
      setIndex(index + 1);
      setAnswer('');
      setFeedback(null);
      setTimeout(() => inputRef.current?.focus(), 0);
      return;
    }
    // konec vaje: rezultat gre v skupni ExerciseResult (XP, zgodovina, lestvica)
    const correct = results.filter(r => r.correct).length;
    addToHistory('besedni-zaklad', correct, results.length, {
      mode: 'vocab',
      wrongWords: results.filter(r => !r.correct).map(r => r.word),
      durationSec: Math.round((Date.now() - startedAt.current) / 1000),
    });
    setIndex(index + 1);
  };

  const finished = session !== null && index >= session.length;

  return (
      <div className="min-h-screen flex flex-col">
        <Y2KHeader />
        <main className="flex-1 max-w-3xl mx-auto w-full px-4 py-6 space-y-4">
          <div className="y2k-gradient p-1">
            <div className="bg-background p-2 text-center">
              <span className="font-pixel text-[10px] text-y2k-yellow">📚 BESEDNI ZAKLAD 📚</span>
            </div>
          </div>

          {!user && (
              <div className="bevel-box p-6 text-center font-retro text-y2k-cyan">
                Prijavi se, da vidiš svoj slovarček. <Link to="/" className="text-y2k-pink">← Domov</Link>
              </div>
          )}

          {user && loading && <div className="bevel-box p-6 text-center font-pixel text-[10px]">NALAGAM …</div>}

          {/* Pregled škatel */}
          {user && !loading && !session && (
              <>
                <div className="bevel-box p-4">
                  <p className="font-retro text-y2k-cyan mb-3 text-center">
                    Besede, ki si jih zgrešil v vajah, se zbirajo tukaj. Pravilen odgovor besedo premakne v višjo
                    škatlo, napačen nazaj v prvo. Višja škatla = ponovitev kasneje.
                  </p>
                  <div className="grid grid-cols-5 gap-2">
                    {counts.map((n, i) => (
                        <div key={i} className="bevel-box-inset p-2 text-center">
                          <div className="font-pixel text-[9px] text-y2k-yellow">ŠKATLA {i + 1}</div>
                          <div className="font-pixel text-lg text-y2k-lime">{n}</div>
                          <div className="font-retro text-xs text-muted-foreground">čez {BOX_INTERVAL_DAYS[i + 1]} d</div>
                        </div>
                    ))}
                  </div>
                  <p className="font-retro text-sm text-center mt-3">
                    Vseh besed: <b>{items.length}</b> · naučenih: <b className="text-y2k-lime">{mastered}</b> · danes na vrsti:{' '}
                    <b className="text-y2k-yellow">{dueCards(items, new Date(), Infinity).length}</b>
                  </p>
                </div>

                {items.length === 0 ? (
                    <div className="bevel-box p-6 text-center font-retro text-y2k-cyan">
                      Slovarček je prazen. Reši vajo <b>Words</b> pri kateri koli pesmi – besede, ki jih zgrešiš, se dodajo sem.
                    </div>
                ) : due.length === 0 ? (
                    <div className="bevel-box p-6 text-center font-retro text-y2k-lime">
                      Za danes je vse ponovljeno! 🎉 Vrni se jutri.
                    </div>
                ) : (
                    <div className="text-center">
                      <button onClick={start} className="bevel-box px-6 py-3 font-pixel text-[10px] text-y2k-lime hover:text-y2k-yellow">
                        ▶ ZAČNI PONAVLJANJE ({due.length})
                      </button>
                    </div>
                )}
              </>
          )}

          {/* Vaja */}
          {session && current && (
              <div className="bevel-box p-6 space-y-4 text-center">
                <div className="font-pixel text-[9px] text-muted-foreground">
                  BESEDA {index + 1} / {session.length} · ŠKATLA {current.box}
                </div>
                <p className="font-retro text-xl">{blankOut(current.context, current.word)}</p>
                {current.translation && (
                    <p className="font-retro text-sm text-muted-foreground">💡 {current.translation}</p>
                )}
                <input
                    ref={inputRef}
                    value={answer}
                    onChange={e => setAnswer(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && (feedback ? next() : check())}
                    disabled={!!feedback}
                    aria-label="Manjkajoča beseda"
                    placeholder="vpiši besedo"
                    className="w-56 px-2 py-1 text-center font-retro text-lg bevel-box-inset bg-background focus:outline-none"
                />
                {feedback && (
                    <p className={`font-pixel text-[10px] ${
                        feedback.result === 'correct' ? 'text-y2k-lime' : feedback.result === 'almost' ? 'text-y2k-yellow' : 'text-y2k-pink'
                    }`}>
                      {feedback.result === 'correct' && '✔ PRAVILNO – beseda gre v višjo škatlo'}
                      {feedback.result === 'almost' && `≈ SKORAJ: ${feedback.expected} – beseda gre v višjo škatlo`}
                      {feedback.result === 'wrong' && `✘ PRAVILNO JE: ${feedback.expected} – beseda gre nazaj v škatlo 1`}
                    </p>
                )}
                <button
                    onClick={feedback ? next : check}
                    disabled={!feedback && !answer.trim()}
                    className="bevel-box px-6 py-2 font-pixel text-[10px] text-y2k-cyan hover:text-y2k-yellow disabled:opacity-50"
                >
                  {feedback ? 'NAPREJ →' : 'PREVERI'}
                </button>
              </div>
          )}

          {/* Konec vaje */}
          {finished && (
              <div className="bevel-box p-6 text-center space-y-3">
                <p className="font-pixel text-sm text-y2k-yellow">KONEC PONAVLJANJA</p>
                <p className="font-retro text-lg">
                  Pravilno: <b className="text-y2k-lime">{results.filter(r => r.correct).length}</b> / {results.length}
                </p>
                <button onClick={() => setSession(null)} className="bevel-box px-6 py-2 font-pixel text-[10px] text-y2k-cyan hover:text-y2k-yellow">
                  ← NAZAJ NA ŠKATLE
                </button>
              </div>
          )}
        </main>
        <Y2KFooter />
      </div>
  );
};

export default Vocabulary;