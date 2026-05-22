import { Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { withRetry } from '../lib/dbRetry';

const createSchema = z.object({
  name: z.string().min(1, 'Playlist name is required').max(100),
  image: z.string().url().optional(),
});

const songSchema = z.object({
  songId: z.string().min(1),
  title: z.string().min(1),
  artist: z.string().min(1),
  image: z.string().url(),
  album: z.string().optional(),
  duration: z.number().int().positive().optional(),
});

// ── Helpers ────────────────────────────────────────────────────────────────

async function ownsPlaylist(userId: string, playlistId: string) {
  return withRetry(() => prisma.playlist.findFirst({ where: { id: playlistId, userId } }));
}

// ── Controllers ────────────────────────────────────────────────────────────

/** GET /api/playlists */
export async function getPlaylists(req: Request, res: Response): Promise<void> {
  const playlists = await withRetry(() => prisma.playlist.findMany({
    where: { userId: req.user!.userId },
    orderBy: { createdAt: 'desc' },
    include: { songs: { orderBy: { addedAt: 'asc' } } },
  }));
  res.json(playlists);
}

/** POST /api/playlists */
export async function createPlaylist(req: Request, res: Response): Promise<void> {
  const result = createSchema.safeParse(req.body);
  if (!result.success) {
    res.status(400).json({ message: result.error.errors[0].message });
    return;
  }

  const playlist = await withRetry(() => prisma.playlist.create({
    data: { userId: req.user!.userId, ...result.data },
    include: { songs: true },
  }));

  res.status(201).json(playlist);
}

/** PATCH /api/playlists/:id */
export async function updatePlaylist(req: Request, res: Response): Promise<void> {
  const id = req.params.id as string;

  const playlist = await ownsPlaylist(req.user!.userId, id);
  if (!playlist) {
    res.status(404).json({ message: 'Playlist not found' });
    return;
  }

  const result = createSchema.partial().safeParse(req.body);
  if (!result.success) {
    res.status(400).json({ message: result.error.errors[0].message });
    return;
  }

  const updated = await withRetry(() => prisma.playlist.update({
    where: { id },
    data: result.data,
    include: { songs: true },
  }));

  res.json(updated);
}

/** DELETE /api/playlists/:id */
export async function deletePlaylist(req: Request, res: Response): Promise<void> {
  const id = req.params.id as string;

  const playlist = await ownsPlaylist(req.user!.userId, id);
  if (!playlist) {
    res.status(404).json({ message: 'Playlist not found' });
    return;
  }

  await withRetry(() => prisma.playlist.delete({ where: { id } }));
  res.json({ message: 'Playlist deleted' });
}

/** POST /api/playlists/:id/songs */
export async function addSongToPlaylist(req: Request, res: Response): Promise<void> {
  const id = req.params.id as string;

  const playlist = await ownsPlaylist(req.user!.userId, id);
  if (!playlist) {
    res.status(404).json({ message: 'Playlist not found' });
    return;
  }

  const result = songSchema.safeParse(req.body);
  if (!result.success) {
    res.status(400).json({ message: result.error.errors[0].message });
    return;
  }

  const song = await withRetry(() => prisma.playlistSong.upsert({
    where: { playlistId_songId: { playlistId: id, songId: result.data.songId } },
    update: {},
    create: { playlistId: id, ...result.data },
  }));

  res.status(201).json(song);
}

/** DELETE /api/playlists/:id/songs/:songId */
export async function removeSongFromPlaylist(req: Request, res: Response): Promise<void> {
  const id = req.params.id as string;
  const songId = req.params.songId as string;

  const playlist = await ownsPlaylist(req.user!.userId, id);
  if (!playlist) {
    res.status(404).json({ message: 'Playlist not found' });
    return;
  }

  await withRetry(() => prisma.playlistSong.deleteMany({
    where: { playlistId: id, songId },
  }));

  res.json({ message: 'Song removed from playlist' });
}
