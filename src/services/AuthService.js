import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { createUser } from '../models/User.js';
import { AppError } from '../lib/errors.js';
import { validateEmail, validatePassword, validateName } from '../lib/validate.js';

// Бүртгэл, нэвтрэлт (FR-01, FR-02). Нууц үгийг bcrypt-ээр hash хийнэ (NFR-01).
export class AuthService {
  constructor({ repo, secret, tokenTtl = '2h' }) {
    this.repo = repo;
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
    const user = this.repo.findUserByEmail(String(email ?? '').trim().toLowerCase());
    const ok = user && (await bcrypt.compare(String(password ?? ''), user.passwordHash));
    if (!ok) throw new AppError(401, 'BAD_CREDENTIALS', 'Имэйл эсвэл нууц үг буруу');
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
