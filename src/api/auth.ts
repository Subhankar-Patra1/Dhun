const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:5000';

// ── Types ──────────────────────────────────────────────────────────────────

export interface User {
  id: string;
  name: string;
  email: string;
  avatar: string | null;
  createdAt: string;
}

export interface AuthResponse {
  accessToken: string;
  user: User;
}

// ── Helpers ────────────────────────────────────────────────────────────────

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers,
    credentials: 'include', // send/receive httpOnly refresh token cookie
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.message ?? 'Request failed');
  }

  return data as T;
}

// ── Auth API ───────────────────────────────────────────────────────────────

export async function signup(name: string, email: string, password: string): Promise<AuthResponse> {
  return request<AuthResponse>('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify({ name, email, password }),
  });
}

export async function login(email: string, password: string): Promise<AuthResponse> {
  return request<AuthResponse>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export async function refreshToken(): Promise<{ accessToken: string }> {
  return request<{ accessToken: string }>('/api/auth/refresh', { method: 'POST' });
}

export async function logout(): Promise<void> {
  await request('/api/auth/logout', { method: 'POST' });
}

export async function getMe(token: string): Promise<User> {
  return request<User>('/api/user/me', {}, token);
}

export async function updateMe(
  token: string,
  data: { name?: string; avatar?: string }
): Promise<User> {
  return request<User>('/api/user/me', {
    method: 'PATCH',
    body: JSON.stringify(data),
  }, token);
}
