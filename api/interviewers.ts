import type { VercelRequest, VercelResponse } from '@vercel/node';
import { randomUUID } from 'node:crypto';
import { sql } from '../server/db.js';
import { requireAdmin, requireJobAccess } from '../server/auth.js';
import { HttpError, parseBody, q, requireUuid, route } from '../server/http.js';
import { isPgError } from '../server/mappers.js';
import { createInterviewerSchema, linkInterviewerSchema } from '../shared/schemas.js';

export default route({
  GET: async (req: VercelRequest, res: VercelResponse) => {
    const jobId = requireUuid(q(req, 'jobId'), 'jobId');
    const { admin } = await requireJobAccess(req, jobId);
    const rows = await sql`
      select i.id, i.name, i.user_id, u.username
      from interviewers i left join users u on u.id = i.user_id
      where i.job_id = ${jobId} order by i.created_at`;
    return res.status(200).json({
      interviewers: rows.map((r) => ({
        id: r.id,
        name: r.name,
        userId: r.user_id ?? null,
        ...(admin ? { username: r.username ?? null } : {}),
      })),
    });
  },

  POST: async (req: VercelRequest, res: VercelResponse) => {
    await requireAdmin(req);

    // Give a seat from before accounts its account. Works in any stage: it adds no one new.
    if (q(req, 'action') === 'link') {
      const body = parseBody(linkInterviewerSchema, req.body);
      try {
        const rows = await sql`
          update interviewers set user_id = ${body.userId}
          where id = ${body.interviewerId} and user_id is null
          returning id, name, user_id, job_id`;
        if (rows.length === 0) {
          const seat = await sql`select user_id from interviewers where id = ${body.interviewerId}`;
          if (seat.length === 0) throw new HttpError(404, 'Interviewer not found');
          throw new HttpError(409, 'This seat already has an account');
        }
        const r = rows[0]!;
        return res.status(200).json({ interviewer: { id: r.id, name: r.name, userId: r.user_id } });
      } catch (e) {
        if (isPgError(e, '23505')) throw new HttpError(409, 'That account is already on this panel');
        if (isPgError(e, '23503')) throw new HttpError(404, 'Account not found');
        throw e;
      }
    }

    const body = parseBody(createInterviewerSchema, req.body);
    try {
      const id = randomUUID();
      // Only while blind: someone who joins after the reveal has no blind scores to compare
      // with, so their scores would read as bias. The stage check is part of the insert, so it
      // can't slip in just after a reveal. The seat takes the account's name.
      const rows = await sql`
        insert into interviewers (id, job_id, name, user_id)
        select ${id}, ${body.jobId}, u.display_name, u.id
        from users u
        where u.id = ${body.userId}
          and exists (select 1 from jobs where id = ${body.jobId} and stage = 'blind')
        returning id, name, user_id`;
      if (rows.length === 0) {
        const job = await sql`select 1 from jobs where id = ${body.jobId}`;
        if (job.length === 0) throw new HttpError(404, 'Job not found');
        const user = await sql`select 1 from users where id = ${body.userId}`;
        if (user.length === 0) throw new HttpError(404, 'Account not found');
        throw new HttpError(409, 'Interviewers can only be added during blind screening');
      }
      const r = rows[0]!;
      return res.status(201).json({ interviewer: { id: r.id, name: r.name, userId: r.user_id } });
    } catch (e) {
      if (isPgError(e, '23505')) throw new HttpError(409, 'That person (or someone with the same name) is already on this panel');
      if (isPgError(e, '23503')) throw new HttpError(404, 'Job not found');
      throw e;
    }
  },

  // Admin only, and only while blind: removes the interviewer and every score they gave.
  DELETE: async (req: VercelRequest, res: VercelResponse) => {
    await requireAdmin(req);
    const id = requireUuid(q(req, 'id'), 'id');
    const rows = await sql`
      select j.stage from interviewers i join jobs j on j.id = i.job_id where i.id = ${id}`;
    if (rows.length === 0) throw new HttpError(404, 'Interviewer not found');
    if (rows[0].stage !== 'blind') throw new HttpError(409, 'Interviewers can only be removed during blind screening');
    await sql`delete from interviewers where id = ${id}`;
    return res.status(200).json({ ok: true });
  },
});
