import express from 'express';
import { verifyToken } from '../middleware/authMiddleware.js';
import { getProgress, getGuessAttempts, guessWord, attemptWord } from '../controllers/progress.js';

const router = express.Router();

router.get('/', verifyToken, getProgress);
router.get('/guess_attempts', verifyToken, getGuessAttempts);
router.post('/guess', verifyToken, guessWord);
router.post('/attempt', verifyToken, attemptWord);

export default router;
