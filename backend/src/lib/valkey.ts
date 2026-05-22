import Redis from 'ioredis';

// Singleton — reuse across hot reloads in dev
const globalForValkey = globalThis as unknown as { valkey: Redis | null };

let valkey: Redis | null = null;

const VALKEY_URL = process.env.VALKEY_URL;

if (VALKEY_URL) {
  valkey =
    globalForValkey.valkey ??
    new Redis(VALKEY_URL, {
      maxRetriesPerRequest: 1,
      connectTimeout: 3000,
      commandTimeout: 2000,
      lazyConnect: true,
      // Don't crash the server if Valkey is down
      enableOfflineQueue: false,
      retryStrategy: (times) => {
        if (times > 3) return null; // stop retrying
        return Math.min(times * 200, 1000);
      },
    });

  valkey.on('connect', () => console.log('✅ Valkey connected'));
  valkey.on('error', (err) => {
    // Log once, don't spam
    if ((valkey as any)._errorLogged) return;
    (valkey as any)._errorLogged = true;
    console.warn('⚠️  Valkey unavailable (lyrics cache disabled):', err.message);
  });
  valkey.on('reconnecting', () => {
    (valkey as any)._errorLogged = false;
  });

  if (process.env.NODE_ENV !== 'production') globalForValkey.valkey = valkey;
} else {
  console.log('ℹ️  VALKEY_URL not set — lyrics cache disabled');
}

// ── Cache helpers ──────────────────────────────────────────────────────────

const LYRICS_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

/**
 * Build a deterministic cache key for a lyrics lookup.
 * Normalise title + artist to lowercase, strip extra spaces.
 */
export function lyricsKey(title: string, artist: string): string {
  const t = title.toLowerCase().trim().replace(/\s+/g, ' ');
  const a = artist.toLowerCase().trim().replace(/\s+/g, ' ');
  return `lyrics:v1:${a}:${t}`;
}

export async function getCachedLyrics(key: string): Promise<string | null> {
  if (!valkey) return null;
  try {
    return await valkey.get(key);
  } catch {
    return null; // cache miss on error — non-fatal
  }
}

export async function setCachedLyrics(key: string, data: object): Promise<void> {
  if (!valkey) return;
  try {
    await valkey.set(key, JSON.stringify(data), 'EX', LYRICS_TTL_SECONDS);
  } catch {
    // Cache write failure is non-fatal — app still works
  }
}

export default valkey;
