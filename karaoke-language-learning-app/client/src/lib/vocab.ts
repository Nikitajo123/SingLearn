/**
 * Osebni slovarček v Firestoru (zbirka vocab, Član 2).
 * Napačne besede iz vaj se dodajo sem, način "Besedni zaklad" jih ponavlja po Leitnerjevem sistemu.
 */
import { addDoc, collection, doc, getDocs, query, serverTimestamp, Timestamp, updateDoc, where } from 'firebase/firestore';
import { db } from './firebase';
import type { VocabDoc } from './model';
import { newCard, reviewCard } from './leitner';
import { normalizeWord } from './scoring';

export interface VocabItem {
  id: string;
  word: string;
  translation: string | null;
  context: string | null;
  songId: string;
  box: number;
  nextReview: Date;
}

export interface WrongWord {
  word: string;
  /** vrstica pesmi, v kateri je beseda (pomaga pri ponavljanju) */
  context: string;
  /** prevod vrstice, če ga pesem ima */
  translation?: string | null;
}

/** Vse besede dijaka. */
export async function getVocab(uid: string): Promise<VocabItem[]> {
  const snap = await getDocs(query(collection(db, 'vocab'), where('uid', '==', uid)));
  return snap.docs.map(d => {
    const v = d.data() as VocabDoc & { context?: string | null };
    return {
      id: d.id,
      word: v.word,
      translation: v.translation ?? null,
      context: v.context ?? null,
      songId: v.songId,
      box: v.box,
      nextReview: v.nextReview?.toDate() ?? new Date(),
    };
  });
}

/**
 * Doda napačne besede iz vaje v slovarček.
 * Nova beseda gre v škatlo 1; beseda, ki je že v slovarčku, se vrne v škatlo 1 (spet je bila napačna).
 */
export async function addWrongWords(uid: string, songId: string, words: WrongWord[]): Promise<number> {
  if (!words.length) return 0;
  const existing = await getVocab(uid);
  const byWord = new Map(existing.map(v => [v.word, v]));
  const now = new Date();
  const seen = new Set<string>();
  let added = 0;

  for (const w of words) {
    const word = normalizeWord(w.word);
    if (!word || seen.has(word)) continue;
    seen.add(word);
    const old = byWord.get(word);
    if (old) {
      if (old.box > 1) {
        await updateDoc(doc(db, 'vocab', old.id), { box: 1, nextReview: Timestamp.fromDate(now) });
      }
      continue;
    }
    const card = newCard(word, now);
    await addDoc(collection(db, 'vocab'), {
      uid,
      word: card.word,
      translation: w.translation ?? null,
      context: w.context,
      songId,
      box: card.box,
      nextReview: Timestamp.fromDate(card.nextReview),
      createdAt: serverTimestamp(),
    });
    added++;
  }
  return added;
}

/** Shrani rezultat ponovitve ene besede in vrne novo stanje. */
export async function saveReview(item: VocabItem, correct: boolean): Promise<VocabItem> {
  const { box, nextReview } = reviewCard(item.box, correct, new Date());
  await updateDoc(doc(db, 'vocab', item.id), { box, nextReview: Timestamp.fromDate(nextReview) });
  return { ...item, box, nextReview };
}