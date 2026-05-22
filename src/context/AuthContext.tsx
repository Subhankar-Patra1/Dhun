import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from 'react';
import * as AuthAPI from '../api/auth';
import { refreshToken as apiRefresh } from '../api/auth';
import type { User } from '../api/auth';

// ── Types ──────────────────────────────────────────────────────────────────

interface AuthContextValue {
  user: User | null;
  accessToken: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  updateUser: (data: { name?: string; avatar?: string }) => Promise<void>;
}

// ── Context ────────────────────────────────────────────────────────────────

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

// ── Deduplication: one in-flight refresh at a time ────────────────────────
// Shared across all instances (module-level) so StrictMode double-invoke
// and concurrent calls all share the same promise.
let refreshPromise: Promise<string> | null = null;

async function deduplicatedRefresh(): Promise<string> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = apiRefresh()
    .then(r => r.accessToken)
    .finally(() => { refreshPromise = null; });
  return refreshPromise;
}
// ── Provider ───────────────────────────────────────────────────────────────

// Refresh 1 min before the 15-min access token expires
const REFRESH_INTERVAL_MS = 14 * 60 * 1000;
const USER_KEY = 'sc_user';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(() => {
    // Restore user from localStorage immediately — avoids flash of login screen
    try {
      const stored = localStorage.getItem(USER_KEY);
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Guard against StrictMode double-invoke running restoreSession twice
  const restoredRef = useRef(false);

  // ── Token helpers ────────────────────────────────────────────────────────

  const storeUser = (u: User) => {
    setUser(u);
    localStorage.setItem(USER_KEY, JSON.stringify(u));
  };

  const clearUser = () => {
    setUser(null);
    localStorage.removeItem(USER_KEY);
    setAccessToken(null);
  };

  // ── Silent refresh ───────────────────────────────────────────────────────

  const scheduleRefresh = useCallback(() => {
    if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    refreshTimerRef.current = setTimeout(async () => {
      try {
        const token = await deduplicatedRefresh();
        setAccessToken(token);
        scheduleRefresh();
      } catch {
        clearUser();
      }
    }, REFRESH_INTERVAL_MS);
  }, []);

  // ── On mount: restore session ────────────────────────────────────────────

  useEffect(() => {
    // Prevent StrictMode from running this twice
    if (restoredRef.current) return;
    restoredRef.current = true;

    async function restoreSession() {
      try {
        const token = await deduplicatedRefresh();
        setAccessToken(token);
        // Fetch fresh user data (name/avatar may have changed)
        const me = await AuthAPI.getMe(token);
        storeUser(me);
        scheduleRefresh();
      } catch {
        // No valid session — clear any stale user data
        clearUser();
      } finally {
        setIsLoading(false);
      }
    }

    restoreSession();

    return () => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    };
  }, [scheduleRefresh]);

  // ── Auth actions ─────────────────────────────────────────────────────────

  const login = useCallback(async (email: string, password: string) => {
    const { accessToken: token, user: me } = await AuthAPI.login(email, password);
    setAccessToken(token);
    storeUser(me);
    scheduleRefresh();
  }, [scheduleRefresh]);

  const signup = useCallback(async (name: string, email: string, password: string) => {
    const { accessToken: token, user: me } = await AuthAPI.signup(name, email, password);
    setAccessToken(token);
    storeUser(me);
    scheduleRefresh();
  }, [scheduleRefresh]);

  const logout = useCallback(async () => {
    try { await AuthAPI.logout(); } catch { /* ignore */ }
    if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    clearUser();
  }, []);

  const updateUser = useCallback(async (data: { name?: string; avatar?: string }) => {
    if (!accessToken) return;
    const updated = await AuthAPI.updateMe(accessToken, data);
    storeUser(updated);
  }, [accessToken]);

  // ── Value ────────────────────────────────────────────────────────────────

  return (
    <AuthContext.Provider value={{
      user,
      accessToken,
      isLoading,
      isAuthenticated: !!user,
      login,
      signup,
      logout,
      updateUser,
    }}>
      {children}
    </AuthContext.Provider>
  );
}
