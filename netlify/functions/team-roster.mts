import type { Config } from '@netlify/functions';
import { and, eq } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { teamRoster, type RosterPlayer } from '../../db/schema.js';
import { hasStaffSession } from './_shared/staff-session.mts';

const rosterId = 1;
const reply = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

function validRoster(value: unknown): value is Record<string, RosterPlayer[]> {
  return !!value && typeof value === 'object' && !Array.isArray(value) && Object.entries(value).every(([team, players]) =>
    /^[\w -]{1,40}$/.test(team) && !Object.hasOwn(Object.prototype, team) && Array.isArray(players) && players.every(player =>
      !!player && typeof player === 'object' && typeof player.name === 'string' && !!player.name.trim() &&
      Object.entries(player).every(([field, detail]) =>
        ['name', 'pos', 'num', 'ig', 'url', 'photo'].includes(field) && typeof detail === 'string',
      ),
    ),
  );
}

export default async (req: Request) => {
  if (req.method === 'GET') {
    const [snapshot] = await db.select({ revision: teamRoster.revision, teams: teamRoster.teams })
      .from(teamRoster).where(eq(teamRoster.id, rosterId));
    return reply(snapshot ?? { revision: 0, teams: null });
  }
  if (req.method !== 'PUT') return reply({ error: 'Method not allowed' }, 405);
  if (!hasStaffSession(req)) return reply({ error: 'Sign in as staff to edit rosters.' }, 401);
  if (req.headers.get('origin') !== new URL(req.url).origin) return reply({ error: 'Invalid request origin.' }, 403);

  const input = await req.json().catch(() => null);
  if (!Number.isSafeInteger(input?.revision) || input.revision < 0 || input.revision >= 2147483647 || !validRoster(input.teams)) {
    return reply({ error: 'Invalid roster data.' }, 400);
  }
  const next = { revision: input.revision + 1, teams: input.teams };
  const saved = input.revision === 0
    ? await db.insert(teamRoster).values({ id: rosterId, ...next }).onConflictDoNothing().returning()
    : await db.update(teamRoster).set(next)
      .where(and(eq(teamRoster.id, rosterId), eq(teamRoster.revision, input.revision))).returning();
  if (!saved.length) return reply({ error: 'The roster changed. Review the latest roster and try again.' }, 409);
  return reply({ revision: next.revision });
};

export const config: Config = { path: '/api/team-roster' };
