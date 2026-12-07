import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MemoryRepository } from './repositories/MemoryRepository.js';
import { LibraryService } from './services/LibraryService.js';
import { AuthService } from './services/AuthService.js';
import { AppError } from './lib/errors.js';
import { validateBook, validateId } from './lib/validate.js';

const here = path.dirname(fileURLToPath(import.meta.url));

// createApp нь гаднаас repo/clock/notifier авч болно → тестэд орчныг удирдана.
export function createApp({
  repo = new MemoryRepository(),
  clock,
  notifier,
  secret = process.env.JWT_SECRET || 'dev-secret-change-me',
} = {}) {
  const app = express();
  const library = new LibraryService({ repo, clock, notifier });
  const auth = new AuthService({ repo, secret });
  app.locals = { ...app.locals, repo, library, auth };

  app.use(express.json({ limit: '10kb' }));
  app.use(express.static(path.join(here, '..', 'public')));

  // --- Middleware: нэвтрэлт (Authentication) ба эрх (Authorization) ---
  const authenticate = (req, _res, next) => {
    const header = req.get('authorization') || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return next(new AppError(401, 'UNAUTHORIZED', 'Нэвтэрнэ үү'));
    const payload = auth.verify(token);
    const user = repo.findUserById(payload.sub);
    if (!user) return next(new AppError(401, 'UNAUTHORIZED', 'Хэрэглэгч олдсонгүй'));
    req.user = user;
    next();
  };
  const authorize = (...roles) => (req, _res, next) => {
    if (!roles.includes(req.user.role)) return next(new AppError(403, 'FORBIDDEN', 'Эрх хүрэхгүй'));
    next();
  };

  app.get('/api/health', (_req, res) => res.json({ status: 'ok', uptime: process.uptime() }));

  // FR-01 бүртгүүлэх (олон нийт зөвхөн member/student болж бүртгүүлнэ)
  app.post('/api/auth/register', async (req, res) => {
    // DEF-02 засвар: role-ийг клиентээс авахгүй. Зөвхөн member эсвэл student (оюутны имэйл) болно.
    const { name, email, password } = req.body ?? {};
    const role = typeof email === 'string' && /@num\.edu\.mn$/i.test(email.trim()) ? 'student' : 'member';
    const user = await auth.register({ name, email, password, role });
    res.status(201).json(user);
  });

  // FR-02 нэвтрэх
  app.post('/api/auth/login', async (req, res) => {
    const { token, user } = await auth.login(req.body);
    res.json({ token, user });
  });

  app.get('/api/me', authenticate, (req, res) => res.json(req.user));

  // FR-03 ном хайх (нэвтрээгүй ч хайж болно)
  app.get('/api/books', (req, res) => {
    res.json(library.searchBooks(req.query.q));
  });

  app.get('/api/books/:id', (req, res) => {
    res.json(library.getBook(validateId(req.params.id)));
  });

  // FR-04 ном нэмэх — зөвхөн номын санч
  app.post('/api/books', authenticate, authorize('librarian'), (req, res) => {
    const book = library.addBook(validateBook(req.body));
    res.status(201).json(book);
  });

  // FR-05 ном устгах — зөвхөн номын санч
  app.delete('/api/books/:id', authenticate, authorize('librarian'), (req, res) => {
    library.deleteBook(validateId(req.params.id));
    res.status(204).end();
  });

  // FR-06 ном зээлэх
  app.post('/api/loans', authenticate, (req, res) => {
    const loan = library.borrow(req.user.id, validateId(req.body.bookId));
    res.status(201).json(loan);
  });

  // FR-10 миний зээлүүд
  app.get('/api/loans/me', authenticate, (req, res) => {
    res.json({ loans: library.myLoans(req.user.id), unpaidFines: library.unpaidFines(req.user.id) });
  });

  // FR-07 ном буцаах — номын санч хүлээн авна
  app.post('/api/loans/:id/return', authenticate, authorize('librarian'), (req, res) => {
    const loan = library.returnBook(validateId(req.params.id), { damaged: req.body?.damaged === true });
    res.json(loan);
  });

  // FR-08 сунгах — зээлдэгч өөрөө
  app.post('/api/loans/:id/renew', authenticate, (req, res) => {
    res.json(library.renew(req.user.id, validateId(req.params.id)));
  });

  // FR-11 хугацаа хэтэрсэн зээлийг шалгах — номын санч (эсвэл cron)
  app.post('/api/loans/check-overdue', authenticate, authorize('librarian'), (_req, res) => {
    res.json({ marked: library.markOverdueLoans() });
  });

  // FR-12 торгууль төлөгдсөн гэж тэмдэглэх
  app.post('/api/loans/:id/pay', authenticate, authorize('librarian'), (req, res) => {
    res.json(library.payFine(validateId(req.params.id)));
  });

  // Алдаа боловсруулагч: хүлээгдсэн алдааг status-аар, бусдыг 500-аар буцаана
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ code: 'BAD_JSON', message: 'JSON буруу' });
    if (err.type === 'entity.too.large') return res.status(413).json({ code: 'TOO_LARGE', message: 'Хүсэлт хэт том' });
    if (err.status && err.code) return res.status(err.status).json({ code: err.code, message: err.message });
    console.error(err);
    res.status(500).json({ code: 'INTERNAL', message: 'Серверийн алдаа' });
  });

  return app;
}
