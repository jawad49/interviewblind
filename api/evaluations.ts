import type { VercelRequest, VercelResponse } from '@vercel/node';
import { randomUUID } from 'node:crypto';
import { sql } from '../server/db.js';
import { requireJobAccess } from '../server/auth.js';
import { HttpError, parseBody, q, requireUuid, route } from '../server/http.js';
import { iso } from '../server/mappers.js';
import { submitEvaluationSchema } from '../shared/schemas.js';
import type { Evaluation } from '../shared/types.js';

export default route({
  GET: async (req: VercelRequest, res: VercelResponse) => {
    const jobId = requireUuid(q(req, 'jobId'), 'jobId');
    const access = await requireJobAccess(req, jobId);
    const interviewerIdRaw = q(req, 'interviewerId');
    let interviewerId = interviewerIdRaw ? requireUuid(interviewerIdRaw, 'interviewerId') : null;
    // Interviewers only ever see their own scores, so each judgement stays independent.
    // (Demo jobs are sample data: there the admin sees everything, as on any job.)
    if (!access.admin) {
      if (!access.seatId) return res.status(200).json({ evaluations: [] });
      interviewerId = access.seatId;
    }
    const phase = q(req, 'phase') ?? null;
    if (phase !== null && phase !== 'blind' && phase !== 'revealed') {
      throw new HttpError(400, 'phase must be blind or revealed');
    }

    const rows = await sql`
      select e.id, e.candidate_id, e.interviewer_id, i.name as interviewer_name,
             e.phase, e.overall_notes, e.updated_at
      from evaluations e
      join candidates c on c.id = e.candidate_id
      join interviewers i on i.id = e.interviewer_id
      where c.job_id = ${jobId}
        and (${interviewerId}::uuid is null or e.interviewer_id = ${interviewerId}::uuid)
        and (${phase}::text is null or e.phase = ${phase}::text)
      order by e.updated_at`;

    const ids = rows.map((r) => r.id as string);
    const scoreRows =
      ids.length === 0
        ? []
        : await sql`
            select evaluation_id, criterion_id, score, justification
            from evaluation_scores
            where evaluation_id = any(${ids}::uuid[])`;

    const evaluations: Evaluation[] = rows.map((r) => ({
      id: r.id,
      candidateId: r.candidate_id,
      interviewerId: r.interviewer_id,
      interviewerName: r.interviewer_name,
      phase: r.phase,
      overallNotes: r.overall_notes,
      updatedAt: iso(r.updated_at),
      scores: scoreRows
        .filter((s) => s.evaluation_id === r.id)
        .map((s) => ({ criterionId: s.criterion_id, score: Number(s.score), justification: s.justification })),
    }));
    return res.status(200).json({ evaluations });
  },

  POST: async (req: VercelRequest, res: VercelResponse) => {
    const body = parseBody(submitEvaluationSchema, req.body);

    const candRows = await sql`
      select c.job_id, j.stage
      from candidates c join jobs j on j.id = c.job_id
      where c.id = ${body.candidateId}`;
    if (candRows.length === 0) throw new HttpError(404, 'Candidate not found');
    const { job_id: jobId, stage } = candRows[0];
    const access = await requireJobAccess(req, jobId);

    // Who is scoring comes from the sign-in, never from the request. The one exception is a
    // demo job, where an admin plays each panel member in turn.
    let interviewerId: string;
    if (access.admin && access.isDemo && body.interviewerId) {
      interviewerId = body.interviewerId;
    } else if (access.seatId) {
      interviewerId = access.seatId;
    } else {
      throw new HttpError(403, 'Only members of this job’s panel can score, each as themselves');
    }

    if (body.phase !== stage) {
      throw new HttpError(
        409,
        stage === 'revealed' ? 'Blind scores are locked after reveal' : 'Revealed scoring opens after reveal',
      );
    }

    const intRows = await sql`select job_id from interviewers where id = ${interviewerId}`;
    if (intRows.length === 0) throw new HttpError(404, 'Interviewer not found');
    if (intRows[0].job_id !== jobId) throw new HttpError(400, 'Interviewer does not belong to this job');

    // every criterion of the job must be scored exactly once
    const critRows = await sql`select id from criteria where job_id = ${jobId}`;
    const critIds = new Set<string>(critRows.map((r) => r.id));
    const given = body.scores.map((s) => s.criterionId);
    const ok =
      given.length === critIds.size && new Set(given).size === given.length && given.every((c) => critIds.has(c));
    if (!ok) throw new HttpError(400, 'Every criterion of the job must be scored exactly once');

    const existing = await sql`
      select id from evaluations
      where candidate_id = ${body.candidateId} and interviewer_id = ${interviewerId} and phase = ${body.phase}`;
    const evalId: string = existing.length > 0 ? existing[0].id : randomUUID();

    await sql.transaction([
      sql`
        insert into evaluations (id, candidate_id, interviewer_id, phase, overall_notes)
        values (${evalId}, ${body.candidateId}, ${interviewerId}, ${body.phase}, ${body.overallNotes})
        on conflict (candidate_id, interviewer_id, phase)
        do update set overall_notes = excluded.overall_notes, updated_at = now()`,
      sql`delete from evaluation_scores where evaluation_id = ${evalId}`,
      ...body.scores.map(
        (s) => sql`
          insert into evaluation_scores (evaluation_id, criterion_id, score, justification)
          values (${evalId}, ${s.criterionId}, ${s.score}, ${s.justification})`,
      ),
    ]);
    return res.status(200).json({ id: evalId });
  },
});
