import { neon } from '@neondatabase/serverless';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { route } from '../server/http.js';

export default route({
  GET: async (req: VercelRequest, res: VercelResponse) => {
    try {
      const url = process.env.DATABASE_URL;
      if (!url) throw new Error('DATABASE_URL is not set');
      await neon(url)`select 1 as ok`;
      // Lets Settings confirm an admin key before turning admin mode on. Never echoes the key.
      const key = process.env.ADMIN_KEY;
      const sent = req.headers['x-admin-key'];
      const admin = sent === undefined ? undefined : !key || sent === key;
      return res.status(200).json({ ok: true, db: true, time: new Date().toISOString(), admin });
    } catch (e) {
      console.error(e);
      return res.status(500).json({ ok: false, db: false });
    }
  },
});
