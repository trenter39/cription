import { describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../../src/app.js';

describe('unmatched routes', () => {
    it('returns a JSON 404 for unknown API routes without redirecting', async () => {
        const response = await request(app).get('/api/does-not-exist');

        expect(response.status).toBe(404);
        expect(response.headers.location).toBeUndefined();
        expect(response.body).toEqual({ error: 'API route not found' });
    });

    it('returns JSON for malformed API request bodies', async () => {
        const response = await request(app)
            .post('/api/register')
            .set('Content-Type', 'application/json')
            .send('\0');

        expect(response.status).toBe(400);
        expect(response.body).toEqual({ error: 'Invalid JSON request body' });
    });

    it('returns JSON 400 for a malformed Content-Type header', async () => {
        const response = await request(app).post('/api/logout').set('Content-Type', ';').send('{}');

        expect(response.status).toBe(400);
        expect(response.body).toEqual({ error: 'Invalid Content-Type header' });
    });

    it('rejects JSON fields with the wrong type instead of returning a server error', async () => {
        const response = await request(app).post('/api/login').send({
            email: {},
            password: 'TestPassword1',
        });

        expect(response.status).toBe(400);
        expect(response.body).toEqual({ error: "Field 'email' must be a string" });
    });

    it('returns 405 for unsupported methods on known API routes', async () => {
        const response = await request(app).patch('/api/account');

        expect(response.status).toBe(405);
        expect(response.headers.allow).toContain('GET');
        expect(response.body).toEqual({ error: 'Method not allowed' });
    });

    it('continues redirecting unknown browser routes to the home page', async () => {
        const response = await request(app).get('/not-a-page');

        expect(response.status).toBe(302);
        expect(response.headers.location).toBe('/');
    });
});
