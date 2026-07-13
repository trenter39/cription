import db from '../config/db.js';
import { ok, badRequest, internalServerError } from '../utils/httpResponses.js';
import { validateRequiredFields } from '../utils/fieldValidator.js';

export async function getProgress(req, res) {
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

export async function getGuessAttempts(req, res) {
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

export async function guessWord(req, res) {
    const missingFields = validateRequiredFields(req.body || {}, ['word_id']);
    if (missingFields) {
        return badRequest(res, missingFields);
    }

    const userId = req.user.id;
    const { word_id } = req.body;

    try {
        const checkSql = `
            select id, is_guessed
            from user_words
            where user_id = $1 and word_id = $2
        `;
        const existingResult = await db.query(checkSql, [userId, word_id]);
        let wasPreviouslyGuessed = false;

        if (existingResult.rows.length > 0) {
            wasPreviouslyGuessed = existingResult.rows[0].is_guessed;
            await db.query(
                `update user_words
                 set is_guessed = true, attempts = attempts + 1, last_attempt_at = current_timestamp
                 where user_id = $1 and word_id = $2`,
                [userId, word_id]
            );
        } else {
            await db.query(
                `insert into user_words (user_id, word_id, is_guessed, attempts)
                 values ($1, $2, true, 1)`,
                [userId, word_id]
            );
        }

        if (!wasPreviouslyGuessed) {
            await db.query(
                `update users
                 set guessed_words = guessed_words + 1
                 where id = $1`,
                [userId]
            );
        }

        const progressSql = `
            select w.level,
                   count(*) filter (where uw.is_guessed = true) as guessed_count,
                   count(*) as total_count
            from words w
            left join user_words uw on uw.word_id = w.id and uw.user_id = $1
            group by w.level
            order by w.level
        `;
        const { rows } = await db.query(progressSql, [userId]);
        ok(res, rows);
    } catch (error) {
        internalServerError(res, error);
    }
}

export async function attemptWord(req, res) {
    const missingFields = validateRequiredFields(req.body || {}, ['word_id']);
    if (missingFields) {
        return badRequest(res, missingFields);
    }

    const userId = req.user.id;
    const { word_id } = req.body;

    try {
        const checkSql = 'select id from user_words where user_id = $1 and word_id = $2';
        const existingResult = await db.query(checkSql, [userId, word_id]);

        if (existingResult.rows.length > 0) {
            await db.query(
                `update user_words
                 set attempts = attempts + 1, last_attempt_at = current_timestamp
                 where user_id = $1 and word_id = $2`,
                [userId, word_id]
            );
        } else {
            await db.query(
                `insert into user_words (user_id, word_id, is_guessed, attempts)
                 values ($1, $2, false, 1)`,
                [userId, word_id]
            );
        }

        await db.query(
            `update users
             set failed_attempts = failed_attempts + 1
             where id = $1`,
            [userId]
        );

        ok(res, { message: 'Attempt registered successfully' });
    } catch (error) {
        internalServerError(res, error);
    }
}
