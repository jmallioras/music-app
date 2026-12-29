import { describe, expect, it } from 'vitest';
import { advise, applyAnswer, chooseItems, dueCount, knowledge, isOpen, levelOf, nextItem, nextStat, skillReport, withLevel } from '../src/lib/learning';
import { dayComplete, emptyProgress, merge, sameData, sanitize, type Progress } from '../src/lib/progress-model';
import { itemById, ITEMS, itemsMatching, itemsOf } from '../src/lib/questions';

const DAY = 86_400_000;
const T0 = new Date(2026, 11, 28, 20, 0).getTime();
const seeded = (seed: number) => () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const run = (p: Progress, answers: [string, boolean][], now = T0) => answers.reduce((q, [id, ok], i) => applyAnswer(q, id, ok, now + i).progress, p);

describe('spacing', () => {
  it('comes back tomorrow, then after 3 days, and at once after a mistake', () => {
    let s = nextStat(undefined, true, T0);
    expect(s.due).toBe(new Date(2026, 11, 29, 4, 0).getTime());
    // A second answer the same evening does not push it further away.
    expect(nextStat(s, true, T0 + 60_000).due).toBe(s.due);
    s = nextStat(s, true, s.due + 1);
    expect(s.due).toBe(new Date(2027, 0, 1, 4, 0).getTime());
    s = nextStat(s, false, T0 + 5 * DAY, { mixup: '4η αυξημένη' });
    expect(s.due).toBe(T0 + 5 * DAY);
    expect(s.mx).toEqual({ '4η αυξημένη': 1 });
    expect(s).toMatchObject({ n: 3, ok: 2, box: 1 });
  });
});

describe('help', () => {
  it('right with help is neither known nor wrong', () => {
    const s = nextStat(undefined, true, T0, { helped: true });
    expect(s).toMatchObject({ n: 1, ok: 1, acc: 0.5, box: 0 });
    expect(s.due).toBe(new Date(2026, 11, 29, 4, 0).getTime());
    const p = applyAnswer(emptyProgress(), 'iv:3m', true, T0, { helped: true }).progress;
    expect(p.skills.iv.hist).toBe('');
    expect(applyAnswer(p, 'iv:3m', false, T0, { helped: true }).progress.skills.iv.hist).toBe('0');
  });
});

describe('levels', () => {
  it('moves up after five in a row over different items', () => {
    let p = emptyProgress();
    let up: number | undefined;
    for (const id of ['iv:3m', 'iv:3M', 'iv:5P', 'iv:8P', 'iv:3m']) ({ progress: p, levelUp: up } = applyAnswer(p, id, true, T0));
    expect(up).toBe(2);
    expect(levelOf(p, 'iv')).toBe(2);
    expect(p.skills.iv.hist).toBe('');
  });
  it('moves up with 8 of 10, not with 7', () => {
    const ids = ['iv:3m', 'iv:3M', 'iv:5P', 'iv:8P'];
    const answers = (s: string) => [...s].map((c, i): [string, boolean] => [ids[i % 4], c === '1']);
    expect(levelOf(run(emptyProgress(), answers('1101111011')), 'iv')).toBe(2);
    expect(levelOf(run(emptyProgress(), answers('1101110011')), 'iv')).toBe(1);
  });
  it('does not move up on one item alone, nor past the last level', () => {
    expect(levelOf(run(emptyProgress(), Array(10).fill(['iv:5P', true])), 'iv')).toBe(1);
    const top = withLevel(emptyProgress(), 'iv', 3, T0);
    expect(levelOf(run(top, itemsOf('iv').map((i) => [i.id, true])), 'iv')).toBe(3);
  });
});

describe('choosing questions', () => {
  it('starts easy and mixes the skills', () => {
    const items = chooseItems(emptyProgress(), T0, 10, { rand: seeded(3) });
    expect(items).toHaveLength(10);
    expect(items.every((i) => i.level === 1)).toBe(true);
    expect(new Set(items.map((i) => i.skill)).size).toBeGreaterThanOrEqual(7);
  });
  it('brings back what he got wrong', () => {
    const p = run(emptyProgress(), [['keys:-2', false], ['ear:7', true]]);
    for (let s = 1; s < 30; s++) expect(chooseItems(p, T0 + 60_000, 10, { rand: seeded(s) }).map((i) => i.id)).toContain('keys:-2');
  });
  it('never repeats an item back to back when there is a choice', () => {
    const focus = itemsMatching(['rh']);
    const ids = chooseItems(emptyProgress(), T0, 10, { focus, rand: seeded(5) }).map((i) => i.id);
    ids.slice(1).forEach((id, i) => expect(id).not.toBe(ids[i]));
    expect(new Set(ids).size).toBe(6);
  });
  it('skips what it is told to avoid', () => {
    expect(chooseItems(emptyProgress(), T0, 20, { avoid: itemsOf('ear').map((i) => i.id) }).some((i) => i.skill === 'ear')).toBe(false);
  });
  it('an exercise stays within its level', () => {
    for (let s = 1; s < 50; s++) {
      const i = nextItem(emptyProgress(), 'iv', T0, 'iv:5P', seeded(s));
      expect(i.level).toBe(1);
      expect(i.id).not.toBe('iv:5P');
    }
  });
});

describe('how well he knows it', () => {
  it('gives no verdict on little evidence', () => {
    expect(skillReport(emptyProgress(), 'iv', T0).verdict).toBe('new');
    expect(skillReport(run(emptyProgress(), [['iv:3m', true]]), 'iv', T0).verdict).toBe('few');
  });
  it('tells weak from good', () => {
    const all = (ok: boolean): [string, boolean][] => ['fn:I', 'fn:IV', 'fn:V', 'fn:I', 'fn:IV', 'fn:V'].map((id) => [id, ok]);
    expect(skillReport(run(emptyProgress(), all(true)), 'fn', T0).verdict).toBe('good');
    expect(skillReport(run(emptyProgress(), all(false)), 'fn', T0).verdict).toBe('weak');
  });
  it('fades when it is long overdue, but not to zero', () => {
    const s = nextStat(nextStat(nextStat(undefined, true, T0), true, T0), true, T0);
    expect(knowledge(s, T0)).toBe(1);
    expect(knowledge(s, T0 + 20 * DAY)).toBeLessThan(0.8);
    expect(knowledge(s, T0 + 900 * DAY)).toBeCloseTo(0.6);
  });
  it('advises the weak spot first, with what it is confused with', () => {
    let p = run(emptyProgress(), [['ear:7', true]]);
    for (let i = 0; i < 3; i++) p = applyAnswer(p, 'iv:5d', false, T0 + i, { mixup: '4η αυξημένη' }).progress;
    const [first] = advise(p, T0 + DAY);
    expect(first.skill).toBe('iv');
    expect(first.why).toContain('5η ελαττωμένη (βάζεις 4η αυξημένη)');
    expect(dueCount(p, T0 + 10)).toBe(1);
    expect(advise(emptyProgress(), T0)).toEqual([]);
  });
  it('a learner who is always right reaches level 3 and high scores within weeks', () => {
    let p = emptyProgress();
    const rand = seeded(11);
    for (let d = 0; d < 60; d++) for (const i of chooseItems(p, T0 + d * DAY, 10, { rand })) p = applyAnswer(p, i.id, true, T0 + d * DAY).progress;
    const levels = ['iv', 'keys', 'gt', 'ear'].map((s) => levelOf(p, s as 'iv'));
    expect(levels).toEqual([3, 3, 3, 3]);
    expect(Object.keys(p.items).length).toBeGreaterThan(ITEMS.filter((i) => isOpen(p, i.skill)).length * 0.9);
  });
});

describe('sync of what is known', () => {
  const a = run(emptyProgress(), [['iv:3m', true], ['keys:-5', false]]);
  const b = run(emptyProgress(), [['iv:3m', false], ['ear:7', true]], T0 + 1000);
  it('survives a round trip', () => {
    expect(sameData(sanitize(JSON.parse(JSON.stringify(a))), a)).toBe(true);
    for (const i of ITEMS) expect(Object.keys(sanitize(run(emptyProgress(), [[i.id, true]])).items), i.id).toEqual([i.id]);
  });
  it('merges in any order, newest answer first', () => {
    expect(sameData(merge(a, b), merge(b, a))).toBe(true);
    expect(merge(merge(a, b), b)).toEqual(merge(a, b));
    expect(merge(a, b).items['iv:3m'].ok).toBe(0);
    expect(Object.keys(merge(a, b).items).sort()).toEqual(['ear:7', 'iv:3m', 'keys:-5']);
  });
  it('keeps the newer checklist with real timestamps', () => {
    const tasks = (done: number[], at: number) => sanitize({ ...emptyProgress(), tasks: { '7': { done, at } } });
    expect(merge(tasks([0, 1], T0), tasks([0], T0 + 5000)).tasks['7'].done).toEqual([0]);
  });
  it('a finished session completes the day', () => {
    expect(dayComplete({ iv: 0, keys: 0, ch: 0, ear: 0, ses: 1 })).toBe(true);
    expect(sanitize({ days: { '2026-12-28': { iv: 1, ses: 2 } } }).days['2026-12-28'].ses).toBe(2);
  });
  it('drops unknown shapes', () => {
    const p = sanitize({ items: { 'iv:3m': { n: 0 }, '<b>': { n: 3 }, 'iv:5P': { n: 2, ok: 9, acc: 7, box: 99, at: T0, due: T0 } }, skills: { iv: { lv: 9, hist: '1x0' }, BAD: {} } });
    expect(p.items).toEqual({ 'iv:5P': { n: 2, ok: 2, acc: 1, box: 6, at: T0, due: T0 } });
    expect(p.skills).toEqual({ iv: { lv: 1, hist: '10', at: 0 } });
  });
  it('knows every item it stores', () => expect(itemById('iv:3m')?.label).toBe('3η μικρή'));
});
