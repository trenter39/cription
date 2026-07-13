import db from '../config/db.js';
import { ok, badRequest, internalServerError, notFound } from '../utils/httpResponses.js';

export async function getWordCounts(req, res) {
    try {
        const wordCounts = {};
        const result = await db.query('select level, count(*) from words group by level');

        result.rows.forEach((row) => {
            wordCounts[row.level] = parseInt(row.count, 10);
        });

        ok(res, wordCounts);
    } catch (error) {
        internalServerError(res, error);
    }
}

export async function getRandomWord(req, res) {
    const level = req.query.level;

    if (!level) {
        return badRequest(res, 'Level query parameter is required');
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
