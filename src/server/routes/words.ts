import express from 'express';
import { verifyToken } from '../middleware/authMiddleware.js';
import {
    getWords,
    getWordCounts,
    getRandomWord,
    getWord,
    guessWord,
} from '../controllers/words.js';
import { methodNotAllowed } from '../utils/httpResponses.js';

const router = express.Router();

router.get('/', verifyToken, getWords);
router.get('/counts', verifyToken, getWordCounts);
router.get('/random', verifyToken, getRandomWord);
router.post('/:id/guess', verifyToken, guessWord);
router.get('/:id', verifyToken, getWord);

router.all('/', methodNotAllowed(['GET']));
router.all('/counts', methodNotAllowed(['GET']));
router.all('/random', methodNotAllowed(['GET']));
router.all('/:id/guess', methodNotAllowed(['POST']));
router.all('/:id', methodNotAllowed(['GET']));

export default router;
