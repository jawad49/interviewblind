import type { VercelRequest, VercelResponse } from '@vercel/node';
import { randomUUID } from 'node:crypto';
import { endOtherSessions, hashPassword, requireAdmin, temporaryPassword, toUser } from '../server/auth.js';
import { sql } from '../server/db.js';
import { HttpError, parseBody, q, requireUuid, route } from '../server/http.js';
import { iso, isPgError } from '../server/mappers.js';
import { createAccountSchema, resetPasswordSchema } from '../shared/schemas.js';
import type { Account } from '../shared/types.js';

// Admin only: everyone's accounts. Passwords are never sent; a new or reset account gets a
// temporary password, shown to the admin once, that the person must replace when they sign in.
export default route({
  GET: async (req: VercelRequest, res: VercelResponse) => {
    await requireAdmin(req);
    const rows = await sql`
      select u.*, (select count(*)::int from interviewers i where i.user_id = u.id) as panels
      from users u order by u.role, lower(u.display_name)`;
    const accounts: Account[] = rows.map((r) => ({
      ...toUser(r),
      createdAt: iso(r.created_at),
      panels: Number(r.panels),
      locked: !!r.locked_until && new Date(r.locked_until) > new Date(),
    }));
    return res.status(200).json({ accounts });
  },

  POST: async (req: VercelRequest, res: VercelResponse) => {
    await requireAdmin(req);

    if (q(req, 'action') === 'reset') {
      const { userId } = parseBody(resetPasswordSchema, req.body);
      const temp = temporaryPassword();
      const rows = await sql`
        update users set password_hash = ${await hashPassword(temp)}, must_change_password = true,
          failed_logins = 0, locked_until = null
        where id = ${userId} returning *`;
      if (!rows.length) throw new HttpError(404, 'Account not found');
      await endOtherSessions(userId, null); // signed out everywhere
      return res.status(200).json({ account: toUser(rows[0]!), temporaryPassword: temp });
    }

    const body = parseBody(createAccountSchema, req.body);
    const temp = temporaryPassword();
    const id = randomUUID();
    try {
      const rows = await sql`
        insert into users (id, username, display_name, role, password_hash, must_change_password)
        values (${id}, ${body.username}, ${body.displayName}, ${body.role}, ${await hashPassword(temp)}, true)
        returning *`;
      return res.status(201).json({ account: toUser(rows[0]!), temporaryPassword: temp });
    } catch (e) {
      if (isPgError(e, '23505')) throw new HttpError(409, 'That username is taken');
      throw e;
    }
  },

  // Removes the account and signs it out. Their panel seats and scores stay (the seat keeps the name).
  DELETE: async (req: VercelRequest, res: VercelResponse) => {
    const admin = await requireAdmin(req);
    const id = requireUuid(q(req, 'id'), 'id');
    if (id === admin.id) throw new HttpError(409, 'You can’t delete your own account');
    const rows = await sql`
      delete from users where id = ${id}
        and (role <> 'admin' or (select count(*) from users where role = 'admin') > 1)
      returning id`;
    if (!rows.length) {
      const exists = await sql`select 1 from users where id = ${id}`;
      if (!exists.length) throw new HttpError(404, 'Account not found');
      throw new HttpError(409, 'There must always be at least one admin');
    }
    return res.status(200).json({ ok: true });
  },
});
