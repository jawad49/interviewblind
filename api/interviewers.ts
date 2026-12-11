import type { VercelRequest, VercelResponse } from '@vercel/node';
import { randomUUID } from 'node:crypto';
import { sql } from '../server/db.js';
import { HttpError, parseBody, q, requireUuid, route } from '../server/http.js';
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
});
