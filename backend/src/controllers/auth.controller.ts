import { Request, Response } from 'express';
import argon2 from 'argon2';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { withRetry } from '../lib/dbRetry';
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  expiryToMs,
} from '../lib/jwt';

// ── Validation schemas ─────────────────────────────────────────────────────

const signupSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(50),
  email: z.string().email('Invalid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1, 'Password is required'),
});

// ── Helpers ────────────────────────────────────────────────────────────────

function setRefreshCookie(res: Response, token: string) {
  res.cookie('refreshToken', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: expiryToMs(process.env.JWT_REFRESH_EXPIRES ?? '7d'),
    path: '/api/auth',
  });
}

// ── Controllers ────────────────────────────────────────────────────────────

/** POST /api/auth/signup */
export async function signup(req: Request, res: Response): Promise<void> {
  const result = signupSchema.safeParse(req.body);
  if (!result.success) {
    res.status(400).json({ message: result.error.errors[0].message });
    return;
  }

  const { name, email, password } = result.data;

  const existing = await withRetry(() => prisma.user.findUnique({ where: { email } }));
  if (existing) {
    res.status(409).json({ message: 'An account with this email already exists' });
    return;
  }

  // Argon2id — most secure variant (resistant to side-channel + GPU attacks)
  const passwordHash = await argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 65536,  // 64 MB
    timeCost: 3,
    parallelism: 4,
  });

  const user = await withRetry(() => prisma.user.create({
    data: { name, email, passwordHash },
    select: { id: true, name: true, email: true, avatar: true, createdAt: true },
  }));

  const accessToken = signAccessToken({ userId: user.id, email: user.email });
  const refreshToken = signRefreshToken({ userId: user.id, email: user.email });

  await withRetry(() => prisma.refreshToken.create({
    data: {
      token: refreshToken,
      userId: user.id,
      expiresAt: new Date(Date.now() + expiryToMs(process.env.JWT_REFRESH_EXPIRES ?? '7d')),
    },
  }));

  setRefreshCookie(res, refreshToken);

  res.status(201).json({ accessToken, user });
}

/** POST /api/auth/login */
export async function login(req: Request, res: Response): Promise<void> {
  const result = loginSchema.safeParse(req.body);
  if (!result.success) {
    res.status(400).json({ message: result.error.errors[0].message });
    return;
  }

  const { email, password } = result.data;

  const user = await withRetry(() => prisma.user.findUnique({ where: { email } }));
  if (!user) {
    // Same message for both wrong email and wrong password (prevents user enumeration)
    res.status(401).json({ message: 'Invalid email or password' });
    return;
  }

  const valid = await argon2.verify(user.passwordHash, password);
  if (!valid) {
    res.status(401).json({ message: 'Invalid email or password' });
    return;
  }

  const accessToken = signAccessToken({ userId: user.id, email: user.email });
  const refreshToken = signRefreshToken({ userId: user.id, email: user.email });

  await withRetry(() => prisma.refreshToken.create({
    data: {
      token: refreshToken,
      userId: user.id,
      expiresAt: new Date(Date.now() + expiryToMs(process.env.JWT_REFRESH_EXPIRES ?? '7d')),
    },
  }));

  setRefreshCookie(res, refreshToken);

  res.json({
    accessToken,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      avatar: user.avatar,
      createdAt: user.createdAt,
    },
  });
}

/** POST /api/auth/refresh */
export async function refresh(req: Request, res: Response): Promise<void> {
  const token = req.cookies?.refreshToken as string | undefined;

  if (!token) {
    res.status(401).json({ message: 'No refresh token provided' });
    return;
  }

  // Verify JWT signature first (fast, no DB hit)
  let payload;
  try {
    payload = verifyRefreshToken(token);
  } catch {
    res.clearCookie('refreshToken', { path: '/api/auth' });
    res.status(401).json({ message: 'Refresh token expired or invalid' });
    return;
  }

  // Check token exists and is not expired
  const stored = await withRetry(() => prisma.refreshToken.findUnique({ where: { token } }));
  if (!stored || stored.expiresAt < new Date()) {
    res.clearCookie('refreshToken', { path: '/api/auth' });
    res.status(401).json({ message: 'Refresh token revoked or expired' });
    return;
  }

  // Atomic delete — if count is 0 another request already rotated this token
  const deleted = await withRetry(() => prisma.refreshToken.deleteMany({ where: { token } }));
  if (deleted.count === 0) {
    // Race condition: concurrent request already handled this token
    // The cookie still holds the old token — clear it so client re-logs in
    res.clearCookie('refreshToken', { path: '/api/auth' });
    res.status(401).json({ message: 'Refresh token already used, please log in again' });
    return;
  }

  const newAccessToken  = signAccessToken({ userId: payload.userId, email: payload.email });
  const newRefreshToken = signRefreshToken({ userId: payload.userId, email: payload.email });
  const newExpiresAt    = new Date(Date.now() + expiryToMs(process.env.JWT_REFRESH_EXPIRES ?? '7d'));

  // upsert avoids P2002 if somehow the same token string is generated twice
  await withRetry(() => prisma.refreshToken.upsert({
    where: { token: newRefreshToken },
    update: { expiresAt: newExpiresAt },
    create: { token: newRefreshToken, userId: payload.userId, expiresAt: newExpiresAt },
  }));

  setRefreshCookie(res, newRefreshToken);
  res.json({ accessToken: newAccessToken });
}

/** POST /api/auth/logout */
export async function logout(req: Request, res: Response): Promise<void> {
  const token = req.cookies?.refreshToken as string | undefined;

  if (token) {
    await withRetry(() => prisma.refreshToken.deleteMany({ where: { token } }));
  }

  res.clearCookie('refreshToken', { path: '/api/auth' });
  res.json({ message: 'Logged out successfully' });
}
