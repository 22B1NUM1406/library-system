import { createBook } from '../models/Book.js';
import { Loan, LoanStatus, DAY_MS } from '../models/Loan.js';
import { canBorrow } from './loanPolicy.js';
import { calculateFine } from './fineCalculator.js';
import { AppError } from '../lib/errors.js';

// Номын сангийн үндсэн бизнес логик.
// clock, notifier-ийг гаднаас өгнө (dependency injection) → тестэд mock/stub болгоно.
export class LibraryService {
  constructor({ repo, clock = () => new Date(), notifier = { send: () => {} } }) {
    this.repo = repo;
    this.clock = clock;
    this.notifier = notifier;
  }

  // ---- Ном (FR-03, FR-04, FR-05) ----
  addBook(data) {
    if (this.repo.findBookByIsbn(data.isbn)) throw new AppError(409, 'DUPLICATE', 'Энэ ISBN-тэй ном бүртгэлтэй');
    const book = createBook({ ...data, id: this.repo.nextId('book') });
    return this.repo.saveBook(book);
  }

  searchBooks(q) { return this.repo.searchBooks(q); }

  getBook(id) {
    const book = this.repo.findBookById(id);
    if (!book) throw new AppError(404, 'NOT_FOUND', 'Ном олдсонгүй');
    return book;
  }

  deleteBook(id) {
    this.getBook(id);
    if (this.repo.activeLoansByBook(id).length > 0) {
      throw new AppError(409, 'HAS_LOANS', 'Зээлэгдсэн хувьтай номыг устгах боломжгүй');
    }
    this.repo.deleteBook(id);
  }

  // ---- Зээл (FR-06, FR-07, FR-08) ----
  unpaidFines(userId) {
    return this.repo.loansByUser(userId).reduce((sum, l) => sum + (l.finePaid ? 0 : l.fine), 0);
  }

  borrow(userId, bookId) {
    const user = this.repo.findUserById(userId);
    const book = this.getBook(bookId);
    const decision = canBorrow({
      user,
      book,
      activeLoanCount: this.repo.activeLoansByUser(userId).length,
      unpaidFines: this.unpaidFines(userId),
    });
    if (!decision.allowed) throw new AppError(409, decision.reason, 'Зээлэх боломжгүй');

    const now = this.clock();
    book.checkOut();
    const loan = new Loan({
      id: this.repo.nextId('loan'),
      userId,
      bookId,
      borrowedAt: now,
      dueAt: new Date(now.getTime() + user.loanDays * DAY_MS),
    });
    this.repo.saveLoan(loan);
    // DEF-04 засвар: мэдэгдэл илгээж чадаагүй нь зээлийг бүтэлгүйтүүлэх ёсгүй (NFR-05)
    this.safeNotify(user.email, `"${book.title}" номыг ${loan.dueAt.toISOString().slice(0, 10)}-нд буцаана уу`);
    return loan;
  }

  safeNotify(to, text) {
    try {
      this.notifier.send(to, text);
      return true;
    } catch (err) {
      console.warn(`Мэдэгдэл илгээж чадсангүй (${to}): ${err.message}`);
      return false;
    }
  }

  getOwnLoan(userId, loanId) {
    const loan = this.repo.findLoanById(loanId);
    if (!loan) throw new AppError(404, 'NOT_FOUND', 'Зээл олдсонгүй');
    if (loan.userId !== userId) throw new AppError(403, 'FORBIDDEN', 'Энэ зээл таных биш');
    return loan;
  }

  returnBook(loanId, { damaged = false } = {}) {
    const loan = this.repo.findLoanById(loanId);
    if (!loan) throw new AppError(404, 'NOT_FOUND', 'Зээл олдсонгүй');
    if (!loan.canTransition('return')) throw new AppError(409, 'INVALID_STATE', 'Энэ зээлийг буцаах боломжгүй');
    const user = this.repo.findUserById(loan.userId);
    const now = this.clock();
    loan.transition('return');
    loan.returnedAt = now;
    loan.fine = calculateFine(loan.daysLate(now), user.memberType, damaged);
    this.getBook(loan.bookId).checkIn();
    return loan;
  }

  renew(userId, loanId) {
    const loan = this.getOwnLoan(userId, loanId);
    const user = this.repo.findUserById(userId);
    if (!loan.canTransition('renew')) throw new AppError(409, 'INVALID_STATE', 'Энэ зээлийг сунгах боломжгүй');
    try {
      loan.renew(user.loanDays);
    } catch {
      throw new AppError(409, 'RENEW_LIMIT', 'Сунгах эрх дууссан');
    }
    return loan;
  }

  // FR-11: хугацаа хэтэрсэн зээлийг тэмдэглэж, мэдэгдэл илгээнэ
  markOverdueLoans() {
    const now = this.clock();
    let count = 0;
    for (const loan of this.repo.allActiveLoans()) {
      if (loan.daysLate(now) > 0) {
        loan.transition('markOverdue');
        const user = this.repo.findUserById(loan.userId);
        this.safeNotify(user.email, 'Таны зээлсэн номын хугацаа хэтэрлээ');
        count += 1;
      }
    }
    return count;
  }

  myLoans(userId) { return this.repo.loansByUser(userId); }

  // FR-12: номын санч торгуулийг төлөгдсөн гэж тэмдэглэнэ
  payFine(loanId) {
    const loan = this.repo.findLoanById(loanId);
    if (!loan) throw new AppError(404, 'NOT_FOUND', 'Зээл олдсонгүй');
    loan.finePaid = true;
    return loan;
  }
}
