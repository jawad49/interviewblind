import type { VercelRequest, VercelResponse } from '@vercel/node';
import { sql } from '../server/db.js';
import { HttpError, parseBody, requireAdmin, route } from '../server/http.js';
import { toJob } from '../server/mappers.js';
import { revealSchema } from '../shared/schemas.js';

export default route({
  POST: async (req: VercelRequest, res: VercelResponse) => {
    requireAdmin(req);
    const { jobId } = parseBody(revealSchema, req.body);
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
