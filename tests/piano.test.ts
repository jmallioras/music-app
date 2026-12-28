import { describe, expect, it } from 'vitest';
import { note } from '../src/lib/music';
import { chordPart, isBlack, pianoRange, renderPiano, toData } from '../src/lib/piano';
import { renderStaffFigure } from '../src/lib/staff';

const keys = (html: string) => [...html.matchAll(/class="pk (.)" data-m="(\d+)" style="left:([\d.]+)%;width:([\d.]+)%"/g)].map((m) => ({ c: m[1], m: +m[2], left: +m[3], w: +m[4] }));

describe('piano', () => {
  it('has 7 white and 5 black keys in an octave, in place', () => {
    const k = keys(renderPiano({ range: [60, 71] }));
    expect(k.filter((x) => x.c === 'w')).toHaveLength(7);
    expect(k.filter((x) => x.c === 'b').map((x) => x.m)).toEqual([61, 63, 66, 68, 70]);
    // C♯ sits across the line between C and D.
    const line = k.find((x) => x.m === 62)!.left;
    const cs = k.find((x) => x.m === 61)!;
    expect(cs.left).toBeLessThan(line);
    expect(cs.left + cs.w).toBeGreaterThan(line);
  });
  it('chooses a range that holds the notes', () => {
    for (let a = 40; a < 80; a++) {
      const [lo, hi] = pianoRange([a, a + 7]);
      expect(lo).toBeLessThanOrEqual(a);
      expect(hi).toBeGreaterThanOrEqual(a + 7);
      expect(isBlack(lo) || isBlack(hi)).toBe(false);
      expect(hi - lo).toBeGreaterThanOrEqual(11);
    }
  });
  it('is made of buttons only for answering', () => {
    expect(renderPiano({ range: [60, 71] })).not.toContain('<button');
    expect(renderPiano({ range: [60, 71], input: true }).match(/<button/g)).toHaveLength(12);
    expect(() => renderPiano({ range: [61, 71] })).toThrow();
  });
  it('plays a chord note by note, then together', () => {
    expect(toData([chordPart([note(0, 0, 4), note(2, 0, 4)])])).toEqual([{ show: [60, 64], play: [[60], [64], [60, 64]] }]);
  });
});

describe('staff figures carry their sound', () => {
  const data = (html: string) => JSON.parse(/data-play="([^"]*)"/.exec(html)![1].replaceAll('&quot;', '"'));
  it('chords as blocks, melodies as lines', () => {
    expect(data(renderStaffFigure({ chords: [{ notes: ['C4', 'Eb4:accent'] }, { bar: true }, { notes: ['F4'] }] }))).toEqual([{ show: [60, 63], play: [[60, 63]] }, { show: [65], play: [[65]] }]);
    expect(data(renderStaffFigure({ melodic: true, groups: [{ notes: ['A3', 'C4'] }] }))).toEqual([{ show: [57, 60], play: [[57], [60]] }]);
  });
  it('nothing to play without notes', () => expect(renderStaffFigure({ key: 2 })).not.toContain('data-play'));
});
