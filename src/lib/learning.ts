/**
 * What the app believes John knows, from his answers: spaced repetition per
 * item, automatic level-up per skill, how well each skill is known, and what
 * to practise next. Pure functions over the progress record.
 */
import { MAX_BOX, topMixups, type ItemStat, type Level, type Progress, type SkillStat } from './progress-model';
import { itemById, ITEMS, itemsOf, SKILLS, type Item, type SkillId } from './questions';

const DAY = 86_400_000;
/** Days until an item comes back, per step. */
export const SPACING = [0, 1, 3, 7, 14, 30, 60];

export const SESSION_LENGTH = 10;
const WINDOW = 10;
const NEED = 8;
const STREAK_UP = 5;

/** 04:00 local time, `days` after `now`: "tomorrow" means tomorrow, not in 24 hours. */
function dueAfter(now: number, days: number): number {
  const d = new Date(now);
  d.setHours(4, 0, 0, 0);
  d.setDate(d.getDate() + days);
  return d.getTime();
}

export const levelOf = (p: Progress, skill: SkillId): Level => p.skills[skill]?.lv ?? 1;

export interface AnswerExtra {
  /** Names the wrong pick. */
  mixup?: string;
  /** He looked at the hint first. */
  helped?: boolean;
}

/**
 * An item after one more answer. Right with help is neither knowing nor a
 * mistake: it counts half and comes back tomorrow without moving on.
 */
export function nextStat(s: ItemStat | undefined, ok: boolean, now: number, { mixup, helped }: AnswerExtra = {}): ItemStat {
  const n = (s?.n ?? 0) + 1;
  const value = ok ? (helped ? 0.5 : 1) : 0;
  const acc = s ? s.acc + (value - s.acc) * Math.max(1 / n, 0.3) : value;
  const out: ItemStat = { n, ok: (s?.ok ?? 0) + (ok ? 1 : 0), acc: Math.round(acc * 1000) / 1000, box: s?.box ?? 0, at: now, due: s?.due ?? 0 };
  if (!ok) {
    out.box = Math.floor(out.box / 2);
    out.due = now;
  } else if (helped) {
    if (now >= out.due) out.due = dueAfter(now, 1);
  } else if (now >= out.due) {
    // Repeating it before it is due proves little, so only a due answer moves it on.
    out.box = Math.min(out.box + 1, MAX_BOX);
    out.due = dueAfter(now, SPACING[out.box]);
  }
  const mx = { ...s?.mx };
  if (!ok && mixup) mx[mixup] = (mx[mixup] ?? 0) + 1;
  if (Object.keys(mx).length) out.mx = topMixups(mx);
  return out;
}

/** 8 of the last 10 right, or 5 in a row, over at least half of the level's items. */
export function readyToLevelUp(p: Progress, skill: SkillId): boolean {
  const s = p.skills[skill];
  if (!s || s.lv === 3) return false;
  const good = s.hist.endsWith('1'.repeat(STREAK_UP)) || (s.hist.length >= WINDOW && [...s.hist].filter((c) => c === '1').length >= NEED);
  const here = itemsOf(skill).filter((i) => i.level === s.lv);
  return good && here.filter((i) => p.items[i.id]).length * 2 >= here.length;
}

export interface AnswerResult {
  progress: Progress;
  /** Set when this answer unlocked the next level. */
  levelUp?: Level;
}

export function applyAnswer(p: Progress, id: string, ok: boolean, now: number, extra: AnswerExtra = {}): AnswerResult {
  const item = itemById(id);
  if (!item) return { progress: p };
  const lv = levelOf(p, item.skill);
  const before = p.skills[item.skill]?.hist ?? '';
  // Right with help says nothing about being ready for harder ones.
  const hist = ok && extra.helped ? before : (before + (ok ? '1' : '0')).slice(-WINDOW);
  const next: Progress = {
    ...p,
    items: { ...p.items, [id]: nextStat(p.items[id], ok, now, extra) },
    skills: { ...p.skills, [item.skill]: { lv, hist, at: now } },
    updatedAt: now,
  };
  if (!ok || extra.helped || !readyToLevelUp(next, item.skill)) return { progress: next };
  const up = (lv + 1) as Level;
  next.skills[item.skill] = { lv: up, hist: '', at: now };
  return { progress: next, levelUp: up };
}

/** A level chosen by hand starts counting afresh. */
export const withLevel = (p: Progress, skill: SkillId, lv: Level, now: number): Progress => ({
  ...p,
  skills: { ...p.skills, [skill]: { lv, hist: '', at: now } satisfies SkillStat },
  updatedAt: now,
});

/* ---------- choosing what to ask ---------- */

/** Topics of the mini lessons stay out of the way until he has tried them once. */
export const isOpen = (p: Progress, skill: SkillId): boolean => !SKILLS.find((s) => s.id === skill)?.mini || itemsOf(skill).some((i) => p.items[i.id]);

export const isDue = (s: ItemStat | undefined, now: number) => !!s && s.due <= now;

/** How much an item deserves the next question. */
function need(p: Progress, item: Item, now: number): number {
  const s = p.items[item.id];
  const over = item.level - levelOf(p, item.skill);
  if (s) return isDue(s, now) ? 3 + 3 * (1 - s.acc) : 0.4 + (1 - s.acc);
  if (over > 0) return over === 1 ? 0.9 : 0.6;
  return over === 0 ? 2 : 1.2;
}

/**
 * `count` items to ask, most needed first and spread over skills.
 * Without `focus`, everything up to the current level of each skill.
 */
export function chooseItems(p: Progress, now: number, count: number, { focus, avoid = [], rand = Math.random }: { focus?: Item[]; avoid?: string[]; rand?: () => number } = {}): Item[] {
  const pool = (focus ?? ITEMS.filter((i) => p.items[i.id] || (i.level <= levelOf(p, i.skill) && isOpen(p, i.skill)))).filter((i, _, all) => !avoid.includes(i.id) || all.length <= avoid.length);
  const skills = new Set(pool.map((i) => i.skill)).size;
  const usedItem = new Map<string, number>();
  const usedSkill = new Map<string, number>();
  const base = pool.map((i) => need(p, i, now) * (0.6 + 0.8 * rand()));
  const out: Item[] = [];
  while (out.length < count && pool.length) {
    let best = -1;
    let bestScore = -1;
    pool.forEach((item, k) => {
      const score =
        (base[k] / (1 + 3 * (usedItem.get(item.id) ?? 0)) / (skills > 1 ? 1 + 1.5 * (usedSkill.get(item.skill) ?? 0) : 1)) *
        (out.at(-1)?.id === item.id ? 0.01 : 1);
      if (score > bestScore) [best, bestScore] = [k, score];
    });
    const item = pool[best];
    out.push(item);
    usedItem.set(item.id, (usedItem.get(item.id) ?? 0) + 1);
    usedSkill.set(item.skill, (usedSkill.get(item.skill) ?? 0) + 1);
  }
  return out;
}

/** The next item for one exercise, at its current level. */
export function nextItem(p: Progress, skill: SkillId, now: number, avoid?: string, rand: () => number = Math.random): Item {
  const lv = levelOf(p, skill);
  const pool = itemsOf(skill).filter((i) => i.level <= lv && i.id !== avoid);
  // Weighted, not always the top one, so an exercise does not become predictable.
  const w = pool.map((i) => need(p, i, now));
  let r = rand() * w.reduce((a, b) => a + b, 0);
  return pool.find((_, k) => (r -= w[k]) < 0) ?? pool[0];
}

/* ---------- how well he knows it ---------- */

export type Verdict = 'new' | 'few' | 'weak' | 'fair' | 'good';
export const VERDICT_TXT: Record<Verdict, string> = {
  new: 'Δεν έχεις ξεκινήσει',
  few: 'Λίγες απαντήσεις ακόμα',
  weak: 'Θέλει δουλειά',
  fair: 'Καλή πορεία',
  good: 'Το ξέρεις καλά',
};
/** Below this many answers there is no verdict. */
export const MIN_ANSWERS = 5;

/** 0–1: right answers, enough of them, and not forgotten since. */
export function knowledge(s: ItemStat | undefined, now: number): number {
  if (!s) return 0;
  const late = Math.max(0, now - s.due) / DAY / (SPACING[s.box] + 3);
  return s.acc * Math.min(1, s.n / 3) * Math.max(0.6, 1 - 0.1 * late);
}

export type ItemState = 'unseen' | 'learning' | 'weak' | 'known';
export function itemState(s: ItemStat | undefined): ItemState {
  if (!s) return 'unseen';
  if (s.acc < 0.65) return 'weak';
  return s.n >= 3 && s.acc >= 0.8 ? 'known' : 'learning';
}

export interface SkillReport {
  skill: SkillId;
  name: string;
  level: Level;
  verdict: Verdict;
  /** 0–100 over everything in the skill, unseen items included. */
  score: number;
  answers: number;
  /** Recent accuracy 0–100 on what was asked. */
  accuracy: number;
  items: { item: Item; stat?: ItemStat; state: ItemState }[];
  due: number;
  lastAt: number;
}

export function skillReport(p: Progress, skill: SkillId, now: number): SkillReport {
  const items = itemsOf(skill).map((item) => ({ item, stat: p.items[item.id], state: itemState(p.items[item.id]) }));
  const seen = items.flatMap((i) => (i.stat ? [i.stat] : []));
  const answers = seen.reduce((a, s) => a + s.n, 0);
  // Weighted by answers (capped), so one lucky item does not carry the skill.
  const weight = seen.reduce((a, s) => a + Math.min(s.n, 4), 0);
  const acc = weight ? seen.reduce((a, s) => a + s.acc * Math.min(s.n, 4), 0) / weight : 0;
  const verdict: Verdict = answers === 0 ? 'new' : answers < MIN_ANSWERS ? 'few' : acc < 0.6 ? 'weak' : acc < 0.85 ? 'fair' : 'good';
  return {
    skill,
    name: SKILLS.find((s) => s.id === skill)!.name,
    level: levelOf(p, skill),
    verdict,
    score: Math.round((100 * items.reduce((a, i) => a + knowledge(i.stat, now), 0)) / items.length),
    answers,
    accuracy: Math.round(100 * acc),
    items,
    due: seen.filter((s) => isDue(s, now)).length,
    lastAt: Math.max(0, ...seen.map((s) => s.at)),
  };
}

/** Every topic he has met: all of the lessons', and the mini lessons he has opened. */
export const allReports = (p: Progress, now: number) => SKILLS.filter((s) => isOpen(p, s.id)).map((s) => skillReport(p, s.id, now));
export const dueCount = (p: Progress, now: number) => ITEMS.filter((i) => isDue(p.items[i.id], now)).length;

export interface Advice {
  skill: SkillId;
  title: string;
  why: string;
}

/** The most confused-with answer, if it happened more than once. */
export function confusedWith(s?: ItemStat): string | undefined {
  const [name, times] = Object.entries(s?.mx ?? {})[0] ?? [];
  return times && times >= 2 ? name : undefined;
}

/** Up to `max` things to practise more, each with its reason. */
export function advise(p: Progress, now: number, max = 3): Advice[] {
  const reports = allReports(p, now);
  // A brand-new record has nothing to advise on; the mixed session comes first.
  if (reports.every((r) => r.answers === 0)) return [];
  const scored = reports.flatMap((r): (Advice & { score: number })[] => {
    // One slip is not a weakness: it takes two mistakes.
    const weak = r.items.filter((i) => i.state === 'weak' && i.stat!.n - i.stat!.ok >= 2).sort((a, b) => a.stat!.acc - b.stat!.acc || b.stat!.n - a.stat!.n);
    const base = { skill: r.skill, title: r.name };
    if (weak.length) {
      const names = weak.slice(0, 2).map(({ item, stat }) => {
        const mx = confusedWith(stat);
        return mx ? `${item.label} (βάζεις ${mx})` : item.label;
      });
      return [{ ...base, why: `Σε δυσκολεύει: ${names.join(', ')}`, score: 10 + weak.reduce((a, i) => a + 1 - i.stat!.acc, 0) }];
    }
    if (r.verdict === 'weak') return [{ ...base, why: `Μόνο ${r.accuracy}% σωστά τελευταία`, score: 9 }];
    const days = r.lastAt ? Math.floor((now - r.lastAt) / DAY) : 0;
    if (r.due && days >= 7) return [{ ...base, why: `Έχεις να το κάνεις ${days} μέρες`, score: 5 + Math.min(days / 30, 1) }];
    if (r.verdict === 'new') return [{ ...base, why: 'Δεν έχεις ξεκινήσει ακόμα', score: 3 }];
    if (r.verdict === 'few') return [{ ...base, why: 'Λίγες απαντήσεις ακόμα για να ξέρω πού βρίσκεσαι', score: 2 }];
    return [];
  });
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, max)
    .map(({ skill, title, why }) => ({ skill, title, why }));
}
