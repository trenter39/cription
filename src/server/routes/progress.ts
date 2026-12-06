import express from 'express';
import { verifyToken } from '../middleware/authMiddleware.js';
import { getProgress, getGuessAttempts } from '../controllers/progress.js';

const router = express.Router();

router.get('/', verifyToken, getProgress);
router.get('/guess_attempts', verifyToken, getGuessAttempts);

export default router;
