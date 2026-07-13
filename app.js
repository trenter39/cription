import express from 'express';
import cookieParser from 'cookie-parser';
import path from 'path';
import { fileURLToPath } from 'url';
import authRoutes from './src/server/routes/auth.js';
import progressRoutes from './src/server/routes/progress.js';
import wordRoutes from './src/server/routes/words.js';
import { PORT } from './src/server/config/conf.js';

const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientRoot = path.join(__dirname, 'src', 'client');

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(express.static(clientRoot));

app.use('/api', authRoutes);
app.use('/api/progress', progressRoutes);
app.use('/api/words', wordRoutes);

app.get('/', (req, res) => {
    res.sendFile('pages/home.html', { root: clientRoot });
});

app.get('/account', (req, res) => {
    res.sendFile('pages/account.html', { root: clientRoot });
});

app.get('/login', (req, res) => {
    res.sendFile('pages/login.html', { root: clientRoot });
});

app.use((req, res) => {
    res.redirect('/');
});

app.listen(PORT, () => {
    console.log(`App running on http://localhost:${PORT}/`);
});
