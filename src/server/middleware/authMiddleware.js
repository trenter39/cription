import jwt from 'jsonwebtoken';
import { JWT_SECRET } from '../config/conf.js';
import { forbidden, unauthorized } from '../utils/httpResponses.js';

export function verifyToken(req, res, next) {
    const token = req.cookies.token;
    if (!token) return unauthorized(res, 'Unathorized');

    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded;
        next();
    } catch {
        return forbidden(res, 'Invalid or expired token');
    }
}
