import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { createUser } from '../models/User.js';
import { AppError } from '../lib/errors.js';
import { LoginLimiter } from '../lib/loginLimiter.js';
import { validateEmail, validatePassword, validateName } from '../lib/validate.js';

// Бүртгэл, нэвтрэлт (FR-01, FR-02). Нууц үгийг bcrypt-ээр hash хийнэ (NFR-01).
export class AuthService {
  constructor({ repo, secret, tokenTtl = '2h', limiter = new LoginLimiter() }) {
    this.repo = repo;
    this.limiter = limiter;
    this.secret = secret;
    this.tokenTtl = tokenTtl;
  }

  async register({ name, email, password, role = 'member' }) {
    const cleanEmail = validateEmail(email);
    validatePassword(password);
    const cleanName = validateName(name);
    if (this.repo.findUserByEmail(cleanEmail)) throw new AppError(409, 'DUPLICATE', 'Энэ имэйл бүртгэлтэй');
    const passwordHash = await bcrypt.hash(password, 10);
    const user = createUser({ id: this.repo.nextId('user'), name: cleanName, email: cleanEmail, passwordHash, role });
    return this.repo.saveUser(user);
  }

  async login({ email, password }) {
    const key = String(email ?? '').trim().toLowerCase();
    const wait = this.limiter.retryAfter(key);
    if (wait > 0) throw new AppError(429, 'TOO_MANY', `Олон удаа буруу оролдлоо. ${Math.ceil(wait / 60)} минутын дараа дахин оролдоно уу`);
    const user = this.repo.findUserByEmail(key);
    const ok = user && (await bcrypt.compare(String(password ?? ''), user.passwordHash));
    if (!ok) {
      this.limiter.fail(key);
      throw new AppError(401, 'BAD_CREDENTIALS', 'Имэйл эсвэл нууц үг буруу');
    }
    this.limiter.success(key);
    if (!user.isActive()) throw new AppError(403, 'BLOCKED', 'Бүртгэл хаагдсан');
    const token = jwt.sign({ sub: user.id, role: user.role }, this.secret, { expiresIn: this.tokenTtl });
    return { token, user };
  }

  verify(token) {
    try {
      return jwt.verify(token, this.secret);
    } catch {
      throw new AppError(401, 'UNAUTHORIZED', 'Токен хүчингүй');
    }
  }
}
