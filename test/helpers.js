import request from 'supertest';
import { mock } from 'node:test';
import { createApp } from '../src/app.js';

// Тест бүрт шинэ, тусгаарлагдсан систем үүсгэнэ.
// clock — удирдаж болох хуурамч цаг (stub), notifier — дуудлагыг бүртгэх mock.
export function makeSystem(start = '2026-12-01T09:00:00Z') {
  const time = { now: new Date(start) };
  const clock = () => new Date(time.now);
  const notifier = { send: mock.fn() };
  const app = createApp({ clock, notifier, secret: 'test-secret' });
  const api = () => request(app);
  const DAY = 24 * 60 * 60 * 1000;
  return {
    app, api, notifier, repo: app.locals.repo, library: app.locals.library, auth: app.locals.auth,
    advanceDays(d) { time.now = new Date(time.now.getTime() + d * DAY); },
  };
}

// Хэрэглэгчийг шууд service-ээр үүсгэж, токен авна (бүртгэлийн API-г тойрч эрх оноох)
export async function userWithToken(sys, { role = 'member', email, password = 'Passw0rd1', name = 'Тест хэрэглэгч' } = {}) {
  const mail = email ?? `${role}${Math.random().toString(36).slice(2, 8)}@lib.mn`;
  const user = await sys.auth.register({ name, email: mail, password, role });
  const { token } = await sys.auth.login({ email: mail, password });
  return { user, token, auth: { Authorization: `Bearer ${token}` } };
}

export const sampleBook = (over = {}) => ({
  isbn: '9780132350884', title: 'Clean Code', author: 'Robert C. Martin', totalCopies: 2, ...over,
});
