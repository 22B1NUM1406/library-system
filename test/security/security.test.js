// Аюулгүй байдлын тестлэл: Authentication, Authorization, Input Validation
import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { makeSystem, userWithToken, sampleBook } from '../helpers.js';

describe('Authentication (нэвтрэлт)', () => {
  let sys, reader;
  beforeEach(async () => {
    sys = makeSystem();
    reader = await userWithToken(sys);
  });

  test('TC-SEC-01 буруу нууц үг → 401, ямар талбар буруу болохыг задлахгүй', async () => {
    const res = await sys.api().post('/api/auth/login').send({ email: reader.user.email, password: 'Wrong1234' });
    const res2 = await sys.api().post('/api/auth/login').send({ email: 'none@lib.mn', password: 'Wrong1234' });
    assert.equal(res.status, 401);
    assert.equal(res.body.message, res2.body.message);
  });
  test('TC-SEC-02 токенгүй хамгаалагдсан endpoint → 401', async () => {
    assert.equal((await sys.api().get('/api/loans/me')).status, 401);
  });
  test('TC-SEC-03 гарын үсгийг хуурамчаар хийсэн JWT → 401', async () => {
    const forged = jwt.sign({ sub: reader.user.id, role: 'librarian' }, 'wrong-secret');
    assert.equal((await sys.api().get('/api/me').set('Authorization', `Bearer ${forged}`)).status, 401);
  });
  test('TC-SEC-04 хугацаа дууссан JWT → 401', async () => {
    const expired = jwt.sign({ sub: reader.user.id, role: 'member', exp: Math.floor(Date.now() / 1000) - 60 }, 'test-secret');
    assert.equal((await sys.api().get('/api/me').set('Authorization', `Bearer ${expired}`)).status, 401);
  });
  test('TC-SEC-05 alg:none токен → 401', async () => {
    const none = jwt.sign({ sub: reader.user.id, role: 'librarian' }, null, { algorithm: 'none' });
    assert.equal((await sys.api().get('/api/me').set('Authorization', `Bearer ${none}`)).status, 401);
  });
  test('TC-SEC-06 нууц үгийг bcrypt hash-аар хадгална, API хариунд hash гарахгүй', async () => {
    assert.match(reader.user.passwordHash, /^\$2[aby]\$10\$/);
    const me = await sys.api().get('/api/me').set(reader.auth);
    assert.equal(me.body.passwordHash, undefined);
  });
  test('TC-SEC-07 нэг бүртгэл рүү олон удаа буруу оролдоход түгжинэ (brute-force, 5 удаа)', async () => {
    for (let i = 0; i < 5; i += 1) {
      await sys.api().post('/api/auth/login').send({ email: reader.user.email, password: `Guess${i}xx1` });
    }
    const res = await sys.api().post('/api/auth/login').send({ email: reader.user.email, password: 'Passw0rd1' });
    assert.equal(res.status, 429);
  });
});

describe('Authorization (эрх)', () => {
  let sys, reader, lib;
  beforeEach(async () => {
    sys = makeSystem();
    reader = await userWithToken(sys);
    lib = await userWithToken(sys, { role: 'librarian' });
  });

  test('TC-SEC-08 уншигч ном нэмэх → 403', async () => {
    assert.equal((await sys.api().post('/api/books').set(reader.auth).send(sampleBook())).status, 403);
  });
  test('TC-SEC-09 уншигч ном буцаалтыг өөрөө бүртгэх → 403', async () => {
    const bookId = (await sys.api().post('/api/books').set(lib.auth).send(sampleBook())).body.id;
    const loanId = (await sys.api().post('/api/loans').set(reader.auth).send({ bookId })).body.id;
    assert.equal((await sys.api().post(`/api/loans/${loanId}/return`).set(reader.auth).send({})).status, 403);
  });
  test('TC-SEC-10 уншигч өөрийн торгуулийг "төлсөн" болгох → 403', async () => {
    assert.equal((await sys.api().post('/api/loans/1/pay').set(reader.auth)).status, 403);
  });
  test('TC-SEC-11 бүртгүүлэхдээ role=librarian гэж явуулж эрх авах боломжгүй (mass assignment)', async () => {
    const res = await sys.api().post('/api/auth/register')
      .send({ name: 'Хакер', email: 'hacker@lib.mn', password: 'Hacker123', role: 'librarian' });
    assert.notEqual(res.body.role, 'librarian');
  });
  test('TC-SEC-12 өөр хүний зээлийг сунгах (IDOR) → 403', async () => {
    const other = await userWithToken(sys);
    const bookId = (await sys.api().post('/api/books').set(lib.auth).send(sampleBook())).body.id;
    const loanId = (await sys.api().post('/api/loans').set(reader.auth).send({ bookId })).body.id;
    assert.equal((await sys.api().post(`/api/loans/${loanId}/renew`).set(other.auth)).status, 403);
  });
});

describe('Input Validation (оролт шалгах)', () => {
  let sys, lib;
  beforeEach(async () => {
    sys = makeSystem();
    lib = await userWithToken(sys, { role: 'librarian' });
  });

  test('TC-SEC-13 буруу JSON → 400 (stack trace задлахгүй)', async () => {
    const res = await sys.api().post('/api/auth/login').set('Content-Type', 'application/json').send('{"email":');
    assert.equal(res.status, 400);
    assert.doesNotMatch(JSON.stringify(res.body), /at .*\.js/);
  });
  test('TC-SEC-14 10KB-аас том хүсэлт → 413', async () => {
    const res = await sys.api().post('/api/books').set(lib.auth).send(sampleBook({ title: 'x'.repeat(20000) }));
    assert.equal(res.status, 413);
  });
  test('TC-SEC-15 ID-д SQL injection маягийн утга → 400', async () => {
    assert.equal((await sys.api().get("/api/books/1' OR '1'='1")).status, 400);
  });
  test('TC-SEC-16 totalCopies-д тэмдэгт мөр → 400', async () => {
    assert.equal((await sys.api().post('/api/books').set(lib.auth).send(sampleBook({ totalCopies: '5' }))).status, 400);
  });
  test('TC-SEC-17 email талбарт объект (NoSQL injection маяг) → 400/401, 500 биш', async () => {
    const res = await sys.api().post('/api/auth/login').send({ email: { $ne: null }, password: { $ne: null } });
    assert.ok([400, 401].includes(res.status));
  });
  test('TC-SEC-18 бүртгэлд имэйлийн буруу хэлбэр → 400', async () => {
    const res = await sys.api().post('/api/auth/register').send({ name: 'Бат', email: 'not-an-email', password: 'Passw0rd1' });
    assert.equal(res.status, 400);
  });
  test('TC-SEC-19 гарчигт <script> оруулахад JSON-оор өөрчлөгдөөгүй хадгална (UI escape хийнэ)', async () => {
    const res = await sys.api().post('/api/books').set(lib.auth).send(sampleBook({ title: '<script>alert(1)</script>' }));
    assert.equal(res.status, 201);
    assert.match(res.headers['content-type'], /application\/json/);
  });
});
