// Номын загвар. ReferenceBook (лавлах ном) нь Book-оос удамшиж, гадагш зээлэгдэхгүй.
export class Book {
  constructor({ id, isbn, title, author, totalCopies = 1, availableCopies }) {
    this.id = id;
    this.isbn = isbn;
    this.title = title;
    this.author = author;
    this.totalCopies = totalCopies;
    this.availableCopies = availableCopies ?? totalCopies;
  }

  get type() { return 'regular'; }
  isLoanable() { return true; }
  hasAvailableCopy() { return this.availableCopies > 0; }

  checkOut() {
    if (!this.hasAvailableCopy()) throw new Error('Боломжит хувь алга');
    this.availableCopies -= 1;
  }

  checkIn() {
    // DEF-05 засвар (2 дахь): боломжит хувь нийт хувиас хэтрэхгүй.
    // 1 дэх засвар алдаа шиддэг байсан тул retest-д унаж, returnBook-ийн төлөвийг эвдэх эрсдэлтэй байв.
    this.availableCopies = Math.min(this.availableCopies + 1, this.totalCopies);
  }

  toJSON() {
    return {
      id: this.id, isbn: this.isbn, title: this.title, author: this.author, type: this.type,
      totalCopies: this.totalCopies, availableCopies: this.availableCopies,
    };
  }
}

export class ReferenceBook extends Book {
  get type() { return 'reference'; }
  isLoanable() { return false; }
}

export function createBook(data) {
  return data.type === 'reference' ? new ReferenceBook(data) : new Book(data);
}
