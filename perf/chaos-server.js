// Найдвартай байдлын туршилтад зориулсан сервер: жинхэнэ app дээр санамсаргүй гэмтэл (fault injection) нэмнэ.
// CHAOS_CRASH_RATE — хүсэлт бүрт процесс унах магадлал (жишээ 0.001 = 1000 хүсэлтэд ~1 удаа).
// Энэ файл зөвхөн туршилтад ашиглагдана, үйлдвэрлэлийн кодонд ороогүй.
import { createApp } from '../src/app.js';
import { seed } from '../src/seed.js';

const rate = Number(process.env.CHAOS_CRASH_RATE || 0);
const app = createApp();
await seed(app.locals);
const server = app.listen(Number(process.env.PORT), () => console.log('ready'));
server.on('request', (req) => {
  if (req.url.startsWith('/api/books') && Math.random() < rate) {
    console.error('CHAOS: процесс унав');
    process.exit(1);
  }
});
