import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { songs as localSongs, type Song } from '@/data/songs';

interface SongsContextType {
  songs: Song[];
  source: 'firestore' | 'local';
}

const SongsContext = createContext<SongsContextType | null>(null);

/** Naloži pesmi iz Firestore. Če zbirka še ni napolnjena ali ni povezave, uporabi lokalni songs.ts. */
export const SongsProvider = ({ children }: { children: ReactNode }) => {
  const [state, setState] = useState<SongsContextType | null>(null);

  useEffect(() => {
    getDocs(collection(db, 'songs'))
      .then(snap => {
        if (snap.empty) {
          setState({ songs: localSongs, source: 'local' });
        } else {
          const order = localSongs.map(s => s.id);
          const fromFirestore = snap.docs.map(d => ({ ...(d.data() as Song), id: d.id }));
          // pesmi, ki so v songs.ts, a še niso uvožene v Firestore, pokažemo iz lokalne datoteke
          const ids = new Set(fromFirestore.map(s => s.id));
          const list = [...fromFirestore, ...localSongs.filter(s => !ids.has(s.id))]
            .sort((a, b) => {
              const ia = order.indexOf(a.id), ib = order.indexOf(b.id);
              return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
            });
          setState({ songs: list, source: 'firestore' });
        }
      })
      .catch(err => {
        console.error('Pesmi iz Firestore ni bilo mogoče naložiti, uporabljam lokalne', err);
        setState({ songs: localSongs, source: 'local' });
      });
  }, []);

  if (!state) {
    return (
      <div className="min-h-screen flex items-center justify-center font-pixel text-[10px] text-y2k-yellow">
        NALAGANJE PESMI ...
      </div>
    );
  }

  return <SongsContext.Provider value={state}>{children}</SongsContext.Provider>;
};

export const useSongs = () => {
  const ctx = useContext(SongsContext);
  if (!ctx) throw new Error('useSongs must be used within SongsProvider');
  return ctx;
};