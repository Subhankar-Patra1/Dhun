/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Home,
  Search,
  Library,
  Heart,
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Repeat,
  Repeat1,
  Shuffle,
  Volume2,
  ListMusic,
  MonitorSpeaker,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Bell,
  ChevronDown,
  X,
  Loader2,
  Maximize,
  Minimize,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useHomeFeed, useSearch, type Track } from './hooks/useSaavn';
import { getLyrics } from './api/saavn';
import * as LRClib from './api/lrclib';
import { useLikedSongs, useRecentlyPlayed, usePlaylists } from './hooks/useUserData';
import { useAuth } from './context/AuthContext';
import ProfileDropdown from './components/ProfileDropdown';
import AccountModal from './components/AccountModal';



function ImageWithFallback({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  return (
    <div className={`relative overflow-hidden ${className}`}>
      {isLoading && <div className="absolute inset-0 bg-white/5 animate-pulse" />}
      {hasError ? (
        <div className="absolute inset-0 bg-gradient-to-br from-[#1DB954] to-[#191414]" />
      ) : (
        <img
          src={src}
          alt={alt}
          className={`w-full h-full object-cover transition-opacity duration-300 ${isLoading ? 'opacity-0' : 'opacity-100'}`}
          onLoad={() => setIsLoading(false)}
          onError={() => { setIsLoading(false); setHasError(true); }}
          referrerPolicy="no-referrer"
        />
      )}
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="flex items-center bg-[#1E1E1E] rounded-[4px] h-16 overflow-hidden animate-pulse">
      <div className="w-16 h-16 bg-white/10 flex-shrink-0" />
      <div className="flex-1 px-4 flex flex-col gap-2">
        <div className="h-3 bg-white/10 rounded w-3/4" />
        <div className="h-2 bg-white/10 rounded w-1/2" />
      </div>
    </div>
  );
}

function SkeletonAlbum() {
  return (
    <div className="flex-shrink-0 w-[180px] animate-pulse">
      <div className="w-[180px] h-[180px] rounded-md bg-white/10" />
      <div className="mt-3 h-3 bg-white/10 rounded w-3/4" />
      <div className="mt-2 h-2 bg-white/10 rounded w-1/2" />
    </div>
  );
}

// Repeat icon matching Spotify's design
function RepeatIcon({ mode, size = 16 }: { mode: 'off' | 'all' | 'one'; size?: number }) {
  const color = mode !== 'off' ? '#1DB954' : 'currentColor';

  if (mode === 'one') {
    return (
      <span className="relative inline-flex items-center justify-center">
        <Repeat1 size={size} color="#1DB954" />
        <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#1DB954] block" />
      </span>
    );
  }

  return (
    <span className="relative inline-flex items-center justify-center">
      <Repeat size={size} color={color} />
      {mode === 'all' && <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#1DB954] block" />}
    </span>
  );
}

export default function App() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [volume, setVolume] = useState(70);
  const [isMuted, setIsMuted] = useState(false);
  const [isShuffle, setIsShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<'off' | 'all' | 'one'>('off');
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [isQueueOpen, setIsQueueOpen] = useState(false);
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const [view, setView] = useState<'home' | 'liked' | 'playlist'>('home');
  const [activePlaylistId, setActivePlaylistId] = useState<string | null>(null);
  const [isCreatePlaylistOpen, setIsCreatePlaylistOpen] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [isCreatingPlaylist, setIsCreatingPlaylist] = useState(false);

  // Scroll to top whenever the view changes
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [view]);
  const [isLyricsOpen, setIsLyricsOpen] = useState(false);
  const [isFullScreenLyricsOpen, setIsFullScreenLyricsOpen] = useState(false);
  const [syncedLyrics, setSyncedLyrics] = useState<{ time: number; text: string }[]>([]);
  const [plainLyrics, setPlainLyrics] = useState<string | null>(null);
  const [lyricsLoading, setLyricsLoading] = useState(false);
  const [lyricsError, setLyricsError] = useState(false);
  const [activeLyricIdx, setActiveLyricIdx] = useState(-1);
  const lyricsScrollRef = useRef<HTMLDivElement>(null);
  const lyricLineRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [queue, setQueue] = useState<Track[]>([]);
  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [dominantColor, setDominantColor] = useState<string | null>(null);
  const dominantColorRef = useRef<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const trendingScrollRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);

  // ── OS-level fullscreen ────────────────────────────────────────────────
  const toggleOSFullScreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  }, []);

  // Keep isFullScreen in sync with actual browser fullscreen state
  useEffect(() => {
    const onFSChange = () => {
      setIsFullScreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', onFSChange);
    return () => document.removeEventListener('fullscreenchange', onFSChange);
  }, []);

  // Real API data
  const { quickPicks, trending, recentlyPlayed: feedRecentlyPlayed, loading: feedLoading } = useHomeFeed();
  const { results: searchResults, loading: searchLoading } = useSearch(searchQuery);

  // User data — liked songs + recently played (real API)
  const { likedSongs, isLiked, toggle: toggleLike } = useLikedSongs();
  const { recentSongs, addRecent } = useRecentlyPlayed();
  const { playlists, create: createPlaylist } = usePlaylists();
  const { accessToken } = useAuth();

  // Build queue from all available tracks
  useEffect(() => {
    const all = [...quickPicks, ...trending, ...feedRecentlyPlayed];
    const seen = new Set<string>();
    const unique = all.filter(t => { if (seen.has(t.id)) return false; seen.add(t.id); return true; });
    setQueue(unique);
  }, [quickPicks, trending, feedRecentlyPlayed]);

  const playNext = useCallback(() => {
    if (!currentTrack || queue.length === 0) return;
    const idx = queue.findIndex(t => t.id === currentTrack.id);
    if (isShuffle) {
      let next: number;
      do { next = Math.floor(Math.random() * queue.length); } while (next === idx && queue.length > 1);
      setCurrentTrack(queue[next]);
    } else {
      setCurrentTrack(queue[(idx + 1) % queue.length]);
    }
  }, [currentTrack, queue, isShuffle]);

  const playPrev = useCallback(() => {
    if (!currentTrack || queue.length === 0) return;
    const audio = audioRef.current;
    // If more than 3s in, restart current track instead
    if (audio && audio.currentTime > 3) { audio.currentTime = 0; return; }
    const idx = queue.findIndex(t => t.id === currentTrack.id);
    setCurrentTrack(queue[(idx - 1 + queue.length) % queue.length]);
  }, [currentTrack, queue]);

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${sec.toString().padStart(2, '0')}`;
  };

  // ── Audio element control ──────────────────────────────────────────────
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onTimeUpdate = () => {
      setCurrentTime(audio.currentTime);
      setProgress(audio.duration ? (audio.currentTime / audio.duration) * 100 : 0);
    };
    const onDurationChange = () => setDuration(audio.duration || 0);
    const onEnded = () => {
      if (repeatMode === 'one') {
        audio.currentTime = 0;
        audio.play().catch(() => {});
      } else {
        setIsPlaying(false);
        setProgress(0);
        setCurrentTime(0);
        playNext();
      }
    };
    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('durationchange', onDurationChange);
    audio.addEventListener('ended', onEnded);
    return () => {
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('durationchange', onDurationChange);
      audio.removeEventListener('ended', onEnded);
    };
  }, [repeatMode, playNext]);

  // Play/pause
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) audio.play().catch(() => setIsPlaying(false));
    else audio.pause();
  }, [isPlaying]);

  // Load new track
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack?.streamUrl) return;
    audio.src = currentTrack.streamUrl;
    audio.load();
    setCurrentTime(0);
    setProgress(0);
    audio.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
    // Track recently played
    addRecent(currentTrack);
  }, [currentTrack]);

  // Volume / mute
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = isMuted ? 0 : volume / 100;
  }, [volume, isMuted]);

  const extractColor = useCallback((imageUrl: string) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = imageUrl;
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 50; canvas.height = 50;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, 50, 50);
        const data = ctx.getImageData(0, 0, 50, 50).data;
        let r = 0, g = 0, b = 0, count = 0;
        for (let i = 0; i < data.length; i += 16) {
          const pr = data[i], pg = data[i+1], pb = data[i+2];
          const brightness = (pr + pg + pb) / 3;
          if (brightness > 20 && brightness < 235) { r += pr; g += pg; b += pb; count++; }
        }
        if (count > 0) {
          const newColor = `rgb(${Math.round(r/count)},${Math.round(g/count)},${Math.round(b/count)})`;
          dominantColorRef.current = newColor;
          setDominantColor(newColor);
        }
      } catch {}
    };
  }, []);

  useEffect(() => {
    if (currentTrack?.image) extractColor(currentTrack.image);
  }, [currentTrack, extractColor]);

  // ── Lyrics fetch ───────────────────────────────────────────────────────

  useEffect(() => {
    if ((!isLyricsOpen && !isFullScreenLyricsOpen) || !currentTrack) return;
    let cancelled = false;
    setSyncedLyrics([]);
    setPlainLyrics(null);
    setLyricsError(false);
    setLyricsLoading(true);
    setActiveLyricIdx(-1);

    async function fetchLyrics() {
      try {
        // 1. Try Saavn API first (has lyrics for most Hindi songs)
        if (currentTrack!.hasLyrics) {
          try {
            const data = await getLyrics(currentTrack!.id);
            if (!cancelled && data?.lyrics) {
              setPlainLyrics(data.lyrics);
              setLyricsLoading(false);
              return;
            }
          } catch (error) {
            // JioSaavn failed, continue to LRClib fallback
            console.log('JioSaavn lyrics fetch failed, trying LRClib...', error);
          }
        }
        
        // 2. Fallback: LRClib.net — open source, returns synced LRC
        // Try the precise GET endpoint first with track metadata (most accurate)
        // For multi-artist songs, try last artist first (usually the singer, not composer)
        const artists = currentTrack!.artist.split(',').map(a => a.trim());
        const primaryArtist = artists.length > 1 ? artists[artists.length - 1] : artists[0];
        
        const lrcData = await LRClib.getLyrics(
          currentTrack!.title,
          primaryArtist,
          currentTrack!.duration,
          currentTrack!.album,
          accessToken,
        );
        
        if (!cancelled && lrcData) {
          // Prefer synced lyrics over plain lyrics
          if (lrcData.syncedLyrics) {
            const parsed = LRClib.parseLRC(lrcData.syncedLyrics);
            if (parsed.length > 0) {
              setSyncedLyrics(parsed);
              setLyricsLoading(false);
              return;
            }
          }
          if (lrcData.plainLyrics) {
            setPlainLyrics(lrcData.plainLyrics);
            setLyricsLoading(false);
            return;
          }
        }
        
        // 3. Fallback to search endpoint if GET didn't work
        const searchResults = await LRClib.searchLyrics(
          currentTrack!.title,
          primaryArtist,
          currentTrack!.album
        );
        
        if (!cancelled && searchResults.length > 0) {
          // Find best match by duration
          const bestMatch = LRClib.findBestMatch(searchResults, currentTrack!.duration);
          
          if (bestMatch) {
            if (bestMatch.syncedLyrics) {
              const parsed = LRClib.parseLRC(bestMatch.syncedLyrics);
              if (parsed.length > 0) {
                setSyncedLyrics(parsed);
                setLyricsLoading(false);
                return;
              }
            }
            if (bestMatch.plainLyrics) {
              setPlainLyrics(bestMatch.plainLyrics);
              setLyricsLoading(false);
              return;
            }
          }
        }
        
        if (!cancelled) {
          setLyricsError(true);
          setLyricsLoading(false);
        }
      } catch (error) {
        console.error('Error fetching lyrics:', error);
        if (!cancelled) {
          setLyricsError(true);
          setLyricsLoading(false);
        }
      }
    }
    fetchLyrics();
    return () => { cancelled = true; };
  }, [isLyricsOpen, isFullScreenLyricsOpen, currentTrack]);

  // ── Active lyric line tracking ─────────────────────────────────────────
  useEffect(() => {
    if (syncedLyrics.length === 0) return;
    let idx = -1;
    for (let i = 0; i < syncedLyrics.length; i++) {
      if (currentTime >= syncedLyrics[i].time) idx = i;
      else break;
    }
    if (idx !== activeLyricIdx) {
      setActiveLyricIdx(idx);
      // Auto-scroll active line into view
      if (idx >= 0 && lyricLineRefs.current[idx] && lyricsScrollRef.current) {
        lyricLineRefs.current[idx]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }, [currentTime, syncedLyrics]);

  const scrollTrending = (direction: 'left' | 'right') => {
    if (trendingScrollRef.current) {
      const { scrollLeft } = trendingScrollRef.current;
      const scrollTo = direction === 'left' ? scrollLeft - 600 : scrollLeft + 600;
      trendingScrollRef.current.scrollTo({ left: scrollTo, behavior: 'smooth' });
    }
  };

  useEffect(() => {
    const handleScroll = () => {
      if (scrollRef.current) {
        setIsScrolled(scrollRef.current.scrollTop > 20);
      }
    };
    const scrollArea = scrollRef.current;
    if (scrollArea) {
      scrollArea.addEventListener('scroll', handleScroll);
    }
    return () => {
      if (scrollArea) {
        scrollArea.removeEventListener('scroll', handleScroll);
      }
    };
  }, []);




  return (
    <div className="flex h-screen bg-[#121212] overflow-hidden select-none">
      {/* Left Sidebar */}
      <motion.aside 
        initial={false}
        animate={{ 
          width: isCollapsed ? 60 : 280,
        }}
        transition={{ 
          type: "spring", 
          stiffness: 200, 
          damping: 25,
          mass: 0.8
        }}
        className="hidden md:flex flex-col bg-[#121212] p-2 gap-2 overflow-hidden"
      >
        {isCollapsed ? (
          <div className="flex flex-col items-center h-full">
            <div className="flex items-center justify-center" style={{ minHeight: 'max(80px, calc(env(safe-area-inset-top) + 80px))' }}>
              <button 
                onClick={() => setIsCollapsed(false)}
                className="p-2 hover:bg-white/10 rounded-full text-[#B3B3B3] hover:text-white transition-colors"
                title="Expand Sidebar"
              >
                <PanelLeftOpen size={20} />
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Top Nav — Home only */}
            <div className="bg-[#1A1A1A] rounded-lg px-4 py-4 flex flex-col gap-4">
              <div className="flex items-center justify-between w-full">
                <div className="flex items-center gap-3 overflow-hidden">
                  <div className="w-8 h-8 bg-[#1DB954] rounded-full flex items-center justify-center text-black font-bold flex-shrink-0">
                    S
                  </div>
                  <motion.span
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="text-lg font-bold text-white whitespace-nowrap"
                  >
                    Sonic Curator
                  </motion.span>
                </div>
                <button
                  onClick={() => setIsCollapsed(true)}
                  className="p-1 hover:bg-white/10 rounded-full text-[#B3B3B3] hover:text-white transition-colors"
                  title="Collapse Sidebar"
                >
                  <PanelLeftClose size={20} />
                </button>
              </div>

              <nav className="flex flex-col gap-1">
                <button
                  onClick={() => setView('home')}
                  className={`flex items-center gap-4 px-2 py-2 rounded-md transition-all duration-200 ${view === 'home' ? 'text-white font-bold' : 'text-[#B3B3B3] font-medium hover:text-white'}`}
                >
                  <Home size={24} className="flex-shrink-0" />
                  <span className="text-sm">Home</span>
                </button>
              </nav>
            </div>

            {/* Your Library */}
            <div className="bg-[#1A1A1A] rounded-lg flex-1 flex flex-col overflow-hidden">
              <div className="p-4 pb-2">
                {/* Library header */}
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2 text-[#B3B3B3] hover:text-white cursor-pointer transition-colors">
                    <Library size={22} />
                    <span className="font-bold text-sm">Your Library</span>
                  </div>
                  <button
                    onClick={() => setIsCreatePlaylistOpen(true)}
                    className="w-7 h-7 flex items-center justify-center rounded-full text-[#B3B3B3] hover:text-white hover:bg-white/10 transition-colors"
                    title="Create playlist"
                  >
                    <Plus size={18} />
                  </button>
                </div>

                {/* Liked Songs pinned entry */}
                <button
                  onClick={() => setView('liked')}
                  className={`w-full flex items-center gap-3 p-2 rounded-md hover:bg-white/10 cursor-pointer transition-colors group ${view === 'liked' ? 'bg-white/10' : ''}`}
                >
                  <div className="w-10 h-10 rounded-md bg-gradient-to-br from-purple-800 to-indigo-600 flex items-center justify-center flex-shrink-0">
                    <Heart size={14} fill="white" className="text-white" />
                  </div>
                  <div className="flex-1 min-w-0 text-left">
                    <p className={`text-sm font-medium truncate ${view === 'liked' ? 'text-[#1DB954]' : 'text-white'}`}>Liked Songs</p>
                    <p className="text-xs text-[#B3B3B3]">Playlist • {likedSongs.length} songs</p>
                  </div>
                </button>
              </div>

              {/* User playlists */}
              <div className="flex-1 overflow-y-auto px-2 pb-2 custom-scrollbar">
                {playlists.length === 0 ? (
                  <div className="px-2 py-4 text-center">
                    <p className="text-xs text-[#555]">No playlists yet</p>
                    <button
                      onClick={() => setIsCreatePlaylistOpen(true)}
                      className="mt-2 text-xs text-[#B3B3B3] hover:text-white transition-colors underline"
                    >
                      Create your first playlist
                    </button>
                  </div>
                ) : (
                  playlists.map(playlist => (
                    <button
                      key={playlist.id}
                      onClick={() => { setActivePlaylistId(playlist.id); setView('playlist'); }}
                      className={`w-full flex items-center gap-3 p-2 rounded-md hover:bg-white/10 cursor-pointer transition-colors ${activePlaylistId === playlist.id && view === 'playlist' ? 'bg-white/10' : ''}`}
                    >
                      <div className="w-10 h-10 rounded-md bg-gradient-to-br from-[#1DB954]/40 to-[#1DB954]/10 flex items-center justify-center flex-shrink-0">
                        <ListMusic size={14} className="text-[#1DB954]" />
                      </div>
                      <div className="flex-1 min-w-0 text-left">
                        <p className={`text-sm font-medium truncate ${activePlaylistId === playlist.id && view === 'playlist' ? 'text-[#1DB954]' : 'text-white'}`}>
                          {playlist.name}
                        </p>
                        <p className="text-xs text-[#B3B3B3]">Playlist • {playlist.songs.length} songs</p>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          </>
        )}
      </motion.aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col relative overflow-hidden feed rounded-2xl my-2 mr-2">
        <div ref={scrollRef} className="flex-1 overflow-y-auto custom-scrollbar flex flex-col">

          {/* Colored top section â€” scrolls with content */}
          <div style={{ backgroundColor: dominantColor ?? '#121212', transition: 'background-color 1.2s ease' }}>
            <div style={{ background: 'linear-gradient(to bottom, transparent 55%, #121212 100%)' }}>

              {/* Sticky Top Bar */}
              <header
                className="sticky top-0 z-40 min-h-[80px] flex items-center justify-between px-8"
                style={{
                  paddingTop: 'max(env(safe-area-inset-top), 12px)',
                  backgroundColor: isScrolled ? (dominantColor ?? '#121212') : 'transparent',
                  transition: 'background-color 1.2s ease',
                }}
              >
                <div className="relative z-10 flex items-center gap-2">
                  <div className="flex gap-2 mr-4">
                    <button className="w-8 h-8 flex items-center justify-center bg-black/60 rounded-full hover:bg-black/80 transition-colors">
                      <ChevronLeft size={16} className="text-white" />
                    </button>
                    <button className="w-8 h-8 flex items-center justify-center bg-black/60 rounded-full hover:bg-black/80 transition-colors">
                      <ChevronRight size={16} className="text-white" />
                    </button>
                  </div>
                  <div className="relative w-[364px] group">
                    <div className="absolute left-4 top-1/2 -translate-y-1/2 text-[#B3B3B3] group-focus-within:text-white transition-colors">
                      {searchLoading ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
                    </div>
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="What do you want to listen to?"
                      className="w-full bg-[#2A2A2A] border border-transparent focus-within:border-white/40 rounded-full py-2.5 pl-12 pr-10 text-sm text-white placeholder:text-[#B3B3B3] outline-none transition-all"
                    />
                    {searchQuery && (
                      <button onClick={() => setSearchQuery("")} className="absolute right-4 top-1/2 -translate-y-1/2 text-[#B3B3B3] hover:text-white">
                        <X size={16} />
                      </button>
                    )}
                    {/* Search results dropdown */}
                    {searchQuery && searchResults.length > 0 && (
                      <div className="absolute top-full mt-2 left-0 right-0 bg-[#282828] rounded-lg shadow-2xl z-50 max-h-[400px] overflow-y-auto custom-scrollbar border border-white/10">
                        {searchResults.map((track) => (
                          <div
                            key={track.id}
                            onClick={() => { setCurrentTrack(track); setSearchQuery(''); }}
                            className="flex items-center gap-3 px-4 py-3 hover:bg-white/10 cursor-pointer transition-colors group/item"
                          >
                            <img src={track.image} alt={track.title} className="w-10 h-10 rounded object-cover flex-shrink-0" referrerPolicy="no-referrer" />
                            <div className="flex-1 min-w-0">
                              <p className={`text-sm font-medium truncate ${currentTrack?.id === track.id ? 'text-[#1DB954]' : 'text-white'}`}>{track.title}</p>
                              <p className="text-xs text-[#B3B3B3] truncate">{track.artist}</p>
                            </div>
                            <span className="text-xs text-[#B3B3B3] flex-shrink-0">{Math.floor(track.duration / 60)}:{String(track.duration % 60).padStart(2, '0')}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <div className="relative z-10 flex items-center gap-4">
                  <button className="w-8 h-8 flex items-center justify-center bg-[#1A1A1A] rounded-full text-[#B3B3B3] hover:text-white transition-colors">
                    <Bell size={18} />
                  </button>
                  <ProfileDropdown onOpenAccount={() => setIsAccountOpen(true)} />
                </div>
              </header>

              {/* Quick Picks — home only */}
              {view === 'home' && (
              <div className="px-8 pb-8">
                <h2 className="text-2xl font-bold text-white mb-5">Your Quick Picks</h2>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-2 reveal-section">
                  {feedLoading
                    ? Array.from({ length: 8 }).map((_, i) => <SkeletonCard key={i} />)
                    : quickPicks.map((pick) => (
                    <motion.div
                      key={pick.id}
                      onClick={() => { setCurrentTrack(pick); }}
                      className={`group relative flex items-center bg-[#1E1E1E] hover:bg-[#2A2A2A] rounded-[4px] h-16 overflow-hidden cursor-pointer transition-all duration-150 interactive-element card-hover ${currentTrack?.id === pick.id ? 'border-l-[3px] border-[#1DB954]' : ''}`}
                    >
                      <ImageWithFallback src={pick.image} alt={pick.title} className="w-16 h-16 flex-shrink-0 rounded-l-[4px]" />
                      <div className="flex-1 px-4 flex flex-col gap-[2px] min-w-0">
                        <span className={`text-sm font-bold truncate ${currentTrack?.id === pick.id ? 'text-[#1DB954]' : 'text-white'}`}>{pick.title}</span>
                        <span className="text-xs text-[#B3B3B3] truncate">{pick.artist}</span>
                      </div>
                      <div className={`absolute right-4 transition-all duration-200 ${currentTrack?.id === pick.id ? 'opacity-100 scale-100' : 'opacity-0 scale-75 group-hover:opacity-100 group-hover:scale-100'}`}>
                        {currentTrack?.id === pick.id && isPlaying ? (
                          <div className="flex items-end gap-[2px] h-4 mb-1">
                            <motion.div animate={{ height: [4, 12, 6, 14, 8] }} transition={{ repeat: Infinity, duration: 0.6 }} className="w-[3px] bg-[#1DB954] rounded-full" />
                            <motion.div animate={{ height: [14, 6, 12, 4, 10] }} transition={{ repeat: Infinity, duration: 0.7 }} className="w-[3px] bg-[#1DB954] rounded-full" />
                            <motion.div animate={{ height: [8, 14, 4, 10, 6] }} transition={{ repeat: Infinity, duration: 0.5 }} className="w-[3px] bg-[#1DB954] rounded-full" />
                          </div>
                        ) : (
                          <button onClick={(e) => { e.stopPropagation(); setCurrentTrack(pick); }} className="w-10 h-10 bg-[#1DB954] rounded-full flex items-center justify-center shadow-xl hover:scale-105 transition-transform text-black button-hover">
                            <Play fill="currentColor" size={16} className="ml-0.5" />
                          </button>
                        )}
                      </div>
                    </motion.div>
                  ))}
                </div>
              </div>
              )}

            </div>{/* end gradient */}
          </div>{/* end colored section */}

          {/* Black section â€” everything below */}
          {view === 'home' && (
          <div className="px-8 py-6 bg-[#121212] flex-1">

            {/* Feature Banners */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8 reveal-section">
              <div className="relative h-[200px] rounded-xl overflow-hidden cursor-pointer group bg-gradient-to-br from-[#1a0533] via-[#0d1b4b] to-[#001a33] interactive-element card-hover">
                <div className="absolute -right-10 -top-10 w-40 h-40 pointer-events-none" style={{ background: 'radial-gradient(circle, rgba(255,255,255,0.08), transparent)' }} />
                <svg className="absolute right-0 top-0 w-1/2 h-full opacity-15 pointer-events-none" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg"><path fill="white" d="M44.7,-76.4C58.1,-69.2,69.2,-58.1,76.4,-44.7C83.6,-31.3,86.9,-15.7,85.3,-0.9C83.7,13.8,77.3,27.7,68.2,39.3C59.1,50.9,47.3,60.2,34.1,67.3C20.9,74.4,6.3,79.2,-8.1,77.8C-22.5,76.4,-36.7,68.8,-48.6,58.8C-60.5,48.8,-70.1,36.4,-75.4,22.4C-80.7,8.4,-81.7,-7.2,-77.3,-21.5C-72.9,-35.8,-63.1,-48.8,-50.7,-56.4C-38.3,-64.1,-23.3,-66.4,-9.1,-71.1C5.1,-75.8,19.3,-82.9,33.9,-82.9C48.5,-82.9,63.5,-75.8,44.7,-76.4Z" transform="translate(100 100)" /></svg>
                <div className="relative z-10 p-7 h-full flex flex-col justify-between">
                  <div>
                    <div className="bg-white/15 rounded-full px-3 py-1 inline-block mb-3"><span className="text-[10px] font-black uppercase tracking-widest text-white">Daily Mix</span></div>
                    <h3 className="text-3xl font-black text-white italic leading-[1.1] max-w-[70%]">Your Daily Sonic Mix</h3>
                    <p className="text-xs text-white/70 mt-2 max-w-[200px] leading-relaxed">A personalized mix of tracks you love and new discoveries.</p>
                  </div>
                  <button className="bg-white text-black rounded-full px-6 py-2 text-sm font-bold uppercase tracking-wide hover:scale-105 transition-transform button-hover w-fit">Listen Now</button>
                </div>
              </div>
              <div className="relative h-[200px] rounded-xl overflow-hidden cursor-pointer group bg-gradient-to-br from-[#003322] via-[#001a44] to-[#1a0022] interactive-element card-hover">
                <div className="absolute -right-10 -top-10 w-40 h-40 pointer-events-none" style={{ background: 'radial-gradient(circle, rgba(255,255,255,0.08), transparent)' }} />
                <svg className="absolute right-0 top-0 w-1/2 h-full opacity-15 pointer-events-none" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg"><path fill="white" d="M39.9,-65.7C52.1,-59.1,62.6,-48.5,69.5,-35.9C76.4,-23.3,79.7,-8.6,78.2,5.4C76.7,19.4,70.4,32.7,61.1,43.9C51.8,55.1,39.5,64.2,25.8,69.1C12.1,74,-3,74.7,-17.6,71.5C-32.2,68.3,-46.3,61.2,-57.4,50.7C-68.5,40.2,-76.6,26.3,-79.3,11.4C-82,-3.5,-79.3,-19.4,-72.1,-33C-64.9,-46.6,-53.2,-57.9,-40.1,-64.1C-27,-70.3,-13.5,-71.4,0.4,-72.1C14.3,-72.8,28.6,-73.1,39.9,-65.7Z" transform="translate(100 100)" /></svg>
                <div className="relative z-10 p-7 h-full flex flex-col justify-between">
                  <div>
                    <div className="bg-white/15 rounded-full px-3 py-1 inline-block mb-3"><span className="text-[10px] font-black uppercase tracking-widest text-white">New Releases</span></div>
                    <h3 className="text-3xl font-black text-white italic leading-[1.1] max-w-[70%]">New Hits Friday</h3>
                    <p className="text-xs text-white/70 mt-2 max-w-[200px] leading-relaxed">Check out the latest tracks from your favorite artists.</p>
                  </div>
                  <button className="bg-white text-black rounded-full px-6 py-2 text-sm font-bold uppercase tracking-wide hover:scale-105 transition-transform button-hover w-fit">Explore</button>
                </div>
              </div>
            </div>

            {/* Trending Now */}
            <section className="mb-10 group/section relative reveal-section">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-2xl font-bold text-white">Trending Now</h2>
                <button className="text-xs font-bold text-[#B3B3B3] uppercase tracking-widest hover:text-white transition-colors interactive-element">Show all</button>
              </div>
              <div className="relative">
                <button onClick={() => scrollTrending('left')} className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-1/2 z-10 w-10 h-10 rounded-full bg-black/80 backdrop-blur flex items-center justify-center text-white opacity-0 group-hover/section:opacity-100 transition-opacity hover:scale-105 hidden md:flex interactive-element button-hover"><ChevronLeft size={24} /></button>
                <button onClick={() => scrollTrending('right')} className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 z-10 w-10 h-10 rounded-full bg-black/80 backdrop-blur flex items-center justify-center text-white opacity-0 group-hover/section:opacity-100 transition-opacity hover:scale-105 hidden md:flex interactive-element button-hover"><ChevronRight size={24} /></button>
                <div ref={trendingScrollRef} className="flex gap-6 overflow-x-auto pb-4 no-scrollbar scroll-smooth snap-x snap-mandatory">
                  {feedLoading
                    ? Array.from({ length: 6 }).map((_, i) => <SkeletonAlbum key={i} />)
                    : trending.map((track) => (
                    <div key={track.id} onClick={() => setCurrentTrack(track)} className="group flex-shrink-0 w-[180px] snap-start cursor-pointer interactive-element card-hover">
                      <div className="relative w-[180px] h-[180px] rounded-md overflow-hidden shadow-2xl">
                        <ImageWithFallback src={track.image} alt={track.title} className="w-full h-full transition-all duration-300 group-hover:brightness-50" />
                        <div className={`absolute bottom-2 right-2 transition-all duration-200 ${currentTrack?.id === track.id ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0'}`}>
                          <button onClick={(e) => { e.stopPropagation(); setCurrentTrack(track); }} className="w-12 h-12 bg-[#1DB954] rounded-full flex items-center justify-center shadow-[0_8px_24px_rgba(0,0,0,0.5)] hover:scale-105 transition-transform text-black button-hover"><Play fill="currentColor" size={18} className="ml-0.5" /></button>
                        </div>
                      </div>
                      <div className="mt-3">
                        <h4 className={`text-sm font-bold truncate ${currentTrack?.id === track.id ? 'text-[#1DB954]' : 'text-white'}`}>{track.title}</h4>
                        <p className="text-xs text-[#B3B3B3] mt-1 truncate">{track.artist}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* Recently Played */}
            <section className="mb-24 group/section relative reveal-section">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-2xl font-bold text-white">Recently Played</h2>
                <button className="text-xs font-bold text-[#B3B3B3] uppercase tracking-widest hover:text-white transition-colors interactive-element">Show all</button>
              </div>
              <div className="flex gap-6 overflow-x-auto pb-4 no-scrollbar scroll-smooth snap-x snap-mandatory">
                {feedLoading
                  ? Array.from({ length: 6 }).map((_, i) => <SkeletonAlbum key={i} />)
                  : (recentSongs.length > 0 ? recentSongs.map(s => ({
                      id: s.songId, title: s.title, artist: s.artist,
                      image: s.image, album: s.album ?? '', duration: s.duration ?? 0,
                      streamUrl: '', hasLyrics: false,
                    })) : feedRecentlyPlayed).map((track) => (
                  <div key={track.id} onClick={() => {
                    // If from recentSongs, find full track in queue for streamUrl
                    const full = queue.find(q => q.id === track.id) ?? track;
                    setCurrentTrack(full);
                  }} className="group flex-shrink-0 w-[180px] snap-start cursor-pointer interactive-element card-hover">
                    <div className="relative w-[180px] h-[180px] rounded-md overflow-hidden shadow-2xl">
                      <ImageWithFallback src={track.image} alt={track.title} className="w-full h-full transition-all duration-300 group-hover:brightness-50" />
                      <div className={`absolute bottom-2 right-2 transition-all duration-200 ${currentTrack?.id === track.id ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0'}`}>
                        <button onClick={(e) => { e.stopPropagation(); const full = queue.find(q => q.id === track.id) ?? track; setCurrentTrack(full); }} className="w-12 h-12 bg-[#1DB954] rounded-full flex items-center justify-center shadow-[0_8px_24px_rgba(0,0,0,0.5)] hover:scale-105 transition-transform text-black button-hover"><Play fill="currentColor" size={18} className="ml-0.5" /></button>
                      </div>
                    </div>
                    <div className="mt-3">
                      <h4 className={`text-sm font-bold truncate ${currentTrack?.id === track.id ? 'text-[#1DB954]' : 'text-white'}`}>{track.title}</h4>
                      <p className="text-xs text-[#B3B3B3] mt-1 truncate">{track.artist}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>

          </div>)}  {/* end black section / home view */}

          {/* ── Liked Songs View ─────────────────────────────────────── */}
          {view === 'liked' && (
            <div className="px-8 py-6 flex-1">
              {/* Header */}
              <div className="flex items-end gap-6 mb-8">
                <div className="w-48 h-48 rounded-xl bg-gradient-to-br from-purple-800 to-indigo-600 flex items-center justify-center flex-shrink-0 shadow-2xl">
                  <Heart size={64} fill="white" className="text-white" />
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-[#B3B3B3] mb-2">Playlist</p>
                  <h1 className="text-5xl font-black text-white mb-4">Liked Songs</h1>
                  <p className="text-sm text-[#B3B3B3]">{likedSongs.length} songs</p>
                </div>
              </div>

              {/* Songs list */}
              {likedSongs.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 gap-4">
                  <Heart size={48} className="text-[#B3B3B3]" />
                  <p className="text-white font-bold text-lg">Songs you like will appear here</p>
                  <p className="text-[#B3B3B3] text-sm">Save songs by tapping the heart icon</p>
                  <button onClick={() => setView('home')} className="mt-2 px-6 py-2 bg-white text-black font-bold rounded-full text-sm hover:scale-105 transition-transform">
                    Find songs
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-1">
                  {likedSongs.map((song, i) => {
                    const track = { id: song.songId, title: song.title, artist: song.artist, image: song.image, album: song.album ?? '', duration: song.duration ?? 0, streamUrl: '', hasLyrics: false };
                    const full = queue.find(q => q.id === song.songId) ?? track;
                    return (
                      <div
                        key={song.id}
                        onClick={() => setCurrentTrack(full)}
                        className={`group flex items-center gap-4 px-4 py-2 rounded-lg hover:bg-white/10 cursor-pointer transition-colors ${currentTrack?.id === song.songId ? 'bg-white/5' : ''}`}
                      >
                        <span className="w-5 text-center text-sm text-[#B3B3B3] group-hover:hidden">{i + 1}</span>
                        <Play size={14} fill="currentColor" className="hidden group-hover:block text-white w-5 flex-shrink-0" />
                        <ImageWithFallback src={song.image} alt={song.title} className="w-10 h-10 rounded flex-shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className={`text-sm font-medium truncate ${currentTrack?.id === song.songId ? 'text-[#1DB954]' : 'text-white'}`}>{song.title}</p>
                          <p className="text-xs text-[#B3B3B3] truncate">{song.artist}</p>
                        </div>
                        <span className="text-xs text-[#B3B3B3] flex-shrink-0">{Math.floor((song.duration ?? 0) / 60)}:{String((song.duration ?? 0) % 60).padStart(2, '0')}</span>
                        <button onClick={e => { e.stopPropagation(); toggleLike(full); }} className="opacity-0 group-hover:opacity-100 transition-opacity text-[#1DB954] ml-2">
                          <Heart size={16} fill="currentColor" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ── Playlist View ─────────────────────────────────────────── */}
          {view === 'playlist' && (() => {
            const playlist = playlists.find(p => p.id === activePlaylistId);
            if (!playlist) return null;
            return (
              <div className="px-8 py-6 flex-1">
                {/* Header */}
                <div className="flex items-end gap-6 mb-8">
                  <div className="w-48 h-48 rounded-xl bg-gradient-to-br from-[#1DB954]/40 to-[#1DB954]/10 flex items-center justify-center flex-shrink-0 shadow-2xl">
                    <ListMusic size={64} className="text-[#1DB954]" />
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-[#B3B3B3] mb-2">Playlist</p>
                    <h1 className="text-5xl font-black text-white mb-4">{playlist.name}</h1>
                    <p className="text-sm text-[#B3B3B3]">{playlist.songs.length} songs</p>
                  </div>
                </div>

                {/* Songs */}
                {playlist.songs.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-20 gap-4">
                    <ListMusic size={48} className="text-[#B3B3B3]" />
                    <p className="text-white font-bold text-lg">This playlist is empty</p>
                    <p className="text-[#B3B3B3] text-sm">Search for songs and add them here</p>
                    <button onClick={() => setView('home')} className="mt-2 px-6 py-2 bg-white text-black font-bold rounded-full text-sm hover:scale-105 transition-transform">
                      Find songs
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col gap-1">
                    {playlist.songs.map((song, i) => {
                      const full = queue.find(q => q.id === song.songId) ?? { id: song.songId, title: song.title, artist: song.artist, image: song.image, album: song.album ?? '', duration: song.duration ?? 0, streamUrl: '', hasLyrics: false };
                      return (
                        <div
                          key={song.id}
                          onClick={() => setCurrentTrack(full)}
                          className={`group flex items-center gap-4 px-4 py-2 rounded-lg hover:bg-white/10 cursor-pointer transition-colors ${currentTrack?.id === song.songId ? 'bg-white/5' : ''}`}
                        >
                          <span className="w-5 text-center text-sm text-[#B3B3B3] group-hover:hidden">{i + 1}</span>
                          <Play size={14} fill="currentColor" className="hidden group-hover:block text-white w-5 flex-shrink-0" />
                          <ImageWithFallback src={song.image} alt={song.title} className="w-10 h-10 rounded flex-shrink-0" />
                          <div className="flex-1 min-w-0">
                            <p className={`text-sm font-medium truncate ${currentTrack?.id === song.songId ? 'text-[#1DB954]' : 'text-white'}`}>{song.title}</p>
                            <p className="text-xs text-[#B3B3B3] truncate">{song.artist}</p>
                          </div>
                          <span className="text-xs text-[#B3B3B3] flex-shrink-0">{Math.floor((song.duration ?? 0) / 60)}:{String((song.duration ?? 0) % 60).padStart(2, '0')}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}

        </div>{/* end scrollRef */}
      </main>

      {/* ── Player ─────────────────────────────────────────────────────── */}
      <AnimatePresence>
        {currentTrack && (
          <>
            {/* Full-screen player */}
            <AnimatePresence>
              {isFullScreen && (
                <motion.div
                  key="fullscreen"
                  initial={{ y: '100%', scale: 0.92, borderRadius: '24px' }}
                  animate={{ y: 0, scale: 1, borderRadius: '0px' }}
                  exit={{ y: '100%', scale: 0.92, borderRadius: '24px' }}
                  transition={{ type: 'spring', stiffness: 280, damping: 30, mass: 0.9 }}
                  style={{
                    transformOrigin: 'bottom center',
                    background: dominantColor
                      ? `linear-gradient(to bottom, ${dominantColor} 0%, #121212 60%)`
                      : '#121212',
                  }}
                  className="fixed inset-0 z-[200] flex flex-col overflow-hidden"
                >
                  {/* Top bar */}
                  <div className="flex items-center justify-between px-6 pt-8 pb-4">
                    <button
                      onClick={() => toggleOSFullScreen()}
                      className="text-white/70 hover:text-white transition-colors"
                      aria-label="Minimise player"
                    >
                      <Minimize size={22} />
                    </button>
                    <div className="text-center">
                      <p className="text-xs font-bold uppercase tracking-widest text-white/60">Now Playing</p>
                      <p className="text-sm font-bold text-white mt-0.5 truncate max-w-[200px]">{currentTrack.album || currentTrack.artist}</p>
                    </div>
                    <button 
                      onClick={() => setIsFullScreenLyricsOpen(!isFullScreenLyricsOpen)}
                      className={`transition-colors ${isFullScreenLyricsOpen ? 'text-[#1DB954]' : 'text-white/70 hover:text-white'}`}
                      aria-label="Toggle Lyrics"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="m11 7.601-5.994 8.19a1 1 0 0 0 .1 1.298l.817.818a1 1 0 0 0 1.314.087L15.09 12"/>
                        <path d="M16.5 21.174C15.5 20.5 14.372 20 13 20c-2.058 0-3.928 2.356-6 2-2.072-.356-2.775-3.369-1.5-4.5"/>
                        <circle cx="16" cy="7" r="5"/>
                      </svg>
                    </button>
                  </div>

                  {/* Main content area - conditional layout */}
                  {!isFullScreenLyricsOpen ? (
                    <>
                      {/* Album art - centered */}
                      <div className="flex-1 flex items-center justify-center px-10">
                        <motion.div
                          animate={isPlaying ? { scale: 1 } : { scale: 0.88 }}
                          transition={{ type: 'spring', stiffness: 200, damping: 20 }}
                          className="w-full max-w-[340px] aspect-square rounded-2xl overflow-hidden shadow-[0_32px_80px_rgba(0,0,0,0.8)]"
                        >
                          <ImageWithFallback src={currentTrack.image} alt={currentTrack.title} className="w-full h-full" />
                        </motion.div>
                      </div>
                    </>
                  ) : (
                    <>
                      {/* Lyrics view with centered lyrics and bottom-left thumbnail */}
                      <div className="flex-1 flex flex-col items-center justify-center px-6 overflow-hidden relative">
                        {/* Centered Lyrics content */}
                        <div className="w-full max-w-3xl flex-1 flex flex-col min-w-0 overflow-hidden">
                          <div ref={lyricsScrollRef} className="flex-1 overflow-y-auto no-scrollbar py-8">
                            {lyricsLoading && (
                              <div className="flex flex-col items-center justify-center h-full gap-3">
                                <Loader2 size={32} className="animate-spin text-[#1DB954]" />
                                <p className="text-sm text-white/50">Fetching lyrics…</p>
                              </div>
                            )}
                            {!lyricsLoading && lyricsError && (
                              <div className="flex flex-col items-center justify-center h-full gap-4 text-center">
                                <p className="text-white/40 text-lg font-bold">No lyrics found</p>
                                <p className="text-white/20 text-sm">for &ldquo;{currentTrack.title}&rdquo;</p>
                              </div>
                            )}
                            {!lyricsLoading && !lyricsError && syncedLyrics.length > 0 && (
                              <div className="space-y-2">
                                {syncedLyrics.map((line, i) => (
                                  <button
                                    key={i}
                                    ref={el => { lyricLineRefs.current[i] = el; }}
                                    onClick={() => {
                                      const audio = audioRef.current;
                                      if (audio) {
                                        audio.currentTime = line.time;
                                        if (!isPlaying) setIsPlaying(true);
                                      }
                                    }}
                                    className={`w-full text-center px-4 py-2 rounded-xl transition-all duration-300 ${
                                      i === activeLyricIdx ? 'opacity-100' : i < activeLyricIdx ? 'opacity-20 hover:opacity-50' : 'opacity-35 hover:opacity-60'
                                    }`}
                                  >
                                    <span className={`block leading-tight font-black transition-all duration-300 ${
                                      i === activeLyricIdx ? 'text-white text-4xl' : 'text-white text-2xl'
                                    }`}>
                                      {line.text}
                                    </span>
                                  </button>
                                ))}
                                <div className="h-40" />
                              </div>
                            )}
                            {!lyricsLoading && !lyricsError && syncedLyrics.length === 0 && plainLyrics && (
                              <div className="space-y-1 text-center">
                                {plainLyrics.split('\n').map((line, i) => (
                                  <p key={i} className={`leading-relaxed ${line.trim() === '' ? 'h-5' : 'text-xl font-bold text-white/70 py-1'}`}>
                                    {line}
                                  </p>
                                ))}
                                <div className="h-16" />
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Small thumbnail in bottom-left corner, above track info */}
                        <div className="absolute bottom-0 left-6 pb-2">
                          <motion.div
                            initial={{ scale: 1 }}
                            animate={{ scale: isPlaying ? 1 : 0.95 }}
                            transition={{ type: 'spring', stiffness: 200, damping: 20 }}
                            className="w-24 h-24 rounded-lg overflow-hidden shadow-[0_8px_24px_rgba(0,0,0,0.6)]"
                          >
                            <ImageWithFallback src={currentTrack.image} alt={currentTrack.title} className="w-full h-full" />
                          </motion.div>
                        </div>
                      </div>
                    </>
                  )}

                  {/* Track info + like */}
                  <div className="px-8 pt-6 pb-2 flex items-center justify-between">
                    <div className="min-w-0">
                      <h2 className="text-2xl font-black text-white truncate">{currentTrack.title}</h2>
                      <p className="text-base text-white/60 mt-1 truncate">{currentTrack.artist}</p>
                    </div>
                    <button
                      onClick={() => currentTrack && toggleLike(currentTrack)}
                      className={`ml-4 flex-shrink-0 transition-colors ${currentTrack && isLiked(currentTrack.id) ? 'text-[#1DB954]' : 'text-white/60 hover:text-white'}`}
                      aria-label="Like"
                    >
                      <Heart size={26} fill={currentTrack && isLiked(currentTrack.id) ? 'currentColor' : 'none'} />
                    </button>
                  </div>

                  {/* Seek bar */}
                  <div className="px-8 pb-2 seek-container">
                    <input
                      type="range" min="0" max="100" value={progress}
                      onChange={(e) => {
                        const val = parseInt(e.target.value);
                        setProgress(val);
                        const audio = audioRef.current;
                        if (audio && audio.duration) audio.currentTime = (val / 100) * audio.duration;
                      }}
                      aria-label="Seek"
                      className="w-full"
                      style={{ background: `linear-gradient(to right, #fff ${progress}%, rgba(255,255,255,0.2) ${progress}%)` }}
                    />
                    <div className="flex justify-between mt-1">
                      <span className="text-xs text-white/50 tabular-nums">{formatTime(currentTime)}</span>
                      <span className="text-xs text-white/50 tabular-nums">{formatTime(duration)}</span>
                    </div>
                  </div>

                  {/* Controls */}
                  <div className="px-8 pb-4 flex items-center justify-between">
                    <button
                      onClick={() => setIsShuffle(!isShuffle)}
                      className={`w-8 h-8 flex items-center justify-center transition-colors ${isShuffle ? 'text-[#1DB954]' : 'text-white/60 hover:text-white'}`}
                      aria-label="Shuffle"
                    >
                      <Shuffle size={22} />
                    </button>
                    <button
                      onClick={() => playPrev()}
                      className="text-white/80 hover:text-white transition-colors"
                      aria-label="Previous"
                    >
                      <SkipBack size={32} fill="currentColor" />
                    </button>
                    <button
                      onClick={() => setIsPlaying(!isPlaying)}
                      className="w-16 h-16 bg-white text-black rounded-full flex items-center justify-center hover:scale-105 transition-transform shadow-xl"
                      aria-label={isPlaying ? 'Pause' : 'Play'}
                    >
                      {isPlaying
                        ? <Pause size={28} fill="currentColor" />
                        : <Play size={28} fill="currentColor" className="ml-1" />}
                    </button>
                    <button
                      onClick={() => playNext()}
                      className="text-white/80 hover:text-white transition-colors"
                      aria-label="Next"
                    >
                      <SkipForward size={32} fill="currentColor" />
                    </button>
                    <button
                      onClick={() => setRepeatMode(m => m === 'off' ? 'all' : m === 'all' ? 'one' : 'off')}
                      className={`w-8 h-8 flex items-center justify-center relative transition-colors ${repeatMode !== 'off' ? 'text-[#1DB954]' : 'text-white/60 hover:text-white'}`}
                      aria-label={`Repeat: ${repeatMode}`}
                    >
                      <RepeatIcon mode={repeatMode} size={22} />
                    </button>
                  </div>

                  {/* Volume — compact row above safe-area bottom */}
                  <div className="px-8 pb-10 flex items-center justify-center gap-3 volume-container">
                    <button onClick={() => setIsMuted(!isMuted)} className="text-white/50 hover:text-white transition-colors flex-shrink-0" aria-label="Mute">
                      <Volume2 size={16} className={isMuted ? 'opacity-30' : ''} />
                    </button>
                    <input
                      type="range" min="0" max="100" value={isMuted ? 0 : volume}
                      onChange={(e) => { setVolume(parseInt(e.target.value)); setIsMuted(false); }}
                      aria-label="Volume"
                      className="w-40"
                      style={{ background: `linear-gradient(to right, rgba(255,255,255,0.8) ${isMuted ? 0 : volume}%, rgba(255,255,255,0.2) ${isMuted ? 0 : volume}%)` }}
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Mini bar — always visible when track is loaded */}
            <motion.footer
              initial={{ y: 100 }}
              animate={{ y: isFullScreen ? 100 : 0, opacity: isFullScreen ? 0 : 1 }}
              exit={{ y: 100 }}
              transition={{ type: 'spring', stiffness: 280, damping: 30, mass: 0.9 }}
              className="fixed bottom-0 left-0 right-0 h-[90px] bg-[#181818] border-t border-white/10 grid grid-cols-3 items-center px-4 z-[100]"
            >
              {/* Left: Track Info — click to open full screen */}
              <div
                className="flex items-center gap-3 w-full min-w-0 cursor-pointer group/info"
                onClick={() => toggleOSFullScreen()}
              >
                <div className="relative flex-shrink-0">
                  <ImageWithFallback src={currentTrack.image} alt={currentTrack.title} className="w-14 h-14 rounded shadow-lg" />
                  {isPlaying && (
                    <div className="absolute inset-0 flex items-end justify-center pb-1 gap-[2px] bg-black/30 rounded">
                      <motion.div animate={{ height: [3,10,5,12,7] }} transition={{ repeat: Infinity, duration: 0.6 }} className="w-[3px] bg-[#1DB954] rounded-full" />
                      <motion.div animate={{ height: [10,4,12,3,9] }} transition={{ repeat: Infinity, duration: 0.7 }} className="w-[3px] bg-[#1DB954] rounded-full" />
                      <motion.div animate={{ height: [6,12,3,10,5] }} transition={{ repeat: Infinity, duration: 0.5 }} className="w-[3px] bg-[#1DB954] rounded-full" />
                    </div>
                  )}
                </div>
                <div className="flex flex-col min-w-0">
                  <h5 className="text-sm font-medium text-white group-hover/info:underline truncate max-w-[140px]">{currentTrack.title}</h5>
                  <p className="text-xs text-[#B3B3B3] truncate">{currentTrack.artist}</p>
                </div>
                <button
                  onClick={(e) => { e.stopPropagation(); currentTrack && toggleLike(currentTrack); }}
                  className={`ml-3 flex-shrink-0 transition-colors ${currentTrack && isLiked(currentTrack.id) ? 'text-[#1DB954]' : 'text-[#B3B3B3] hover:text-white'}`}
                  aria-label="Like"
                >
                  <Heart size={16} fill={currentTrack && isLiked(currentTrack.id) ? 'currentColor' : 'none'} />
                </button>
              </div>

              {/* Center: Controls */}
              <div className="flex flex-col items-center gap-2 w-full max-w-[600px] mx-auto">
                <div className="flex items-center gap-6">
                  <button onClick={() => setIsShuffle(!isShuffle)} aria-label="Shuffle" className={`transition-colors ${isShuffle ? 'text-[#1DB954]' : 'text-[#B3B3B3] hover:text-white'}`}>
                    <Shuffle size={18} />
                  </button>
                  <button onClick={() => playPrev()} aria-label="Previous" className="text-[#B3B3B3] hover:text-white transition-colors">
                    <SkipBack size={20} fill="currentColor" />
                  </button>
                  <button onClick={() => setIsPlaying(!isPlaying)} aria-label={isPlaying ? 'Pause' : 'Play'} className="w-8 h-8 bg-white text-black rounded-full flex items-center justify-center hover:scale-105 transition-transform">
                    {isPlaying ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" className="ml-0.5" />}
                  </button>
                  <button onClick={() => playNext()} aria-label="Next" className="text-[#B3B3B3] hover:text-white transition-colors">
                    <SkipForward size={20} fill="currentColor" />
                  </button>
                  <button onClick={() => setRepeatMode(m => m === 'off' ? 'all' : m === 'all' ? 'one' : 'off')} aria-label={`Repeat: ${repeatMode}`} className={`relative translate-y-0.5 transition-colors ${repeatMode !== 'off' ? 'text-[#1DB954]' : 'text-[#B3B3B3] hover:text-white'}`}>
                    <RepeatIcon mode={repeatMode} size={20} />
                  </button>
                </div>
                <div className="flex items-center gap-2 w-full seek-container">
                  <span className="text-[11px] text-[#B3B3B3] w-10 text-right tabular-nums">{formatTime(currentTime)}</span>
                  <input
                    type="range" min="0" max="100" value={progress}
                    onChange={(e) => {
                      const val = parseInt(e.target.value);
                      setProgress(val);
                      const audio = audioRef.current;
                      if (audio && audio.duration) audio.currentTime = (val / 100) * audio.duration;
                    }}
                    aria-label="Seek"
                    className="flex-1"
                    style={{ background: `linear-gradient(to right, #fff ${progress}%, #4D4D4D ${progress}%)` }}
                  />
                  <span className="text-[11px] text-[#B3B3B3] w-10 tabular-nums">{formatTime(duration)}</span>
                </div>
              </div>

              {/* Right: Volume + expand */}
              <div className="flex items-center justify-end gap-3 w-full">
                <button onClick={() => setIsQueueOpen(o => !o)} className={`transition-colors ${isQueueOpen ? 'text-[#1DB954]' : 'text-[#B3B3B3] hover:text-white'}`} aria-label="Queue"><ListMusic size={16} /></button>
                {/* Lyrics */}
                <button onClick={() => setIsLyricsOpen(o => !o)} className={`transition-colors ${isLyricsOpen ? 'text-[#1DB954]' : 'text-[#B3B3B3] hover:text-white'}`} aria-label="Lyrics">
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m11 7.601-5.994 8.19a1 1 0 0 0 .1 1.298l.817.818a1 1 0 0 0 1.314.087L15.09 12"/>
                    <path d="M16.5 21.174C15.5 20.5 14.372 20 13 20c-2.058 0-3.928 2.356-6 2-2.072-.356-2.775-3.369-1.5-4.5"/>
                    <circle cx="16" cy="7" r="5"/>
                  </svg>
                </button>
                <button className="text-[#B3B3B3] hover:text-white transition-colors" aria-label="Devices"><MonitorSpeaker size={16} /></button>
                <div className="flex items-center gap-2 w-28 volume-container">
                  <button onClick={() => setIsMuted(!isMuted)} aria-label="Mute" className="text-[#B3B3B3] hover:text-white transition-colors">
                    <Volume2 size={16} className={isMuted || volume === 0 ? 'opacity-40' : ''} />
                  </button>
                  <input
                    type="range" min="0" max="100" value={isMuted ? 0 : volume}
                    onChange={(e) => { setVolume(parseInt(e.target.value)); setIsMuted(false); }}
                    aria-label="Volume"
                    className="w-20"
                    style={{ background: `linear-gradient(to right, #1DB954 ${isMuted ? 0 : volume}%, #4D4D4D ${isMuted ? 0 : volume}%)` }}
                  />
                </div>
                <button
                  onClick={() => toggleOSFullScreen()}
                  className="text-[#B3B3B3] hover:text-white transition-colors"
                  aria-label="Full screen player"
                >
                  <Maximize size={16} />
                </button>
              </div>
            </motion.footer>
          </>
        )}
      </AnimatePresence>

      {/* Queue Panel */}
      <AnimatePresence>
        {isQueueOpen && (
          <motion.div
            key="queue"
            initial={{ x: '100%', opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '100%', opacity: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            className="fixed right-0 top-0 bottom-[90px] w-[340px] bg-[#121212] border-l border-white/10 z-[150] flex flex-col"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
              <h3 className="text-base font-bold text-white">Queue</h3>
              <button onClick={() => setIsQueueOpen(false)} className="text-[#B3B3B3] hover:text-white transition-colors">
                <X size={18} />
              </button>
            </div>

            {/* Now playing */}
            {currentTrack && (
              <div className="px-5 pt-4 pb-2">
                <p className="text-xs font-bold text-[#1DB954] uppercase tracking-widest mb-3">Now Playing</p>
                <div className="flex items-center gap-3 bg-white/5 rounded-lg p-2">
                  <ImageWithFallback src={currentTrack.image} alt={currentTrack.title} className="w-10 h-10 rounded flex-shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#1DB954] truncate">{currentTrack.title}</p>
                    <p className="text-xs text-[#B3B3B3] truncate">{currentTrack.artist}</p>
                  </div>
                  {isPlaying && (
                    <div className="flex items-end gap-[2px] h-4 ml-auto flex-shrink-0">
                      <motion.div animate={{ height: [3,10,5,12,7] }} transition={{ repeat: Infinity, duration: 0.6 }} className="w-[3px] bg-[#1DB954] rounded-full" />
                      <motion.div animate={{ height: [10,4,12,3,9] }} transition={{ repeat: Infinity, duration: 0.7 }} className="w-[3px] bg-[#1DB954] rounded-full" />
                      <motion.div animate={{ height: [6,12,3,10,5] }} transition={{ repeat: Infinity, duration: 0.5 }} className="w-[3px] bg-[#1DB954] rounded-full" />
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Up next */}
            <div className="px-5 pt-3 pb-2">
              <p className="text-xs font-bold text-[#B3B3B3] uppercase tracking-widest mb-2">Up Next</p>
            </div>
            <div className="flex-1 overflow-y-auto custom-scrollbar px-3 pb-4">
              {queue
                .filter(t => t.id !== currentTrack?.id)
                .map((track) => (
                  <div
                    key={track.id}
                    onClick={() => setCurrentTrack(track)}
                    className="flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-white/10 cursor-pointer group transition-colors"
                  >
                    <ImageWithFallback src={track.image} alt={track.title} className="w-10 h-10 rounded flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-white truncate group-hover:text-[#1DB954] transition-colors">{track.title}</p>
                      <p className="text-xs text-[#B3B3B3] truncate">{track.artist}</p>
                    </div>
                    <button
                      onClick={(e) => { e.stopPropagation(); setCurrentTrack(track); }}
                      className="opacity-0 group-hover:opacity-100 transition-opacity text-white/60 hover:text-white"
                    >
                      <Play size={14} fill="currentColor" />
                    </button>
                  </div>
                ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Hidden audio element */}
      <audio ref={audioRef} preload="metadata" />

      {/* Account Modal */}
      <AccountModal open={isAccountOpen} onClose={() => setIsAccountOpen(false)} />

      {/* Create Playlist Modal */}
      <AnimatePresence>
        {isCreatePlaylistOpen && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setIsCreatePlaylistOpen(false)}
              className="fixed inset-0 bg-black/70 z-[300] backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ type: 'spring', stiffness: 300, damping: 30 }}
              className="fixed inset-0 z-[301] flex items-center justify-center px-4 pointer-events-none"
            >
              <div className="bg-[#1A1A1A] rounded-2xl w-full max-w-sm shadow-2xl border border-white/10 pointer-events-auto">
                <div className="flex items-center justify-between px-6 py-5 border-b border-white/10">
                  <h2 className="text-lg font-black text-white">Create Playlist</h2>
                  <button onClick={() => setIsCreatePlaylistOpen(false)} className="text-[#B3B3B3] hover:text-white transition-colors"><X size={20} /></button>
                </div>
                <div className="px-6 py-5 flex flex-col gap-4">
                  <input
                    type="text"
                    value={newPlaylistName}
                    onChange={e => setNewPlaylistName(e.target.value)}
                    onKeyDown={async e => {
                      if (e.key === 'Enter' && newPlaylistName.trim() && !isCreatingPlaylist) {
                        setIsCreatingPlaylist(true);
                        await createPlaylist(newPlaylistName.trim());
                        setNewPlaylistName('');
                        setIsCreatingPlaylist(false);
                        setIsCreatePlaylistOpen(false);
                      }
                    }}
                    placeholder="My Playlist #1"
                    autoFocus
                    className="w-full bg-[#2A2A2A] border border-white/10 focus:border-[#1DB954] rounded-xl py-3 px-4 text-sm text-white placeholder:text-[#555] outline-none transition-colors"
                  />
                  <div className="flex gap-3">
                    <button onClick={() => setIsCreatePlaylistOpen(false)}
                      className="flex-1 border border-white/20 hover:border-white/40 text-white font-bold rounded-full py-2.5 text-sm transition-colors">
                      Cancel
                    </button>
                    <button
                      disabled={!newPlaylistName.trim() || isCreatingPlaylist}
                      onClick={async () => {
                        if (!newPlaylistName.trim() || isCreatingPlaylist) return;
                        setIsCreatingPlaylist(true);
                        await createPlaylist(newPlaylistName.trim());
                        setNewPlaylistName('');
                        setIsCreatingPlaylist(false);
                        setIsCreatePlaylistOpen(false);
                      }}
                      className="flex-1 bg-[#1DB954] hover:bg-[#1ed760] disabled:opacity-60 disabled:cursor-not-allowed text-black font-black rounded-full py-2.5 text-sm transition-all flex items-center justify-center gap-2"
                    >
                      {isCreatingPlaylist ? <Loader2 size={16} className="animate-spin" /> : 'Create'}
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* ── Lyrics Full-Screen Overlay ───────────────────────────────── */}
      {createPortal(
        <AnimatePresence>
          {isLyricsOpen && currentTrack && (
            <motion.div
              key="lyrics-fs"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 280, damping: 30, mass: 0.9 }}
              style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 9999, display: 'flex', flexDirection: 'column', overflow: 'hidden', backgroundColor: '#0a0a0a' }}
            >
              <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, background: dominantColor ? `linear-gradient(135deg, ${dominantColor} 0%, #0a0a0a 65%)` : '#0a0a0a' }} />
              <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', height: '100%' }} className="select-none">
                <div className="flex items-center justify-between px-8 pt-6 pb-4 flex-shrink-0">
                  <button onClick={() => setIsLyricsOpen(false)} className="flex items-center gap-2 text-white/60 hover:text-white transition-colors">
                    <ChevronDown size={22} />
                    <span className="text-sm font-semibold">Lyrics</span>
                  </button>
                  <div className="flex items-center gap-1.5">
                    {(syncedLyrics.length > 0 || plainLyrics) && !lyricsLoading && !lyricsError && (
                      <>
                        <span className="w-1.5 h-1.5 rounded-full bg-[#1DB954] animate-pulse" />
                        <span className="text-[10px] text-[#1DB954] font-bold uppercase tracking-widest ml-1">
                          {syncedLyrics.length > 0 ? 'Synced' : 'Plain'}
                        </span>
                      </>
                    )}
                  </div>
                  <div style={{ width: '6rem' }} />
                </div>
                <div style={{ flex: 1, display: 'flex', overflow: 'hidden', padding: '0 2rem 2rem', gap: '4rem', minHeight: 0 }}>
                  <div className="hidden md:flex flex-col justify-center items-center gap-5 w-[260px] flex-shrink-0">
                    <motion.div animate={isPlaying ? { scale: 1 } : { scale: 0.88 }} transition={{ type: 'spring', stiffness: 200, damping: 20 }} className="w-[220px] h-[220px] rounded-2xl overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.8)]">
                      <ImageWithFallback src={currentTrack.image} alt={currentTrack.title} className="w-full h-full" />
                    </motion.div>
                    <div className="text-center w-full">
                      <h2 className="text-base font-black text-white truncate">{currentTrack.title}</h2>
                      <p className="text-sm text-white/50 mt-0.5 truncate">{currentTrack.artist}</p>
                    </div>
                    <div className="w-full seek-container">
                      <input type="range" min="0" max="100" value={progress} onChange={(e) => { const val = parseInt(e.target.value); setProgress(val); const audio = audioRef.current; if (audio && audio.duration) audio.currentTime = (val / 100) * audio.duration; }} aria-label="Seek" className="w-full" style={{ background: `linear-gradient(to right, #fff ${progress}%, rgba(255,255,255,0.2) ${progress}%)` }} />
                      <div className="flex justify-between mt-1">
                        <span className="text-xs text-white/40 tabular-nums">{formatTime(currentTime)}</span>
                        <span className="text-xs text-white/40 tabular-nums">{formatTime(duration)}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-5">
                      <button onClick={() => setIsShuffle(!isShuffle)} className={`w-8 h-8 flex items-center justify-center transition-colors ${isShuffle ? 'text-[#1DB954]' : 'text-white/50 hover:text-white'}`}><Shuffle size={22} /></button>
                      <button onClick={playPrev} className="text-white/80 hover:text-white transition-colors"><SkipBack size={26} fill="currentColor" /></button>
                      <button onClick={() => setIsPlaying(!isPlaying)} className="w-12 h-12 bg-white text-black rounded-full flex items-center justify-center hover:scale-105 transition-transform shadow-xl">{isPlaying ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" className="ml-0.5" />}</button>
                      <button onClick={playNext} className="text-white/80 hover:text-white transition-colors"><SkipForward size={26} fill="currentColor" /></button>
                      <button onClick={() => setRepeatMode(m => m === 'off' ? 'all' : m === 'all' ? 'one' : 'off')} className="w-8 h-8 flex items-center justify-center relative"><RepeatIcon mode={repeatMode} size={22} /></button>
                    </div>
                    {/* Volume */}
                    <div className="flex items-center justify-center gap-2 volume-container">
                      <button onClick={() => setIsMuted(!isMuted)} className="text-white/50 hover:text-white transition-colors flex-shrink-0">
                        <Volume2 size={14} className={isMuted ? 'opacity-30' : ''} />
                      </button>
                      <input
                        type="range" min="0" max="100" value={isMuted ? 0 : volume}
                        onChange={(e) => { setVolume(parseInt(e.target.value)); setIsMuted(false); }}
                        aria-label="Volume"
                        className="w-32"
                        style={{ background: `linear-gradient(to right, rgba(255,255,255,0.8) ${isMuted ? 0 : volume}%, rgba(255,255,255,0.2) ${isMuted ? 0 : volume}%)` }}
                      />
                    </div>
                  </div>
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0, overflow: 'hidden' }}>
                    <div ref={lyricsScrollRef} style={{ flex: 1, overflowY: 'auto', minHeight: 0 }} className="no-scrollbar">
                      {lyricsLoading && (<div className="flex flex-col items-center justify-center h-full gap-3"><Loader2 size={32} className="animate-spin text-[#1DB954]" /><p className="text-sm text-white/50">Fetching lyrics…</p></div>)}
                      {!lyricsLoading && lyricsError && (<div className="flex flex-col items-center justify-center h-full gap-4 text-center"><p className="text-white/40 text-lg font-bold">No lyrics found</p><p className="text-white/20 text-sm">for &ldquo;{currentTrack.title}&rdquo;</p></div>)}
                      {!lyricsLoading && !lyricsError && syncedLyrics.length > 0 && (
                        <div className="py-20">
                          {syncedLyrics.map((line, i) => (
                            <button key={i} ref={el => { lyricLineRefs.current[i] = el; }} onClick={() => { const audio = audioRef.current; if (audio) { audio.currentTime = line.time; if (!isPlaying) setIsPlaying(true); } }} className={`w-full text-left px-4 py-2 rounded-xl transition-all duration-300 ${i === activeLyricIdx ? 'opacity-100' : i < activeLyricIdx ? 'opacity-20 hover:opacity-50' : 'opacity-35 hover:opacity-60'}`}>
                              <span className={`block leading-tight font-black transition-all duration-300 ${i === activeLyricIdx ? 'text-white text-4xl' : 'text-white text-3xl'}`}>{line.text}</span>
                            </button>
                          ))}
                          <div className="h-40" />
                        </div>
                      )}
                      {!lyricsLoading && !lyricsError && syncedLyrics.length === 0 && plainLyrics && (
                        <div className="py-16 px-4">
                          {plainLyrics.split('\n').map((line, i) => (<p key={i} className={`leading-relaxed ${line.trim() === '' ? 'h-5' : 'text-2xl font-bold text-white/70 py-1'}`}>{line}</p>))}
                          <div className="h-16" />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}

    </div>
  );
}

function NavItem({ icon, label, active = false, collapsed = false }: { icon: React.ReactNode, label: string, active?: boolean, collapsed?: boolean }) {
  return (
    <div className={`flex items-center gap-4 px-2 py-2 rounded-md cursor-pointer transition-all duration-200 ${active ? 'text-white font-bold' : 'text-[#B3B3B3] font-medium hover:text-white'}`}>
      <div className="flex-shrink-0 w-6 h-6 flex items-center justify-center">
        {icon}
      </div>
      {!collapsed && (
        <span className="text-sm truncate">
          {label}
        </span>
      )}
    </div>
  );
}
