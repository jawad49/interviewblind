import type { VercelRequest } from '@vercel/node';
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual, type ScryptOptions } from 'node:crypto';
import { sql } from './db.js';
import { HttpError } from './http.js';
import type { Role, User } from '../shared/types.js';

// ---------- passwords ----------

const scrypt = (pw: string, salt: Buffer, len: number, opts: ScryptOptions) =>
  new Promise<Buffer>((resolve, reject) =>
    scryptCb(pw, salt, len, opts, (err, key) => (err ? reject(err) : resolve(key))),
  );
const N = 16384;
const R = 8;
const P = 1;
const KEYLEN = 64;

/** `scrypt$N$r$p$salt$hash`, salt and hash in base64. */
export async function hashPassword(pw: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(pw, salt, KEYLEN, { N, r: R, p: P });
  return ['scrypt', N, R, P, salt.toString('base64'), key.toString('base64')].join('$');
}

export async function verifyPassword(pw: string, stored: string): Promise<boolean> {
  const [alg, n, r, p, salt, hash] = stored.split('$');
  if (alg !== 'scrypt' || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'base64');
  const key = await scrypt(pw, Buffer.from(salt, 'base64'), expected.length, { N: Number(n), r: Number(r), p: Number(p) });
  return key.length === expected.length && timingSafeEqual(key, expected);
}

/** Checked against when the username doesn't exist, so a wrong username takes as long as a wrong password. */
let dummyHash: Promise<string> | null = null;
export const dummyPasswordHash = () => (dummyHash ??= hashPassword('not-a-real-password'));

/** A readable temporary password: 4 groups of 4 from an alphabet without look-alikes (about 80 bits). */
export function temporaryPassword(): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = randomBytes(16);
  const chars = [...bytes].map((b) => alphabet[b % alphabet.length]);
  return [0, 4, 8, 12].map((i) => chars.slice(i, i + 4).join('')).join('-');
}

/** Constant-time string compare (for the admin setup key). */
export function safeEqual(a: string, b: string): boolean {
  const ha = createHash('sha256').update(a).digest();
  const hb = createHash('sha256').update(b).digest();
  return timingSafeEqual(ha, hb) && a.length === b.length;
}

// ---------- sessions ----------

export const SESSION_DAYS = 30;
export const MAX_FAILED_LOGINS = 5;
export const LOCK_MINUTES = 15;

const tokenHash = (token: string) => createHash('sha256').update(token).digest('hex');

export async function createSession(userId: string): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  await sql`
    insert into sessions (token_hash, user_id, expires_at)
    values (${tokenHash(token)}, ${userId}, now() + make_interval(days => ${SESSION_DAYS}))`;
  // Tidy up this user's expired sessions while we're here.
  await sql`delete from sessions where user_id = ${userId} and expires_at < now()`;
  return token;
}

export async function endSession(token: string) {
  await sql`delete from sessions where token_hash = ${tokenHash(token)}`;
}

export async function endOtherSessions(userId: string, keepToken: string | null) {
  await sql`delete from sessions where user_id = ${userId} and token_hash <> ${keepToken ? tokenHash(keepToken) : ''}`;
}

export function bearer(req: VercelRequest): string | null {
  const h = req.headers.authorization;
  const v = Array.isArray(h) ? h[0] : h;
  const m = v?.match(/^Bearer\s+(\S+)$/i);
  return m ? m[1]! : null;
}

export function toUser(r: Record<string, unknown>): User {
  return {
    id: r.id as string,
    username: r.username as string,
    displayName: r.display_name as string,
    role: r.role as Role,
    mustChangePassword: Boolean(r.must_change_password),
  };
}

const cache = new WeakMap<VercelRequest, Promise<User | null>>();

/** The signed-in user, or null. Looked up once per request. */
export function currentUser(req: VercelRequest): Promise<User | null> {
  let p = cache.get(req);
  if (!p) {
    p = (async () => {
      const token = bearer(req);
      if (!token) return null;
      const rows = await sql`
        select u.* from sessions s join users u on u.id = s.user_id
        where s.token_hash = ${tokenHash(token)} and s.expires_at > now()`;
      return rows.length ? toUser(rows[0]!) : null;
    })();
    cache.set(req, p);
  }
  return p;
}

export async function requireUser(req: VercelRequest): Promise<User> {
  const u = await currentUser(req);
  if (!u) throw new HttpError(401, 'Please sign in');
  // Until a temporary password is replaced, the account can only change its password.
  if (u.mustChangePassword) throw new HttpError(403, 'Choose a new password first');
  return u;
}

export async function requireAdmin(req: VercelRequest): Promise<User> {
  const u = await requireUser(req);
  if (u.role !== 'admin') throw new HttpError(403, 'Only admins can do that');
  return u;
}

export interface JobAccess {
  user: User;
  admin: boolean;
  /** The signed-in user's seat on this job's panel, if they have one. */
  seatId: string | null;
  isDemo: boolean;
  stage: 'blind' | 'revealed';
}

/**
 * Admins see every job; interviewers only the jobs they sit on. A job someone can't see
 * answers "not found", so its existence isn't given away.
 */
export async function requireJobAccess(req: VercelRequest, jobId: string): Promise<JobAccess> {
  const user = await requireUser(req);
  const rows = await sql`
    select j.stage, j.is_demo,
      (select i.id from interviewers i where i.job_id = j.id and i.user_id = ${user.id}) as seat_id
    from jobs j where j.id = ${jobId}`;
  const row = rows[0];
  const admin = user.role === 'admin';
  if (!row || (!admin && !row.seat_id)) throw new HttpError(404, 'Job not found');
  return { user, admin, seatId: row.seat_id ?? null, isDemo: Boolean(row.is_demo), stage: row.stage };
}
