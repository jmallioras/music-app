/**
 * Progress model shared by the browser and the sync function.
 * Pure: no DOM, no storage. Merging is conflict-free:
 * - day counters only grow → max per field per day;
 * - drill best only grows → max;
 * - lesson checklists, item and skill stats → the most recently changed copy of each wins.
 */

export type GoalKind = 'iv' | 'keys' | 'ch' | 'ear';
/** `ses` = finished "5 λεπτά" sessions; present only when there were any. */
export type DayCounts = Record<GoalKind, number> & { ses?: number };
export type Level = 1 | 2 | 3;

/** What we know about one piece of knowledge, e.g. "iv:3m" (see questions.ts). */
export interface ItemStat {
  /** Answers given, and how many were right. */
  n: number;
  ok: number;
  /** Recent accuracy 0–1: newer answers weigh more. */
  acc: number;
  /** Spacing step 0–6: how long until it is asked again. */
  box: number;
  at: number;
  due: number;
  /** Wrong picks and how often: what it gets confused with. */
  mx?: Record<string, number>;
}

/** Difficulty of one skill and the last answers at that level ("1101"). */
export interface SkillStat {
  lv: Level;
  hist: string;
  at: number;
}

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
  items: Record<string, ItemStat>;
  skills: Record<string, SkillStat>;
  updatedAt: number;
}

export const GOALS: DayCounts = { iv: 10, keys: 2, ch: 1, ear: 10 };
export const GOAL_KINDS: GoalKind[] = ['iv', 'keys', 'ch', 'ear'];
/** The streak counts the original three goals; the ear goal is extra (added Dec 2026). */
export const STREAK_KINDS: GoalKind[] = ['iv', 'keys', 'ch'];
export const emptyDay = (): DayCounts => ({ iv: 0, keys: 0, ch: 0, ear: 0 });

export const emptyProgress = (): Progress => ({ days: {}, drill: { best: 0 }, tasks: {}, items: {}, skills: {}, updatedAt: 0 });

/** Local calendar date as YYYY-MM-DD. */
export function dayKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const count = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(Math.floor(v), 1e6) : 0);

/** Timestamps in ms: far above the counter cap, so they need their own check. */
const stamp = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(Math.floor(v), 8.64e15) : 0);
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const ID_RE = /^[a-z]{2,8}:[A-Za-z0-9:#+-]{1,16}$/;
export const MAX_BOX = 6;
const MAX_MIXUPS = 4;

/** The most frequent wrong picks, in a stable order. */
export function topMixups(mx: Record<string, number>): Record<string, number> {
  return Object.fromEntries(
    Object.entries(mx)
      .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
      .slice(0, MAX_MIXUPS),
  );
}

function itemStat(v: Record<string, unknown>): ItemStat | undefined {
  const n = count(v.n);
  if (!n) return undefined;
  const acc = typeof v.acc === 'number' && v.acc >= 0 ? Math.min(v.acc, 1) : 0;
  const out: ItemStat = { n, ok: Math.min(count(v.ok), n), acc, box: Math.min(count(v.box), MAX_BOX), at: stamp(v.at), due: stamp(v.due) };
  if (isObj(v.mx)) {
    const mx = Object.fromEntries(Object.entries(v.mx).map(([k, c]) => [k, count(c)] as const).filter(([k, c]) => c > 0 && k.length <= 40));
    if (Object.keys(mx).length) out.mx = topMixups(mx);
  }
  return out;
}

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
      if (count(d.ses)) p.days[k].ses = count(d.ses);
    }
  }
  if (r.drill && typeof r.drill === 'object') p.drill.best = count((r.drill as Record<string, unknown>).best);
  if (r.tasks && typeof r.tasks === 'object') {
    for (const [k, v] of Object.entries(r.tasks as Record<string, unknown>)) {
      if (!/^\d{1,3}$/.test(k) || !v || typeof v !== 'object') continue;
      const t = v as Record<string, unknown>;
      const done = Array.isArray(t.done) ? [...new Set(t.done.filter((i): i is number => Number.isInteger(i) && i >= 0 && i < 100))].sort((a, b) => a - b) : [];
      p.tasks[k] = { done, at: stamp(t.at) };
    }
  }
  if (isObj(r.items)) {
    for (const [k, v] of Object.entries(r.items)) {
      const it = ID_RE.test(k) && isObj(v) ? itemStat(v) : undefined;
      if (it) p.items[k] = it;
    }
  }
  if (isObj(r.skills)) {
    for (const [k, v] of Object.entries(r.skills)) {
      if (!/^[a-z]{2,8}$/.test(k) || !isObj(v)) continue;
      const lv = v.lv === 2 || v.lv === 3 ? v.lv : 1;
      const hist = typeof v.hist === 'string' ? v.hist.replace(/[^01]/g, '').slice(-10) : '';
      p.skills[k] = { lv, hist, at: stamp(v.at) };
    }
  }
  p.updatedAt = stamp(r.updatedAt);
  return p;
}

/** Per key, the newer record wins; ties break the same way on every device. */
function newest<T extends { at: number }>(a: Record<string, T>, b: Record<string, T>): Record<string, T> {
  const out: Record<string, T> = { ...a };
  for (const [k, y] of Object.entries(b)) {
    const x = out[k];
    if (!x || y.at > x.at || (y.at === x.at && JSON.stringify(y) > JSON.stringify(x))) out[k] = y;
  }
  return out;
}

export function merge(a: Progress, b: Progress): Progress {
  const out = emptyProgress();
  for (const k of new Set([...Object.keys(a.days), ...Object.keys(b.days)])) {
    const x = a.days[k];
    const y = b.days[k];
    const d = emptyDay();
    for (const g of GOAL_KINDS) d[g] = Math.max(x?.[g] ?? 0, y?.[g] ?? 0);
    const ses = Math.max(x?.ses ?? 0, y?.ses ?? 0);
    if (ses) d.ses = ses;
    out.days[k] = d;
  }
  out.drill.best = Math.max(a.drill.best, b.drill.best);
  out.tasks = newest(a.tasks, b.tasks);
  out.items = newest(a.items, b.items);
  out.skills = newest(a.skills, b.skills);
  out.updatedAt = Math.max(a.updatedAt, b.updatedAt);
  return out;
}

/** True when the two carry the same data (ignores updatedAt). */
export function sameData(a: Progress, b: Progress): boolean {
  const sorted = <T,>(o: Record<string, T>) => Object.entries(o).sort(([x], [y]) => (x < y ? -1 : 1));
  const strip = (p: Progress) => JSON.stringify([sorted(p.days), p.drill, sorted(p.tasks), sorted(p.items), sorted(p.skills)]);
  return strip(a) === strip(b);
}

/** A day counts with one finished session, or with the three original goals. */
export const dayComplete = (d?: DayCounts) => !!d && ((d.ses ?? 0) > 0 || STREAK_KINDS.every((k) => d[k] >= GOALS[k]));

/**
 * Complete days in a row, ending today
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
