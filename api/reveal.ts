import type { VercelRequest, VercelResponse } from '@vercel/node';
import { sql } from '../server/db.js';
import { requireAdmin } from '../server/auth.js';
import { HttpError, parseBody, route } from '../server/http.js';
import { toJob } from '../server/mappers.js';
import { revealSchema } from '../shared/schemas.js';

export default route({
  POST: async (req: VercelRequest, res: VercelResponse) => {
    await requireAdmin(req);
    const { jobId } = parseBody(revealSchema, req.body);

    const jobRows = await sql`select stage from jobs where id = ${jobId}`;
    if (jobRows.length === 0) throw new HttpError(404, 'Job not found');
    if (jobRows[0].stage !== 'blind') throw new HttpError(409, 'Already revealed');

    // Revealing is only meaningful once the whole panel has scored everyone blind.
    const [counts] = await sql`
      select
        (select count(*)::int from candidates where job_id = ${jobId}) as candidates,
        (select count(*)::int from interviewers where job_id = ${jobId}) as interviewers,
        (select count(*)::int from evaluations e join candidates c on c.id = e.candidate_id
          where c.job_id = ${jobId} and e.phase = 'blind') as done`;
    if (counts.candidates === 0 || counts.interviewers === 0) {
      throw new HttpError(409, 'Add at least one candidate and one interviewer before revealing');
    }
    const total = counts.candidates * counts.interviewers;
    if (counts.done < total) {
      throw new HttpError(
        409,
        `Every interviewer must score every candidate before revealing (${counts.done} of ${total} blind scores done)`,
      );
    }
    const rows = await sql`
      update jobs set stage = 'revealed', revealed_at = now()
      where id = ${jobId} and stage = 'blind'
      returning *`;
    if (rows.length === 0) {
      const exists = await sql`select 1 from jobs where id = ${jobId}`;
      if (exists.length === 0) throw new HttpError(404, 'Job not found');
      throw new HttpError(409, 'Already revealed');
    }
    return res.status(200).json({ job: toJob(rows[0]) });
  },
});
