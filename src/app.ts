import express from 'express';
import cookieParser from 'cookie-parser';
import path from 'path';
import { fileURLToPath } from 'url';
import authRoutes from './server/routes/auth.js';
import progressRoutes from './server/routes/progress.js';
import wordRoutes from './server/routes/words.js';
import { badRequest, notFound } from './server/utils/httpResponses.js';

const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');
const clientRoot = path.join(projectRoot, 'src/client');
const compiledClientRoot = path.join(projectRoot, 'dist/client');

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(express.static(compiledClientRoot));
app.use(express.static(clientRoot));

app.use('/api', authRoutes);
app.use('/api/progress', progressRoutes);
app.use('/api/words', wordRoutes);

app.use(
    '/api',
    (error: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
        if (
            typeof error === 'object' &&
            error !== null &&
            'type' in error &&
            error.type === 'entity.parse.failed'
        ) {
            return badRequest(res, 'Invalid JSON request body');
        }

        if (error instanceof TypeError && error.message === 'argument string is required') {
            return badRequest(res, 'Invalid Content-Type header');
        }

        next(error);
    }
);

app.use('/api', (_, res) => {
    notFound(res, 'API route not found');
});

app.get('/', (_, res) => {
    res.sendFile('pages/home.html', { root: clientRoot });
});

app.get('/account', (_, res) => {
    res.sendFile('pages/account.html', { root: clientRoot });
});

app.get('/login', (_, res) => {
    res.sendFile('pages/login.html', { root: clientRoot });
});

app.use((_, res) => {
    res.redirect('/');
});

export default app;
