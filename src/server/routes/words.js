import express from 'express';
import { verifyToken } from '../middleware/authMiddleware.js';
import { getWordCounts, getRandomWord } from '../controllers/words.js';

const router = express.Router();

router.get('/counts', verifyToken, getWordCounts);
router.get('/random', verifyToken, getRandomWord);

export default router;
