// Component testing — LibraryService-ийг бусад хэсгээс тусгаарлан шалгана.
//   Stub  — repo-г бэлэн хариу буцаадаг хуурамч объектоор солино
//   Mock  — notifier.send хэдэн удаа, ямар аргументаар дуудагдсаныг шалгана
//   Fake clock — цагийг удирдаж хугацаа хэтрэлтийг дуурайна
import { test, describe, mock, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { LibraryService } from '../../src/services/LibraryService.js';
import { MemoryRepository } from '../../src/repositories/MemoryRepository.js';
import { Member, StudentMember } from '../../src/models/User.js';
import { Book } from '../../src/models/Book.js';
import { Loan } from '../../src/models/Loan.js';

const T0 = new Date('2026-12-01T09:00:00Z');
const DAY = 86400000;

describe('LibraryService + stub repository', () => {
  let repo, notifier, now, service, user, book;

  beforeEach(() => {
    user = new Member({ id: 1, name: 'Бат', email: 'bat@lib.mn' });
    book = new Book({ id: 10, isbn: '9780132350884', title: 'Clean Code', author: 'Martin', totalCopies: 1 });
    // STUB: зөвхөн хэрэгтэй аргуудыг тогтмол хариутай болгоно
    repo = {
      findUserById: () => user,
      findBookById: () => book,
      activeLoansByUser: () => [],
      loansByUser: () => [],
      nextId: () => 100,
      saveLoan: mock.fn((l) => l),
    };
    notifier = { send: mock.fn() };
    now = T0;
    service = new LibraryService({ repo, notifier, clock: () => now });
  });

  test('TC-CT-01 borrow: зээл үүсгэж, repo.saveLoan-ийг 1 удаа дуудна', () => {
    const loan = service.borrow(1, 10);
    assert.equal(loan.status, 'ACTIVE');
    assert.equal(repo.saveLoan.mock.callCount(), 1);
    assert.equal(book.availableCopies, 0);
  });

  test('TC-CT-02 borrow: буцаах хугацаа = одоо + 14 хоног', () => {
    const loan = service.borrow(1, 10);
    assert.equal(loan.dueAt.getTime() - T0.getTime(), 14 * DAY);
  });

  test('TC-CT-03 borrow: уншигчид имэйл мэдэгдэл 1 удаа илгээнэ (mock)', () => {
    service.borrow(1, 10);
    assert.equal(notifier.send.mock.callCount(), 1);
    const [to, text] = notifier.send.mock.calls[0].arguments;
    assert.equal(to, 'bat@lib.mn');
    assert.match(text, /2026-12-15/);
  });

  test('TC-CT-04 borrow: татгалзсан үед мэдэгдэл илгээхгүй, хувь хасагдахгүй', () => {
    repo.activeLoansByUser = () => [{}, {}, {}, {}];
    assert.throws(() => service.borrow(1, 10), { status: 409 });
    assert.equal(notifier.send.mock.callCount(), 0);
    assert.equal(book.availableCopies, 1);
  });

  test('TC-CT-05 borrow: notifier алдаа шидвэл (stub) зээл бүртгэгдсэн хэвээр, хэрэглэгчид 201', () => {
    notifier.send = mock.fn(() => { throw new Error('SMTP down'); });
    // Шаардлага NFR-05: мэдэгдлийн үйлчилгээ унасан ч зээл бүртгэх үндсэн үйлдэл амжилттай байх ёстой
    const loan = service.borrow(1, 10);
    assert.equal(loan.status, 'ACTIVE');
  });
});

describe('LibraryService + жинхэнэ MemoryRepository + fake clock', () => {
  let repo, notifier, now, service;
  beforeEach(() => {
    repo = new MemoryRepository();
    notifier = { send: mock.fn() };
    now = T0;
    service = new LibraryService({ repo, notifier, clock: () => now });
    repo.saveUser(new StudentMember({ id: 1, name: 'Сараа', email: 's@num.edu.mn' }));
    repo.saveUser(new Member({ id: 2, name: 'Бат', email: 'b@lib.mn' }));
    service.addBook({ isbn: '9780132350884', title: 'Clean Code', author: 'Martin', totalCopies: 2 });
  });

  test('TC-CT-06 returnBook: 10 хоног хоцорсон оюутан → 10×500 = 5000₮ (хөнгөлөлтгүй)', () => {
    const loan = service.borrow(1, 1);
    now = new Date(T0.getTime() + 24 * DAY);
    assert.equal(service.returnBook(loan.id).fine, 5000);
  });

  test('TC-CT-07 markOverdueLoans: зөвхөн хугацаа хэтэрснийг тэмдэглэж мэдэгдэл илгээнэ', () => {
    service.borrow(1, 1);
    now = new Date(T0.getTime() + 5 * DAY);
    service.borrow(2, 1);
    now = new Date(T0.getTime() + 16 * DAY);
    notifier.send.mock.resetCalls();
    assert.equal(service.markOverdueLoans(), 1);
    assert.equal(notifier.send.mock.callCount(), 1);
  });

  test('TC-CT-08 deleteBook: зээлэгдсэн номыг устгахгүй', () => {
    service.borrow(1, 1);
    assert.throws(() => service.deleteBook(1), { code: 'HAS_LOANS' });
  });

  test('TC-CT-09 renew: өөр хүний зээлийг сунгахгүй (403)', () => {
    const loan = service.borrow(1, 1);
    assert.throws(() => service.renew(2, loan.id), { status: 403 });
  });

  test('TC-CT-10 addBook: давхар ISBN → 409', () => {
    assert.throws(() => service.addBook({ isbn: '9780132350884', title: 'X', author: 'Y', totalCopies: 1 }), { status: 409 });
  });

  test('TC-CT-11 payFine: төлсний дараа unpaidFines 0 болно', () => {
    const loan = service.borrow(2, 1);
    now = new Date(T0.getTime() + 30 * DAY);
    service.returnBook(loan.id);
    assert.equal(service.unpaidFines(2), 8000);
    service.payFine(loan.id);
    assert.equal(service.unpaidFines(2), 0);
  });

  test('TC-CT-12 Loan нь Loan классын instance (repo-д хадгалагдсан)', () => {
    const loan = service.borrow(1, 1);
    assert.ok(repo.findLoanById(loan.id) instanceof Loan);
  });
});
