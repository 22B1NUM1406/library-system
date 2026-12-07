// Оролт шалгах (NFR-03). Клиентийн шалгалтад найдахгүй, сервер дээр заавал шалгана.
export class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.status = 400;
    this.code = 'VALIDATION';
  }
}

export function validateEmail(email) {
  if (typeof email !== 'string') throw new ValidationError('Имэйл заавал бөглөнө');
  const v = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) throw new ValidationError('Имэйлийн хэлбэр буруу');
  return v;
}

// Нууц үг 8–64 тэмдэгт, дор хаяж нэг үсэг, нэг тоо
export function validatePassword(pw) {
  if (typeof pw !== 'string') throw new ValidationError('Нууц үг заавал бөглөнө');
  if (pw.length < 8 || pw.length > 64) throw new ValidationError('Нууц үг 8–64 тэмдэгт байна');
  if (!/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw)) throw new ValidationError('Нууц үгэнд үсэг, тоо хоёул орно');
  return pw;
}

export function validateName(name) {
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 50) {
    throw new ValidationError('Нэр 2–50 тэмдэгт байна');
  }
  return name.trim();
}

// ISBN-10 эсвэл ISBN-13 (зураас зөвшөөрнө)
export function validateIsbn(isbn) {
  if (typeof isbn !== 'string') throw new ValidationError('ISBN заавал бөглөнө');
  const digits = isbn.replace(/-/g, '');
  if (!/^\d{10}$|^\d{13}$/.test(digits)) throw new ValidationError('ISBN 10 эсвэл 13 оронтой тоо байна');
  return digits;
}

export function validateBook(body) {
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  if (title.length < 1 || title.length > 200) throw new ValidationError('Гарчиг 1–200 тэмдэгт байна');
  const author = typeof body.author === 'string' ? body.author.trim() : '';
  if (author.length < 1 || author.length > 100) throw new ValidationError('Зохиогч 1–100 тэмдэгт байна');
  const copies = body.totalCopies;
  if (!Number.isInteger(copies) || copies < 1 || copies > 100) throw new ValidationError('Хувийн тоо 1–100 бүхэл тоо');
  const type = body.type ?? 'regular';
  if (!['regular', 'reference'].includes(type)) throw new ValidationError('Төрөл буруу');
  return { isbn: validateIsbn(body.isbn), title, author, totalCopies: copies, type };
}

export function validateId(value) {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) throw new ValidationError('ID буруу');
  return n;
}
