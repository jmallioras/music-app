/**
 * Progress model shared by the browser and the sync function.
 * Pure: no DOM, no storage. Merging is conflict-free:
 * - day counters only grow → max per field per day;
 * - drill best only grows → max;
 * - lesson checklists → the most recently changed copy of each lesson wins.
 */

export type GoalKind = 'iv' | 'keys' | 'ch' | 'ear';
export type DayCounts = Record<GoalKind, number>;

export interface TaskState {
  /** Indices of the checked items. */
  done: number[];
  /** When this lesson's list last changed (ms). */
  at: number;
}

export interface Progress {
  days: Record<string, DayCounts>;
  drill: { best: number };
  tasks: Record<string, TaskState>;
  updatedAt: number;
}

export const GOALS: DayCounts = { iv: 10, keys: 2, ch: 1, ear: 10 };
export const GOAL_KINDS: GoalKind[] = ['iv', 'keys', 'ch', 'ear'];
/** The streak counts the original three goals; the ear goal is extra (added Dec 2026). */
export const STREAK_KINDS: GoalKind[] = ['iv', 'keys', 'ch'];
export const emptyDay = (): DayCounts => ({ iv: 0, keys: 0, ch: 0, ear: 0 });

export const emptyProgress = (): Progress => ({ days: {}, drill: { best: 0 }, tasks: {}, updatedAt: 0 });

/** Local calendar date as YYYY-MM-DD. */
export function dayKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const count = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(Math.floor(v), 1e6) : 0);

/** Accept anything; return a well-formed Progress (drops junk). */
export function sanitize(raw: unknown): Progress {
  const p = emptyProgress();
  if (!raw || typeof raw !== 'object') return p;
  const r = raw as Record<string, unknown>;
  if (r.days && typeof r.days === 'object') {
    for (const [k, v] of Object.entries(r.days as Record<string, unknown>)) {
      if (!DAY_RE.test(k) || !v || typeof v !== 'object') continue;
      const d = v as Record<string, unknown>;
      p.days[k] = { iv: count(d.iv), keys: count(d.keys), ch: count(d.ch), ear: count(d.ear) };
    }
  }
  if (r.drill && typeof r.drill === 'object') p.drill.best = count((r.drill as Record<string, unknown>).best);
  if (r.tasks && typeof r.tasks === 'object') {
    for (const [k, v] of Object.entries(r.tasks as Record<string, unknown>)) {
      if (!/^\d{1,3}$/.test(k) || !v || typeof v !== 'object') continue;
      const t = v as Record<string, unknown>;
      const done = Array.isArray(t.done) ? [...new Set(t.done.filter((i): i is number => Number.isInteger(i) && i >= 0 && i < 100))].sort((a, b) => a - b) : [];
      p.tasks[k] = { done, at: count(t.at) };
    }
  }
  p.updatedAt = count(r.updatedAt);
  return p;
}

export function merge(a: Progress, b: Progress): Progress {
  const out = emptyProgress();
  for (const k of new Set([...Object.keys(a.days), ...Object.keys(b.days)])) {
    const x = a.days[k];
    const y = b.days[k];
    const d = emptyDay();
    for (const g of GOAL_KINDS) d[g] = Math.max(x?.[g] ?? 0, y?.[g] ?? 0);
    out.days[k] = d;
  }
  out.drill.best = Math.max(a.drill.best, b.drill.best);
  for (const k of new Set([...Object.keys(a.tasks), ...Object.keys(b.tasks)])) {
    const x = a.tasks[k];
    const y = b.tasks[k];
    const win = !x ? y : !y ? x : y.at > x.at ? y : x;
    out.tasks[k] = { done: [...win.done], at: win.at };
  }
  out.updatedAt = Math.max(a.updatedAt, b.updatedAt);
  return out;
}

/** True when the two carry the same data (ignores updatedAt). */
export function sameData(a: Progress, b: Progress): boolean {
  const strip = (p: Progress) => JSON.stringify({ ...p, updatedAt: 0, days: Object.fromEntries(Object.entries(p.days).sort()), tasks: Object.fromEntries(Object.entries(p.tasks).sort()) });
  return strip(a) === strip(b);
}

export const dayComplete = (d?: DayCounts) => !!d && STREAK_KINDS.every((k) => d[k] >= GOALS[k]);

/**
 * Days in a row with all three goals met, ending today
 * (or yesterday, if today is not finished yet).
 */
export function streak(p: Progress, today: Date = new Date()): number {
  const d = new Date(today);
  if (!dayComplete(p.days[dayKey(d)])) d.setDate(d.getDate() - 1);
  let n = 0;
  while (dayComplete(p.days[dayKey(d)])) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

/** Import the legacy artifacts' storage (`theoria-daily`, `staffDrillBest`). */
export function fromLegacy(daily: string | null, drillBest: string | null): Progress {
  const p = emptyProgress();
  try {
    const raw = JSON.parse(daily ?? '{}');
    p.days = sanitize({ days: raw }).days;
  } catch {}
  p.drill.best = count(Number(drillBest));
  return p;
}
