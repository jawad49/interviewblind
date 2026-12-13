import type { VercelRequest, VercelResponse } from '@vercel/node';
import { randomUUID } from 'node:crypto';
import { sql } from '../server/db.js';
import { requireAdmin } from '../server/auth.js';
import { parseBody, route } from '../server/http.js';
import { SEED_JUSTIFICATION, seedData } from '../server/seedData.js';
import { seedSchema } from '../shared/schemas.js';

export default route({
  POST: async (req: VercelRequest, res: VercelResponse) => {
    await requireAdmin(req);
    const body = parseBody(seedSchema, req.body);

    if (body.action === 'reset') {
      await sql`delete from jobs`; // cascades to everything
      return res.status(200).json({ ok: true });
    }

    // ---- create the demo job ----
    const jobId = randomUUID();
    const critIds = seedData.criteria.map(() => randomUUID());
    const questionIds = seedData.questions.map(() => randomUUID());
    const interviewerIds: Record<string, string> = {};
    for (const n of seedData.interviewers) interviewerIds[n] = randomUUID();
    const candidateIds: Record<string, string> = {};
    for (const c of seedData.candidates) candidateIds[c.anonCode] = randomUUID();

    await sql.transaction([
      sql`insert into jobs (id, title, description, is_demo) values (${jobId}, ${seedData.job.title}, ${seedData.job.description}, true)`,
      ...seedData.criteria.map(
        (c, i) => sql`
          insert into criteria (id, job_id, name, description, weight, rubric, sort_order)
          values (${critIds[i]}, ${jobId}, ${c.name}, ${c.description}, ${c.weight}, ${JSON.stringify(c.rubric)}::jsonb, ${i})`,
      ),
      ...seedData.questions.map(
        (p, i) => sql`insert into questions (id, job_id, prompt, sort_order) values (${questionIds[i]}, ${jobId}, ${p}, ${i})`,
      ),
      ...seedData.interviewers.map(
        (n) => sql`insert into interviewers (id, job_id, name) values (${interviewerIds[n]}, ${jobId}, ${n})`,
      ),
      ...seedData.candidates.map(
        (c) => sql`
          insert into candidates (id, job_id, anon_code, full_name, gender, university, university_tier, background, avatar_color)
          values (${candidateIds[c.anonCode]}, ${jobId}, ${c.anonCode}, ${c.fullName}, ${c.gender}, ${c.university}, ${c.universityTier}, ${c.background}, ${c.avatarColor})`,
      ),
      ...seedData.candidates.flatMap((c) =>
        c.answers.map(
          (text, qi) => sql`
            insert into answers (id, candidate_id, question_id, answer_text)
            values (${randomUUID()}, ${candidateIds[c.anonCode]}, ${questionIds[qi]}, ${text})`,
        ),
      ),
    ]);

    // ---- optional pre-filled scores: blind, then reveal, then revealed ----
    if (body.withScores) {
      const evalStatements = (phase: 'blind' | 'revealed') =>
        seedData.interviewers.flatMap((iName) =>
          seedData.candidates.flatMap((c) => {
            const evalId = randomUUID();
            const row = seedData.scores[iName][c.anonCode][phase];
            return [
              sql`
                insert into evaluations (id, candidate_id, interviewer_id, phase, overall_notes)
                values (${evalId}, ${candidateIds[c.anonCode]}, ${interviewerIds[iName]}, ${phase}, '')`,
              ...row.map(
                (score, k) => sql`
                  insert into evaluation_scores (evaluation_id, criterion_id, score, justification)
                  values (${evalId}, ${critIds[k]}, ${score}, ${SEED_JUSTIFICATION})`,
              ),
            ];
          }),
        );

      await sql.transaction([
        ...evalStatements('blind'),
        sql`update jobs set stage = 'revealed', revealed_at = now() where id = ${jobId}`,
        ...evalStatements('revealed'),
      ]);
    }

    return res.status(201).json({ jobId });
  },
});
