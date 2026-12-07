// Гүйцэтгэлийн тестлэл (NFR-04): Load test + Stress test, autocannon ашиглана.
// Тэмдэглэл: autocannon-ий `path` сонголт url-тэй хамт ажилладаггүй тул бүтэн URL угсарна.
// Ажиллуулах: node perf/load-test.js   (серверийг өөрөө асааж, дуусахад унтраана)
import autocannon from 'autocannon';
import { writeFileSync, mkdirSync } from 'node:fs';
import { createApp } from '../src/app.js';
import { seed } from '../src/seed.js';

const app = createApp();
await seed(app.locals);
// Ачаалал өгөх 200 ном нэмнэ (хайлт бодит хэмжээтэй байх)
for (let i = 0; i < 200; i += 1) {
  app.locals.library.addBook({ isbn: String(9790000000000 + i), title: `Ном ${i} программчлал`, author: `Зохиогч ${i % 20}`, totalCopies: 3 });
}
const server = app.listen(0);
const base = `http://127.0.0.1:${server.address().port}`;
const { token } = await app.locals.auth.login({ email: 'bat@lib.mn', password: 'Member123' });

const run = (opts) => new Promise((resolve, reject) => {
  autocannon({ ...opts, url: base + opts.path }, (err, r) => (err ? reject(err) : resolve(r)));
});
const pick = (name, r, conn) => ({
  name, connections: conn,
  requests: r.requests.total,
  rps: Math.round(r.requests.average),
  p50: r.latency.p50, p90: r.latency.p90, p97_5: r.latency.p97_5, p99: r.latency.p99, max: r.latency.max,
  non2xx: r.non2xx, errors: r.errors, timeouts: r.timeouts,
});

const results = { load: [], stress: [], login: [] };

// 1) LOAD: хүлээгдэж буй ачаалал — 50 зэрэг хэрэглэгч, 20 секунд
console.log('LOAD test…');
results.load.push(pick('GET /api/books?q=программ', await run({ path: '/api/books?q=%D0%BF%D1%80%D0%BE%D0%B3%D1%80%D0%B0%D0%BC%D0%BC', connections: 50, duration: 20 }), 50));
results.load.push(pick('GET /api/loans/me (JWT)', await run({ path: '/api/loans/me', headers: { authorization: `Bearer ${token}` }, connections: 50, duration: 20 }), 50));

// 2) STRESS: зэрэг хэрэглэгчийг алхам алхмаар нэмж хязгаарыг олно
for (const c of [10, 50, 100, 250, 500, 1000]) {
  console.log(`STRESS ${c}…`);
  results.stress.push(pick('GET /api/books?q=программ', await run({ path: '/api/books?q=%D0%BF%D1%80%D0%BE%D0%B3%D1%80%D0%B0%D0%BC%D0%BC', connections: c, duration: 10, timeout: 5 }), c));
}

// 3) Нэвтрэлт (bcrypt cost 10, CPU их хэрэглэнэ) — 20 зэрэг, 10 секунд
console.log('LOGIN test…');
results.login.push(pick('POST /api/auth/login', await run({
  path: '/api/auth/login', method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ email: 'bat@lib.mn', password: 'Member123' }), connections: 20, duration: 10,
}), 20));

server.close();
mkdirSync('evidence', { recursive: true });
writeFileSync('evidence/perf-results.json', JSON.stringify(results, null, 2));
const table = (rows) => rows.map((r) => `${r.name.padEnd(28)} conn=${String(r.connections).padStart(4)} rps=${String(r.rps).padStart(6)} p50=${r.p50}ms p97.5=${r.p97_5}ms p99=${r.p99}ms max=${r.max}ms non2xx=${r.non2xx} err=${r.errors} timeout=${r.timeouts}`).join('\n');
const text = `LOAD\n${table(results.load)}\n\nSTRESS\n${table(results.stress)}\n\nLOGIN\n${table(results.login)}\n`;
writeFileSync('evidence/perf-results.txt', text);
console.log(text);
