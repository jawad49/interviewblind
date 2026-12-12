import type { VercelRequest, VercelResponse } from '@vercel/node';
import { ZodError, type ZodType } from 'zod';

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function setCors(res: VercelResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-admin-key');
}

type Handler = (req: VercelRequest, res: VercelResponse) => Promise<unknown>;

/** Wraps handlers: CORS, OPTIONS, method check, errors -> JSON. */
export function route(methods: Record<string, Handler>) {
  return async (req: VercelRequest, res: VercelResponse) => {
    setCors(res);
    if (req.method === 'OPTIONS') return res.status(204).end();
    const h = methods[req.method ?? ''];
    if (!h) return res.status(405).json({ error: `Method ${req.method} not allowed` });
    try {
      await h(req, res);
    } catch (e) {
      if (e instanceof HttpError) return res.status(e.status).json({ error: e.message });
      if (e instanceof ZodError) {
        return res
          .status(400)
          .json({ error: e.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') });
      }
      if (e instanceof SyntaxError) return res.status(400).json({ error: 'Invalid JSON body' });
      console.error(e);
      return res.status(500).json({ error: 'Internal server error' });
    }
  };
}

export function parseBody<T>(schema: ZodType<T>, body: unknown): T {
  const data = typeof body === 'string' ? JSON.parse(body) : body;
  return schema.parse(data);
}

export function q(req: VercelRequest, key: string): string | undefined {
  const v = req.query[key];
  return Array.isArray(v) ? v[0] : v;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function requireUuid(v: string | undefined, name: string): string {
  if (!v || !UUID.test(v)) throw new HttpError(400, `${name} must be a valid id`);
  return v;
}

export function requireAdmin(req: VercelRequest) {
  const key = process.env.ADMIN_KEY;
  if (!key) return; // local dev without a key
  if (req.headers['x-admin-key'] !== key) throw new HttpError(401, 'Admin key required or incorrect');
}
