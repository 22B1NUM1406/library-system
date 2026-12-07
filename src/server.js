import { createApp } from './app.js';
import { seed } from './seed.js';

const app = createApp();
await seed(app.locals);
const port = Number(process.env.PORT) || 3000;
app.listen(port, () => console.log(`Номын сангийн систем: http://localhost:${port}`));
