// Санах ойн өгөгдлийн агуулах. Үйлчилгээ (service) нь зөвхөн энэ интерфейсээр өгөгдөлд хандана,
// тиймээс тестэд stub/mock-оор амархан солино.
export class MemoryRepository {
  constructor() {
    this.users = new Map();
    this.books = new Map();
    this.loans = new Map();
    this.seq = { user: 0, book: 0, loan: 0 };
  }

  nextId(kind) { this.seq[kind] += 1; return this.seq[kind]; }

  // Хэрэглэгч
  saveUser(user) { this.users.set(user.id, user); return user; }
  findUserById(id) { return this.users.get(id) ?? null; }
  findUserByEmail(email) {
    for (const u of this.users.values()) if (u.email === email) return u;
    return null;
  }

  // Ном
  saveBook(book) { this.books.set(book.id, book); return book; }
  findBookById(id) { return this.books.get(id) ?? null; }
  findBookByIsbn(isbn) {
    for (const b of this.books.values()) if (b.isbn === isbn) return b;
    return null;
  }
  deleteBook(id) { return this.books.delete(id); }
  searchBooks(q) {
    const all = [...this.books.values()];
    if (!q) return all;
    const s = q.toLowerCase();
    return all.filter((b) => b.title.toLowerCase().includes(s) || b.author.toLowerCase().includes(s) || b.isbn.includes(s));
  }

  // Зээл
  saveLoan(loan) { this.loans.set(loan.id, loan); return loan; }
  findLoanById(id) { return this.loans.get(id) ?? null; }
  loansByUser(userId) { return [...this.loans.values()].filter((l) => l.userId === userId); }
  activeLoansByUser(userId) {
    return this.loansByUser(userId).filter((l) => l.status === 'ACTIVE' || l.status === 'OVERDUE');
  }
  activeLoansByBook(bookId) {
    return [...this.loans.values()].filter((l) => l.bookId === bookId && (l.status === 'ACTIVE' || l.status === 'OVERDUE'));
  }
  allActiveLoans() {
    return [...this.loans.values()].filter((l) => l.status === 'ACTIVE');
  }
}
