import { describe, expect, it } from 'vitest';
import { renderCycle } from '../src/lib/cycle';
import { formatNote, guideToneCycle, note, semitones } from '../src/lib/music';
import { renderGrandStaff } from '../src/lib/staff';

const cycle = guideToneCycle();
const chords = cycle.flatMap((k) => k.chords);
const s = semitones;

describe('guideToneCycle', () => {
  it('walks all 12 keys down by semitones', () => {
    expect(cycle.map((k) => formatNote(k.tonic).slice(0, -1))).toEqual(['C', 'B', 'Bb', 'A', 'Ab', 'G', 'Gb', 'F', 'E', 'Eb', 'D', 'Db']);
    expect(cycle[0].chords.map((c) => c.symbol)).toEqual(['Dm7', 'G7', 'Cmaj7']);
    expect(cycle[1].chords.map((c) => c.symbol)).toEqual(['C♯m7', 'F♯7', 'Bmaj7']);
  });

  it('starts Dm7 with Φα–Ντο and voice-leads ii–V–I', () => {
    expect(cycle[0].chords.map((c) => c.rh.map(formatNote))).toEqual([['F4', 'C5'], ['F4', 'B4'], ['E4', 'B4']]);
  });

  it('the left hand alone takes the I to the next ii', () => {
    for (let i = 0; i + 1 < cycle.length; i++) {
      const I = cycle[i].chords[2];
      const ii = cycle[i + 1].chords[0];
      expect((((s(ii.root) - s(I.root)) % 12) + 12) % 12).toBe(1);
      if (ii.swapped === undefined) expect(ii.rh.map(s)).toEqual(I.rh.map(s));
    }
  });

  it('every other move is one voice down a semitone', () => {
    for (const k of cycle) {
      for (const [a, b] of [[0, 1], [1, 2]]) {
        const d = k.chords[b].rh.map((n, v) => s(n) - s(k.chords[a].rh[v])).sort();
        expect(d).toEqual([-1, 0]);
      }
    }
  });

  it('keeps the right hand from middle C up and swaps position once, at Am7', () => {
    for (const c of chords) for (const n of c.rh) expect(s(n)).toBeGreaterThanOrEqual(s(note(0, 0, 4)));
    expect(chords.filter((c) => c.swapped !== undefined).map((c) => c.symbol)).toEqual(['Am7']);
    expect(cycle[5].chords[0].rh.map(formatNote)).toEqual(['G4', 'C5']);
  });

  it('keeps left-hand roots between F2 and E3', () => {
    for (const c of chords) {
      expect(s(c.root)).toBeGreaterThanOrEqual(s(note(3, 0, 2)));
      expect(s(c.root)).toBeLessThanOrEqual(s(note(2, 0, 3)));
    }
  });
});

describe('grand staff and widget', () => {
  it('draws both clefs and bars across both staves', () => {
    const svg = renderGrandStaff({ items: [{ label: 'Dm7', rh: ['F4', 'C5'], lh: ['D3'] }, { bar: true }, { rh: ['E4'], lh: ['C3'] }] });
    expect(svg).toContain('\u{1D11E}');
    expect(svg).toContain('\u{1D122}');
    expect(svg.match(/st-line/g)).toHaveLength(10);
    expect(svg.match(/<ellipse/g)).toHaveLength(5);
    expect(() => renderGrandStaff({ key: 9, items: [] })).toThrow();
  });

  it('renders six pages with playable chords', () => {
    const html = renderCycle({ perPage: 2 });
    expect(html.match(/class="cycle-page"/g)).toHaveLength(6);
    const seq = JSON.parse(html.match(/data-seq="([^"]+)"/)![1].replace(/&quot;/g, '"'));
    expect(seq[0]).toEqual([50, 65, 72]); // D3 · F4 C5
  });
});
