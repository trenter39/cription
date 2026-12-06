import jwt, { type JwtPayload } from 'jsonwebtoken';
import { Request, Response, NextFunction } from 'express';
import { JWT_SECRET } from '../config/conf.js';
import { forbidden, unauthorized } from '../utils/httpResponses.js';

interface TokenPayload extends JwtPayload {
    id: number;
    email: string;
}

function isTokenPayload(payload: string | JwtPayload): payload is TokenPayload {
    return (
        typeof payload === 'object' &&
        payload !== null &&
        typeof payload.id === 'number' &&
        typeof payload.email === 'string'
    );
}

export function verifyToken(req: Request, res: Response, next: NextFunction) {
    const token = req.cookies.token;
    if (!token) return unauthorized(res, 'Unathorized');

    try {
        const decoded = jwt.verify(token, JWT_SECRET);

        if (!isTokenPayload(decoded)) {
            return forbidden(res, 'Invalid token payload');
        }

        req.user = decoded;
        next();
    } catch {
        return forbidden(res, 'Invalid or expired token');
    }
}
