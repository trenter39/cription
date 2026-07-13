import express from 'express';
import { register, login, logout, getAccount } from '../controllers/auth.js';
import { verifyToken } from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.post('/logout', logout);
router.get('/account', verifyToken, getAccount);

export default router;
