import type { Config } from '@netlify/functions';
import { hasStaffSession, staffSessionCookie, STAFF_NAME, validStaffPassword } from './_shared/staff-session.mts';

export default async (req: Request) => {
  const headers = new Headers({ 'Cache-Control': 'no-store' });
  const session = { name: STAFF_NAME };

  if (req.method === 'GET') {
    return hasStaffSession(req)
      ? Response.json(session, { headers })
      : new Response(null, { status: 401, headers });
  }

  if (req.method !== 'POST' && req.method !== 'DELETE') {
    headers.set('Allow', 'GET, POST, DELETE');
    return new Response(null, { status: 405, headers });
  }
  if (req.headers.get('origin') !== new URL(req.url).origin) {
    return new Response(null, { status: 403, headers });
  }
  if (req.method === 'DELETE') {
    headers.set('Set-Cookie', staffSessionCookie(req));
    return new Response(null, { status: 204, headers });
  }

  const password = process.env.STAFF_PASSWORD;
  if (!password) return new Response(null, { status: 503, headers });

  const input = await req.json().catch(() => null);
  if (!validStaffPassword(input?.password, password)) return new Response(null, { status: 401, headers });

  headers.set('Set-Cookie', staffSessionCookie(req, password));
  return Response.json(session, { headers });
};

export const config: Config = {
  path: '/api/staff-session',
  rateLimit: { action: 'rate_limit', windowSize: 60, windowLimit: 15, aggregateBy: ['domain', 'ip'] },
};
