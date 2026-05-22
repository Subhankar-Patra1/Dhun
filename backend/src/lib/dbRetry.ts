import { Prisma } from '@prisma/client';

/**
 * Retry a Prisma operation on P1001 (can't reach DB — Neon cold start).
 * Neon free tier suspends after 5 min inactivity and takes ~1-2s to wake.
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  retries = 3,
  delayMs = 1000,
): Promise<T> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;

      const isConnectionError =
        err instanceof Prisma.PrismaClientKnownRequestError &&
        (err.code === 'P1001' || err.code === 'P1002');

      const isInitError =
        err instanceof Prisma.PrismaClientInitializationError;

      if ((isConnectionError || isInitError) && attempt < retries) {
        console.warn(`⚠️  DB unreachable (Neon cold start?), retrying in ${delayMs}ms... (attempt ${attempt}/${retries})`);
        await new Promise(r => setTimeout(r, delayMs));
        delayMs *= 2; // exponential backoff: 1s → 2s → 4s
        continue;
      }

      throw err;
    }
  }

  throw lastError;
}
