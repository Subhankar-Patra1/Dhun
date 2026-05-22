import { Request, Response } from 'express';
import { getCachedLyrics, setCachedLyrics, lyricsKey } from '../lib/valkey';

const LRCLIB_BASE = 'https://lrclib.net/api';

// ── Types ──────────────────────────────────────────────────────────────────

interface LRClibResult {
  id: number;
  trackName: string;
  artistName: string;
  albumName: string;
  duration: number;
  instrumental: boolean;
  plainLyrics: string | null;
  syncedLyrics: string | null;
}

// ── Helpers ────────────────────────────────────────────────────────────────

async function fetchFromLRClib(
  trackName: string,
  artistName: string,
  duration?: number,
  albumName?: string
): Promise<LRClibResult | null> {
  // 1. Try GET endpoint (exact match)
  try {
    const params = new URLSearchParams({ track_name: trackName, artist_name: artistName });
    if (albumName) params.append('album_name', albumName);
    if (duration)  params.append('duration', Math.round(duration).toString());

    const res = await fetch(`${LRCLIB_BASE}/get?${params}`);
    if (res.ok) {
      const data = await res.json() as LRClibResult;
      if (data.syncedLyrics || data.plainLyrics) return data;
    }
  } catch { /* fall through to search */ }

  // 2. Fallback: SEARCH endpoint
  try {
    const params = new URLSearchParams({ track_name: trackName, artist_name: artistName });
    const res = await fetch(`${LRCLIB_BASE}/search?${params}`);
    if (!res.ok) return null;

    const results = await res.json() as LRClibResult[];
    if (!Array.isArray(results) || results.length === 0) return null;

    // Pick best match by duration proximity
    let best = results[0];
    if (duration && duration > 0) {
      const close = results.filter(r => Math.abs(r.duration - duration) <= 5);
      if (close.length > 0) best = close[0];
    }

    return best;
  } catch {
    return null;
  }
}

// ── Controller ─────────────────────────────────────────────────────────────

/**
 * GET /api/lyrics?title=...&artist=...&duration=...&album=...
 *
 * 1. Check Valkey cache
 * 2. If miss → fetch from LRClib
 * 3. Store result in Valkey (7 days)
 * 4. Return to client
 */
export async function getLyrics(req: Request, res: Response): Promise<void> {
  const title    = (req.query.title  as string | undefined)?.trim();
  const artist   = (req.query.artist as string | undefined)?.trim();
  const duration = req.query.duration ? parseFloat(req.query.duration as string) : undefined;
  const album    = (req.query.album  as string | undefined)?.trim();

  if (!title || !artist) {
    res.status(400).json({ message: 'title and artist are required' });
    return;
  }

  // For multi-artist strings like "Mithoon, Arijit Singh" use the last name (singer)
  const artists = artist.split(',').map(a => a.trim());
  const primaryArtist = artists.length > 1 ? artists[artists.length - 1] : artists[0];

  const cacheKey = lyricsKey(title, primaryArtist);

  // ── 1. Cache hit ──────────────────────────────────────────────────────────
  const cached = await getCachedLyrics(cacheKey);
  if (cached) {
    res.setHeader('X-Cache', 'HIT');
    res.json(JSON.parse(cached));
    return;
  }

  // ── 2. Cache miss → fetch from LRClib ────────────────────────────────────
  const data = await fetchFromLRClib(title, primaryArtist, duration, album);

  if (!data) {
    // Cache the "not found" result too (1 hour) to avoid hammering LRClib
    const notFound = { found: false };
    await setCachedLyrics(cacheKey + ':notfound', notFound);
    res.status(404).json({ message: 'Lyrics not found' });
    return;
  }

  const payload = {
    found: true,
    trackName:    data.trackName,
    artistName:   data.artistName,
    albumName:    data.albumName,
    duration:     data.duration,
    instrumental: data.instrumental,
    syncedLyrics: data.syncedLyrics ?? null,
    plainLyrics:  data.plainLyrics  ?? null,
  };

  // ── 3. Store in Valkey ────────────────────────────────────────────────────
  await setCachedLyrics(cacheKey, payload);

  // ── 4. Return ─────────────────────────────────────────────────────────────
  res.setHeader('X-Cache', 'MISS');
  res.json(payload);
}
