import db from '../config/db.js';
import { Request, Response } from 'express';
import {
    ok,
    badRequest,
    internalServerError,
    unauthorized,
    notFound,
} from '../utils/httpResponses.js';
import { validateRequiredFields } from '../utils/fieldValidator.js';

interface WordCountRow {
    level: string;
    count: string;
}

const wordLevels = new Set(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']);
const maxWordId = 2_147_483_647;

function isWordLevel(value: unknown): value is string {
    return typeof value === 'string' && wordLevels.has(value);
}

function parseWordId(value: string): number | null {
    if (!/^[0-9]+$/.test(value)) {
        return null;
    }

    const wordId = Number(value);
    return Number.isSafeInteger(wordId) && wordId > 0 && wordId <= maxWordId ? wordId : null;
}

export async function getWordCounts(req: Request, res: Response) {
    try {
        const wordCounts: Record<string, number> = {};
        const result = await db.query<WordCountRow>(
            'select level, count(*) from words group by level'
        );

        result.rows.forEach((row) => {
            wordCounts[row.level] = parseInt(row.count, 10);
        });

        ok(res, wordCounts);
    } catch (error) {
        internalServerError(res, error);
    }
}

export async function getRandomWord(req: Request, res: Response) {
    if (!req.user) {
        return unauthorized(res, 'Unathorized');
    }

    const level = req.query.level;

    if (level === undefined) {
        return badRequest(res, 'Level query parameter is required');
    }

    if (!isWordLevel(level)) {
        return badRequest(res, 'Please enter a valid word level.');
    }

    const userId = req.user.id;

    try {
        const sql = `
            select w.id, w.word, w.description, w.example1, w.example2
            from words w
            left join user_words uw
                on uw.word_id = w.id
                and uw.user_id = $2
                and uw.is_guessed = true
            where w.level = $1 and uw.word_id is null
            order by random()
            limit 1
        `;
        const { rows } = await db.query(sql, [level, userId]);

        if (rows.length === 0) {
            return notFound(res, 'No unguessed words available for this level');
        }

        ok(res, rows[0]);
    } catch (error) {
        internalServerError(res, error);
    }
}

export async function getWord(req: Request<{ id: string }>, res: Response) {
    const wordId = parseWordId(req.params.id);
    if (wordId === null) {
        return badRequest(res, 'Please enter a valid word ID.');
    }

    try {
        const sql = 'select * from words where id = $1 limit 1';

        const { rows } = await db.query(sql, [wordId]);

        if (rows.length === 0) {
            return notFound(res, 'Word not found.');
        }

        ok(res, rows[0]);
    } catch (error) {
        internalServerError(res, error);
    }
}

export async function getWords(req: Request, res: Response) {
    const { level } = req.query;

    if (level !== undefined && !isWordLevel(level)) {
        return badRequest(res, 'Please enter a valid word level.');
    }

    try {
        let sql = 'select * from words';
        const params = [];

        if (level) {
            sql += ' where level = $1';
            params.push(level);
        }

        const { rows } = await db.query(sql, params);

        if (rows.length === 0) {
            return notFound(res, level ? `No words found for level: ${level}` : 'Words not found.');
        }

        ok(res, rows);
    } catch (error) {
        internalServerError(res, error);
    }
}

export async function guessWord(req: Request<{ id: string }>, res: Response) {
    if (!req.user) {
        return unauthorized(res, 'Unathorized');
    }

    const wordId = parseWordId(req.params.id);

    if (wordId === null) {
        return badRequest(res, 'Please enter a valid word ID.');
    }

    const missingFields = validateRequiredFields(req.body || {}, ['guess']);
    if (missingFields) {
        return badRequest(res, missingFields);
    }

    const userId = req.user.id;
    const { guess } = req.body;
    const shouldCommit =
        req.body.commit === true ||
        req.body.commit === 'true' ||
        req.body.finalize === true ||
        req.body.finalize === 'true';

    try {
        // Fetch the actual correct word to evaluate the guess
        const wordResult = await db.query('select word from words where id = $1', [wordId]);
        if (wordResult.rows.length === 0) {
            return notFound(res, 'Word not found.');
        }

        const correctWord = wordResult.rows[0].word;
        const isCorrect = guess.trim().toLowerCase() === correctWord.trim().toLowerCase();

        const shouldPersistNow = shouldCommit || isCorrect;

        if (!shouldPersistNow) {
            return ok(res, {
                correct: isCorrect,
                correctAnswer: isCorrect ? undefined : correctWord,
                persisted: false,
            });
        }

        await db.query('BEGIN');

        // Check user's history with this word
        const checkSql = 'select is_guessed from user_words where user_id = $1 and word_id = $2';
        const existingResult = await db.query(checkSql, [userId, wordId]);

        let wasPreviouslyGuessed = false;
        let hasAttemptedBefore = existingResult.rows.length > 0;

        if (hasAttemptedBefore) {
            wasPreviouslyGuessed = existingResult.rows[0].is_guessed;

            // Increment attempts. Update is_guessed only if correct now, or if already guessed true before
            await db.query(
                `update user_words
                 set is_guessed = $1 or is_guessed, attempts = attempts + 1, last_attempt_at = current_timestamp
                 where user_id = $2 and word_id = $3`,
                [isCorrect, userId, wordId]
            );
        } else {
            // First time attempting this word
            await db.query(
                `insert into user_words (user_id, word_id, is_guessed, attempts)
                 values ($1, $2, $3, 1)`,
                [userId, wordId, isCorrect]
            );
        }

        // Increment the user's global score if they just guessed it correctly for the first time
        if (isCorrect) {
            if (!wasPreviouslyGuessed) {
                // First-time correct guess
                await db.query('update users set guessed_words = guessed_words + 1 where id = $1', [
                    userId,
                ]);
            }
        } else {
            // Incorrect guess: increment global failed attempts
            await db.query('update users set failed_attempts = failed_attempts + 1 where id = $1', [
                userId,
            ]);
        }

        await db.query('COMMIT');

        // Fetch the updated stats to return to the user
        const progressSql = `
            select w.level,
                   count(*) filter (where uw.is_guessed = true) as guessed_count,
                   count(*) as total_count
            from words w
            left join user_words uw on uw.word_id = w.id and uw.user_id = $1
            group by w.level
            order by w.level
        `;
        const { rows: progress } = await db.query(progressSql, [userId]);

        ok(res, {
            correct: isCorrect,
            correctAnswer: isCorrect ? undefined : correctWord,
            persisted: true,
            progress,
        });
    } catch (error) {
        await db.query('ROLLBACK');
        internalServerError(res, error);
    }
}
