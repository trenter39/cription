import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../../src/app.js';
import {
    createTestUser,
    createTestWord,
    db,
    deleteTestUser,
    deleteTestWord,
    resetTestUser,
    tokenCookie,
    type TestUser,
    type TestWord,
} from './fixtures.js';

let user: TestUser;
let otherUser: TestUser;
let a1Word: TestWord;
let c2Word: TestWord;

beforeAll(async () => {
    user = await createTestUser();
    otherUser = await createTestUser();
    a1Word = await createTestWord('A1');
    c2Word = await createTestWord('C2');
});

beforeEach(async () => {
    await resetTestUser(user.id);
    await resetTestUser(otherUser.id);
});

afterAll(async () => {
    if (user) await deleteTestUser(user.id);
    if (otherUser) await deleteTestUser(otherUser.id);
    if (a1Word) await deleteTestWord(a1Word.id);
    if (c2Word) await deleteTestWord(c2Word.id);
});

describe('word endpoints', () => {
    it('requires authentication to list words', async () => {
        const response = await request(app).get('/api/words');

        expect(response.status).toBe(401);
    });

    it('lists words and filters by level', async () => {
        const allWords = await request(app)
            .get('/api/words')
            .set('Cookie', tokenCookie(user));
        expect(allWords.status).toBe(200);
        expect(allWords.body).toEqual(
            expect.arrayContaining([expect.objectContaining({ id: a1Word.id })])
        );

        const a1Words = await request(app)
            .get('/api/words')
            .query({ level: 'A1' })
            .set('Cookie', tokenCookie(user));

        expect(a1Words.status).toBe(200);
        expect(a1Words.body).toEqual(
            expect.arrayContaining([expect.objectContaining({ id: a1Word.id })])
        );
        expect(a1Words.body.every((word: { level: string }) => word.level === 'A1')).toBe(true);
    });

    it('rejects invalid word levels before querying the database', async () => {
        const words = await request(app)
            .get('/api/words')
            .query({ level: '__not_in_enum__' })
            .set('Cookie', tokenCookie(user));
        const randomWord = await request(app)
            .get('/api/words/random')
            .query({ level: '__not_in_enum__' })
            .set('Cookie', tokenCookie(user));

        expect(words.status).toBe(400);
        expect(randomWord.status).toBe(400);
    });

    it('returns word counts grouped by level', async () => {
        const response = await request(app)
            .get('/api/words/counts')
            .set('Cookie', tokenCookie(user));
        const expected = await db.query<{ count: string }>(
            'select count(*) from words where level = $1',
            ['A1']
        );

        expect(response.status).toBe(200);
        expect(response.body.A1).toBe(Number(expected.rows[0].count));
    });

    it('requires a level for random word selection', async () => {
        const response = await request(app)
            .get('/api/words/random')
            .set('Cookie', tokenCookie(user));

        expect(response.status).toBe(400);
        expect(response.body.error).toBe('Level query parameter is required');
    });

    it('returns an unguessed word for the requested level', async () => {
        await db.query(
            `insert into user_words (user_id, word_id, is_guessed, attempts)
             select $1, id, true, 1 from words where level = $2`,
            [user.id, 'C2']
        );
        await db.query('delete from user_words where user_id = $1 and word_id = $2', [
            user.id,
            c2Word.id,
        ]);

        const response = await request(app)
            .get('/api/words/random')
            .query({ level: 'C2' })
            .set('Cookie', tokenCookie(user));

        expect(response.status).toBe(200);
        expect(response.body.id).toBe(c2Word.id);
    });

    it('returns 404 when every word at the requested level was guessed', async () => {
        await db.query(
            `insert into user_words (user_id, word_id, is_guessed, attempts)
             select $1, id, true, 1 from words where level = $2`,
            [user.id, 'C2']
        );

        const response = await request(app)
            .get('/api/words/random')
            .query({ level: 'C2' })
            .set('Cookie', tokenCookie(user));

        expect(response.status).toBe(404);
        expect(response.body.error).toBe('No unguessed words available for this level');
    });

    it('returns a word by ID and rejects invalid or unknown IDs', async () => {
        const valid = await request(app)
            .get(`/api/words/${c2Word.id}`)
            .set('Cookie', tokenCookie(user));
        expect(valid.status).toBe(200);
        expect(valid.body.id).toBe(c2Word.id);

        const invalid = await request(app)
            .get('/api/words/not-an-id')
            .set('Cookie', tokenCookie(user));
        expect(invalid.status).toBe(400);

        const outOfRange = await request(app)
            .get('/api/words/2147483648')
            .set('Cookie', tokenCookie(user));
        expect(outOfRange.status).toBe(400);

        const missingId = await db.query<{ id: number }>(
            "select nextval('public.words_id_seq') as id"
        );
        const missing = await request(app)
            .get(`/api/words/${missingId.rows[0].id}`)
            .set('Cookie', tokenCookie(user));
        expect(missing.status).toBe(404);
    });
});

describe('guess endpoint', () => {
    it('rejects a guess without authentication', async () => {
        const response = await request(app).post(`/api/words/${c2Word.id}/guess`).send({
            guess: c2Word.word,
        });

        expect(response.status).toBe(401);
    });

    it('validates the word ID and required guess field', async () => {
        const invalidId = await request(app)
            .post('/api/words/not-an-id/guess')
            .set('Cookie', tokenCookie(user))
            .send({ guess: 'anything' });
        expect(invalidId.status).toBe(400);

        const zeroId = await request(app)
            .post('/api/words/0/guess')
            .set('Cookie', tokenCookie(user))
            .send({ guess: 'anything' });
        expect(zeroId.status).toBe(400);

        const missingGuess = await request(app)
            .post(`/api/words/${c2Word.id}/guess`)
            .set('Cookie', tokenCookie(user))
            .send({});
        expect(missingGuess.status).toBe(400);
        expect(missingGuess.body.error).toBe("Field 'guess' is required");
    });

    it('does not persist an incorrect guess until it is committed', async () => {
        const response = await request(app)
            .post(`/api/words/${c2Word.id}/guess`)
            .set('Cookie', tokenCookie(user))
            .send({ guess: 'definitelywrong' });

        expect(response.status).toBe(200);
        expect(response.body).toMatchObject({ correct: false, persisted: false });

        const history = await db.query(
            'select id from user_words where user_id = $1 and word_id = $2',
            [user.id, c2Word.id]
        );
        expect(history.rows).toHaveLength(0);
    });

    it('persists a committed incorrect guess and increments failed attempts', async () => {
        const response = await request(app)
            .post(`/api/words/${c2Word.id}/guess`)
            .set('Cookie', tokenCookie(user))
            .send({ guess: 'definitelywrong', commit: true });

        expect(response.status).toBe(200);
        expect(response.body).toMatchObject({ correct: false, persisted: true });

        const history = await db.query<{ attempts: number; is_guessed: boolean }>(
            'select attempts, is_guessed from user_words where user_id = $1 and word_id = $2',
            [user.id, c2Word.id]
        );
        const counters = await db.query<{ guessed_words: number; failed_attempts: number }>(
            'select guessed_words, failed_attempts from users where id = $1',
            [user.id]
        );

        expect(history.rows).toEqual([{ attempts: 1, is_guessed: false }]);
        expect(counters.rows[0]).toEqual({ guessed_words: 0, failed_attempts: 1 });
    });

    it('accepts case-insensitive correct guesses without double-counting', async () => {
        const first = await request(app)
            .post(`/api/words/${c2Word.id}/guess`)
            .set('Cookie', tokenCookie(user))
            .send({ guess: c2Word.word.toUpperCase() });
        const second = await request(app)
            .post(`/api/words/${c2Word.id}/guess`)
            .set('Cookie', tokenCookie(user))
            .send({ guess: c2Word.word });

        expect(first.status).toBe(200);
        expect(first.body).toMatchObject({ correct: true, persisted: true });
        expect(second.status).toBe(200);
        expect(second.body).toMatchObject({ correct: true, persisted: true });

        const history = await db.query<{ attempts: number; is_guessed: boolean }>(
            'select attempts, is_guessed from user_words where user_id = $1 and word_id = $2',
            [user.id, c2Word.id]
        );
        const counters = await db.query<{ guessed_words: number; failed_attempts: number }>(
            'select guessed_words, failed_attempts from users where id = $1',
            [user.id]
        );

        expect(history.rows).toEqual([{ attempts: 2, is_guessed: true }]);
        expect(counters.rows[0]).toEqual({ guessed_words: 1, failed_attempts: 0 });
    });
});

describe('progress endpoints', () => {
    it('requires authentication to retrieve progress', async () => {
        const response = await request(app).get('/api/progress');

        expect(response.status).toBe(401);
    });

    it('reports progress by level without leaking another user\'s guesses', async () => {
        await db.query(
            `insert into user_words (user_id, word_id, is_guessed, attempts)
             values ($1, $2, true, 1)`,
            [user.id, a1Word.id]
        );
        await db.query(
            `insert into user_words (user_id, word_id, is_guessed, attempts)
             values ($1, $2, true, 1)`,
            [otherUser.id, c2Word.id]
        );

        const first = await request(app)
            .get('/api/progress')
            .set('Cookie', tokenCookie(user));
        const second = await request(app)
            .get('/api/progress')
            .set('Cookie', tokenCookie(otherUser));
        const expectedTotal = await db.query<{ count: string }>(
            'select count(*) from words where level = $1',
            ['A1']
        );

        expect(first.status).toBe(200);
        expect(second.status).toBe(200);
        expect(first.body).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    level: 'A1',
                    guessed_count: '1',
                    total_count: expectedTotal.rows[0].count,
                }),
            ])
        );
        expect(second.body).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ level: 'A1', guessed_count: '0' }),
            ])
        );
    });

    it('returns the user’s guess-attempt counters', async () => {
        await db.query(
            'update users set guessed_words = 3, failed_attempts = 7 where id = $1',
            [user.id]
        );

        const response = await request(app)
            .get('/api/progress/guess_attempts')
            .set('Cookie', tokenCookie(user));

        expect(response.status).toBe(200);
        expect(response.body).toEqual({ guessed_words: 3, failed_attempts: 7 });
    });
});
