import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { JAZZ_SKILLS } from '../src/lib/jazz-questions';
import { advise, allReports, chooseItems, isOpen, skillReport } from '../src/lib/learning';
import { formatNote, harmonicMinor, jazzBlues, melodicMinor, modeOf, parseNote, rootless, semitones, tension, tritoneSub, type Note } from '../src/lib/music';
import { nextStation, STATIONS, stationState } from '../src/lib/path';
import { emptyProgress, type Progress } from '../src/lib/progress-model';
import { itemsOf, SKILLS } from '../src/lib/questions';

const n = (s: string) => parseNote(s);
const str = (ns: Note[]) => ns.map(formatNote).join(' ');
const NOW = Date.UTC(2026, 11, 29);

describe('jazz harmony', () => {
  it('starts the modes on each degree', () => {
    expect(str(modeOf(n('C4'), 1))).toBe('D4 E4 F4 G4 A4 B4 C5 D5');
    expect(str(modeOf(n('F4'), 4))).toBe('C5 D5 E5 F5 G5 A5 Bb5 C6');
  });
  it('spells the minor scales', () => {
    expect(str(harmonicMinor(n('G4')).slice(0, 7))).toBe('G4 A4 Bb4 C5 D5 Eb5 F#5');
    expect(str(melodicMinor(n('Ab4')).slice(0, 7))).toBe('Ab4 Bb4 Cb5 Db5 Eb5 F5 G5');
  });
  it('spells tensions by letter', () => {
    expect((['♭9', '9', '♯9', '11', '♯11', '♭13', '13'] as const).map((t) => formatNote(tension(n('G3'), t)))).toEqual(['Ab4', 'A4', 'A#4', 'C5', 'C#5', 'Eb5', 'E5']);
  });
  it('builds rootless voicings that hardly move', () => {
    expect(str(rootless(n('D4'), 'm7', 'A'))).toBe('F4 A4 C5 E5');
    expect(str(rootless(n('G3'), 'dom7', 'B'))).toBe('F4 A4 B4 E5');
    expect(str(rootless(n('C4'), 'maj7', 'A'))).toBe('E4 G4 B4 D5');
    for (const form of ['A', 'B'] as const) {
      for (const type of ['m7', 'dom7', 'maj7'] as const) {
        const s = rootless(n('Eb4'), type, form).map(semitones);
        expect(s).toEqual([...s].sort((a, b) => a - b));
      }
    }
  });
  it('finds the tritone sub', () => {
    expect(['G4', 'C4', 'F4', 'D4', 'Bb4'].map((r) => formatNote(tritoneSub(n(r))).slice(0, -1))).toEqual(['Db', 'Gb', 'B', 'Ab', 'E']);
  });
  it('writes the jazz blues in F', () => {
    expect(jazzBlues(n('F4')).map((b) => b.chords.map((c) => c.symbol).join(' '))).toEqual(['F7', 'B♭7', 'F7', 'Cm7 F7', 'B♭7', 'B♭7', 'F7', 'D7', 'Gm7', 'C7', 'F7 D7', 'Gm7 C7']);
  });
});

const seen = (p: Progress, id: string): Progress => ({ ...p, items: { ...p.items, [id]: { n: 1, ok: 1, acc: 1, box: 1, at: NOW, due: NOW } } });

describe('mini lessons', () => {
  const files = readdirSync(new URL('../src/content/minis/', import.meta.url));
  it('has one file per jazz topic', () => {
    expect(files.sort()).toEqual(JAZZ_SKILLS.map((s) => `${s.mini}.md`).sort());
    for (const s of JAZZ_SKILLS) expect(readFileSync(new URL(`../src/content/minis/${s.mini}.md`, import.meta.url), 'utf8')).toContain(`skill: ${s.id}\n`);
  });
  it('stay out of the daily mix, reports and advice until tried', () => {
    const jazz = new Set<string>(JAZZ_SKILLS.map((s) => s.id));
    const p = seen(emptyProgress(), 'iv:3M');
    for (let k = 0; k < 20; k++) expect(chooseItems(p, NOW, 30).some((i) => jazz.has(i.skill))).toBe(false);
    expect(allReports(p, NOW).some((r) => jazz.has(r.skill))).toBe(false);
    expect(advise(p, NOW, 99).some((a) => jazz.has(a.skill))).toBe(false);
  });
  it('join in once tried', () => {
    const p = seen(emptyProgress(), 'mode:dor');
    expect(isOpen(p, 'mode')).toBe(true);
    expect(isOpen(p, 'ten')).toBe(false);
    expect(allReports(p, NOW).some((r) => r.skill === 'mode')).toBe(true);
  });
});

describe('the road', () => {
  it('visits every topic once', () => {
    expect(STATIONS.map((s) => s.skill).sort()).toEqual(SKILLS.map((s) => s.id).sort());
    for (const s of STATIONS) expect(Boolean(s.mini || s.lessons.length || s.extra), s.skill).toBe(true);
  });
  it('points at the first station that is not known well', () => {
    let p = emptyProgress();
    expect(nextStation(p, NOW)?.skill).toBe(STATIONS[0].skill);
    const first = STATIONS[0].skill;
    p = { ...p, skills: { [first]: { lv: 2, hist: '', at: NOW } } } as Progress;
    for (const i of itemsOf(first)) p = { ...p, items: { ...p.items, [i.id]: { n: 5, ok: 5, acc: 1, box: 4, at: NOW, due: NOW + 1e9 } } };
    expect(stationState(skillReport(p, first, NOW))).toBe('done');
    expect(nextStation(p, NOW)?.skill).toBe(STATIONS[1].skill);
  });
});
