import type { VercelRequest, VercelResponse } from '@vercel/node';
import { randomUUID } from 'node:crypto';
import { sql } from '../server/db.js';
import { generateAnonCode, pickAvatarColor } from '../server/anon.js';
import { requireAdmin, requireJobAccess } from '../server/auth.js';
import { HttpError, parseBody, q, requireUuid, route } from '../server/http.js';
import { maskCandidate } from '../server/mappers.js';
import { redact } from '../server/redact.js';
import { createCandidateSchema } from '../shared/schemas.js';
import type { Stage } from '../shared/types.js';

export default route({
  GET: async (req: VercelRequest, res: VercelResponse) => {
    const id = q(req, 'id');
    const jobId = q(req, 'jobId');

    // ---- one candidate + answers ----
    if (id !== undefined) {
      requireUuid(id, 'id');
      const rows = await sql`
        select c.*, j.stage as job_stage
        from candidates c join jobs j on j.id = c.job_id
        where c.id = ${id}`;
      if (rows.length === 0) throw new HttpError(404, 'Candidate not found');
      const row = rows[0];
      await requireJobAccess(req, row.job_id);
      const stage = row.job_stage as Stage;
      const answerRows = await sql`
        select a.question_id, qn.prompt, a.answer_text
        from answers a join questions qn on qn.id = a.question_id
        where a.candidate_id = ${id}
        order by qn.sort_order`;
      const answers = answerRows.map((a) => ({
        questionId: a.question_id,
        prompt: a.prompt,
        // In the blind stage the candidate's own name / university are scrubbed from the text.
        answerText:
          stage === 'blind'
            ? redact(a.answer_text, { fullName: row.full_name, university: row.university })
            : a.answer_text,
      }));
      return res.status(200).json({ stage, candidate: maskCandidate(row, stage), answers });
    }

    // ---- list for a job ----
    requireUuid(jobId, 'jobId');
    const { stage } = await requireJobAccess(req, jobId as string);
    const rows = await sql`select * from candidates where job_id = ${jobId} order by anon_code`;
    return res.status(200).json({ stage, candidates: rows.map((r) => maskCandidate(r, stage)) });
  },

  POST: async (req: VercelRequest, res: VercelResponse) => {
    await requireAdmin(req);
    const body = parseBody(createCandidateSchema, req.body);

    const jobRows = await sql`select stage from jobs where id = ${body.jobId}`;
    if (jobRows.length === 0) throw new HttpError(404, 'Job not found');
    if (jobRows[0].stage !== 'blind') {
      throw new HttpError(409, 'Candidates can only be added during blind screening');
    }

    // every question must be answered exactly once
    const questionRows = await sql`select id from questions where job_id = ${body.jobId}`;
    const questionIds = new Set<string>(questionRows.map((r) => r.id));
    const answeredIds = body.answers.map((a) => a.questionId);
    const ok =
      answeredIds.length === questionIds.size &&
      new Set(answeredIds).size === answeredIds.length &&
      answeredIds.every((qid) => questionIds.has(qid));
    if (!ok) throw new HttpError(400, 'Every question of the job must have exactly one answer');

    const codeRows = await sql`select anon_code from candidates where job_id = ${body.jobId}`;
    const anonCode = generateAnonCode(new Set<string>(codeRows.map((r) => r.anon_code)));
    const color = pickAvatarColor(codeRows.length);

    const id = randomUUID();
    await sql.transaction([
      sql`
        insert into candidates (id, job_id, anon_code, full_name, gender, university, university_tier, background, avatar_color)
        values (${id}, ${body.jobId}, ${anonCode}, ${body.fullName}, ${body.gender}, ${body.university}, ${body.universityTier}, ${body.background}, ${color})`,
      ...body.answers.map(
        (a) => sql`
          insert into answers (id, candidate_id, question_id, answer_text)
          values (${randomUUID()}, ${id}, ${a.questionId}, ${a.answerText})`,
      ),
    ]);
    // identity is never echoed back
    return res.status(201).json({ id, anonCode });
  },

  // Admin only, and only while blind: removes the candidate with their answers and scores.
  DELETE: async (req: VercelRequest, res: VercelResponse) => {
    await requireAdmin(req);
    const id = requireUuid(q(req, 'id'), 'id');
    const rows = await sql`
      select j.stage from candidates c join jobs j on j.id = c.job_id where c.id = ${id}`;
    if (rows.length === 0) throw new HttpError(404, 'Candidate not found');
    if (rows[0].stage !== 'blind') throw new HttpError(409, 'Candidates can only be removed during blind screening');
    await sql`delete from candidates where id = ${id}`;
    return res.status(200).json({ ok: true });
  },
});
