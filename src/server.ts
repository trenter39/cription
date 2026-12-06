import app from './app.js';
import { PORT } from './server/config/conf.js';

app.listen(PORT, () => {
    console.log(`App running on http://localhost:${PORT}/`);
});
