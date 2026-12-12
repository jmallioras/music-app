import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { noteStep, parseStaffNote, renderStaff, renderStaffFigure, shownAccidental, type StaffSpec } from '../src/lib/staff';

const SHARP = '♯';
const FLAT = '♭';
const NATURAL = '♮';
const DFLAT = '\u{1D12B}';

/** All <text> glyph elements as {x, y, text, cls}. */
function texts(svg: string) {
  return [...svg.matchAll(/<text class="([^"]+)" x="([^"]+)" y="([^"]+)"[^>]*>([^<]*)<\/text>/g)].map((m) => ({
    cls: m[1],
    x: +m[2],
    y: +m[3],
    text: m[4],
  }));
}
const notes = (svg: string) =>
  [...svg.matchAll(/<ellipse class="([^"]+)" cx="([^"]+)" cy="([^"]+)"/g)].map((m) => ({ cls: m[1], x: +m[2], y: +m[3] }));
const lines = (svg: string, cls: string): { x1: number; x2: number; y1: number; y2: number }[] =>
  [...svg.matchAll(new RegExp(`<line class="${cls}" x1="([^"]+)" x2="([^"]+)" y1="([^"]+)" y2="([^"]+)"`, 'g'))].map((m) => ({
    x1: +m[1],
    x2: +m[2],
    y1: Math.round(+m[3] * 100) / 100,
    y2: +m[4],
  }));
/** y of the bottom staff line. */
const bottom = (svg: string) => Math.max(...lines(svg, 'st-line').map((l) => l.y1));

describe('positions', () => {
  it('step = octave·7 + letter − 30 on the treble staff', () => {
    expect(noteStep(parseStaffNote('E4'))).toBe(0);
    expect(noteStep(parseStaffNote('F5'))).toBe(8);
    expect(noteStep(parseStaffNote('C4'))).toBe(-2);
    expect(noteStep(parseStaffNote('A5'))).toBe(10);
    expect(noteStep(parseStaffNote('Bb4'))).toBe(4);
  });
  it('bass staff: bottom line G2, top line A3', () => {
    expect(noteStep(parseStaffNote('G2'), 'bass')).toBe(0);
    expect(noteStep(parseStaffNote('A3'), 'bass')).toBe(8);
    expect(noteStep(parseStaffNote('C4'), 'bass')).toBe(10);
  });
  it('notes land at y = base − step·5', () => {
    const svg = renderStaff({ melodic: true, groups: [{ notes: ['E4', 'G4', 'B4', 'D5', 'F5'] }] });
    const b = bottom(svg);
    expect(notes(svg).map((n) => n.y)).toEqual([b, b - 10, b - 20, b - 30, b - 40]);
    expect(lines(svg, 'st-line')).toHaveLength(5);
  });
});

describe('ledger lines', () => {
  it('on even steps ≤ −2 and ≥ 10 only', () => {
    const b = (s: string) => bottom(s);
    const R = (v: number) => Math.round(v * 100) / 100;
    const c4 = renderStaff({ chords: [{ notes: ['C4'] }] });
    expect(lines(c4, 'st-ledger').map((l) => l.y1)).toEqual([b(c4) + 10]);
    const a3 = renderStaff({ chords: [{ notes: ['A3'] }] });
    expect(lines(a3, 'st-ledger').map((l) => l.y1)).toEqual([b(a3) + 10, b(a3) + 20]);
    const c6 = renderStaff({ chords: [{ notes: ['C6'] }] });
    expect(lines(c6, 'st-ledger').map((l) => l.y1)).toEqual([R(b(c6) - 50), R(b(c6) - 60)]);
    for (const s of ['D4', 'E4', 'F5', 'G5']) expect(lines(renderStaff({ chords: [{ notes: [s] }] }), 'st-ledger')).toEqual([]);
  });
});

describe('glyph offsets (1em = staff height = 40)', () => {
  it('treble clef baseline on the bottom line', () => {
    const svg = renderStaff({});
    const clef = texts(svg).find((t) => t.text === '\u{1D11E}')!;
    expect(clef.y).toBe(bottom(svg));
  });
  it('bass clef baseline on the bottom line', () => {
    const svg = renderStaff({ clef: 'bass' });
    expect(texts(svg).find((t) => t.text === '\u{1D122}')!.y).toBe(bottom(svg));
  });
  it('♯ +0.13em, ♭ +0.10em, ♮ +0.13em, 𝄫 +0.10em', () => {
    const svg = renderStaff({ melodic: true, groups: [{ notes: ['F#4', 'Bb4', 'En4', 'Bbb4'] }] });
    const ys = notes(svg).map((n) => n.y);
    const acc = texts(svg).filter((t) => t.cls.startsWith('st-glyph') && t.text !== '\u{1D11E}');
    expect(acc.map((a) => a.text)).toEqual([SHARP, FLAT, NATURAL, DFLAT]);
    expect(acc[0].y - ys[0]).toBeCloseTo(5.2);
    expect(acc[1].y - ys[1]).toBeCloseTo(4);
    expect(acc[2].y - ys[2]).toBeCloseTo(5.2);
    expect(acc[3].y - ys[3]).toBeCloseTo(4);
    // Accidentals sit left of their notes.
    notes(svg).forEach((n, i) => expect(acc[i].x).toBeLessThan(n.x));
  });
});

describe('key signatures', () => {
  const sigYs = (spec: StaffSpec) => {
    const svg = renderStaff(spec);
    const b = bottom(svg);
    return texts(svg)
      .filter((t) => t.text === SHARP || t.text === FLAT)
      .map((t) => Math.round((b - t.y + (t.text === SHARP ? 5.2 : 4)) / 5));
  };
  it('sharps: Φα5 8, Ντο5 5, Σολ5 9, Ρε5 6, Λα4 3, Μι5 7, Σι4 4', () => {
    expect(sigYs({ key: 7 })).toEqual([8, 5, 9, 6, 3, 7, 4]);
  });
  it('flats: Σι4 4, Μι5 7, Λα4 3, Ρε5 6, Σολ4 2, Ντο5 5, Φα4 1', () => {
    expect(sigYs({ key: -7 })).toEqual([4, 7, 3, 6, 2, 5, 1]);
  });
  it('bass clef signatures sit two steps lower', () => {
    expect(sigYs({ key: 3, clef: 'bass' })).toEqual([6, 3, 7]);
    expect(sigYs({ key: -2, clef: 'bass' })).toEqual([2, 5]);
  });
  it('scale notes under a signature get no accidentals of their own', () => {
    const svg = renderStaff({ key: -3, melodic: true, groups: [{ notes: ['Eb4', 'F4', 'G4', 'Ab4', 'Bb4', 'C5', 'D5', 'Eb5'] }] });
    expect(texts(svg).filter((t) => t.text === FLAT)).toHaveLength(3); // the signature only
  });
  it('notes against the signature are marked', () => {
    expect(shownAccidental(parseStaffNote('B4'), -1)).toBe(0);
    expect(shownAccidental(parseStaffNote('Bb4'), -1)).toBeNull();
    expect(shownAccidental(parseStaffNote('F4'), 1)).toBe(0);
    expect(shownAccidental(parseStaffNote('C#4'), 1)).toBe(1);
    expect(shownAccidental(parseStaffNote('En4'), 0)).toBe(0);
    expect(shownAccidental(parseStaffNote('E4'), 0)).toBeNull();
  });
  it('keyLabels go under each accidental', () => {
    const svg = renderStaff({ key: -2, keyLabels: ['1. Σι', '2. Μι'] });
    const labels = texts(svg).filter((t) => t.cls === 'st-label');
    expect(labels.map((l) => l.text)).toEqual(['1. Σι', '2. Μι']);
    const flats = texts(svg).filter((t) => t.text === FLAT);
    labels.forEach((l, i) => expect(Math.abs(l.x - flats[i].x - 5)).toBeLessThan(1));
  });
  it('rejects a wrong number of keyLabels', () => {
    expect(() => renderStaff({ key: -2, keyLabels: ['1. Σι'] })).toThrow(/keyLabels/);
  });
});

describe('chords', () => {
  it('stacks notes in one column', () => {
    const svg = renderStaff({ chords: [{ label: 'Cmaj7', notes: ['C4', 'E4', 'G4', 'B4'] }] });
    const ns = notes(svg);
    expect(new Set(ns.map((n) => n.x)).size).toBe(1);
    expect(ns).toHaveLength(4);
  });
  it('seconds move the upper note right', () => {
    const ns = notes(renderStaff({ chords: [{ notes: ['C4', 'D4', 'G4'] }] }));
    expect(ns[1].x - ns[0].x).toBe(12);
    expect(ns[2].x).toBe(ns[0].x);
  });
  it('close accidentals are staggered, far ones share a column', () => {
    const close = texts(renderStaff({ chords: [{ notes: ['C#4', 'E#4', 'G#4'] }] })).filter((t) => t.text === SHARP);
    expect(new Set(close.map((t) => t.x)).size).toBeGreaterThan(1);
    const far = texts(renderStaff({ chords: [{ notes: ['Eb4', 'Eb5'] }] })).filter((t) => t.text === FLAT);
    expect(far[0].x).toBe(far[1].x);
  });
  it('colours become classes', () => {
    const svg = renderStaff({ chords: [{ notes: ['G4', 'B4:accent', 'D5', 'F5:warn'], tag: { text: 'δεσπόζουσα', color: 'crit' } }] });
    expect(notes(svg).map((n) => n.cls)).toEqual(['st-note', 'st-note st-accent', 'st-note', 'st-note st-warn']);
    expect(svg).toContain('class="st-tag st-crit"');
    expect(svg).toContain('>δεσπόζουσα</text>');
  });
  it('labels split at " · " into lines', () => {
    const labels = texts(renderStaff({ chords: [{ label: 'V · G7', notes: ['G4'] }] })).filter((t) => t.cls === 'st-label');
    expect(labels.map((l) => l.text)).toEqual(['V', 'G7']);
    expect(labels[1].y).toBeGreaterThan(labels[0].y);
  });
  it('bars draw a line across the staff', () => {
    const svg = renderStaff({ chords: [{ notes: ['C4'] }, { bar: true }, { notes: ['D4'] }] });
    const [bar] = lines(svg, 'st-bar');
    expect(bar.y2 - bar.y1).toBe(40);
  });
});

describe('validation and escaping', () => {
  it('rejects bad input', () => {
    expect(() => renderStaff({ chords: [{ notes: ['H4'] }] })).toThrow();
    expect(() => renderStaff({ chords: [{ notes: ['C4:blue'] }] })).toThrow(/colour/);
    expect(() => renderStaff({ key: 8 })).toThrow();
    expect(() => renderStaff({ clef: 'alto' as never })).toThrow();
    expect(() => renderStaff({ chords: [], groups: [] })).toThrow();
    expect(() => renderStaff({ chords: [{ notes: [] }] })).toThrow();
  });
  it('escapes text', () => {
    const html = renderStaffFigure({ title: 'a < b & "c"', chords: [{ label: '<x>', notes: ['C4'] }] });
    expect(html).not.toContain('<x>');
    expect(html).toContain('a &lt; b &amp; &quot;c&quot;');
  });
  it('figure has title and subtitle as HTML', () => {
    const html = renderStaffFigure({ title: 'Τίτλος', subtitle: 'Υπόμνημα' });
    expect(html).toMatch(/^<figure class="staff"><figcaption><strong>Τίτλος<\/strong><span>Υπόμνημα<\/span><\/figcaption>/);
  });
  it('everything stays inside the viewBox', () => {
    const svg = renderStaff({ key: 7, chords: [{ label: 'x', notes: ['A3', 'C6'] }] });
    const [, w, h] = /viewBox="0 0 (\d+) (\d+)"/.exec(svg)!.map(Number);
    for (const n of notes(svg)) {
      expect(n.y).toBeGreaterThan(0);
      expect(n.y).toBeLessThan(h);
      expect(n.x).toBeLessThan(w);
    }
  });
});

describe('the ```staff blocks in the lessons', () => {
  const dir = fileURLToPath(new URL('../src/content/lessons', import.meta.url));
  const blocks = readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .flatMap((f) =>
      [...readFileSync(join(dir, f), 'utf8').matchAll(/```staff\n([\s\S]*?)\n```/g)].map((m, i) => [`${f} #${i + 1}`, m[1]] as const),
    );
  it('there are some', () => expect(blocks.length).toBeGreaterThanOrEqual(5));
  it.each(blocks)('%s renders', (_, json) => {
    const svg = renderStaffFigure(JSON.parse(json));
    expect(svg).toContain('<svg');
  });
});
