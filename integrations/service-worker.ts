/**
 * Writes dist/sw.js after the build: precaches every file of the site so the
 * app works offline after the first visit. The cache name is a hash of all
 * files, so each deploy that changes anything installs a fresh cache.
 */
import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AstroIntegration } from 'astro';

const SKIP = [/\.txt$/, /^sw\.js$/, /\.map$/, /^_headers$/, /^_redirects$/];

async function files(dir: string): Promise<string[]> {
  const out: string[] = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...(await files(p)));
    else out.push(p);
  }
  return out;
}

/** "lessons/7/index.html" → "/lessons/7/" ; "index.html" → "/" */
export function toUrl(rel: string): string {
  const u = '/' + rel.split(sep).join('/');
  return u.endsWith('/index.html') ? u.slice(0, -'index.html'.length) : u;
}

export function swSource(version: string, urls: string[]): string {
  return `// Generated at build time by integrations/service-worker.ts
const CACHE = 'theoria-${version}';
const URLS = ${JSON.stringify(urls)};

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(URLS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('theoria-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const pageKey = (url) => (url.pathname.endsWith('/') ? url.pathname : url.pathname + '/');

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/.netlify/')) return;

  if (req.mode === 'navigate') {
    // Pages: network first (fresh lessons), cache when offline.
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) caches.open(CACHE).then((c) => c.put(pageKey(url), res.clone()));
          return res;
        })
        .catch(() => caches.match(pageKey(url), { ignoreVary: true }).then((r) => r || caches.match('/', { ignoreVary: true }))),
    );
    return;
  }
  // Assets: cache first; their names change when their content does.
  e.respondWith(caches.match(req, { ignoreSearch: true, ignoreVary: true }).then((r) => r || fetch(req)));
});
`;
}

export default function serviceWorker(): AstroIntegration {
  return {
    name: 'theoria-service-worker',
    hooks: {
      'astro:build:done': async ({ dir, logger }) => {
        const root = fileURLToPath(dir);
        const all = (await files(root)).map((f) => relative(root, f)).filter((r) => !SKIP.some((re) => re.test(r.split(sep).join('/')))).sort();
        const hash = createHash('sha256').update(swSource('', []));
        for (const r of all) hash.update(r).update(await readFile(join(root, r)));
        const version = hash.digest('hex').slice(0, 12);
        await writeFile(join(root, 'sw.js'), swSource(version, all.map(toUrl)));
        logger.info(`sw.js: ${all.length} files, cache theoria-${version}`);
      },
    },
  };
}
