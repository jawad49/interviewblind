import type { VercelRequest, VercelResponse } from '@vercel/node';
import { sql } from '../server/db.js';
import { requireAdmin } from '../server/auth.js';
import { HttpError, q, requireUuid, route } from '../server/http.js';
import { buildReport, type StatsInput } from '../server/stats.js';
import type { Phase, Stage, UniversityTier } from '../shared/types.js';

export default route({
  GET: async (req: VercelRequest, res: VercelResponse) => {
    // Admins only: interviewers score on their own, without seeing the panel's numbers.
    await requireAdmin(req);
    const jobId = requireUuid(q(req, 'jobId'), 'jobId');

    const jobRows = await sql`select id, title, stage from jobs where id = ${jobId}`;
    if (jobRows.length === 0) throw new HttpError(404, 'Job not found');
    const job = { id: jobRows[0].id as string, title: jobRows[0].title as string, stage: jobRows[0].stage as Stage };

    const [criteriaRows, candidateRows, interviewerRows, evalRows] = await Promise.all([
      sql`select id, name, weight from criteria where job_id = ${jobId} order by sort_order`,
      sql`select id, anon_code, gender, university_tier, full_name, university
          from candidates where job_id = ${jobId} order by anon_code`,
      sql`select id, name from interviewers where job_id = ${jobId} order by created_at`,
      sql`select e.id, e.candidate_id, e.interviewer_id, e.phase
          from evaluations e join candidates c on c.id = e.candidate_id
          where c.job_id = ${jobId}`,
    ]);

    const ids = evalRows.map((r) => r.id as string);
    const scoreRows =
      ids.length === 0
        ? []
        : await sql`select evaluation_id, criterion_id, score
                    from evaluation_scores where evaluation_id = any(${ids}::uuid[])`;

    const input: StatsInput = {
      stage: job.stage,
      criteria: criteriaRows.map((r) => ({ id: r.id, name: r.name, weight: Number(r.weight) })),
      candidates: candidateRows.map((r) => ({
        id: r.id,
        anonCode: r.anon_code,
        gender: r.gender,
        universityTier: r.university_tier as UniversityTier,
        fullName: r.full_name,
        university: r.university,
      })),
      interviewers: interviewerRows.map((r) => ({ id: r.id, name: r.name })),
      evaluations: evalRows.map((r) => ({
        candidateId: r.candidate_id,
        interviewerId: r.interviewer_id,
        phase: r.phase as Phase,
        scores: scoreRows
          .filter((s) => s.evaluation_id === r.id)
          .map((s) => ({ criterionId: s.criterion_id, score: Number(s.score) })),
      })),
    };

    const report = buildReport(input, job);

    // defense in depth: never leak identity while blind
    if (job.stage === 'blind' && (report.groupShifts !== null || report.candidates.some((c) => c.identity !== null))) {
      throw new HttpError(500, 'Identity leak prevented');
    }
    return res.status(200).json(report);
  },
});
