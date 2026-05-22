import { Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { withRetry } from '../lib/dbRetry';

const songSchema = z.object({
  songId: z.string().min(1),
  title: z.string().min(1),
  artist: z.string().min(1),
  image: z.string().url(),
  album: z.string().optional(),
  duration: z.number().int().positive().optional(),
});

// ── Liked Songs ────────────────────────────────────────────────────────────

/** GET /api/songs/liked */
export async function getLikedSongs(req: Request, res: Response): Promise<void> {
  const songs = await withRetry(() => prisma.likedSong.findMany({
    where: { userId: req.user!.userId },
    orderBy: { addedAt: 'desc' },
  }));
  res.json(songs);
}

/** POST /api/songs/liked */
export async function likeSong(req: Request, res: Response): Promise<void> {
  const result = songSchema.safeParse(req.body);
  if (!result.success) {
    res.status(400).json({ message: result.error.errors[0].message });
    return;
  }

  const song = await withRetry(() => prisma.likedSong.upsert({
    where: { userId_songId: { userId: req.user!.userId, songId: result.data.songId } },
    update: {},
    create: { userId: req.user!.userId, ...result.data },
  }));

  res.status(201).json(song);
}

/** DELETE /api/songs/liked/:songId */
export async function unlikeSong(req: Request, res: Response): Promise<void> {
  const songId = req.params.songId as string;

  await withRetry(() => prisma.likedSong.deleteMany({
    where: { userId: req.user!.userId, songId },
  }));

  res.json({ message: 'Song removed from liked songs' });
}

/** GET /api/songs/liked/:songId — check if a single song is liked */
export async function isSongLiked(req: Request, res: Response): Promise<void> {
  const songId = req.params.songId as string;

  const song = await withRetry(() => prisma.likedSong.findUnique({
    where: { userId_songId: { userId: req.user!.userId, songId } },
  }));

  res.json({ liked: !!song });
}

// ── Recently Played ────────────────────────────────────────────────────────

/** GET /api/songs/recent */
export async function getRecentlyPlayed(req: Request, res: Response): Promise<void> {
  const limit = Math.min(parseInt(req.query.limit as string) || 20, 50);

  const songs = await withRetry(() => prisma.recentlyPlayed.findMany({
    where: { userId: req.user!.userId },
    orderBy: { playedAt: 'desc' },
    take: limit,
    distinct: ['songId'],
  }));

  res.json(songs);
}

/** POST /api/songs/recent */
export async function addRecentlyPlayed(req: Request, res: Response): Promise<void> {
  const result = songSchema.safeParse(req.body);
  if (!result.success) {
    res.status(400).json({ message: result.error.errors[0].message });
    return;
  }

  const song = await withRetry(() => prisma.recentlyPlayed.create({
    data: { userId: req.user!.userId, ...result.data },
  }));

  // Keep only last 100 entries per user — fire and forget, non-critical
  withRetry(() => prisma.recentlyPlayed.count({ where: { userId: req.user!.userId } }))
    .then(async count => {
      if (count > 100) {
        const oldest = await prisma.recentlyPlayed.findMany({
          where: { userId: req.user!.userId },
          orderBy: { playedAt: 'asc' },
          take: count - 100,
          select: { id: true },
        });
        await prisma.recentlyPlayed.deleteMany({
          where: { id: { in: oldest.map(r => r.id) } },
        });
      }
    })
    .catch(() => { /* non-critical, ignore */ });

  res.status(201).json(song);
}
