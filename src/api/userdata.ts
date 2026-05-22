/**
 * API calls for liked songs, recently played, and playlists.
 * All require a valid access token.
 */

const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:5000';

async function request<T>(path: string, token: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(options.headers as Record<string, string>),
    },
    credentials: 'include',
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.message ?? 'Request failed');
  return data as T;
}

// ── Types ──────────────────────────────────────────────────────────────────

export interface SongPayload {
  songId: string;
  title: string;
  artist: string;
  image: string;
  album?: string;
  duration?: number;
}

export interface LikedSong extends SongPayload {
  id: string;
  userId: string;
  addedAt: string;
}

export interface RecentSong extends SongPayload {
  id: string;
  userId: string;
  playedAt: string;
}

export interface PlaylistSong extends SongPayload {
  id: string;
  playlistId: string;
  addedAt: string;
}

export interface Playlist {
  id: string;
  userId: string;
  name: string;
  image: string | null;
  createdAt: string;
  updatedAt: string;
  songs: PlaylistSong[];
}

// ── Liked Songs ────────────────────────────────────────────────────────────

export const getLikedSongs = (token: string) =>
  request<LikedSong[]>('/api/songs/liked', token);

export const likeSong = (token: string, song: SongPayload) =>
  request<LikedSong>('/api/songs/liked', token, {
    method: 'POST',
    body: JSON.stringify(song),
  });

export const unlikeSong = (token: string, songId: string) =>
  request<{ message: string }>(`/api/songs/liked/${songId}`, token, { method: 'DELETE' });

export const isSongLiked = (token: string, songId: string) =>
  request<{ liked: boolean }>(`/api/songs/liked/${songId}`, token);

// ── Recently Played ────────────────────────────────────────────────────────

export const getRecentlyPlayed = (token: string, limit = 20) =>
  request<RecentSong[]>(`/api/songs/recent?limit=${limit}`, token);

export const addRecentlyPlayed = (token: string, song: SongPayload) =>
  request<RecentSong>('/api/songs/recent', token, {
    method: 'POST',
    body: JSON.stringify(song),
  });

// ── Playlists ──────────────────────────────────────────────────────────────

export const getPlaylists = (token: string) =>
  request<Playlist[]>('/api/playlists', token);

export const createPlaylist = (token: string, name: string, image?: string) =>
  request<Playlist>('/api/playlists', token, {
    method: 'POST',
    body: JSON.stringify({ name, image }),
  });

export const updatePlaylist = (token: string, id: string, data: { name?: string; image?: string }) =>
  request<Playlist>(`/api/playlists/${id}`, token, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });

export const deletePlaylist = (token: string, id: string) =>
  request<{ message: string }>(`/api/playlists/${id}`, token, { method: 'DELETE' });

export const addSongToPlaylist = (token: string, playlistId: string, song: SongPayload) =>
  request<PlaylistSong>(`/api/playlists/${playlistId}/songs`, token, {
    method: 'POST',
    body: JSON.stringify(song),
  });

export const removeSongFromPlaylist = (token: string, playlistId: string, songId: string) =>
  request<{ message: string }>(`/api/playlists/${playlistId}/songs/${songId}`, token, {
    method: 'DELETE',
  });
