/**
 * Progress sync. GET returns the stored progress; PUT merges the client's
 * progress into it and returns the result. Guarded by APP_PASSPHRASE
 * (header x-passphrase). Served at /.netlify/functions/progress.
 */
import { createHash, timingSafeEqual } from 'node:crypto';
import { getStore } from '@netlify/blobs';
import type { Context } from '@netlify/functions';
import { emptyProgress, merge, sanitize, type Progress } from '../../src/lib/progress-model.ts';

const STORE = 'progress';
const KEY = 'john';

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

const digest = (s: string) => createHash('sha256').update(s).digest();

/** Headers are ASCII-only, so the client sends the passphrase URI-encoded (Greek works). */
function decodeHeader(v: string | null): string | null {
  if (v === null) return null;
  try {
    return decodeURIComponent(v);
  } catch {
    return v;
  }
}

export function authorized(given: string | null, expected: string | undefined): boolean {
  if (!expected || !given) return false;
  return timingSafeEqual(digest(given), digest(expected));
}

export default async (req: Request, _context: Context) => {
  const expected = Netlify.env.get('APP_PASSPHRASE');
  if (!expected) return json({ error: 'APP_PASSPHRASE is not set' }, 503);
  if (!authorized(decodeHeader(req.headers.get('x-passphrase')), expected)) return json({ error: 'unauthorized' }, 401);

  const store = getStore({ name: STORE, consistency: 'strong' });

  if (req.method === 'GET') {
    const stored = await store.get(KEY, { type: 'json' });
    return json(sanitize(stored ?? emptyProgress()));
  }

  if (req.method !== 'PUT') return json({ error: 'method not allowed' }, 405);

  let incoming: Progress;
  try {
    incoming = sanitize(await req.json());
  } catch {
    return json({ error: 'invalid JSON' }, 400);
  }

  // Merge is monotonic, so a retry on a concurrent write can never lose data.
  for (let attempt = 0; attempt < 5; attempt++) {
    const entry = await store.getWithMetadata(KEY, { type: 'json' });
    const current = sanitize(entry?.data ?? null);
    const merged = merge(current, incoming);
    const { modified } = entry
      ? await store.setJSON(KEY, merged, { onlyIfMatch: entry.etag })
      : await store.setJSON(KEY, merged, { onlyIfNew: true });
    if (modified) return json(merged);
  }
  return json({ error: 'conflict, try again' }, 409);
};
