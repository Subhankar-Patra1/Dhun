import { Router } from 'express';
import {
  getLikedSongs,
  likeSong,
  unlikeSong,
  isSongLiked,
  getRecentlyPlayed,
  addRecentlyPlayed,
} from '../controllers/songs.controller';
import { authenticate } from '../middleware/auth.middleware';

const router = Router();

router.use(authenticate);

// Liked songs
router.get('/liked', getLikedSongs);
router.post('/liked', likeSong);
router.get('/liked/:songId', isSongLiked);
router.delete('/liked/:songId', unlikeSong);

// Recently played
router.get('/recent', getRecentlyPlayed);
router.post('/recent', addRecentlyPlayed);

export default router;
