/** What the question generators share: the shapes, and small helpers. */
import { greekName, MAJOR_KEYS, semitones, type MajorKey, type Note } from './music';
import type { PianoPart } from './piano';
import type { Level } from './progress-model';
import type { StaffSpec } from './staff';

export type SkillId = 'iv' | 'note' | 'keys' | 'ch' | 'deg' | 'fn' | 'gt' | 'sc' | 'rh' | 'ear' | JazzSkillId;
/** Topics of the jazz path that the lessons have not reached (src/content/minis). */
export type JazzSkillId = 'mode' | 'ten' | 'voic' | 'min' | 'sec' | 'form' | 'tri' | 'alt';

export interface Item {
  id: string;
  skill: SkillId;
  /** The level at which it first appears. */
  level: Level;
  /** Name in the progress page. */
  label: string;
}

export interface Option {
  v: string;
  /** Plain text shown on the button. */
  t: string;
}

export interface Question {
  item: Item;
  prompt: string;
  sub?: string;
  staff?: StaffSpec;
  /** Four beats, three triplet slots each: ● attack, ─ held, · silent. */
  rhythm?: string[];
  /** Groups of frequencies to play, for listening questions. */
  sound?: number[][];
  harmonic?: boolean;
  options: Option[];
  answer: string;
  explain: string;
  /** How to think about it, without the answer. */
  hint: string;
  /** A sound that helps, for listening questions. */
  hintSound?: number[][];
  /** The way to the answer, shown after a mistake; falls back to `explain`. */
  steps?: string[];
  /** What to see and hear on the piano afterwards. */
  piano?: PianoPart[];
  /** Answered on the keyboard instead of by options: pitch classes to press. */
  press?: { pcs: number[]; from: Note; fixed?: Note };
  /** Shown with the explanation. */
  after?: StaffSpec;
  /** True when a wrong option names another concept, worth remembering as a mix-up. */
  concept?: boolean;
}

export type Rand = () => number;

/* ---------- small helpers ---------- */

export const pick = <T,>(a: readonly T[], rand: Rand): T => a[Math.floor(rand() * a.length)];
export function shuffle<T>(a: readonly T[], rand: Rand): T[] {
  const out = [...a];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
/** The answer plus up to three different wrong options. */
export function withWrong(answer: string, wrong: string[], rand: Rand, n = 3): string[] {
  const rest = [...new Set(wrong)].filter((w) => w !== answer);
  return shuffle([answer, ...rest.slice(0, n)], rand);
}
export const plain = (texts: string[]): Option[] => texts.map((t) => ({ v: t, t }));
export const minorName = (n: Note) => `${greekName(n)} ελάσσονα`;
export const majorName = (n: Note) => `${greekName(n)} μείζονα`;
export const names = (ns: Note[]) => ns.map(greekName).join(' ');
export const pc = (n: Note) => ((semitones(n) % 12) + 12) % 12;
/** How often a question that can be played on the piano is. */
export const PRESS_SHARE = 0.35;
export const awkward = (n: Note) => (n.a === 1 && (n.l === 2 || n.l === 6)) || (n.a === -1 && (n.l === 0 || n.l === 3));

/* ---------- keys for degree-type questions ---------- */

const MAX_FIFTHS: Record<Level, number> = { 1: 1, 2: 3, 3: 6 };
export const keyFor = (lv: Level, rand: Rand): MajorKey => pick(MAJOR_KEYS.filter((k) => Math.abs(k.fifths) <= MAX_FIFTHS[lv]), rand);
