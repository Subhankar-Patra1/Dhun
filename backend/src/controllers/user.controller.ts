import { Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { withRetry } from '../lib/dbRetry';

const updateSchema = z.object({
  name: z.string().min(2).max(50).optional(),
  avatar: z.string().max(200).optional(),
});

/** GET /api/user/me */
export async function getMe(req: Request, res: Response): Promise<void> {
  const user = await withRetry(() => prisma.user.findUnique({
    where: { id: req.user!.userId },
    select: { id: true, name: true, email: true, avatar: true, createdAt: true },
  }));

  if (!user) {
    res.status(404).json({ message: 'User not found' });
    return;
  }

  res.json(user);
}

/** PATCH /api/user/me */
export async function updateMe(req: Request, res: Response): Promise<void> {
  const result = updateSchema.safeParse(req.body);
  if (!result.success) {
    res.status(400).json({ message: result.error.errors[0].message });
    return;
  }

  const user = await withRetry(() => prisma.user.update({
    where: { id: req.user!.userId },
    data: result.data,
    select: { id: true, name: true, email: true, avatar: true, createdAt: true },
  }));

  res.json(user);
}
