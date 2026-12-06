import { describe, expect, it } from 'vitest';
import { EAR_INTERVALS, frequency, HIGH, LOW, makeQuestion, midi, playOrder, spellPair, type Direction } from '../src/lib/ear';
import { intervalBetween, parseNote, semitones } from '../src/lib/music';

const n = (s: string) => parseNote(s);
/** Deterministic pseudo-random sequence. */
function rng(seed: number) {
  return () => ((seed = (seed * 1664525 + 1013904223) % 2 ** 32) / 2 ** 32);
}

describe('pitch', () => {
  it('MIDI and frequency', () => {
    expect(midi(n('C4'))).toBe(60);
    expect(midi(n('A4'))).toBe(69);
    expect(midi(n('Cb4'))).toBe(59);
    expect(frequency(n('A4'))).toBe(440);
    expect(frequency(n('A3'))).toBeCloseTo(220);
    expect(frequency(n('C4'))).toBeCloseTo(261.63, 1);
  });
});

describe('spelling', () => {
  it('every interval from every pitch class has the right size and names', () => {
    for (const iv of EAR_INTERVALS) {
      for (let pc = 0; pc < 12; pc++) {
        const { lo, hi } = spellPair(pc, 4, iv);
        expect(semitones(hi) - semitones(lo)).toBe(iv.semis);
        expect(midi(lo) % 12).toBe(pc);
        expect(Math.abs(lo.a)).toBeLessThanOrEqual(1);
        expect(Math.abs(hi.a)).toBeLessThanOrEqual(1);
        const real = intervalBetween(lo, hi);
        expect(real.number).toBe(iv.steps + 1);
      }
    }
  });
  it('names match the music library', () => {
    const { lo, hi } = spellPair(0, 4, EAR_INTERVALS[2]);
    expect(intervalBetween(lo, hi)).toMatchObject({ number: 3, quality: 'μικρή' });
    const tt = spellPair(5, 4, EAR_INTERVALS[5]);
    expect(intervalBetween(tt.lo, tt.hi).quality).toBe('αυξημένη');
  });
});

describe('questions', () => {
  const all = EAR_INTERVALS.map((i) => i.semis);
  const dirs: Direction[] = ['up', 'down', 'harmonic'];

  it('stay in range and use only what is allowed', () => {
    const r = rng(7);
    const seen = new Set<string>();
    for (let i = 0; i < 2000; i++) {
      const q = makeQuestion([3, 4, 7], ['up', 'down'], r);
      expect([3, 4, 7]).toContain(q.iv.semis);
      expect(['up', 'down']).toContain(q.dir);
      expect(midi(q.lo)).toBeGreaterThanOrEqual(LOW);
      expect(midi(q.hi)).toBeLessThanOrEqual(HIGH);
      expect(semitones(q.hi) - semitones(q.lo)).toBe(q.iv.semis);
      seen.add(`${q.iv.semis}${q.dir}`);
    }
    expect(seen.size).toBe(6);
  });

  it('covers the whole range', () => {
    const r = rng(1);
    const lows = new Set<number>();
    for (let i = 0; i < 3000; i++) lows.add(midi(makeQuestion(all, dirs, r).lo));
    expect(Math.min(...lows)).toBe(LOW);
    expect(Math.max(...lows)).toBe(HIGH - 1);
  });

  it('does not repeat the same question twice in a row', () => {
    const r = rng(3);
    let q = makeQuestion([5, 7], ['up'], r);
    for (let i = 0; i < 200; i++) {
      const next = makeQuestion([5, 7], ['up'], r, q);
      expect(next.iv).not.toBe(q.iv);
      q = next;
    }
  });

  it('play order follows the direction', () => {
    const q = { iv: EAR_INTERVALS[6], lo: n('C4'), hi: n('G4') };
    expect(playOrder({ ...q, dir: 'up' })).toEqual([[q.lo], [q.hi]]);
    expect(playOrder({ ...q, dir: 'down' })).toEqual([[q.hi], [q.lo]]);
    expect(playOrder({ ...q, dir: 'harmonic' })).toEqual([[q.lo, q.hi]]);
  });

  it('rejects empty settings', () => {
    expect(() => makeQuestion([], ['up'])).toThrow();
    expect(() => makeQuestion([3], [])).toThrow();
  });
});
