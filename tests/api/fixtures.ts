import { randomUUID } from 'node:crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import type { SignOptions } from 'jsonwebtoken';
import db from '../../src/server/config/db.js';
import { JWT_SECRET } from '../../src/server/config/conf.js';

export const TEST_PASSWORD = 'TestPassword1';

export interface TestUser {
    id: number;
    username: string;
    email: string;
    password: string;
}

export interface TestWord {
    id: number;
    word: string;
    level: string;
}

export function uniqueIdentity() {
    const suffix = randomUUID().replace(/-/g, '');
    return {
        username: `u${suffix.slice(0, 14)}`,
        email: `test-${suffix}@example.test`,
    };
}

export async function createTestUser(): Promise<TestUser> {
    const identity = uniqueIdentity();
    const passwordHash = await bcrypt.hash(TEST_PASSWORD, 10);
    const result = await db.query<{ id: number }>(
        `insert into users (username, email, password_hash)
         values ($1, $2, $3)
         returning id`,
        [identity.username, identity.email, passwordHash]
    );

    return { ...identity, id: result.rows[0].id, password: TEST_PASSWORD };
}

export async function deleteTestUser(userId: number) {
    await db.query('delete from users where id = $1', [userId]);
}

export async function createTestWord(level: string): Promise<TestWord> {
    const suffix = randomUUID().replace(/-/g, '');
    const word = `testword${suffix.slice(0, 12)}`;
    const result = await db.query<{ id: number }>(
        `insert into words (word, description, example1, example2, level)
         values ($1, $2, $3, $4, $5)
         returning id`,
        [word, 'A word created by an API integration test.', 'Example one.', 'Example two.', level]
    );

    return { id: result.rows[0].id, word, level };
}

export async function deleteTestWord(wordId: number) {
    await db.query('delete from words where id = $1', [wordId]);
}

export async function resetTestUser(userId: number) {
    await db.query('delete from user_words where user_id = $1', [userId]);
    await db.query(
        'update users set guessed_words = 0, failed_attempts = 0 where id = $1',
        [userId]
    );
}

export function tokenCookie(
    user: Pick<TestUser, 'id' | 'email'>,
    expiresIn: SignOptions['expiresIn'] = '1h'
) {
    const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn });
    return `token=${token}`;
}

export { db };
