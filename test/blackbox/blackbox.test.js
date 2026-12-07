// Хар хайрцагны тестлэл: EP, BVA, Decision Table, State Transition.
// Эдгээр тест нь кодыг бус, ЗӨВХӨН шаардлагын баримт бичгийг үндэслэн бичигдсэн.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { validatePassword, validateIsbn, validateBook } from '../../src/lib/validate.js';
import { canBorrow, FINE_LIMIT } from '../../src/services/loanPolicy.js';
import { Member, StudentMember } from '../../src/models/User.js';
import { Book, ReferenceBook } from '../../src/models/Book.js';
import { Loan } from '../../src/models/Loan.js';

const ok = (fn) => assert.doesNotThrow(fn);
const bad = (fn) => assert.throws(fn, { code: 'VALIDATION' });

// ───────────────────────── 1. Equivalence Partitioning ─────────────────────────
describe('Equivalence Partitioning — нууц үг (FR-01, NFR-03)', () => {
  test('TC-EP-01 EC1 хүчинтэй: 8–64, үсэг+тоо', () => ok(() => validatePassword('Library2026')));
  test('TC-EP-02 EC2 хүчингүй: 8-аас богино', () => bad(() => validatePassword('ab1')));
  test('TC-EP-03 EC3 хүчингүй: 64-өөс урт', () => bad(() => validatePassword('a1'.repeat(40))));
  test('TC-EP-04 EC4 хүчингүй: тоогүй', () => bad(() => validatePassword('onlyletters')));
  test('TC-EP-05 EC5 хүчингүй: үсэггүй', () => bad(() => validatePassword('1234567890')));
  test('TC-EP-06 EC6 хүчингүй: тэмдэгт мөр биш', () => bad(() => validatePassword(12345678)));
});

describe('Equivalence Partitioning — ISBN (FR-04)', () => {
  test('TC-EP-07 EC1 хүчинтэй: ISBN-10', () => assert.equal(validateIsbn('0132350882'), '0132350882'));
  test('TC-EP-08 EC2 хүчинтэй: ISBN-13 зураастай', () => assert.equal(validateIsbn('978-0-13-235088-4'), '9780132350884'));
  test('TC-EP-09 EC3 хүчингүй: 11 оронтой', () => bad(() => validateIsbn('97801323508')));
  test('TC-EP-10 EC4 хүчингүй: үсэг агуулсан', () => bad(() => validateIsbn('97801323A0884')));
});

// ───────────────────────── 2. Boundary Value Analysis ─────────────────────────
describe('Boundary Value Analysis — нууц үгийн урт [8, 64]', () => {
  const pw = (n) => 'a1' + 'b'.repeat(n - 2);
  test('TC-BVA-01 урт 7 (min-1) → татгалзана', () => bad(() => validatePassword(pw(7))));
  test('TC-BVA-02 урт 8 (min) → зөвшөөрнө', () => ok(() => validatePassword(pw(8))));
  test('TC-BVA-03 урт 9 (min+1) → зөвшөөрнө', () => ok(() => validatePassword(pw(9))));
  test('TC-BVA-04 урт 63 (max-1) → зөвшөөрнө', () => ok(() => validatePassword(pw(63))));
  test('TC-BVA-05 урт 64 (max) → зөвшөөрнө', () => ok(() => validatePassword(pw(64))));
  test('TC-BVA-06 урт 65 (max+1) → татгалзана', () => bad(() => validatePassword(pw(65))));
});

describe('Boundary Value Analysis — номын хувийн тоо [1, 100]', () => {
  const book = (n) => ({ isbn: '9780132350884', title: 'T', author: 'A', totalCopies: n });
  test('TC-BVA-07 0 → татгалзана', () => bad(() => validateBook(book(0))));
  test('TC-BVA-08 1 → зөвшөөрнө', () => ok(() => validateBook(book(1))));
  test('TC-BVA-09 100 → зөвшөөрнө', () => ok(() => validateBook(book(100))));
  test('TC-BVA-10 101 → татгалзана', () => bad(() => validateBook(book(101))));
});

describe('Boundary Value Analysis — зээлийн дээд тоо (энгийн уншигч: 3)', () => {
  const user = new Member({ id: 1, name: 'Бат', email: 'b@x.mn' });
  const book = new Book({ id: 1, isbn: '1', title: 'T', author: 'A', totalCopies: 5 });
  const check = (n) => canBorrow({ user, book, activeLoanCount: n, unpaidFines: 0 });
  test('TC-BVA-11 идэвхтэй зээл 2 (max-1) → зөвшөөрнө', () => assert.equal(check(2).allowed, true));
  test('TC-BVA-12 идэвхтэй зээл 3 (max) → 4 дэх номыг татгалзана', () => {
    assert.deepEqual(check(3), { allowed: false, reason: 'LOAN_LIMIT' });
  });
  test('TC-BVA-13 идэвхтэй зээл 4 (max+1) → татгалзана', () => assert.equal(check(4).allowed, false));
});

describe('Boundary Value Analysis — төлөгдөөгүй торгууль (5000₮-өөс их бол хориглоно)', () => {
  const user = new Member({ id: 1, name: 'Бат', email: 'b@x.mn' });
  const book = new Book({ id: 1, isbn: '1', title: 'T', author: 'A' });
  const check = (f) => canBorrow({ user, book, activeLoanCount: 0, unpaidFines: f });
  test('TC-BVA-14 4999₮ → зөвшөөрнө', () => assert.equal(check(FINE_LIMIT - 1).allowed, true));
  test('TC-BVA-15 5000₮ → зөвшөөрнө', () => assert.equal(check(FINE_LIMIT).allowed, true));
  test('TC-BVA-16 5001₮ → татгалзана', () => assert.equal(check(FINE_LIMIT + 1).reason, 'UNPAID_FINES'));
});

// ───────────────────────── 3. Decision Table Testing ─────────────────────────
//            R1  R2  R3  R4  R5  R6
// C1 идэвхтэй  F   T   T   T   T   T
// C2 зээлэгдэх -   F   T   T   T   T
// C3 хувь бий  -   -   F   T   T   T
// C4 лимит<max -   -   -   F   T   T
// C5 торгууль≤ -   -   -   -   F   T
// Үйлдэл      BL  NL  NC  LL  UF  OK
describe('Decision Table — canBorrow (FR-06)', () => {
  const mk = ({ active = true, loanable = true, copies = 1, loans = 0, fines = 0 }) => canBorrow({
    user: new Member({ id: 1, name: 'Бат', email: 'b@x.mn', status: active ? 'active' : 'blocked' }),
    book: loanable
      ? new Book({ id: 1, isbn: '1', title: 'T', author: 'A', totalCopies: 1, availableCopies: copies })
      : new ReferenceBook({ id: 1, isbn: '1', title: 'T', author: 'A' }),
    activeLoanCount: loans,
    unpaidFines: fines,
  });
  test('TC-DT-01 R1 хаалттай бүртгэл → ACCOUNT_BLOCKED', () => assert.equal(mk({ active: false }).reason, 'ACCOUNT_BLOCKED'));
  test('TC-DT-02 R2 лавлах ном → NOT_LOANABLE', () => assert.equal(mk({ loanable: false }).reason, 'NOT_LOANABLE'));
  test('TC-DT-03 R3 хувь дууссан → NO_COPY', () => assert.equal(mk({ copies: 0 }).reason, 'NO_COPY'));
  test('TC-DT-04 R4 лимитэд хүрсэн → LOAN_LIMIT', () => assert.equal(mk({ loans: 3 }).reason, 'LOAN_LIMIT'));
  test('TC-DT-05 R5 торгууль их → UNPAID_FINES', () => assert.equal(mk({ fines: 8000 }).reason, 'UNPAID_FINES'));
  test('TC-DT-06 R6 бүх нөхцөл хангасан → зөвшөөрнө', () => assert.equal(mk({}).allowed, true));
  test('TC-DT-07 оюутан (max 4): 3 зээлтэй үед зөвшөөрнө', () => {
    const r = canBorrow({
      user: new StudentMember({ id: 2, name: 'Сараа', email: 's@x.mn' }),
      book: new Book({ id: 1, isbn: '1', title: 'T', author: 'A' }),
      activeLoanCount: 3, unpaidFines: 0,
    });
    assert.equal(r.allowed, true);
  });
});

// ───────────────────────── 4. State Transition Testing ─────────────────────────
describe('State Transition — зээлийн төлөв (FR-07, FR-08, FR-11)', () => {
  const loan = (status = 'ACTIVE', renewCount = 0) => new Loan({
    id: 1, userId: 1, bookId: 1, borrowedAt: '2026-12-01', dueAt: '2026-12-15', status, renewCount,
  });

  test('TC-ST-01 ACTIVE --renew--> ACTIVE, хугацаа 14 хоног нэмэгдэнэ', () => {
    const l = loan();
    l.renew(14);
    assert.equal(l.status, 'ACTIVE');
    assert.equal(l.dueAt.toISOString().slice(0, 10), '2026-12-29');
  });
  test('TC-ST-02 ACTIVE --markOverdue--> OVERDUE', () => assert.equal(loan().transition('markOverdue'), 'OVERDUE'));
  test('TC-ST-03 ACTIVE --return--> RETURNED', () => assert.equal(loan().transition('return'), 'RETURNED'));
  test('TC-ST-04 OVERDUE --return--> RETURNED', () => assert.equal(loan('OVERDUE').transition('return'), 'RETURNED'));
  test('TC-ST-05 OVERDUE --markLost--> LOST', () => assert.equal(loan('OVERDUE').transition('markLost'), 'LOST'));

  // Хүчингүй шилжилт (invalid transitions)
  test('TC-ST-06 OVERDUE --renew--> хориглоно', () => assert.throws(() => loan('OVERDUE').renew(14)));
  test('TC-ST-07 RETURNED --return--> хориглоно (давхар буцаалт)', () => assert.throws(() => loan('RETURNED').transition('return')));
  test('TC-ST-08 LOST --return--> хориглоно', () => assert.throws(() => loan('LOST').transition('return')));
  test('TC-ST-09 ACTIVE(renewCount=1) --renew--> хориглоно', () => assert.throws(() => loan('ACTIVE', 1).renew(14)));
  test('TC-ST-10 RETURNED --markOverdue--> хориглоно', () => assert.throws(() => loan('RETURNED').transition('markOverdue')));
});
