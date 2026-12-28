/**
 * Browser progress store: localStorage is the source of truth on the device,
 * and a PUT to the sync function merges it with the server copy.
 * One request syncs both ways: the server merges and returns the result.
 */
import { emptyDay, emptyProgress, fromLegacy, merge, sameData, sanitize, type GoalKind, type Progress } from './progress-model';
import { dayKey, type Level } from './progress-model';
import { applyAnswer, withLevel, type AnswerExtra } from './learning';
import type { SkillId } from './questions';

export * from './progress-model';

const KEY = 'theoria-progress';
const PASS_KEY = 'theoria-passphrase';
const LEGACY_DONE = 'theoria-legacy-imported';
const SYNCED_AT = 'theoria-synced-at';
const ENDPOINT = '/.netlify/functions/progress';

export type SyncStatus = 'local' | 'syncing' | 'synced' | 'offline' | 'unauthorized' | 'unconfigured' | 'error';

const ls = {
  get(k: string): string | null {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k: string, v: string) {
    try {
      localStorage.setItem(k, v);
    } catch {}
  },
  del(k: string) {
    try {
      localStorage.removeItem(k);
    } catch {}
  },
};

let state: Progress = emptyProgress();
let status: SyncStatus = 'local';
const listeners = new Set<(p: Progress) => void>();
const statusListeners = new Set<(s: SyncStatus) => void>();
let timer: ReturnType<typeof setTimeout> | undefined;
let inflight: Promise<void> | undefined;
let started = false;

function load(): Progress {
  let p = emptyProgress();
  try {
    p = sanitize(JSON.parse(ls.get(KEY) ?? 'null'));
  } catch {}
  if (!ls.get(LEGACY_DONE)) {
    p = merge(p, fromLegacy(ls.get('theoria-daily'), ls.get('staffDrillBest')));
    ls.set(LEGACY_DONE, '1');
  }
  return p;
}

function commit(next: Progress, { push = true } = {}) {
  const changed = !sameData(next, state);
  state = next;
  ls.set(KEY, JSON.stringify(state));
  if (changed) listeners.forEach((fn) => fn(state));
  if (changed && push) scheduleSync();
}

function setStatus(s: SyncStatus) {
  status = s;
  statusListeners.forEach((fn) => fn(s));
}

/** Start once per page: load, migrate, sync on open and when back online. */
export function startProgress() {
  if (started) return;
  started = true;
  state = load();
  ls.set(KEY, JSON.stringify(state));
  status = ls.get(PASS_KEY) ? 'syncing' : 'local';
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) commit(merge(state, load()), { push: false });
    if (e.key === PASS_KEY) void sync();
  });
  window.addEventListener('online', () => void sync());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void sync();
  });
  void sync();
}

export const getProgress = () => state;
export const getSyncStatus = () => status;
export const lastSyncedAt = () => Number(ls.get(SYNCED_AT)) || 0;

export function onProgress(fn: (p: Progress) => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
export function onSyncStatus(fn: (s: SyncStatus) => void) {
  statusListeners.add(fn);
  return () => statusListeners.delete(fn);
}

export const today = () => state.days[dayKey()] ?? emptyDay();

/** +1 on today's counter for a goal. */
export function bump(kind: GoalKind) {
  const d = { ...today() };
  d[kind]++;
  commit({ ...state, days: { ...state.days, [dayKey()]: d }, updatedAt: Date.now() });
}

/** Remember an answer about one item. Returns the new level when it unlocked one. */
export function recordAnswer(id: string, ok: boolean, extra: AnswerExtra = {}): Level | undefined {
  const { progress, levelUp } = applyAnswer(state, id, ok, Date.now(), extra);
  commit(progress);
  return levelUp;
}

export function setLevel(skill: SkillId, lv: Level) {
  commit(withLevel(state, skill, lv, Date.now()));
}

/** A finished "5 λεπτά" session: completes the day. */
export function finishSession() {
  const d = { ...today() };
  d.ses = (d.ses ?? 0) + 1;
  commit({ ...state, days: { ...state.days, [dayKey()]: d }, updatedAt: Date.now() });
}

/** Record a drill streak; keeps the best. */
export function recordDrill(run: number) {
  if (run <= state.drill.best) return;
  commit({ ...state, drill: { best: run }, updatedAt: Date.now() });
}

export function setTasks(lesson: number, done: number[]) {
  commit({ ...state, tasks: { ...state.tasks, [String(lesson)]: { done: [...done].sort((a, b) => a - b), at: Date.now() } }, updatedAt: Date.now() });
}

/* ---------- sync ---------- */

export const hasPassphrase = () => !!ls.get(PASS_KEY);

export function setPassphrase(p: string) {
  if (p.trim()) ls.set(PASS_KEY, p.trim());
  else ls.del(PASS_KEY);
  return sync();
}

function scheduleSync() {
  clearTimeout(timer);
  timer = setTimeout(() => void sync(), 1500);
}

let again = false;

/** Sync now. Calls during a running sync collapse into one follow-up sync. */
export function sync(): Promise<void> {
  if (inflight) {
    again = true;
    return inflight;
  }
  inflight = (async () => {
    do {
      again = false;
      await doSync();
    } while (again);
  })().finally(() => {
    inflight = undefined;
  });
  return inflight;
}

async function doSync() {
  const pass = ls.get(PASS_KEY);
  if (!pass) return setStatus('local');
  if (!navigator.onLine) return setStatus('offline');
  setStatus('syncing');
  try {
    const res = await fetch(ENDPOINT, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', 'x-passphrase': encodeURIComponent(pass) },
      body: JSON.stringify(state),
    });
    if (res.status === 401) return setStatus('unauthorized');
    if (res.status === 503) return setStatus('unconfigured');
    if (!res.ok) return setStatus('error');
    const server = sanitize(await res.json());
    commit(merge(state, server), { push: false });
    ls.set(SYNCED_AT, String(Date.now()));
    setStatus('synced');
  } catch {
    setStatus(navigator.onLine ? 'error' : 'offline');
  }
}
