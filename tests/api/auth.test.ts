import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';
import app from '../../src/app.js';
import {
    createTestUser,
    db,
    deleteTestUser,
    TEST_PASSWORD,
    tokenCookie,
    uniqueIdentity,
    type TestUser,
} from './fixtures.js';

let testUser: TestUser;
let deletedUser: TestUser;
const registeredEmails: string[] = [];

beforeAll(async () => {
    testUser = await createTestUser();
});

afterAll(async () => {
    if (testUser) {
        await deleteTestUser(testUser.id);
    }

    if (deletedUser) {
        await deleteTestUser(deletedUser.id);
    }

    if (registeredEmails.length > 0) {
        await db.query('delete from users where email = any($1::text[])', [registeredEmails]);
    }
});

describe('GET /api/account', () => {
    it('rejects a request without a token cookie', async () => {
        const response = await request(app).get('/api/account');

        expect(response.status).toBe(401);
    });

    it('rejects an invalid token', async () => {
        const response = await request(app)
            .get('/api/account')
            .set('Cookie', 'token=not-a-valid-token');

        expect(response.status).toBe(403);
    });

    it('rejects an expired token', async () => {
        const response = await request(app)
            .get('/api/account')
            .set('Cookie', tokenCookie(testUser, -1));

        expect(response.status).toBe(403);
    });

    it('returns the authenticated user account', async () => {
        const response = await request(app)
            .get('/api/account')
            .set('Cookie', tokenCookie(testUser));

        expect(response.status).toBe(200);
        expect(response.body).toEqual({
            username: testUser.username,
            email: testUser.email,
        });
    });

    it('returns 404 when the token belongs to a deleted user', async () => {
        deletedUser = await createTestUser();
        await deleteTestUser(deletedUser.id);

        const response = await request(app)
            .get('/api/account')
            .set('Cookie', tokenCookie(deletedUser));

        expect(response.status).toBe(404);
        expect(response.body.error).toBe('User not found');
    });
});

describe('POST /api/register', () => {
    it('rejects incomplete registration', async () => {
        const response = await request(app).post('/api/register').send({
            username: 'tester',
        });

        expect(response.status).toBe(400);
        expect(response.body.error).toBe("Field 'email' is required");
    });

    it('rejects an invalid username', async () => {
        const response = await request(app).post('/api/register').send({
            username: 'ab',
            email: 'valid-user@example.test',
            password: TEST_PASSWORD,
        });

        expect(response.status).toBe(400);
        expect(response.body.error).toMatch(/^Username must be between/);
    });

    it('rejects invalid email', async () => {
        const response = await request(app).post('/api/register').send({
            username: 'testuser1',
            email: 'not-an-email',
            password: 'passWORD!1',
        });

        expect(response.status).toBe(400);
        expect(response.body.error).toBe('Please enter a valid email address.');
    });

    it('rejects invalid password', async () => {
        const response = await request(app).post('/api/register').send({
            username: 'testuser1',
            email: 'test@example.com',
            password: 'password1',
        });

        expect(response.status).toBe(400);
        expect(response.body.error).toBe(
            'Password must include at least 8 characters, one uppercase letter, one lowercase letter, and one digit.'
        );
    });

    it('registers a user and stores a password hash', async () => {
        const identity = uniqueIdentity();
        registeredEmails.push(identity.email);

        const response = await request(app).post('/api/register').send({
            ...identity,
            password: TEST_PASSWORD,
        });

        expect(response.status).toBe(201);
        expect(response.body).toEqual({ message: 'User registered successfully' });

        const result = await db.query<{ password_hash: string }>(
            'select password_hash from users where email = $1',
            [identity.email]
        );
        expect(result.rows).toHaveLength(1);
        expect(result.rows[0].password_hash).not.toBe(TEST_PASSWORD);
        expect(await bcrypt.compare(TEST_PASSWORD, result.rows[0].password_hash)).toBe(true);
    });

    it('rejects a duplicate username', async () => {
        const identity = uniqueIdentity();
        const response = await request(app).post('/api/register').send({
            username: testUser.username,
            email: identity.email,
            password: TEST_PASSWORD,
        });

        expect(response.status).toBe(409);
        expect(response.body.error).toBe('Username or email already exists');
    });

    it('rejects a duplicate email', async () => {
        const identity = uniqueIdentity();
        const response = await request(app).post('/api/register').send({
            username: identity.username,
            email: testUser.email,
            password: TEST_PASSWORD,
        });

        expect(response.status).toBe(409);
        expect(response.body.error).toBe('Username or email already exists');
    });
});

describe('POST /api/login', () => {
    it('rejects missing credentials', async () => {
        const response = await request(app).post('/api/login').send({
            email: testUser.email,
        });

        expect(response.status).toBe(400);
        expect(response.body.error).toBe("Field 'password' is required");
    });

    it('rejects an invalid email', async () => {
        const response = await request(app).post('/api/login').send({
            email: 'not-an-email',
            password: TEST_PASSWORD,
        });

        expect(response.status).toBe(400);
        expect(response.body.error).toBe('Please enter a valid email address.');
    });

    it('rejects an incorrect password', async () => {
        const response = await request(app).post('/api/login').send({
            email: testUser.email,
            password: 'WrongPassword1',
        });

        expect(response.status).toBe(401);
        expect(response.body.error).toBe('Invalid email or password');
    });

    it('rejects unknown email', async () => {
        const response = await request(app)
            .post('/api/login')
            .send({
                email: `missing-${Date.now()}@example.com`,
                password: 'passWORD!1',
            });

        expect(response.status).toBe(401);
        expect(response.body.error).toBe('Invalid email or password');
    });

    it('logs in and sets an HTTP-only token cookie', async () => {
        const response = await request(app).post('/api/login').send({
            email: testUser.email,
            password: testUser.password,
        });

        expect(response.status).toBe(200);
        expect(response.body).toEqual({
            message: 'Login successful',
            user: {
                id: testUser.id,
                username: testUser.username,
                email: testUser.email,
            },
        });
        expect(response.headers['set-cookie']).toEqual(
            expect.arrayContaining([
                expect.stringMatching(/^token=[^;]+;/),
                expect.stringMatching(/httponly/i),
            ])
        );
    });
});

describe('POST /api/logout', () => {
    it('clears the token cookie', async () => {
        const response = await request(app).post('/api/logout');

        expect(response.status).toBe(200);
        expect(response.body).toEqual({ message: 'Logged out successfully' });
        expect(response.headers['set-cookie']).toEqual(
            expect.arrayContaining([expect.stringMatching(/^token=;.*Expires=/i)])
        );
    });
});
