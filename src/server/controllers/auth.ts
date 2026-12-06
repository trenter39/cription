import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import type { SignOptions } from 'jsonwebtoken';
import { Request, Response } from 'express';
import db from '../config/db.js';
import { JWT_SECRET, JWT_EXPIRES_IN } from '../config/conf.js';
import {
    created,
    badRequest,
    conflict,
    internalServerError,
    ok,
    notFound,
    unauthorized,
} from '../utils/httpResponses.js';
import {
    validateRequiredFields,
    validateUsername,
    validateEmail,
    validatePassword,
} from '../utils/fieldValidator.js';

export async function register(req: Request, res: Response) {
    const missingFields = validateRequiredFields(req.body || {}, ['username', 'email', 'password']);
    if (missingFields) {
        return badRequest(res, missingFields);
    }

    const { username, email, password } = req.body;
    const usernameValue = username.trim();
    const emailValue = email.trim();

    const usernameError = validateUsername(usernameValue);
    if (usernameError) {
        return badRequest(res, usernameError);
    }

    const emailError = validateEmail(emailValue);
    if (emailError) {
        return badRequest(res, emailError);
    }

    const passwordError = validatePassword(password);
    if (passwordError) {
        return badRequest(res, passwordError);
    }

    try {
        const existingUser = await db.query(
            'select id from users where username = $1 or email = $2',
            [usernameValue, emailValue]
        );

        if (existingUser.rows.length > 0) {
            return conflict(res, 'Username or email already exists');
        }

        const hash = await bcrypt.hash(password, 10);

        await db.query('insert into users (username, email, password_hash) values ($1, $2, $3)', [
            usernameValue,
            emailValue,
            hash,
        ]);

        created(res, { message: 'User registered successfully' });
    } catch (error) {
        internalServerError(res, error);
    }
}

export async function login(req: Request, res: Response) {
    const missingFields = validateRequiredFields(req.body || {}, ['email', 'password']);
    if (missingFields) {
        return badRequest(res, missingFields);
    }

    const { email, password } = req.body;
    const emailValue = email.trim();

    const emailError = validateEmail(emailValue);
    if (emailError) {
        return badRequest(res, emailError);
    }

    try {
        const result = await db.query('select * from users where email = $1', [emailValue]);

        if (result.rows.length === 0) {
            return unauthorized(res, 'Invalid email or password');
        }

        const user = result.rows[0];
        const valid = await bcrypt.compare(password, user.password_hash);

        if (!valid) {
            return unauthorized(res, 'Invalid email or password');
        }

        const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET as string, {
            expiresIn: JWT_EXPIRES_IN as SignOptions['expiresIn'],
        });

        res.cookie('token', token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            maxAge: 24 * 60 * 60 * 1000,
        });

        ok(res, {
            message: 'Login successful',
            user: {
                id: user.id,
                username: user.username,
                email: user.email,
            },
        });
    } catch (error) {
        internalServerError(res, error);
    }
}

export function logout(req: Request, res: Response) {
    res.clearCookie('token');
    res.json({ message: 'Logged out successfully' });
}

export async function getAccount(req: Request, res: Response) {
    if (!req.user) {
        return unauthorized(res, 'Unathorized');
    }

    try {
        const result = await db.query('select username, email from users where id = $1', [
            req.user.id,
        ]);

        if (!result.rows.length) {
            return notFound(res, 'User not found');
        }

        ok(res, result.rows[0]);
    } catch (error) {
        internalServerError(res, error);
    }
}
