import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import * as API from '../api/userdata';
import type { LikedSong, RecentSong, Playlist, SongPayload } from '../api/userdata';
import type { Track } from './useSaavn';

// ── Helpers ────────────────────────────────────────────────────────────────

function trackToPayload(track: Track): SongPayload {
  return {
    songId: track.id,
    title: track.title,
    artist: track.artist,
    image: track.image,
    album: track.album,
    duration: track.duration,
  };
}

// ── Liked Songs ────────────────────────────────────────────────────────────

export function useLikedSongs() {
  const { accessToken, isAuthenticated } = useAuth();
  const [likedSongs, setLikedSongs] = useState<LikedSong[]>([]);
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);

  // Fetch on mount
  useEffect(() => {
    if (!isAuthenticated || !accessToken) return;
    setLoading(true);
    API.getLikedSongs(accessToken)
      .then(songs => {
        setLikedSongs(songs);
        setLikedIds(new Set(songs.map(s => s.songId)));
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [isAuthenticated, accessToken]);

  const like = useCallback(async (track: Track) => {
    if (!accessToken) return;
    // Optimistic update
    setLikedIds(prev => new Set([...prev, track.id]));
    try {
      const song = await API.likeSong(accessToken, trackToPayload(track));
      setLikedSongs(prev => [song, ...prev.filter(s => s.songId !== track.id)]);
    } catch (err) {
      // Rollback
      setLikedIds(prev => { const s = new Set(prev); s.delete(track.id); return s; });
      console.error(err);
    }
  }, [accessToken]);

  const unlike = useCallback(async (songId: string) => {
    if (!accessToken) return;
    // Optimistic update
    setLikedIds(prev => { const s = new Set(prev); s.delete(songId); return s; });
    setLikedSongs(prev => prev.filter(s => s.songId !== songId));
    try {
      await API.unlikeSong(accessToken, songId);
    } catch (err) {
      // Refetch to restore correct state
      const songs = await API.getLikedSongs(accessToken);
      setLikedSongs(songs);
      setLikedIds(new Set(songs.map(s => s.songId)));
      console.error(err);
    }
  }, [accessToken]);

  const toggle = useCallback(async (track: Track) => {
    if (likedIds.has(track.id)) {
      await unlike(track.id);
    } else {
      await like(track);
    }
  }, [likedIds, like, unlike]);

  const isLiked = useCallback((songId: string) => likedIds.has(songId), [likedIds]);

  return { likedSongs, likedIds, loading, like, unlike, toggle, isLiked };
}

// ── Recently Played ────────────────────────────────────────────────────────

export function useRecentlyPlayed() {
  const { accessToken, isAuthenticated } = useAuth();
  const [recentSongs, setRecentSongs] = useState<RecentSong[]>([]);

  useEffect(() => {
    if (!isAuthenticated || !accessToken) return;
    API.getRecentlyPlayed(accessToken, 20)
      .then(setRecentSongs)
      .catch(console.error);
  }, [isAuthenticated, accessToken]);

  const addRecent = useCallback(async (track: Track) => {
    if (!accessToken) return;
    // Optimistic: move to top
    setRecentSongs(prev => {
      const filtered = prev.filter(s => s.songId !== track.id);
      const optimistic: RecentSong = {
        id: 'temp',
        userId: '',
        songId: track.id,
        title: track.title,
        artist: track.artist,
        image: track.image,
        album: track.album,
        duration: track.duration,
        playedAt: new Date().toISOString(),
      };
      return [optimistic, ...filtered].slice(0, 20);
    });
    try {
      await API.addRecentlyPlayed(accessToken, trackToPayload(track));
    } catch (err) {
      console.error(err);
    }
  }, [accessToken]);

  return { recentSongs, addRecent };
}

// ── Playlists ──────────────────────────────────────────────────────────────

export function usePlaylists() {
  const { accessToken, isAuthenticated } = useAuth();
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isAuthenticated || !accessToken) return;
    setLoading(true);
    API.getPlaylists(accessToken)
      .then(setPlaylists)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [isAuthenticated, accessToken]);

  const create = useCallback(async (name: string) => {
    if (!accessToken) return;
    const playlist = await API.createPlaylist(accessToken, name);
    setPlaylists(prev => [playlist, ...prev]);
    return playlist;
  }, [accessToken]);

  const remove = useCallback(async (id: string) => {
    if (!accessToken) return;
    setPlaylists(prev => prev.filter(p => p.id !== id));
    await API.deletePlaylist(accessToken, id);
  }, [accessToken]);

  const addSong = useCallback(async (playlistId: string, track: Track) => {
    if (!accessToken) return;
    const song = await API.addSongToPlaylist(accessToken, playlistId, trackToPayload(track));
    setPlaylists(prev => prev.map(p =>
      p.id === playlistId
        ? { ...p, songs: [...p.songs.filter(s => s.songId !== track.id), song] }
        : p
    ));
  }, [accessToken]);

  const removeSong = useCallback(async (playlistId: string, songId: string) => {
    if (!accessToken) return;
    setPlaylists(prev => prev.map(p =>
      p.id === playlistId
        ? { ...p, songs: p.songs.filter(s => s.songId !== songId) }
        : p
    ));
    await API.removeSongFromPlaylist(accessToken, playlistId, songId);
  }, [accessToken]);

  return { playlists, loading, create, remove, addSong, removeSong };
}
