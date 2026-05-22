import { Router } from 'express';
import { getLyrics } from '../controllers/lyrics.controller';
import { authenticate } from '../middleware/auth.middleware';

const router = Router();

// Protected — only logged-in users can fetch lyrics
router.get('/', authenticate, getLyrics);

export default router;
