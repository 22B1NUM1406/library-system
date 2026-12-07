// Функциональ тестлэл — шаардлага тус бүрийг API-аар шалгана
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { makeSystem, userWithToken, sampleBook } from '../helpers.js';

describe('FR-01 Бүртгүүлэх', () => {
  test('TC-FN-01 хүчинтэй өгөгдөл → 201, role=member', async () => {
    const sys = makeSystem();
    const res = await sys.api().post('/api/auth/register').send({ name: 'Бат', email: 'Bat@Lib.mn', password: 'Passw0rd1' });
    assert.equal(res.status, 201);
    assert.equal(res.body.email, 'bat@lib.mn');
    assert.equal(res.body.role, 'member');
  });
  test('TC-FN-02 бүртгэлтэй имэйл → 409', async () => {
    const sys = makeSystem();
    const body = { name: 'Бат', email: 'bat@lib.mn', password: 'Passw0rd1' };
    await sys.api().post('/api/auth/register').send(body);
    assert.equal((await sys.api().post('/api/auth/register').send(body)).status, 409);
  });
});

describe('FR-02 Нэвтрэх', () => {
  test('TC-FN-03 зөв мэдээлэл → 200, токен буцаана', async () => {
    const sys = makeSystem();
    const u = await userWithToken(sys);
    const res = await sys.api().post('/api/auth/login').send({ email: u.user.email, password: 'Passw0rd1' });
    assert.equal(res.status, 200);
    assert.ok(res.body.token.split('.').length === 3);
  });
  test('TC-FN-04 хаагдсан бүртгэл → 403', async () => {
    const sys = makeSystem();
    const u = await userWithToken(sys);
    u.user.status = 'blocked';
    assert.equal((await sys.api().post('/api/auth/login').send({ email: u.user.email, password: 'Passw0rd1' })).status, 403);
  });
});

describe('FR-03 Ном хайх', () => {
  test('TC-FN-05 гарчиг, зохиогч, ISBN-ээр хайна (том жижиг үсэг ялгахгүй)', async () => {
    const sys = makeSystem();
    const lib = await userWithToken(sys, { role: 'librarian' });
    await sys.api().post('/api/books').set(lib.auth).send(sampleBook());
    await sys.api().post('/api/books').set(lib.auth).send(sampleBook({ isbn: '9780201633610', title: 'Design Patterns', author: 'Gamma' }));
    assert.equal((await sys.api().get('/api/books?q=CLEAN')).body.length, 1);
    assert.equal((await sys.api().get('/api/books?q=gamma')).body.length, 1);
    assert.equal((await sys.api().get('/api/books?q=9780201633610')).body.length, 1);
    assert.equal((await sys.api().get('/api/books')).body.length, 2);
  });
});

describe('FR-04 Ном нэмэх', () => {
  test('TC-FN-06 номын санч хүчинтэй ном нэмнэ → 201', async () => {
    const sys = makeSystem();
    const lib = await userWithToken(sys, { role: 'librarian' });
    const res = await sys.api().post('/api/books').set(lib.auth).send(sampleBook({ isbn: '978-0-13-235088-4' }));
    assert.equal(res.status, 201);
    assert.equal(res.body.isbn, '9780132350884');
    assert.equal(res.body.availableCopies, 2);
  });
});

describe('FR-08 Сунгах', () => {
  test('TC-FN-07 сунгахад буцаах огноо 14 хоногоор хойшилно', async () => {
    const sys = makeSystem();
    const lib = await userWithToken(sys, { role: 'librarian' });
    const r = await userWithToken(sys);
    const bookId = (await sys.api().post('/api/books').set(lib.auth).send(sampleBook())).body.id;
    const loan = (await sys.api().post('/api/loans').set(r.auth).send({ bookId })).body;
    const renewed = (await sys.api().post(`/api/loans/${loan.id}/renew`).set(r.auth)).body;
    assert.equal(new Date(renewed.dueAt) - new Date(loan.dueAt), 14 * 86400000);
  });
});

describe('Лавлах ном', () => {
  test('TC-FN-08 лавлах номыг зээлэх → 409 NOT_LOANABLE', async () => {
    const sys = makeSystem();
    const lib = await userWithToken(sys, { role: 'librarian' });
    const r = await userWithToken(sys);
    const bookId = (await sys.api().post('/api/books').set(lib.auth).send(sampleBook({ type: 'reference' }))).body.id;
    const res = await sys.api().post('/api/loans').set(r.auth).send({ bookId });
    assert.equal(res.body.code, 'NOT_LOANABLE');
  });
});

describe('Health', () => {
  test('TC-FN-09 /api/health → 200 ok', async () => {
    const sys = makeSystem();
    assert.equal((await sys.api().get('/api/health')).body.status, 'ok');
  });
});
