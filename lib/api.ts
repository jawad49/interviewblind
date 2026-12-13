const BASE = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/$/, '');

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

interface ApiOptions {
  method?: 'GET' | 'POST' | 'DELETE';
  body?: unknown;
}

// The signed-in session's token (set by lib/session), sent with every request.
let authToken: string | null = null;
let onSignedOut: (() => void) | null = null;
export function setAuthToken(token: string | null, signedOut?: () => void) {
  authToken = token;
  onSignedOut = signedOut ?? null;
}

export async function api<T>(path: string, opts: ApiOptions = {}): Promise<T> {
  let res: Response;
  const sent = authToken;
  try {
    res = await fetch(`${BASE}/api${path}`, {
      method: opts.method ?? 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(sent ? { Authorization: `Bearer ${sent}` } : {}),
      },
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Could not reach the server. Check your connection and try again.');
  }
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  // The session ended (expired, signed out elsewhere, password reset): drop it here too. Only when
  // this request carried the current token, so a request sent before signing in can't sign you out.
  if (res.status === 401 && sent && sent === authToken) onSignedOut?.();
  if (!res.ok) throw new ApiError(res.status, data.error ?? `Request failed (${res.status})`);
  return data as T;
}

/** What Settings shows. On web production this is the same origin. */
export const apiBase = BASE || '(same origin)';
export const apiBaseMissing = BASE === '';
