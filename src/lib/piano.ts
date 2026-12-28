/**
 * A piano keyboard as an HTML string: the same markup at build time (lessons)
 * and in the browser (exercises). Keys carry data-m (MIDI, C4 = 60).
 */
import { midi } from './ear';
import { greekName, type Note } from './music';

/** Something to see and hear: the lit keys, and what sounds, group after group. */
export interface PianoPart {
  show: Note[];
  play: Note[][];
}
/** Same, reduced to numbers and labels, for data attributes. */
export interface PianoData {
  show: number[];
  play: number[][];
}

/** One chord: note by note, then together. */
export const chordPart = (notes: Note[]): PianoPart => ({ show: notes, play: [...notes.map((n) => [n]), notes] });
/** Chords one after the other. */
export const chordParts = (chords: Note[][]): PianoPart[] => chords.map((c) => ({ show: c, play: [c] }));
/** A scale or melody. */
export const linePart = (notes: Note[]): PianoPart => ({ show: notes, play: notes.map((n) => [n]) });

const BLACK = new Set([1, 3, 6, 8, 10]);
export const isBlack = (m: number) => BLACK.has(((m % 12) + 12) % 12);

/** The smallest keyboard that holds `ms`: starts on C or F, ends on E or B, at least an octave. */
export function pianoRange(ms: number[]): [number, number] {
  let lo = Math.min(...ms);
  let hi = Math.max(...ms);
  while (lo % 12 !== 0 && lo % 12 !== 5) lo--;
  while ((hi % 12 !== 4 && hi % 12 !== 11) || hi - lo < 11) hi++;
  return [lo, hi];
}

export interface PianoOptions {
  range: [number, number];
  /** Names on keys, by MIDI number. */
  names?: Record<number, string>;
  /** Real buttons, for answering. */
  input?: boolean;
}

export const PLAIN_NAMES = ['Ντο', 'Ντο♯/Ρε♭', 'Ρε', 'Ρε♯/Μι♭', 'Μι', 'Φα', 'Φα♯/Σολ♭', 'Σολ', 'Σολ♯/Λα♭', 'Λα', 'Λα♯/Σι♭', 'Σι'];

export function renderPiano({ range: [from, to], names = {}, input = false }: PianoOptions): string {
  if (isBlack(from) || isBlack(to) || to <= from) throw new Error(`A keyboard starts and ends on white keys, got ${from}–${to}`);
  const keys = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const w = 100 / keys.filter((m) => !isBlack(m)).length;
  let whites = 0;
  const html = keys
    .map((m) => {
      const black = isBlack(m);
      const left = black ? whites * w - w * 0.31 : whites++ * w;
      const attrs = `class="pk ${black ? 'b' : 'w'}" data-m="${m}" style="left:${left.toFixed(3)}%;width:${(black ? w * 0.62 : w).toFixed(3)}%"`;
      const label = names[m] ? `<span>${names[m]}</span>` : '';
      return input ? `<button type="button" ${attrs} aria-pressed="false" aria-label="${PLAIN_NAMES[m % 12]}">${label}</button>` : `<i ${attrs}>${label}</i>`;
    })
    .join('');
  return `<div class="piano${input ? ' tap' : ''}"${input ? ' role="group" aria-label="Πιάνο"' : ' aria-hidden="true"'}>${html}</div>`;
}

/** Names of every note in the parts, by key. */
export function keyNames(parts: PianoPart[]): Record<number, string> {
  return Object.fromEntries(parts.flatMap((p) => [...p.show, ...p.play.flat()]).map((n) => [midi(n), greekName(n)]));
}
export const partsRange = (parts: PianoPart[]) => pianoRange(parts.flatMap((p) => [...p.show, ...p.play.flat()]).map(midi));
export const toData = (parts: PianoPart[]): PianoData[] => parts.map((p) => ({ show: p.show.map(midi), play: p.play.map((g) => g.map(midi)) }));
