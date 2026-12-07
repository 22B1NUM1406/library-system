// Засварын дараа нэмсэн тестүүд (DEF-01…DEF-05).
// Retesting: алдаа илрүүлсэн тестүүдийг дахин ажиллуулна. Regression: бүх тестийг дахин ажиллуулна.
import { test, describe, mock } from 'node:test';
import assert from 'node:assert/strict';
import { LoginLimiter } from '../../src/lib/loginLimiter.js';
import { makeSystem, userWithToken, sampleBook } from '../helpers.js';

describe('DEF-03 LoginLimiter (unit, fake clock)', () => {
  test('TC-RG-01 5 буруу оролдлогын дараа түгжинэ, 15 минутын дараа нээгдэнэ', () => {
    let now = 0;
    const lim = new LoginLimiter({ clock: () => now });
    for (let i = 0; i < 4; i += 1) lim.fail('a@x.mn');
    assert.equal(lim.retryAfter('a@x.mn'), 0);
    lim.fail('a@x.mn');
    assert.equal(lim.retryAfter('a@x.mn'), 900);
    now = 15 * 60 * 1000;
    assert.equal(lim.retryAfter('a@x.mn'), 0);
  });
  test('TC-RG-02 амжилттай нэвтэрвэл тоолуур тэглэгдэнэ', () => {
    const lim = new LoginLimiter();
    for (let i = 0; i < 4; i += 1) lim.fail('a@x.mn');
    lim.success('a@x.mn');
    lim.fail('a@x.mn');
    assert.equal(lim.retryAfter('a@x.mn'), 0);
  });
  test('TC-RG-03 нэг имэйлийн түгжээ өөр имэйлд нөлөөлөхгүй', async () => {
    const sys = makeSystem();
    const a = await userWithToken(sys);
    const b = await userWithToken(sys);
    for (let i = 0; i < 5; i += 1) await sys.api().post('/api/auth/login').send({ email: a.user.email, password: 'Bad00000' });
    assert.equal((await sys.api().post('/api/auth/login').send({ email: b.user.email, password: 'Passw0rd1' })).status, 200);
  });
});

describe('DEF-02 Бүртгэлийн эрх', () => {
  test('TC-RG-04 @num.edu.mn имэйлээр бүртгүүлбэл оюутан (max 4) болно', async () => {
    const sys = makeSystem();
    const res = await sys.api().post('/api/auth/register').send({ name: 'Сараа', email: 'saraa@num.edu.mn', password: 'Passw0rd1' });
    assert.equal(res.status, 201);
    assert.equal(sys.repo.findUserById(res.body.id).maxLoans, 4);
  });
});

describe('DEF-04 Мэдэгдлийн алдаа', () => {
  test('TC-RG-05 notifier унасан ч API 201 буцааж, зээл бүртгэгдэнэ', async () => {
    const sys = makeSystem();
    const lib = await userWithToken(sys, { role: 'librarian' });
    const r = await userWithToken(sys);
    const bookId = (await sys.api().post('/api/books').set(lib.auth).send(sampleBook())).body.id;
    sys.notifier.send = mock.fn(() => { throw new Error('SMTP down'); });
    const warn = mock.method(console, 'warn', () => {});
    const res = await sys.api().post('/api/loans').set(r.auth).send({ bookId });
    warn.mock.restore();
    assert.equal(res.status, 201);
    assert.equal((await sys.api().get('/api/loans/me').set(r.auth)).body.loans.length, 1);
  });
});

describe('DEF-01 Зээлийн лимит (оюутан)', () => {
  test('TC-RG-06 оюутан 4 ном зээлж, 5 дахь нь 409', async () => {
    const sys = makeSystem();
    const lib = await userWithToken(sys, { role: 'librarian' });
    const s = await userWithToken(sys, { role: 'student' });
    const codes = [];
    for (let i = 0; i < 5; i += 1) {
      const id = (await sys.api().post('/api/books').set(lib.auth).send(sampleBook({ isbn: `978111111111${i}` }))).body.id;
      codes.push((await sys.api().post('/api/loans').set(s.auth).send({ bookId: id })).status);
    }
    assert.deepEqual(codes, [201, 201, 201, 201, 409]);
  });
});
