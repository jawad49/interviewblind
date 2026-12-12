import type { VercelRequest, VercelResponse } from '@vercel/node';
import { randomUUID } from 'node:crypto';
import { sql } from '../server/db.js';
import { HttpError, parseBody, q, requireAdmin, requireUuid, route } from '../server/http.js';
import { isPgError } from '../server/mappers.js';
import { createInterviewerSchema } from '../shared/schemas.js';

export default route({
  GET: async (req: VercelRequest, res: VercelResponse) => {
    const jobId = requireUuid(q(req, 'jobId'), 'jobId');
    const rows = await sql`select id, name from interviewers where job_id = ${jobId} order by created_at`;
    return res.status(200).json({ interviewers: rows.map((r) => ({ id: r.id, name: r.name })) });
  },

  POST: async (req: VercelRequest, res: VercelResponse) => {
    const body = parseBody(createInterviewerSchema, req.body);
    try {
      const id = randomUUID();
      await sql`insert into interviewers (id, job_id, name) values (${id}, ${body.jobId}, ${body.name})`;
      return res.status(201).json({ interviewer: { id, name: body.name } });
    } catch (e) {
      if (isPgError(e, '23505')) throw new HttpError(409, 'An interviewer with that name already exists');
      if (isPgError(e, '23503')) throw new HttpError(404, 'Job not found');
      throw e;
    }
  },

  // Admin only, and only while blind: removes the interviewer and every score they gave.
  DELETE: async (req: VercelRequest, res: VercelResponse) => {
    requireAdmin(req);
    const id = requireUuid(q(req, 'id'), 'id');
    const rows = await sql`
      select j.stage from interviewers i join jobs j on j.id = i.job_id where i.id = ${id}`;
    if (rows.length === 0) throw new HttpError(404, 'Interviewer not found');
    if (rows[0].stage !== 'blind') throw new HttpError(409, 'Interviewers can only be removed during blind screening');
    await sql`delete from interviewers where id = ${id}`;
    return res.status(200).json({ ok: true });
  },
});
