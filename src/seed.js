// Жишээ өгөгдөл: номын санч, уншигч, хэдэн ном
export async function seed({ auth, library }) {
  await auth.register({ name: 'Номын санч', email: 'librarian@lib.mn', password: 'Librarian1', role: 'librarian' });
  await auth.register({ name: 'Бат', email: 'bat@lib.mn', password: 'Member123', role: 'member' });
  await auth.register({ name: 'Сараа', email: 'saraa@num.edu.mn', password: 'Student123', role: 'student' });
  const books = [
    { isbn: '9780132350884', title: 'Clean Code', author: 'Robert C. Martin', totalCopies: 3 },
    { isbn: '9780201633610', title: 'Design Patterns', author: 'Gamma et al.', totalCopies: 2 },
    { isbn: '9780134685991', title: 'Effective Java', author: 'Joshua Bloch', totalCopies: 1 },
    { isbn: '9789919000001', title: 'Монгол хэлний толь', author: 'Я. Цэвэл', totalCopies: 1, type: 'reference' },
    { isbn: '9780262033848', title: 'Introduction to Algorithms', author: 'Cormen et al.', totalCopies: 2 },
  ];
  for (const b of books) library.addBook(b);
}
