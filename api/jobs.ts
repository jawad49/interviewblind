import type { VercelRequest, VercelResponse } from '@vercel/node';
import { randomUUID } from 'node:crypto';
import { sql } from '../server/db.js';
import { requireAdmin, requireJobAccess, requireUser } from '../server/auth.js';
import { HttpError, parseBody, q, requireUuid, route } from '../server/http.js';
import { toCriterion, toJob, toQuestion } from '../server/mappers.js';
import { createJobSchema } from '../shared/schemas.js';

export default route({
  GET: async (req: VercelRequest, res: VercelResponse) => {
    const id = q(req, 'id');
    if (id === undefined) {
      // Admins see every job; interviewers the jobs whose panel they sit on.
      const user = await requireUser(req);
      const all = user.role === 'admin';
      const rows = await sql`
        select j.*,
          (select count(*)::int from candidates c where c.job_id = j.id) as candidate_count,
          (select count(*)::int from interviewers i where i.job_id = j.id) as interviewer_count
        from jobs j
        where ${all} or exists (select 1 from interviewers i where i.job_id = j.id and i.user_id = ${user.id})
        order by j.created_at desc`;
      return res.status(200).json({
        jobs: rows.map((r) => ({
          ...toJob(r),
          candidateCount: Number(r.candidate_count),
          interviewerCount: Number(r.interviewer_count),
        })),
      });
    }

    requireUuid(id, 'id');
    const { admin } = await requireJobAccess(req, id);
    const [jobRows, criteriaRows, questionRows, interviewerRows] = await Promise.all([
      sql`select * from jobs where id = ${id}`,
      sql`select * from criteria where job_id = ${id} order by sort_order`,
      sql`select * from questions where job_id = ${id} order by sort_order`,
      sql`select i.id, i.name, i.user_id, u.username
          from interviewers i left join users u on u.id = i.user_id
          where i.job_id = ${id} order by i.created_at`,
    ]);
    if (jobRows.length === 0) throw new HttpError(404, 'Job not found');
    return res.status(200).json({
      job: toJob(jobRows[0]),
      criteria: criteriaRows.map(toCriterion),
      questions: questionRows.map(toQuestion),
      interviewers: interviewerRows.map((r) => ({
        id: r.id,
        name: r.name,
        userId: r.user_id ?? null,
        ...(admin ? { username: r.username ?? null } : {}),
      })),
    });
  },

  POST: async (req: VercelRequest, res: VercelResponse) => {
    await requireAdmin(req);
    const body = parseBody(createJobSchema, req.body);
    const jobId = randomUUID();
    await sql.transaction([
      sql`insert into jobs (id, title, description) values (${jobId}, ${body.title}, ${body.description})`,
      ...body.criteria.map(
        (c, i) => sql`
          insert into criteria (id, job_id, name, description, weight, rubric, sort_order)
          values (${randomUUID()}, ${jobId}, ${c.name}, ${c.description}, ${c.weight}, ${JSON.stringify(c.rubric)}::jsonb, ${i})`,
      ),
      ...body.questions.map(
        (qn, i) => sql`
          insert into questions (id, job_id, prompt, sort_order)
          values (${randomUUID()}, ${jobId}, ${qn.prompt}, ${i})`,
      ),
    ]);
    const [job] = await sql`select * from jobs where id = ${jobId}`;
    return res.status(201).json({ job: toJob(job) });
  },

  // Admin only: deletes the job with its candidates, interviewers and scores (cascade).
  DELETE: async (req: VercelRequest, res: VercelResponse) => {
    await requireAdmin(req);
    const id = requireUuid(q(req, 'id'), 'id');
    const rows = await sql`delete from jobs where id = ${id} returning id`;
    if (rows.length === 0) throw new HttpError(404, 'Job not found');
    return res.status(200).json({ ok: true });
  },
});
