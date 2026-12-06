/**
 * Ear training: which intervals exist, how to spell and pitch them.
 * Pure (no audio, no DOM) so it can be unit-tested.
 */
import { NATURAL, note, spell, type Note } from './music';

export type Direction = 'up' | 'down' | 'harmonic';

export interface EarInterval {
  semis: number;
  /** Full Greek name, as in the lessons. */
  name: string;
  /** Short label for the answer buttons. */
  short: string;
  /** Diatonic steps for spelling (number − 1). */
  steps: number;
}

/** The 12 intervals within an octave. The tritone is spelled as 4η αυξημένη. */
export const EAR_INTERVALS: EarInterval[] = [
  { semis: 1, name: '2η μικρή', short: '2μ', steps: 1 },
  { semis: 2, name: '2η μεγάλη', short: '2Μ', steps: 1 },
  { semis: 3, name: '3η μικρή', short: '3μ', steps: 2 },
  { semis: 4, name: '3η μεγάλη', short: '3Μ', steps: 2 },
  { semis: 5, name: '4η καθαρή', short: '4Κ', steps: 3 },
  { semis: 6, name: 'τρίτονο (4η αυξ. / 5η ελατ.)', short: 'Τρίτ.', steps: 3 },
  { semis: 7, name: '5η καθαρή', short: '5Κ', steps: 4 },
  { semis: 8, name: '6η μικρή', short: '6μ', steps: 5 },
  { semis: 9, name: '6η μεγάλη', short: '6Μ', steps: 5 },
  { semis: 10, name: '7η μικρή', short: '7μ', steps: 6 },
  { semis: 11, name: '7η μεγάλη', short: '7Μ', steps: 6 },
  { semis: 12, name: '8η καθαρή', short: '8Κ', steps: 7 },
];

export const earInterval = (semis: number) => {
  const iv = EAR_INTERVALS.find((i) => i.semis === semis);
  if (!iv) throw new Error(`No interval with ${semis} semitones`);
  return iv;
};

/** MIDI number (C4 = 60). */
export const midi = (n: Note) => 12 * (n.o + 1) + NATURAL[n.l] + n.a;
/** Equal temperament, A4 = 440 Hz. */
export const frequency = (n: Note) => 440 * 2 ** ((midi(n) - 69) / 12);

/** Roots spelled the way a musician would read them, one per pitch class. */
const ROOTS: [number, number][] = [
  [0, 0], // C
  [1, -1], // D♭
  [1, 0], // D
  [2, -1], // E♭
  [2, 0], // E
  [3, 0], // F
  [3, 1], // F♯
  [4, 0], // G
  [5, -1], // A♭
  [5, 0], // A
  [6, -1], // B♭
  [6, 0], // B
];
/** Enharmonic alternatives, used if the first spelling needs 𝄪 or 𝄫. */
const ALT: Record<number, [number, number]> = { 1: [0, 1], 3: [1, 1], 6: [4, -1], 8: [4, 1], 10: [5, 1] };

/** Lowest and highest MIDI notes we play: a comfortable piano middle range. */
export const LOW = 48; // C3
export const HIGH = 79; // G5

export interface EarQuestion {
  iv: EarInterval;
  dir: Direction;
  /** Lower and upper note (the order they sound in depends on `dir`). */
  lo: Note;
  hi: Note;
}

/** The pair of notes for an interval above a pitch class in a given octave, spelled without 𝄪/𝄫 when possible. */
export function spellPair(pc: number, octave: number, iv: EarInterval): { lo: Note; hi: Note } {
  for (const [l, a] of [ROOTS[pc], ALT[pc]].filter(Boolean) as [number, number][]) {
    // C♭/B♯ style roots cross the octave line; keep the pitch class in this octave.
    const lo = note(l, a, octave);
    const hi = spell(lo, iv.steps, iv.semis);
    if (Math.abs(hi.a) <= 1) return { lo, hi };
  }
  const lo = note(...ROOTS[pc], octave);
  return { lo, hi: spell(lo, iv.steps, iv.semis) };
}

/** A random question; `rand` is injectable for tests. */
export function makeQuestion(allowed: number[], dirs: Direction[], rand: () => number = Math.random, avoid?: EarQuestion): EarQuestion {
  if (!allowed.length || !dirs.length) throw new Error('Choose at least one interval and one direction');
  for (let tries = 0; tries < 100; tries++) {
    const iv = earInterval(allowed[Math.floor(rand() * allowed.length)]);
    const dir = dirs[Math.floor(rand() * dirs.length)];
    const loMidi = LOW + Math.floor(rand() * (HIGH - iv.semis - LOW + 1));
    const pair = spellPair(loMidi % 12, Math.floor(loMidi / 12) - 1, iv);
    const q = { iv, dir, ...pair };
    if (avoid && allowed.length > 1 && avoid.iv === q.iv && avoid.dir === q.dir) continue;
    return q;
  }
  const iv = earInterval(allowed[0]);
  return { iv, dir: dirs[0], ...spellPair(0, 4, iv) };
}

/** Notes in the order they are heard. Harmonic: both at once. */
export function playOrder(q: EarQuestion): Note[][] {
  if (q.dir === 'harmonic') return [[q.lo, q.hi]];
  return q.dir === 'up' ? [[q.lo], [q.hi]] : [[q.hi], [q.lo]];
}

export const DIRECTION_LABEL: Record<Direction, string> = { up: 'ανιόν', down: 'κατιόν', harmonic: 'αρμονικό' };
