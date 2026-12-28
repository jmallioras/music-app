import { describe, expect, it } from 'vitest';
import { dayKey, emptyProgress, fromLegacy, merge, sameData, sanitize, streak, type Progress } from '../src/lib/progress-model';

const p = (over: Partial<Progress>): Progress => ({ ...emptyProgress(), ...over });
const full = { iv: 10, keys: 2, ch: 1, ear: 0 };

describe('merge', () => {
  it('takes the max per field per day', () => {
    const a = p({ days: { '2026-12-01': { iv: 7, keys: 2, ch: 0, ear: 0 } }, drill: { best: 12 }, updatedAt: 5 });
    const b = p({ days: { '2026-12-01': { iv: 3, keys: 1, ch: 1, ear: 0 }, '2026-12-02': { iv: 1, keys: 0, ch: 0, ear: 0 } }, drill: { best: 9 }, updatedAt: 8 });
    expect(merge(a, b)).toEqual({
      days: { '2026-12-01': { iv: 7, keys: 2, ch: 1, ear: 0 }, '2026-12-02': { iv: 1, keys: 0, ch: 0, ear: 0 } },
      drill: { best: 12 },
      tasks: {},
      items: {},
      skills: {},
      updatedAt: 8,
    });
  });

  it('is commutative, associative and idempotent', () => {
    const a = p({ days: { '2026-11-30': { iv: 4, keys: 0, ch: 1, ear: 0 } }, tasks: { '7': { done: [0], at: 10 } } });
    const b = p({ days: { '2026-11-30': { iv: 9, keys: 1, ch: 0, ear: 0 } }, drill: { best: 3 }, tasks: { '7': { done: [0, 2], at: 20 } } });
    const c = p({ days: { '2026-12-01': { iv: 1, keys: 1, ch: 1, ear: 0 } }, tasks: { '6': { done: [1], at: 5 } } });
    expect(merge(a, b)).toEqual(merge(b, a));
    expect(merge(merge(a, b), c)).toEqual(merge(a, merge(b, c)));
    expect(merge(a, a)).toEqual(a);
  });

  it('offline edits on two devices both survive', () => {
    const server = p({ days: { '2026-12-01': { iv: 5, keys: 0, ch: 0, ear: 0 } } });
    const phone = merge(server, p({ days: { '2026-12-01': { iv: 10, keys: 0, ch: 0, ear: 0 } } }));
    const laptop = merge(server, p({ days: { '2026-12-01': { iv: 5, keys: 2, ch: 1, ear: 0 } } }));
    expect(merge(merge(server, phone), laptop).days['2026-12-01']).toEqual(full);
  });

  it('checklists: the newer copy of each lesson wins, so unchecking sticks', () => {
    const a = p({ tasks: { '7': { done: [0, 1], at: 100 } } });
    const b = p({ tasks: { '7': { done: [0], at: 200 } } });
    expect(merge(a, b).tasks['7']).toEqual({ done: [0], at: 200 });
    expect(merge(b, a).tasks['7']).toEqual({ done: [0], at: 200 });
  });
});

describe('sanitize', () => {
  it('drops junk and keeps good data', () => {
    expect(
      sanitize({
        days: { '2026-12-01': { iv: 3.7, keys: -1, ch: 'x', ear: 0 }, nope: { iv: 1 } },
        drill: { best: 'NaN' },
        tasks: { '7': { done: [2, 0, 2, -1, 1.5], at: 9 }, x: { done: [1] } },
        updatedAt: 1,
        extra: true,
      }),
    ).toEqual({ days: { '2026-12-01': { iv: 3, keys: 0, ch: 0, ear: 0 } }, drill: { best: 0 }, tasks: { '7': { done: [0, 2], at: 9 } }, items: {}, skills: {}, updatedAt: 1 });
    expect(sanitize(null)).toEqual(emptyProgress());
    expect(sanitize('x')).toEqual(emptyProgress());
  });
});

describe('streak', () => {
  const today = new Date(2026, 11, 2, 15);
  it('counts finished days back from today', () => {
    expect(streak(p({ days: { '2026-12-02': full, '2026-12-01': full, '2026-11-30': full } }), today)).toBe(3);
  });
  it('an unfinished today does not break the streak', () => {
    expect(streak(p({ days: { '2026-12-02': { iv: 3, keys: 0, ch: 0, ear: 0 }, '2026-12-01': full, '2026-11-30': full } }), today)).toBe(2);
  });
  it('a gap ends it', () => {
    expect(streak(p({ days: { '2026-12-02': full, '2026-11-30': full } }), today)).toBe(1);
    expect(streak(p({}), today)).toBe(0);
  });
  it('crosses month and year boundaries', () => {
    expect(streak(p({ days: { '2027-01-01': full, '2026-12-31': full } }), new Date(2027, 0, 1))).toBe(2);
  });
});

describe('helpers', () => {
  it('dayKey uses local dates', () => expect(dayKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05'));
  it('imports the legacy storage', () => {
    expect(fromLegacy(JSON.stringify({ '2026-11-20': { iv: 12, keys: 2, ch: 1, ear: 0 } }), '17')).toEqual(
      p({ days: { '2026-11-20': { iv: 12, keys: 2, ch: 1, ear: 0 } }, drill: { best: 17 } }),
    );
    expect(fromLegacy(null, null)).toEqual(emptyProgress());
    expect(fromLegacy('{bad', 'x')).toEqual(emptyProgress());
  });
  it('sameData ignores updatedAt and key order', () => {
    const a = p({ days: { '2026-12-01': full, '2026-12-02': full }, updatedAt: 1 });
    const b = p({ days: { '2026-12-02': full, '2026-12-01': full }, updatedAt: 2 });
    expect(sameData(a, b)).toBe(true);
  });
});

describe('ear goal', () => {
  it('is merged and sanitised like the others', () => {
    const a = p({ days: { '2026-12-06': { iv: 0, keys: 0, ch: 0, ear: 4 } } });
    const b = p({ days: { '2026-12-06': { iv: 1, keys: 0, ch: 0, ear: 9 } } });
    expect(merge(a, b).days['2026-12-06']).toEqual({ iv: 1, keys: 0, ch: 0, ear: 9 });
    expect(sanitize({ days: { '2026-12-06': { ear: 3 } } }).days['2026-12-06'].ear).toBe(3);
  });
  it('old data without it reads as 0', () => {
    expect(sanitize({ days: { '2026-11-01': { iv: 1, keys: 2, ch: 3 } } }).days['2026-11-01']).toEqual({ iv: 1, keys: 2, ch: 3, ear: 0 });
  });
  it('is not required for the streak', () => {
    expect(streak(p({ days: { '2026-12-06': { iv: 10, keys: 2, ch: 1, ear: 0 } } }), new Date(2026, 11, 6))).toBe(1);
  });
});
