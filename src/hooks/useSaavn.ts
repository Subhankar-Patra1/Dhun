import { useState, useEffect } from 'react';
import {
  searchSongs,
  globalSearch,
  getBestImage,
  getBestStreamUrl,
  getPrimaryArtists,
  type Song,
} from '../api/saavn';

export interface Track {
  id: string;
  title: string;
  artist: string;
  image: string;
  streamUrl: string;
  duration: number;
  album: string;
  hasLyrics: boolean;
}

export function songToTrack(song: Song): Track {
  return {
    id: song.id,
    title: song.name,
    artist: getPrimaryArtists(song),
    image: getBestImage(song.image),
    streamUrl: getBestStreamUrl(song.downloadUrl),
    duration: song.duration ?? 0,
    album: song.album?.name ?? '',
    hasLyrics: song.hasLyrics,
  };
}

/** Fetch a set of songs to populate the home feed */
export function useHomeFeed() {
  const [quickPicks, setQuickPicks] = useState<Track[]>([]);
  const [trending, setTrending] = useState<Track[]>([]);
  const [recentlyPlayed, setRecentlyPlayed] = useState<Track[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        setLoading(true);
        // Fetch a few popular queries to populate sections
        const [picks, trend, recent] = await Promise.all([
          searchSongs('top hindi hits 2024', 0, 8),
          searchSongs('trending english songs 2024', 0, 8),
          searchSongs('arijit singh best songs', 0, 8),
        ]);
        if (cancelled) return;
        setQuickPicks(picks.results.map(songToTrack));
        setTrending(trend.results.map(songToTrack));
        setRecentlyPlayed(recent.results.map(songToTrack));
      } catch (e: any) {
        if (!cancelled) setError(e.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, []);

  return { quickPicks, trending, recentlyPlayed, loading, error };
}

/** Search songs reactively as query changes */
export function useSearch(query: string) {
  const [results, setResults] = useState<Track[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!query.trim()) { setResults([]); return; }
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        setLoading(true);
        const data = await searchSongs(query, 0, 20);
        if (!cancelled) setResults(data.results.map(songToTrack));
      } catch {
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 400); // debounce
    return () => { cancelled = true; clearTimeout(timer); };
  }, [query]);

  return { results, loading };
}
