// Хүлээгдэж буй алдаа (буруу оролт, эрхгүй г.м). errorHandler status/code-ийг уншина.
export class AppError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
