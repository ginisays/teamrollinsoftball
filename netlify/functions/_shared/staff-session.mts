import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export const STAFF_NAME = 'Staff';
const COOKIE = '__Host-tr-staff';
const SESSION_SECONDS = 8 * 60 * 60;

export function validStaffPassword(input: unknown, password: string) {
  if (typeof input !== 'string' || input.length > 1024) return false;
  const digest = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(input), digest(password));
}

function sign(req: Request, payload: string, password: string) {
  return createHmac('sha256', password)
    .update(`team-rollin-staff:v1:${new URL(req.url).host}:${payload}`)
    .digest('base64url');
}

export function hasStaffSession(req: Request) {
  const password = process.env.STAFF_PASSWORD;
  const token = (req.headers.get('cookie') || '').split(';')
    .map(cookie => cookie.trim()).find(cookie => cookie.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  const match = token?.match(/^(\d{10})\.([\w-]{22})\.([\w-]{43})$/);
  if (!password || !match || Number(match[1]) <= Date.now() / 1000) return false;
  const payload = `${match[1]}.${match[2]}`;
  return timingSafeEqual(Buffer.from(match[3]), Buffer.from(sign(req, payload, password)));
}

export function staffSessionCookie(req: Request, password?: string) {
  const payload = `${Math.floor(Date.now() / 1000) + SESSION_SECONDS}.${randomBytes(16).toString('base64url')}`;
  const token = password ? `${payload}.${sign(req, payload, password)}` : '';
  return `${COOKIE}=${token}; Path=/; Max-Age=${password ? SESSION_SECONDS : 0}; HttpOnly; Secure; SameSite=Strict`;
}
