import { useEffect, useState } from 'react';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

/** Pridobi časovno omejeno povezavo (signed URL, 1 h) do zvoka pesmi prek strežnika. */
export function useAudioUrl(songId: string | undefined) {
  const [url, setUrl] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!songId) return;
    let cancelled = false;
    setUrl('');
    setError(null);

    fetch(`${API_URL}/api/audio/${encodeURIComponent(songId)}`)
      .then(res => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((data: { url: string }) => { if (!cancelled) setUrl(data.url); })
      .catch(err => {
        console.error('Zvoka ni bilo mogoče naložiti', err);
        if (!cancelled) setError('Zvoka ni bilo mogoče naložiti.');
      });

    return () => { cancelled = true; };
  }, [songId]);

  return { url, error };
}
