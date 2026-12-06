import express from 'express';
import { verifyToken } from '../middleware/authMiddleware.js';
import { getProgress, getGuessAttempts } from '../controllers/progress.js';
import { methodNotAllowed } from '../utils/httpResponses.js';

const router = express.Router();

router.get('/', verifyToken, getProgress);
router.get('/guess_attempts', verifyToken, getGuessAttempts);

router.all('/', methodNotAllowed(['GET']));
router.all('/guess_attempts', methodNotAllowed(['GET']));

export default router;
