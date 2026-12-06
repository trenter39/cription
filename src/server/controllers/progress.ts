import db from '../config/db.js';
import { Request, Response } from 'express';
import { ok, unauthorized, internalServerError } from '../utils/httpResponses.js';

export async function getProgress(req: Request, res: Response) {
    if (!req.user) {
        return unauthorized(res, 'Unathorized');
    }

    try {
        const sql = `
            select w.level,
                count(*) filter (where uw.is_guessed = true) as guessed_count,
                count(*) as total_count
            from words w
            left join user_words uw on uw.word_id = w.id and uw.user_id = $1
            group by w.level
            order by w.level
        `;
        const { rows } = await db.query(sql, [req.user.id]);
        ok(res, rows);
    } catch (error) {
        internalServerError(res, error);
    }
}

export async function getGuessAttempts(req: Request, res: Response) {
    if (!req.user) {
        return unauthorized(res, 'Unathorized');
    }

    try {
        const sql = `
            select guessed_words, failed_attempts
            from users
            where id = $1
        `;
        const { rows } = await db.query(sql, [req.user.id]);

        const data = rows[0] || { guessed_words: 0, failed_attempts: 0 };
        ok(res, data);
    } catch (error) {
        internalServerError(res, error);
    }
}
