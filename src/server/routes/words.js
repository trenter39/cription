import express from 'express';
import { verifyToken } from '../middleware/authMiddleware.js';
import {
    getWords,
    getWordCounts,
    getRandomWord,
    getWord,
    guessWord,
} from '../controllers/words.js';

const router = express.Router();

router.get('/', verifyToken, getWords);
router.get('/counts', verifyToken, getWordCounts);
router.get('/random', verifyToken, getRandomWord);
router.post('/:id/guess', verifyToken, guessWord);
router.get('/:id', verifyToken, getWord);

export default router;
