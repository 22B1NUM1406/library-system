// System testing — Sequence диаграммын урсгалаар бүхэл системийг HTTP-ээр шалгана.
//   SD-1 Ном зээлэх:  Уншигч → UI → API(/api/loans) → AuthMW → LibraryService → LoanPolicy → Repo → Notifier
//   SD-2 Ном буцаах:  Номын санч → API(/return) → LibraryService → FineCalculator → Repo
import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { makeSystem, userWithToken, sampleBook } from '../helpers.js';

describe('SD-1 Ном зээлэх — үндсэн, хувилбарт, алдааны урсгал', () => {
  let sys, lib, reader, bookId;
  beforeEach(async () => {
    sys = makeSystem();
    lib = await userWithToken(sys, { role: 'librarian' });
    reader = await userWithToken(sys, { role: 'member' });
    const res = await sys.api().post('/api/books').set(lib.auth).send(sampleBook());
    bookId = res.body.id;
  });

  test('TC-SYS-01 Үндсэн урсгал: нэвтрэх → хайх → зээлэх → миний зээлд харагдана', async () => {
    const login = await sys.api().post('/api/auth/login').send({ email: reader.user.email, password: 'Passw0rd1' });
    assert.equal(login.status, 200);
    const auth = { Authorization: `Bearer ${login.body.token}` };

    const found = await sys.api().get('/api/books?q=clean');
    assert.equal(found.body[0].id, bookId);

    const loan = await sys.api().post('/api/loans').set(auth).send({ bookId });
    assert.equal(loan.status, 201);
    assert.equal(loan.body.status, 'ACTIVE');

    const mine = await sys.api().get('/api/loans/me').set(auth);
    assert.equal(mine.body.loans.length, 1);

    const book = await sys.api().get(`/api/books/${bookId}`);
    assert.equal(book.body.availableCopies, 1);
    assert.equal(sys.notifier.send.mock.callCount(), 1);
  });

  test('TC-SYS-02 Хувилбарт урсгал: зээлээд сунгах (1 удаа)', async () => {
    const loan = (await sys.api().post('/api/loans').set(reader.auth).send({ bookId })).body;
    const r1 = await sys.api().post(`/api/loans/${loan.id}/renew`).set(reader.auth);
    assert.equal(r1.status, 200);
    assert.equal(r1.body.renewCount, 1);
    const r2 = await sys.api().post(`/api/loans/${loan.id}/renew`).set(reader.auth);
    assert.equal(r2.status, 409);
  });

  test('TC-SYS-03 Алдааны урсгал: нэвтрээгүй зээлэх → 401', async () => {
    const res = await sys.api().post('/api/loans').send({ bookId });
    assert.equal(res.status, 401);
  });

  test('TC-SYS-04 Алдааны урсгал: хувь дууссан ном → 409 NO_COPY', async () => {
    const other = await userWithToken(sys);
    const third = await userWithToken(sys);
    await sys.api().post('/api/loans').set(reader.auth).send({ bookId });
    await sys.api().post('/api/loans').set(other.auth).send({ bookId });
    const res = await sys.api().post('/api/loans').set(third.auth).send({ bookId });
    assert.equal(res.status, 409);
    assert.equal(res.body.code, 'NO_COPY');
  });

  test('TC-SYS-05 Алдааны урсгал: байхгүй ном → 404', async () => {
    const res = await sys.api().post('/api/loans').set(reader.auth).send({ bookId: 999 });
    assert.equal(res.status, 404);
  });

  test('TC-SYS-06 Алдааны урсгал: 4 дэх ном (энгийн уншигч, max 3) → 409 LOAN_LIMIT', async () => {
    const ids = [];
    for (let i = 0; i < 4; i += 1) {
      const isbn = `978000000000${i}`;
      ids.push((await sys.api().post('/api/books').set(lib.auth).send(sampleBook({ isbn, title: `Ном ${i}` }))).body.id);
    }
    for (let i = 0; i < 3; i += 1) {
      assert.equal((await sys.api().post('/api/loans').set(reader.auth).send({ bookId: ids[i] })).status, 201);
    }
    const res = await sys.api().post('/api/loans').set(reader.auth).send({ bookId: ids[3] });
    assert.equal(res.status, 409);
    assert.equal(res.body.code, 'LOAN_LIMIT');
  });
});

describe('SD-2 Ном буцаах — торгуультай/торгуульгүй', () => {
  let sys, lib, reader, loanId, bookId;
  beforeEach(async () => {
    sys = makeSystem();
    lib = await userWithToken(sys, { role: 'librarian' });
    reader = await userWithToken(sys, { role: 'member' });
    bookId = (await sys.api().post('/api/books').set(lib.auth).send(sampleBook())).body.id;
    loanId = (await sys.api().post('/api/loans').set(reader.auth).send({ bookId })).body.id;
  });

  test('TC-SYS-07 Үндсэн урсгал: хугацаандаа буцаавал торгууль 0, хувь сэргэнэ', async () => {
    sys.advanceDays(10);
    const res = await sys.api().post(`/api/loans/${loanId}/return`).set(lib.auth).send({});
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'RETURNED');
    assert.equal(res.body.fine, 0);
    assert.equal((await sys.api().get(`/api/books/${bookId}`)).body.availableCopies, 2);
  });

  test('TC-SYS-08 Хувилбарт урсгал: хугацаа хэтэрсэн → OVERDUE → буцаахад торгууль', async () => {
    sys.advanceDays(17);
    const chk = await sys.api().post('/api/loans/check-overdue').set(lib.auth);
    assert.equal(chk.body.marked, 1);
    const res = await sys.api().post(`/api/loans/${loanId}/return`).set(lib.auth).send({ damaged: true });
    assert.equal(res.body.fine, 3 * 500 + 10000);
    const mine = await sys.api().get('/api/loans/me').set(reader.auth);
    assert.equal(mine.body.unpaidFines, 11500);
  });

  test('TC-SYS-09 Алдааны урсгал: давхар буцаалт → 409', async () => {
    await sys.api().post(`/api/loans/${loanId}/return`).set(lib.auth).send({});
    const res = await sys.api().post(`/api/loans/${loanId}/return`).set(lib.auth).send({});
    assert.equal(res.status, 409);
  });

  test('TC-SYS-10 Алдааны урсгал: торгуультай уншигч дахин зээлж чадахгүй', async () => {
    sys.advanceDays(30);
    await sys.api().post(`/api/loans/${loanId}/return`).set(lib.auth).send({});
    const res = await sys.api().post('/api/loans').set(reader.auth).send({ bookId });
    assert.equal(res.body.code, 'UNPAID_FINES');
    await sys.api().post(`/api/loans/${loanId}/pay`).set(lib.auth);
    assert.equal((await sys.api().post('/api/loans').set(reader.auth).send({ bookId })).status, 201);
  });
});

describe('Use Case testing — UC-04 Ном удирдах (номын санч)', () => {
  test('TC-SYS-11 ном нэмэх → хайлтад гарна → устгах → алга болно', async () => {
    const sys = makeSystem();
    const lib = await userWithToken(sys, { role: 'librarian' });
    const id = (await sys.api().post('/api/books').set(lib.auth).send(sampleBook())).body.id;
    assert.equal((await sys.api().get('/api/books?q=9780132350884')).body.length, 1);
    assert.equal((await sys.api().delete(`/api/books/${id}`).set(lib.auth)).status, 204);
    assert.equal((await sys.api().get(`/api/books/${id}`)).status, 404);
  });
});
