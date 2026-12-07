// DEF-03 засвар: нэвтрэх оролдлогын хязгаар (brute-force хамгаалалт).
// Нэг имэйл рүү 15 минутад 5 буруу оролдлого хийвэл түр түгжинэ. Амжилттай нэвтэрвэл тоолуур арилна.
export class LoginLimiter {
  constructor({ maxAttempts = 5, windowMs = 15 * 60 * 1000, clock = () => Date.now() } = {}) {
    this.maxAttempts = maxAttempts;
    this.windowMs = windowMs;
    this.clock = clock;
    this.failures = new Map(); // email -> { count, resetAt }
  }

  retryAfter(email) {
    const f = this.failures.get(email);
    const now = this.clock();
    if (!f || f.resetAt <= now) return 0;
    return f.count >= this.maxAttempts ? Math.ceil((f.resetAt - now) / 1000) : 0;
  }

  fail(email) {
    const now = this.clock();
    let f = this.failures.get(email);
    if (!f || f.resetAt <= now) f = { count: 0, resetAt: now + this.windowMs };
    f.count += 1;
    this.failures.set(email, f);
  }

  success(email) {
    this.failures.delete(email);
  }
}
