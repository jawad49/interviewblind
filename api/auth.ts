import type { VercelRequest, VercelResponse } from '@vercel/node';
import { randomUUID } from 'node:crypto';
import {
  bearer,
  createSession,
  currentUser,
  dummyPasswordHash,
  endOtherSessions,
  endSession,
  hashPassword,
  LOCK_MINUTES,
  MAX_FAILED_LOGINS,
  safeEqual,
  toUser,
  verifyPassword,
} from '../server/auth.js';
import { sql } from '../server/db.js';
import { HttpError, parseBody, q, route } from '../server/http.js';
import { isPgError } from '../server/mappers.js';
import { changePasswordSchema, loginSchema, setupAdminSchema } from '../shared/schemas.js';
import type { Me } from '../shared/types.js';

async function me(userId: string): Promise<Me | null> {
  const rows = await sql`select * from users where id = ${userId}`;
  if (!rows.length) return null;
  const seats = await sql`select id, job_id from interviewers where user_id = ${userId}`;
  return { user: toUser(rows[0]!), seats: seats.map((r) => ({ jobId: r.job_id, interviewerId: r.id })) };
}

export default route({
  // Who is signed in (200 with { me: null } when nobody is).
  GET: async (req: VercelRequest, res: VercelResponse) => {
    const u = await currentUser(req);
    return res.status(200).json({ me: u ? await me(u.id) : null });
  },

  POST: async (req: VercelRequest, res: VercelResponse) => {
    const action = q(req, 'action');

    if (action === 'login') {
      const body = parseBody(loginSchema, req.body);
      const rows = await sql`select * from users where lower(username) = ${body.username}`;
      const row = rows[0];
      // Same work whether or not the username exists, so timing doesn't tell which.
      const ok = await verifyPassword(body.password, row ? row.password_hash : await dummyPasswordHash());
      const wrong = new HttpError(401, 'Wrong username or password');
      if (!row) throw wrong;
      if (row.locked_until && new Date(row.locked_until) > new Date()) {
        throw new HttpError(429, `Too many wrong passwords. Try again in ${LOCK_MINUTES} minutes or ask an admin to reset it.`);
      }
      if (!ok) {
        await sql`
          update users set
            failed_logins = failed_logins + 1,
            locked_until = case when failed_logins + 1 >= ${MAX_FAILED_LOGINS}
              then now() + make_interval(mins => ${LOCK_MINUTES}) else locked_until end
          where id = ${row.id}`;
        throw wrong;
      }
      await sql`update users set failed_logins = 0, locked_until = null where id = ${row.id}`;
      const token = await createSession(row.id);
      return res.status(200).json({ token, me: await me(row.id) });
    }

    if (action === 'logout') {
      const token = bearer(req);
      if (token) await endSession(token);
      return res.status(200).json({ ok: true });
    }

    // Change your own password. Also how a temporary password gets replaced.
    if (action === 'password') {
      const u = await currentUser(req);
      if (!u) throw new HttpError(401, 'Please sign in');
      const body = parseBody(changePasswordSchema, req.body);
      const [row] = await sql`select password_hash from users where id = ${u.id}`;
      if (!row || !(await verifyPassword(body.currentPassword, row.password_hash))) {
        throw new HttpError(400, 'Your current password is wrong');
      }
      if (body.currentPassword === body.newPassword) throw new HttpError(400, 'Choose a password different from the current one');
      await sql`
        update users set password_hash = ${await hashPassword(body.newPassword)}, must_change_password = false
        where id = ${u.id}`;
      // Everywhere else is signed out; this device stays signed in.
      await endOtherSessions(u.id, bearer(req));
      return res.status(200).json({ me: await me(u.id) });
    }

    // Create an admin account with the deployment's ADMIN_KEY (how the first admin gets in).
    if (action === 'setup') {
      const key = process.env.ADMIN_KEY;
      if (!key) throw new HttpError(403, 'Admin setup is turned off on this server (no ADMIN_KEY is set)');
      const body = parseBody(setupAdminSchema, req.body);
      if (!safeEqual(body.adminKey, key)) throw new HttpError(401, 'That admin key isn’t right');
      const id = randomUUID();
      try {
        await sql`
          insert into users (id, username, display_name, role, password_hash)
          values (${id}, ${body.username}, ${body.displayName}, 'admin', ${await hashPassword(body.password)})`;
      } catch (e) {
        if (isPgError(e, '23505')) throw new HttpError(409, 'That username is taken');
        throw e;
      }
      const token = await createSession(id);
      return res.status(201).json({ token, me: await me(id) });
    }

    throw new HttpError(400, 'Unknown action');
  },
});
