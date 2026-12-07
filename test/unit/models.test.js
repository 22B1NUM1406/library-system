// Unit testing — загварууд ба удамшил (Inheritance)
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { User, Member, StudentMember, Librarian, createUser } from '../../src/models/User.js';
import { Book, ReferenceBook, createBook } from '../../src/models/Book.js';
import { Loan } from '../../src/models/Loan.js';

describe('Удамшил — User шатлал', () => {
  test('TC-UT-01 User хийсвэр класс тул шууд үүсгэхэд алдаа өгнө', () => {
    assert.throws(() => new User({ id: 1 }), /хийсвэр/);
  });
  test('TC-UT-02 StudentMember нь Member, User-ийн instance', () => {
    const s = new StudentMember({ id: 1, name: 'С', email: 's@x.mn' });
    assert.ok(s instanceof StudentMember);
    assert.ok(s instanceof Member);
    assert.ok(s instanceof User);
  });
  test('TC-UT-03 StudentMember.maxLoans = super.maxLoans + 1 (дахин тодорхойлолт)', () => {
    const m = new Member({ id: 1 });
    const s = new StudentMember({ id: 2 });
    assert.equal(m.maxLoans, 3);
    assert.equal(s.maxLoans, 4);
  });
  test('TC-UT-04 StudentMember эцгийн loanDays, role-ийг өвлөнө', () => {
    const s = new StudentMember({ id: 2 });
    assert.equal(s.loanDays, 14);
    assert.equal(s.role, 'member');
    assert.equal(s.memberType, 'student');
  });
  test('TC-UT-05 Librarian өөрийн утгуудыг дахин тодорхойлно', () => {
    const l = new Librarian({ id: 3 });
    assert.equal(l.role, 'librarian');
    assert.equal(l.maxLoans, 10);
    assert.equal(l.loanDays, 30);
    assert.equal(l.memberType, 'regular');
  });
  test('TC-UT-06 isActive() суурь классаас өвлөгдөнө', () => {
    assert.equal(new Member({ id: 1, status: 'blocked' }).isActive(), false);
    assert.equal(new Librarian({ id: 1 }).isActive(), true);
  });
  test('TC-UT-07 toJSON нууц үгийн hash-ийг гаргахгүй (NFR-01)', () => {
    const json = JSON.parse(JSON.stringify(new Member({ id: 1, passwordHash: 'SECRET' })));
    assert.equal(json.passwordHash, undefined);
  });
  test('TC-UT-08 createUser factory зөв дэд класс сонгоно', () => {
    assert.ok(createUser({ role: 'student' }) instanceof StudentMember);
    assert.ok(createUser({ role: 'librarian' }) instanceof Librarian);
    assert.throws(() => createUser({ role: 'admin' }));
  });
});

describe('Удамшил — Book / ReferenceBook', () => {
  test('TC-UT-09 ReferenceBook зээлэгдэхгүй, Book зээлэгдэнэ (полиморфизм)', () => {
    const books = [createBook({ id: 1 }), createBook({ id: 2, type: 'reference' })];
    assert.deepEqual(books.map((b) => b.isLoanable()), [true, false]);
    assert.ok(books[1] instanceof Book);
  });
  test('TC-UT-10 ReferenceBook эцгийн checkOut/checkIn-ийг өвлөнө', () => {
    const r = new ReferenceBook({ id: 1, totalCopies: 2 });
    r.checkOut();
    assert.equal(r.availableCopies, 1);
    r.checkIn();
    assert.equal(r.availableCopies, 2);
  });
  test('TC-UT-11 хувь дууссан үед checkOut алдаа өгнө', () => {
    const b = new Book({ id: 1, totalCopies: 1 });
    b.checkOut();
    assert.throws(() => b.checkOut());
  });
  test('TC-UT-12 checkIn нийт хувиас хэтрэхгүй', () => {
    const b = new Book({ id: 1, totalCopies: 1 });
    b.checkIn();
    assert.equal(b.availableCopies, 1);
  });
});

describe('Loan.daysLate', () => {
  const l = new Loan({ id: 1, userId: 1, bookId: 1, borrowedAt: '2026-12-01T00:00:00Z', dueAt: '2026-12-15T00:00:00Z' });
  test('TC-UT-13 яг хугацаандаа буцаавал 0 хоног', () => assert.equal(l.daysLate(new Date('2026-12-15T00:00:00Z')), 0));
  test('TC-UT-14 1 хоног хэтэрвэл 1', () => assert.equal(l.daysLate(new Date('2026-12-16T00:00:00Z')), 1));
  test('TC-UT-15 эрт буцаавал сөрөг', () => assert.ok(l.daysLate(new Date('2026-12-10T00:00:00Z')) < 0));
});
