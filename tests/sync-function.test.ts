import { beforeEach, describe, expect, it, vi } from 'vitest';

// In-memory stand-in for Netlify Blobs with etags.
const mem = new Map<string, { data: unknown; etag: string }>();
let n = 0;
vi.mock('@netlify/blobs', () => ({
  getStore: () => ({
    get: async (k: string) => mem.get(k)?.data ?? null,
    getWithMetadata: async (k: string) => mem.get(k) ?? null,
    setJSON: async (k: string, v: unknown, o: { onlyIfMatch?: string; onlyIfNew?: boolean }) => {
      const cur = mem.get(k);
      if (o.onlyIfNew && cur) return { modified: false };
      if (o.onlyIfMatch && cur?.etag !== o.onlyIfMatch) return { modified: false };
      mem.set(k, { data: JSON.parse(JSON.stringify(v)), etag: `e${++n}` });
      return { modified: true, etag: `e${n}` };
    },
  }),
}));

const env: Record<string, string | undefined> = {};
(globalThis as Record<string, unknown>).Netlify = { env: { get: (k: string) => env[k] } };

const { default: handler, authorized } = await import('../netlify/functions/progress.mts');
const call = (method: string, body?: unknown, pass: string | null = 'x') =>
  handler(
    new Request('https://x/.netlify/functions/progress', {
      method,
      headers: pass === null ? {} : { 'x-passphrase': encodeURIComponent(pass) },
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    }),
    {} as never,
  );

beforeEach(() => {
  mem.clear();
  env.APP_PASSPHRASE = 'correct horse';
});

const day = (iv: number, keys: number, ch: number, ear = 0) => ({ iv, keys, ch, ear });

describe('progress function', () => {
  it('503 when the passphrase is not configured', async () => {
    delete env.APP_PASSPHRASE;
    expect((await call('GET', undefined, 'x')).status).toBe(503);
  });

  it('401 without or with a wrong passphrase', async () => {
    expect((await call('GET', undefined, null)).status).toBe(401);
    expect((await call('GET', undefined, 'wrong')).status).toBe(401);
    expect((await call('PUT', { days: {} }, 'wrong')).status).toBe(401);
    expect(mem.size).toBe(0);
  });

  it('phone → server → laptop: progress shows up after a refresh', async () => {
    const phone = { days: { '2026-12-02': day(10, 0, 0) }, drill: { best: 8 } };
    const r1 = await call('PUT', phone, 'correct horse');
    expect(r1.status).toBe(200);
    const laptop = await (await call('GET', undefined, 'correct horse')).json();
    expect(laptop.days['2026-12-02']).toEqual(day(10, 0, 0));
    expect(laptop.drill.best).toBe(8);
  });

  it('offline changes from two devices merge', async () => {
    await call('PUT', { days: { '2026-12-02': day(4, 0, 0) } }, 'correct horse');
    const a = await (await call('PUT', { days: { '2026-12-02': day(10, 0, 0) } }, 'correct horse')).json();
    const b = await (await call('PUT', { days: { '2026-12-02': day(4, 2, 1) }, drill: { best: 3 } }, 'correct horse')).json();
    expect(a.days['2026-12-02']).toEqual(day(10, 0, 0));
    expect(b.days['2026-12-02']).toEqual(day(10, 2, 1));
    expect(b.drill.best).toBe(3);
  });

  it('rejects bad JSON and other methods', async () => {
    expect((await call('PUT', '{nope', 'correct horse')).status).toBe(400);
    expect((await call('POST', {}, 'correct horse')).status).toBe(405);
  });

  it('sanitises what it stores', async () => {
    await call('PUT', { days: { hack: { iv: 1 }, '2026-12-02': { iv: -5, keys: 'x' } }, evil: 1 }, 'correct horse');
    expect(mem.get('john')!.data).toEqual({ days: { '2026-12-02': day(0, 0, 0) }, drill: { best: 0 }, tasks: {}, items: {}, skills: {}, updatedAt: 0 });
  });

  it('accepts a Greek passphrase', async () => {
    env.APP_PASSPHRASE = 'Ντο ρε μι';
    expect((await call('GET', undefined, 'Ντο ρε μι')).status).toBe(200);
  });

  it('compares passphrases exactly', () => {
    expect(authorized('a', 'a')).toBe(true);
    expect(authorized('a ', 'a')).toBe(false);
    expect(authorized('', 'a')).toBe(false);
    expect(authorized('a', undefined)).toBe(false);
  });
});
