import type { VercelRequest, VercelResponse } from '@vercel/node';
import { route } from '../server/http.js';

export default route({
  GET: async (_req: VercelRequest, res: VercelResponse) => {
    try {
      const { sql } = await import('../server/db.js');
      await sql`select 1 as ok`;
      return res.status(200).json({ ok: true, db: true, time: new Date().toISOString() });
    } catch (e) {
      console.error(e);
      return res.status(500).json({ ok: false, db: false });
    }
  },
});
