import express from 'express';
import { register, login, logout, getAccount } from '../controllers/auth.js';
import { verifyToken } from '../middleware/authMiddleware.js';
import { methodNotAllowed } from '../utils/httpResponses.js';

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.post('/logout', logout);
router.get('/account', verifyToken, getAccount);

router.all('/register', methodNotAllowed(['POST']));
router.all('/login', methodNotAllowed(['POST']));
router.all('/logout', methodNotAllowed(['POST']));
router.all('/account', methodNotAllowed(['GET']));

export default router;
