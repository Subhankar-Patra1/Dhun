/**
 * Lyrics API — calls our backend which caches results in Valkey.
 * Falls back to direct LRClib calls if the backend is unavailable.
 */

const BACKEND_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:5000';
const LRCLIB_BASE = 'https://lrclib.net/api';

// ── Types ──────────────────────────────────────────────────────────────────

export interface LRClibLyrics {
  found: boolean;
  trackName: string;
  artistName: string;
  albumName: string;
  duration: number;
  instrumental: boolean;
  plainLyrics: string | null;
  syncedLyrics: string | null;
}

export interface ParsedLyricLine {
  time: number;
  text: string;
}

// ── LRC parser ─────────────────────────────────────────────────────────────

export function parseLRC(lrc: string): ParsedLyricLine[] {
  const lines = lrc.split('\n');
  const result: ParsedLyricLine[] = [];
  const timeRegex = /\[(\d{1,2}):(\d{2})\.(\d{2,3})\]/g;

  for (const line of lines) {
    const text = line.replace(/\[\d{1,2}:\d{2}\.\d{2,3}\]/g, '').trim();
    let match;
    timeRegex.lastIndex = 0;
    while ((match = timeRegex.exec(line)) !== null) {
      const mins = parseInt(match[1]);
      const secs = parseInt(match[2]);
      const ms   = parseInt(match[3].padEnd(3, '0'));
      result.push({ time: mins * 60 + secs + ms / 1000, text });
    }
  }

  return result.sort((a, b) => a.time - b.time).filter(l => l.text !== '');
}

// ── Main fetch — backend first (cached), direct fallback ──────────────────

export async function getLyrics(
  trackName: string,
  artistName: string,
  duration?: number,
  albumName?: string,
  accessToken?: string | null,
): Promise<LRClibLyrics | null> {

  // ── 1. Try backend (Valkey-cached) ────────────────────────────────────────
  if (accessToken) {
    try {
      const params = new URLSearchParams({ title: trackName, artist: artistName });
      if (duration)  params.append('duration', Math.round(duration).toString());
      if (albumName) params.append('album', albumName);

      const res = await fetch(`${BACKEND_URL}/api/lyrics?${params}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
        credentials: 'include',
      });

      if (res.ok) {
        const data = await res.json() as LRClibLyrics;
        if (data.found) return data;
        return null; // cached "not found"
      }
    } catch {
      // Backend unavailable — fall through to direct LRClib
    }
  }

  // ── 2. Direct LRClib fallback (no cache) ─────────────────────────────────
  return fetchDirectFromLRClib(trackName, artistName, duration, albumName);
}

async function fetchDirectFromLRClib(
  trackName: string,
  artistName: string,
  duration?: number,
  albumName?: string,
): Promise<LRClibLyrics | null> {
  try {
    const params = new URLSearchParams({ track_name: trackName, artist_name: artistName });
    if (albumName) params.append('album_name', albumName);
    if (duration)  params.append('duration', Math.round(duration).toString());

    const res = await fetch(`${LRCLIB_BASE}/get?${params}`);
    if (res.ok) {
      const data = await res.json();
      if (data.syncedLyrics || data.plainLyrics) {
        return { found: true, ...data };
      }
    }
  } catch { /* fall through */ }

  // Search fallback
  try {
    const params = new URLSearchParams({ track_name: trackName, artist_name: artistName });
    const res = await fetch(`${LRCLIB_BASE}/search?${params}`);
    if (!res.ok) return null;

    const results = await res.json();
    if (!Array.isArray(results) || results.length === 0) return null;

    let best = results[0];
    if (duration && duration > 0) {
      const close = results.filter((r: any) => Math.abs(r.duration - duration) <= 5);
      if (close.length > 0) best = close[0];
    }

    return { found: true, ...best };
  } catch {
    return null;
  }
}

// ── Search (direct, no cache needed) ─────────────────────────────────────

export async function searchLyrics(
  trackName: string,
  artistName?: string,
  albumName?: string,
): Promise<LRClibLyrics[]> {
  try {
    const params = new URLSearchParams({ track_name: trackName });
    if (artistName) params.append('artist_name', artistName);
    if (albumName)  params.append('album_name', albumName);

    const res = await fetch(`${LRCLIB_BASE}/search?${params}`);
    if (!res.ok) return [];
    const results = await res.json();
    return Array.isArray(results) ? results.map((r: any) => ({ found: true, ...r })) : [];
  } catch {
    return [];
  }
}

export function findBestMatch(
  results: LRClibLyrics[],
  targetDuration: number,
  tolerance = 5,
): LRClibLyrics | null {
  if (results.length === 0) return null;
  const close = results.filter(r => Math.abs(r.duration - targetDuration) <= tolerance);
  return close.length > 0 ? close[0] : results[0];
}
