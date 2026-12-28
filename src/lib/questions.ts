/**
 * The question bank: every piece of knowledge the app can test ("item"), grouped
 * in skills with three levels, and a generator that turns an item into a fresh
 * multiple-choice question. Pure: music data from music.ts, no DOM, no storage.
 */
import { EAR_INTERVALS, frequency, makeQuestion, playOrder, type Direction, type EarQuestion } from './ear';
import {
  blueNote,
  buildChord,
  CHORD_TYPES,
  chordType,
  diatonicSevenths,
  FLAT_ORDER,
  formatNote,
  GREEK,
  greekName,
  guideToneCycle,
  harmonicFunction,
  INTERVAL_REF,
  latinName,
  MAJOR_KEYS,
  majorScale,
  minorLeadingTone,
  naturalMinor,
  note,
  relativeMinor,
  ROMAN,
  semitones,
  SHARP_ORDER,
  spell,
  type IntervalQuality,
  type MajorKey,
  type Note,
} from './music';
import { chordPart, chordParts, linePart, type PianoPart } from './piano';
import type { Level } from './progress-model';
import type { Clef, StaffSpec } from './staff';

export type SkillId = 'iv' | 'note' | 'keys' | 'ch' | 'deg' | 'fn' | 'gt' | 'sc' | 'rh' | 'ear';

export interface Skill {
  id: SkillId;
  name: string;
  /** What each level covers. */
  levels: [string, string, string];
}

export const LEVEL_NAME: Record<Level, string> = { 1: 'Εύκολο', 2: 'Μέτριο', 3: 'Δύσκολο' };

export const SKILLS: Skill[] = [
  { id: 'iv', name: 'Διαστήματα', levels: ['3ες, 5ες και 8ες χωρίς αλλοιώσεις', 'Όλα τα μικρά, μεγάλα και καθαρά, με ♯ και ♭', 'Και ελαττωμένα, αυξημένα'] },
  { id: 'keys', name: 'Οπλισμοί', levels: ['Ως 2 αλλοιώσεις', 'Ως 4 αλλοιώσεις', 'Ως 7 αλλοιώσεις'] },
  { id: 'ch', name: 'Συγχορδίες', levels: ['Μείζονες και ελάσσονες', 'Και dim, aug, maj7, 7, m7', 'Και ø7, dim7, mMaj7'] },
  { id: 'deg', name: 'Διατονικές 7ες', levels: ['I, ii, V σε εύκολες τονικότητες', 'Και IV, vi, ως 3 αλλοιώσεις', 'Όλες οι βαθμίδες, ως 6 αλλοιώσεις'] },
  { id: 'fn', name: 'Λειτουργίες', levels: ['I, IV, V', 'Και ii, vi, ως 3 αλλοιώσεις', 'Όλες οι βαθμίδες, ως 6 αλλοιώσεις'] },
  { id: 'gt', name: 'ii–V–I και guide tones', levels: ['ii–V–I και guide tones σε εύκολες τονικότητες', 'Και ποια φωνή μένει ή κατεβαίνει', 'Και ο κύκλος, ελάσσονα, προσαγωγέας'] },
  { id: 'sc', name: 'Κλίμακες και blues', levels: ['Σχετική ελάσσονα και μείζονα', 'Και πεντατονικές, blue note, avoid note', 'Και μείζονα blues, ως 6 αλλοιώσεις'] },
  { id: 'rh', name: 'Swing και ρυθμός', levels: ['Τέταρτα, swing όγδοα, τρίηχα', 'Και αντιχρονισμός, συγκοπή', 'Και πού λείπει το χτύπημα'] },
  { id: 'note', name: 'Ανάγνωση φθόγγων', levels: ['Μέσα στο πεντάγραμμο, κλειδί Σολ και Φα', 'Και με 1 βοηθητική γραμμή', 'Και με 2 βοηθητικές γραμμές'] },
  { id: 'ear', name: 'Ακοή', levels: ['3η μεγάλη, 5η, 8η, ανιόντα', 'Και 2η μεγάλη, 3η μικρή, 4η, 6η μεγάλη, και κατιόντα', 'Όλα τα διαστήματα, και αρμονικά'] },
];
export const SKILL_IDS = SKILLS.map((s) => s.id);
export const skillById = (id: SkillId) => SKILLS.find((s) => s.id === id)!;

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

type Rand = () => number;

/* ---------- small helpers ---------- */

const pick = <T,>(a: readonly T[], rand: Rand): T => a[Math.floor(rand() * a.length)];
export function shuffle<T>(a: readonly T[], rand: Rand): T[] {
  const out = [...a];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
/** The answer plus up to three different wrong options. */
function withWrong(answer: string, wrong: string[], rand: Rand, n = 3): string[] {
  const rest = [...new Set(wrong)].filter((w) => w !== answer);
  return shuffle([answer, ...rest.slice(0, n)], rand);
}
const plain = (texts: string[]): Option[] => texts.map((t) => ({ v: t, t }));
const minorName = (n: Note) => `${greekName(n)} ελάσσονα`;
const majorName = (n: Note) => `${greekName(n)} μείζονα`;
const names = (ns: Note[]) => ns.map(greekName).join(' ');
const pc = (n: Note) => ((semitones(n) % 12) + 12) % 12;
/** How often a question that can be played on the piano is. */
const PRESS_SHARE = 0.35;
const awkward = (n: Note) => (n.a === 1 && (n.l === 2 || n.l === 6)) || (n.a === -1 && (n.l === 0 || n.l === 3));

/* ---------- intervals ---------- */

const Q_CODE: Record<string, IntervalQuality> = { m: 'μικρή', M: 'μεγάλη', P: 'καθαρή', d: 'ελαττωμένη', A: 'αυξημένη' };
const Q_OFFSET: Record<string, number> = { m: -1, M: 0, P: 0, A: 1 };
export const intervalItemId = (n: number, q: string) => `iv:${n}${Object.keys(Q_CODE).find((c) => Q_CODE[c] === q)}`;
const IV_LEVELS: [Level, string[]][] = [
  [1, ['3m', '3M', '5P', '8P']],
  [2, ['2m', '2M', '4P', '6m', '6M', '7m', '7M']],
  [3, ['2A', '3d', '4A', '5d', '5A', '6A', '7d']],
];
const ivSemis = (code: string) => {
  const ref = INTERVAL_REF[+code[0]];
  return ref.semis + (code[1] === 'd' ? (ref.perfect ? -1 : -2) : Q_OFFSET[code[1]]);
};
const ivName = (code: string) => `${code[0]}η ${Q_CODE[code[1]]}`;

/** A random spelling of an interval; level 1 uses natural notes only. */
export function intervalPair(code: string, lv: Level, rand: Rand = Math.random): { lo: Note; hi: Note } {
  const pairs: { lo: Note; hi: Note }[] = [];
  for (let l = 0; l < 7; l++) {
    for (const a of lv === 1 ? [0] : [-1, 0, 0, 1]) {
      const lo = note(l, a, 4);
      const hi = spell(lo, +code[0] - 1, ivSemis(code));
      if (awkward(lo) || awkward(hi) || Math.abs(hi.a) > 1 || (lv === 1 && hi.a !== 0)) continue;
      pairs.push({ lo, hi });
    }
  }
  return pick(pairs, rand);
}

export function intervalSteps(lo: Note, hi: Note, n: number, q: string): string[] {
  const ref = INTERVAL_REF[n];
  const semis = semitones(hi) - semitones(lo);
  const diff = semis - ref.semis;
  const letters = Array.from({ length: n }, (_, i) => GREEK[(lo.l + i) % 7]).join('-');
  const size = `Η ${n}η ${ref.perfect ? 'καθαρή' : 'μεγάλη'} έχει ${ref.semis}`;
  return [`Ονόματα: ${letters} → ${n}η.`, `Ημιτόνια: ${semis}.`, `${size}, ${diff === 0 ? 'άρα ίδιο μέγεθος' : `άρα ${diff > 0 ? '+' : '−'}${Math.abs(diff)}`} → ${q}.`];
}
export const explainInterval = (lo: Note, hi: Note, n: number, q: string) => `${greekName(lo)}–${greekName(hi)} = ${n}η ${q}. ${intervalSteps(lo, hi, n, q).join(' ')}`;
export const intervalHint = (lo: Note) =>
  `Πρώτα ο αριθμός: μέτρα ονόματα με πρώτο το ${GREEK[lo.l]}, αγνόησε ♯ και ♭. Μετά το είδος: μέτρα πλήκτρα. Αναφορά: 2η μεγάλη 2, 3η μεγάλη 4, 4η 5, 5η 7, 6η μεγάλη 9, 7η μεγάλη 11.`;
export const intervalPiano = (lo: Note, hi: Note): PianoPart[] => [chordPart([lo, hi])];

function ivQuestion(item: Item, lv: Level, rand: Rand): Question {
  const code = item.id.slice(3);
  const { lo, hi } = intervalPair(code, lv, rand);
  const help = {
    hint: intervalHint(lo),
    steps: intervalSteps(lo, hi, +code[0], Q_CODE[code[1]]),
    piano: intervalPiano(lo, hi),
    explain: explainInterval(lo, hi, +code[0], Q_CODE[code[1]]),
  };
  const staff: StaffSpec = { ariaLabel: 'Διάστημα', melodic: true, groups: [{ notes: [formatNote(lo), formatNote(hi)] }] };
  if (code !== '8P' && rand() < PRESS_SHARE) {
    return {
      ...help,
      item,
      prompt: `Παίξε μια ${ivName(code)} πάνω από το ${greekName(lo)}`,
      hint: `Βρες πρώτα το όνομα: ${code[0]} ονόματα με πρώτο το ${GREEK[lo.l]}. Μετά μέτρα πλήκτρα. Αναφορά: 2η μεγάλη 2, 3η μεγάλη 4, 4η 5, 5η 7, 6η μεγάλη 9, 7η μεγάλη 11.`,
      options: [],
      answer: greekName(hi),
      press: { pcs: [pc(hi)], from: lo, fixed: lo },
      after: staff,
    };
  }
  const pool = IV_LEVELS.filter(([l]) => l <= Math.max(lv, item.level)).flatMap(([, c]) => c).filter((c) => c !== code);
  // Closest first: same number, then similar size.
  const near = shuffle(pool, rand).sort((a, b) => dist(a) - dist(b));
  function dist(c: string) {
    return Math.abs(ivSemis(c) - ivSemis(code)) + (c[0] === code[0] ? 0 : 1);
  }
  const opts = [code, ...near.slice(0, 3)].sort((a, b) => ivSemis(a) - ivSemis(b) || +a[0] - +b[0]);
  return {
    item,
    prompt: 'Ποιο διάστημα είναι αυτό;',
    sub: `${greekName(lo)} → ${greekName(hi)}`,
    staff,
    options: plain(opts.map(ivName)),
    answer: ivName(code),
    ...help,
    concept: true,
  };
}

/* ---------- key signatures ---------- */

const sigTxt = (f: number) => (f === 0 ? 'Καμία' : f > 0 ? `${f}♯` : `${-f}♭`);
const sigNotes = (f: number) => (f > 0 ? SHARP_ORDER.slice(0, f).map((l) => `${GREEK[l]}♯`) : FLAT_ORDER.slice(0, -f).map((l) => `${GREEK[l]}♭`)).join(' ');
const keyByFifths = (f: number) => MAJOR_KEYS.find((k) => k.fifths === f)!;
export const keyLevel = (f: number): Level => (Math.abs(f) <= 2 ? 1 : Math.abs(f) <= 4 ? 2 : 3);

const SHARPS_TXT = SHARP_ORDER.map((l) => GREEK[l]).join(' ');
const FLATS_TXT = FLAT_ORDER.map((l) => GREEK[l]).join(' ');
export const keyHint = (f: number, fromStaff = false) =>
  fromStaff
    ? f > 0
      ? 'Η τονική είναι ένα ημιτόνιο πάνω από την τελευταία δίεση.'
      : 'Η τονική είναι η προτελευταία ύφεση. (Η μία ύφεση μαθαίνεται απ’ έξω.)'
    : `Αν η τονική έχει ♭ στο όνομα, ή είναι Φα, έχει υφέσεις: ${FLATS_TXT}, ως μία μετά την τονική. Αλλιώς διέσεις: ${SHARPS_TXT}, ως ένα ημιτόνιο κάτω από την τονική.`;
export function keySteps(f: number): string[] {
  const t = greekName(keyByFifths(f).tonic);
  if (f === 0) return ['Η Ντο μείζονα είναι τα λευκά πλήκτρα: καμία αλλοίωση.'];
  if (f === -1) return ['Η Φα είναι η εξαίρεση που μαθαίνεται απ’ έξω: 1♭, το Σι♭.'];
  const list = sigNotes(f).split(' ');
  return f > 0
    ? [`Η τελευταία δίεση είναι ένα ημιτόνιο κάτω από το ${t}: ${list.at(-1)}.`, `Μέτρα το ποιηματάκι ως εκεί: ${list.join(' ')}.`, `Άρα ${sigTxt(f)}.`]
    : [`Η τονική είναι η προτελευταία ύφεση: ${t}.`, `Μέτρα το ποιηματάκι ως το ${t} και μία ακόμα: ${list.join(' ')}.`, `Άρα ${sigTxt(f)}.`];
}

function keysQuestion(item: Item, _lv: Level, rand: Rand): Question {
  const f = +item.id.slice(5);
  const k = keyByFifths(f);
  const near = shuffle([f - 1, f + 1, f === 0 ? 2 : -f, f - 2, f + 2].filter((x) => x !== f && Math.abs(x) <= 7), rand);
  const opts = [f, ...new Set(near)].slice(0, 4).sort((a, b) => a - b);
  const explain = `Η ${majorName(k.tonic)} έχει ${f === 0 ? 'καμία αλλοίωση' : `${sigTxt(f)}: ${sigNotes(f)}`}.`;
  const help = { steps: keySteps(f), piano: [linePart(majorScale(k.tonic))] };
  if (f !== 0 && rand() < 0.5) {
    return {
      ...help,
      hint: keyHint(f, true),
      item,
      prompt: 'Ποια μείζονα έχει αυτόν τον οπλισμό;',
      staff: { ariaLabel: `Οπλισμός με ${sigTxt(f)}`, key: f },
      options: plain(opts.map((x) => majorName(keyByFifths(x).tonic))),
      answer: majorName(k.tonic),
      explain,
    };
  }
  return {
    ...help,
    hint: keyHint(f),
    item,
    prompt: `Πόσες αλλοιώσεις έχει η ${majorName(k.tonic)};`,
    options: plain(opts.map(sigTxt)),
    answer: sigTxt(f),
    explain,
    after: { ariaLabel: majorName(k.tonic), key: f },
  };
}

/* ---------- chord types ---------- */

const CH_LEVELS: [Level, string[]][] = [
  [1, ['maj', 'min']],
  [2, ['dim', 'aug', 'maj7', 'dom7', 'm7']],
  [3, ['m7b5', 'dim7', 'mMaj7']],
];
/** Chord types practised at a level, in teaching order. */
export const chordTypesAt = (lv: Level) => CHORD_TYPES.filter((t) => CH_LEVELS.some(([l, ids]) => l <= lv && ids.includes(t.id)));
const CH_ROOTS: [Level, [number, number][]][] = [
  [1, [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0]]],
  [2, [[6, 0], [6, -1], [2, -1], [5, -1]]],
  [3, [[1, -1], [3, 1]]],
];
export const chordRootsAt = (lv: Level): Note[] => CH_ROOTS.filter(([l]) => l <= lv).flatMap(([, r]) => r.map(([l, a]) => note(l, a, 4)));

export function chordSteps(root: Note, type: (typeof CHORD_TYPES)[number]): string[] {
  const notes = buildChord(root, type);
  return [
    `Ονόματα ανά 3η: ${notes.map((n) => GREEK[n.l]).join('-')}.`,
    `Ημιτόνια από τη ρίζα: ${notes.slice(1).map((n, i) => `${['3η', '5η', '7η'][i]} ${type.semis[i]}`).join(', ')} (${type.recipe}).`,
    `Άρα ${latinName(root)}${type.symbol}, ${type.name}: ${names(notes)}.`,
  ];
}

function chQuestion(item: Item, lv: Level, rand: Rand): Question {
  const type = chordType(item.id.slice(3));
  const root = pick(chordRootsAt(lv).filter((r) => buildChord(r, type).every((n) => Math.abs(n.a) <= 1)), rand);
  const notes = buildChord(root, type);
  const symbol = latinName(root) + type.symbol;
  const family = shuffle(CHORD_TYPES.filter((t) => t !== type && t.semis.length === type.semis.length), rand);
  const explain = `${symbol} = ${names(notes)}. Συνταγή: ${type.recipe} (ημιτόνια από τη ρίζα: ${type.semis.join(', ')}).`;
  const staff: StaffSpec = { ariaLabel: 'Συγχορδία', chords: [{ notes: notes.map(formatNote) }] };
  const help = { steps: chordSteps(root, type), piano: [chordPart(notes)] };
  const build = `Συνταγή: ${type.recipe}. Τα ονόματα πάνε ανά 3η από το ${GREEK[root.l]}: ${notes.map((n) => GREEK[n.l]).join('-')}. Μένει να βρεις ♯ και ♭.`;
  if (rand() < PRESS_SHARE) {
    return {
      ...help,
      item,
      prompt: `Παίξε την ${symbol}`,
      sub: `${greekName(root)} ${type.name} · ${notes.length} νότες`,
      hint: `Συνταγή: ${type.recipe}. Μέτρα πλήκτρα από τη ρίζα: 3η μικρή 3, 3η μεγάλη 4, 5η καθαρή 7, 7η μικρή 10, 7η μεγάλη 11.`,
      options: [],
      answer: names(notes),
      press: { pcs: notes.map(pc), from: root },
      explain,
      after: staff,
    };
  }
  if (rand() < 0.5) {
    const opts = [type, ...family.slice(0, 3)].sort((a, b) => CHORD_TYPES.indexOf(a) - CHORD_TYPES.indexOf(b));
    return {
      item,
      prompt: 'Τι είδος συγχορδίας είναι;',
      sub: names(notes),
      staff,
      options: opts.map((t) => ({ v: t.name, t: `${latinName(root)}${t.symbol} · ${t.name}` })),
      answer: type.name,
      explain,
      ...help,
      hint: `Μέτρα ημιτόνια από τη ρίζα. 3η: 3 μικρή, 4 μεγάλη. 5η: 6 ελαττωμένη, 7 καθαρή, 8 αυξημένη.${notes.length > 3 ? ' 7η: 9 ελαττωμένη, 10 μικρή, 11 μεγάλη.' : ''}`,
      concept: true,
    };
  }
  const spelled = (id: string) => names(buildChord(root, id));
  return {
    item,
    prompt: `Ποιες νότες έχει η ${symbol};`,
    sub: `${greekName(root)} ${type.name}`,
    options: plain(withWrong(names(notes), family.map((t) => spelled(t.id)), rand)),
    answer: names(notes),
    explain,
    ...help,
    hint: build,
    after: staff,
  };
}

/* ---------- keys for degree-type questions ---------- */

const MAX_FIFTHS: Record<Level, number> = { 1: 1, 2: 3, 3: 6 };
const keyFor = (lv: Level, rand: Rand): MajorKey => pick(MAJOR_KEYS.filter((k) => Math.abs(k.fifths) <= MAX_FIFTHS[lv]), rand);

/* ---------- diatonic sevenths ---------- */

type Degree = (typeof ROMAN)[number];
const DEG_LEVEL: Record<Degree, Level> = { I: 1, ii: 1, iii: 3, IV: 2, V: 1, vi: 2, vii: 3 };

function degQuestion(item: Item, lv: Level, rand: Rand): Question {
  const d = item.id.slice(4) as Degree;
  const { tonic } = keyFor(lv, rand);
  const chords = diatonicSevenths(tonic);
  const c = chords.find((x) => x.degree === d)!;
  const place = ROMAN.indexOf(d) + 1;
  const help = {
    piano: [chordPart(c.notes)],
    hint: `Μέτρα βαθμίδες από το ${greekName(tonic)}. Τα είδη είναι πάντα με τη σειρά: maj7, m7, m7, maj7, 7, m7, ø7.`,
    steps: [
      `Κλίμακα: ${names(majorScale(tonic).slice(0, 7))}.`,
      `Η ${place}η βαθμίδα είναι το ${greekName(c.root)}.`,
      `Στη θέση ${d} το είδος είναι πάντα ${c.type.symbol}, άρα ${c.symbol} (${names(c.notes)}).`,
    ],
  };
  const explain = `Στη ${majorName(tonic)} η ${d} είναι ${c.symbol} (${names(c.notes)}). Το μοτίβο είναι πάντα: maj7, m7, m7, maj7, 7, m7, ø7.`;
  if (rand() < PRESS_SHARE) {
    return {
      ...help,
      item,
      prompt: `Παίξε την ${d} στη ${majorName(tonic)}`,
      sub: 'Συγχορδία 7ης · 4 νότες',
      options: [],
      answer: names(c.notes),
      press: { pcs: c.notes.map(pc), from: note(0, 0, 4) },
      explain,
    };
  }
  if (rand() < 0.5) {
    const i = ROMAN.indexOf(d);
    const others = shuffle(ROMAN.filter((x) => x !== d), rand).slice(0, 3);
    return {
      item,
      prompt: `Τι βαθμίδα είναι η ${c.symbol} στη ${majorName(tonic)};`,
      options: plain([ROMAN[i], ...others].sort((a, b) => ROMAN.indexOf(a) - ROMAN.indexOf(b))),
      answer: d,
      explain,
      ...help,
      concept: true,
    };
  }
  const root = latinName(c.root);
  const sameRoot = shuffle(['maj7', 'm7', '7', 'ø7'], rand).map((q) => root + q);
  const other = pick(chords.filter((x) => x !== c), rand).symbol;
  return {
    item,
    prompt: `Ποια συγχορδία είναι η ${d} στη ${majorName(tonic)};`,
    options: plain(withWrong(c.symbol, [other, ...sameRoot], rand)),
    answer: c.symbol,
    explain,
    ...help,
  };
}

/* ---------- functions ---------- */

const FN_LEVEL: Record<Degree, Level> = { I: 1, ii: 2, iii: 3, IV: 1, V: 1, vi: 2, vii: 3 };
const FN_NAMES = ['τονική', 'υποδεσπόζουσα', 'δεσπόζουσα'];

function fnQuestion(item: Item, lv: Level, rand: Rand): Question {
  const d = item.id.slice(3) as Degree;
  const { tonic } = keyFor(lv, rand);
  const scale = majorScale(tonic);
  const c = diatonicSevenths(tonic).find((x) => x.degree === d)!;
  const f = harmonicFunction(tonic, c);
  const why = { τονική: 'δεν έχει την 4η', υποδεσπόζουσα: 'έχει την 4η, όχι την 7η', δεσπόζουσα: 'έχει και την 4η και την 7η' }[f];
  return {
    item,
    prompt: `Τι λειτουργία έχει η ${c.symbol} στη ${majorName(tonic)};`,
    sub: names(c.notes),
    options: plain(FN_NAMES),
    answer: f,
    hint: 'Βρες την 4η και την 7η της κλίμακας. Η συγχορδία δεν έχει την 4η: τονική. Έχει μόνο την 4η: υποδεσπόζουσα. Έχει και τις δύο: δεσπόζουσα.',
    steps: [`Στη ${majorName(tonic)} η 4η είναι ${greekName(scale[3])} και η 7η είναι ${greekName(scale[6])}.`, `${c.symbol} = ${names(c.notes)}: ${why}.`, `Άρα ${f}.`],
    piano: [chordPart(c.notes)],
    explain: `Είναι ${f}: ${why}. Στη ${majorName(tonic)} η 4η είναι ${greekName(scale[3])} και η 7η είναι ${greekName(scale[6])}.`,
    concept: true,
  };
}

/* ---------- ii–V–I and guide tones ---------- */

const GT_ITEMS: [string, Level, string][] = [
  ['iiVI', 1, 'Οι συγχορδίες του ii–V–I'],
  ['m7', 1, 'Guide tones της m7'],
  ['dom7', 1, 'Guide tones της 7'],
  ['maj7', 1, 'Guide tones της maj7'],
  ['falls', 2, 'Ποια φωνή κατεβαίνει'],
  ['stays', 2, 'Ποια φωνή μένει'],
  ['next', 3, 'Το επόμενο ii στον κύκλο'],
  ['minii', 3, 'Η ii στην ελάσσονα'],
  ['lead', 3, 'Προσαγωγέας στην ελάσσονα'],
];

function gtQuestion(item: Item, lv: Level, rand: Rand): Question {
  const kind = item.id.slice(3);
  const { tonic } = keyFor(lv, rand);
  const [I, ii, , , V] = diatonicSevenths(tonic);
  if (kind === 'iiVI') {
    const show = (x: string[]) => x.join(' → ');
    const right = show([ii.symbol, V.symbol, I.symbol]);
    const [r2, r5, r1] = [ii, V, I].map((c) => latinName(c.root));
    const iv = diatonicSevenths(tonic)[3];
    return {
      item,
      prompt: `Ποιο είναι το ii–V–I στη ${majorName(tonic)};`,
      options: plain(withWrong(right, shuffle([[iv.symbol, V.symbol, I.symbol], [`${r2}7`, `${r5}7`, `${r1}maj7`], [ii.symbol, `${r5}m7`, I.symbol], [ii.symbol, `${r5}maj7`, `${r1}7`]].map(show), rand), rand)),
      answer: right,
      hint: 'Οι ρίζες είναι η 2η, η 5η και η 1η νότα της κλίμακας. Τα είδη είναι πάντα m7 → 7 → maj7.',
      steps: [`Κλίμακα: ${names(majorScale(tonic).slice(0, 7))}.`, `Ρίζες, 2η → 5η → 1η: ${[ii, V, I].map((c) => greekName(c.root)).join(' → ')}.`, `Είδη m7 → 7 → maj7: ${right}.`],
      piano: chordParts([ii, V, I].map((c) => c.notes)),
      explain: `Στη ${majorName(tonic)}: ii = ${ii.symbol}, V = ${V.symbol}, I = ${I.symbol}. Είδη πάντα m7 → 7 → maj7.`,
    };
  }
  if (kind === 'm7' || kind === 'dom7' || kind === 'maj7') {
    const c = { m7: ii, dom7: V, maj7: I }[kind];
    const [r, t3, t5, t7] = c.notes;
    const pair = (a: Note, b: Note) => `${greekName(a)} + ${greekName(b)}`;
    const help = {
      hint: `Χτίσε τη συγχορδία ανά 3η από το ${greekName(r)} και κράτα μόνο την 3η και την 7η. ${{ m7: '3η μικρή = 3 ημιτόνια, 7η μικρή = 10', dom7: '3η μεγάλη = 4 ημιτόνια, 7η μικρή = 10', maj7: '3η μεγάλη = 4 ημιτόνια, 7η μεγάλη = 11' }[kind]}.`,
      steps: [`${c.symbol} = ${names(c.notes)}.`, `3η: ${greekName(t3)}. 7η: ${greekName(t7)}.`, 'Η ρίζα πάει στο αριστερό. Η 5η δεν χρειάζεται.'],
      piano: [chordPart([r, t3, t7])],
      explain: `${c.symbol} = ${names(c.notes)}. 3η: ${greekName(t3)}, 7η: ${greekName(t7)}.`,
      after: { ariaLabel: c.symbol, chords: [{ label: c.symbol, notes: c.notes.map((n, i) => formatNote(n) + (i === 1 || i === 3 ? ':accent' : '')) }] } as StaffSpec,
    };
    if (rand() < PRESS_SHARE) {
      return { ...help, item, prompt: `Παίξε τα guide tones της ${c.symbol}`, sub: '3η + 7η, χωρίς τη ρίζα', options: [], answer: pair(t3, t7), press: { pcs: [pc(t3), pc(t7)], from: r } };
    }
    const flip3 = spell(r, 2, kind === 'm7' ? 4 : 3);
    const flip7 = spell(r, 6, kind === 'maj7' ? 10 : 11);
    return {
      item,
      prompt: `Ποια είναι τα guide tones της ${c.symbol};`,
      sub: '3η + 7η',
      options: plain(withWrong(pair(t3, t7), shuffle([pair(t3, t5), pair(flip3, t7), pair(t3, flip7), pair(t5, t7)], rand), rand)),
      answer: pair(t3, t7),
      ...help,
    };
  }
  if (kind === 'falls' || kind === 'stays') {
    const [a, b] = rand() < 0.5 ? [ii, V] : [V, I];
    const third = a.notes[1];
    const seventh = a.notes[3];
    const right = kind === 'falls' ? seventh : third;
    const target = kind === 'falls' ? b.notes[1] : b.notes[3];
    // The right hand as it is played: one voice stays, the other falls a semitone.
    const fallen = spell(seventh, -1, -1);
    const shells = [[third, seventh], [third, fallen]];
    return {
      item,
      prompt: `${a.symbol} → ${b.symbol}: ποια νότα του δεξιού ${kind === 'falls' ? 'κατεβαίνει ημιτόνιο' : 'μένει ίδια'};`,
      sub: 'Το δεξί παίζει 3η + 7η',
      hint: `Βρες πρώτα την 3η και την 7η της ${a.symbol}. ${kind === 'falls' ? 'Κατεβαίνει εκείνη που γίνεται 3η της επόμενης.' : 'Μένει εκείνη που γίνεται 7η της επόμενης.'}`,
      steps: [`${a.symbol}: 3η ${greekName(third)}, 7η ${greekName(seventh)}.`, `${b.symbol}: 3η ${greekName(b.notes[1])}, 7η ${greekName(b.notes[3])}.`, kind === 'falls' ? `Κατεβαίνει ημιτόνιο: ${greekName(right)} → ${greekName(target)}.` : `Μένει το ${greekName(right)}.`],
      piano: chordParts(shells),
      options: plain(withWrong(greekName(right), [kind === 'falls' ? third : seventh, ...shuffle([a.notes[0], a.notes[2]], rand)].map(greekName), rand)),
      answer: greekName(right),
      explain:
        kind === 'falls'
          ? `Κατεβαίνει η 7η της ${a.symbol}: ${greekName(right)} → ${greekName(target)}, που είναι η 3η της ${b.symbol}.`
          : `Μένει η 3η της ${a.symbol}: το ${greekName(right)} γίνεται η 7η της ${b.symbol}.`,
    };
  }
  if (kind === 'next') {
    const cycle = guideToneCycle();
    const i = Math.floor(rand() * (cycle.length - 1));
    const from = cycle[i].chords[2];
    const to = cycle[i + 1].chords[0];
    const root = latinName(to.root);
    return {
      item,
      prompt: `Είσαι στην ${from.symbol} και ανεβάζεις μόνο το αριστερό ½. Ποια συγχορδία βρίσκεις;`,
      options: plain(withWrong(to.symbol, shuffle([`${root}7`, `${root}maj7`, `${latinName(from.root)}m7`, `${latinName(cycle[i + 1].tonic)}m7`], rand), rand)),
      answer: to.symbol,
      hint: 'Ανέβασε τη ρίζα ένα ημιτόνιο. Μετά μέτρα πόσα ημιτόνια απέχουν από αυτήν οι δύο νότες του δεξιού: 3 = 3η μικρή, 10 = 7η μικρή.',
      steps: [`Αριστερό: ${greekName(from.root)} + ½ = ${greekName(to.root)}.`, `Δεξί, ίδια πλήκτρα: ${to.rh.map(greekName).join(' + ')}.`, `Από το ${greekName(to.root)} είναι 3η μικρή και 7η μικρή, άρα ${to.symbol}.`],
      piano: chordParts([[from.root, ...from.rh], [to.root, ...from.rh]]),
      explain: `Το δεξί μένει ακίνητο, και οι νότες του είναι τώρα η 3η και η 7η της ${to.symbol}: η ii της ${greekName(cycle[i + 1].tonic)} μείζονας.`,
    };
  }
  const minor = relativeMinor(tonic);
  const scale = naturalMinor(minor);
  if (kind === 'minii') {
    const root = latinName(scale[1]);
    return {
      item,
      prompt: `Ποια είναι η ii στη ${minorName(minor)};`,
      options: plain(withWrong(`${root}ø7`, shuffle([`${root}m7`, `${root}7`, `${root}maj7`], rand), rand)),
      answer: `${root}ø7`,
      hint: `Ξεκίνα από τη 2η νότα της ${greekName(minor)} ελάσσονας, χτίσε ανά 3η μέσα στην κλίμακα και μέτρα την 5η.`,
      steps: [`Κλίμακα: ${names(scale.slice(0, 7))}.`, `Από το ${greekName(scale[1])} ανά 3η: ${names(buildChord(scale[1], 'm7b5'))}.`, `Η 5η έχει 6 ημιτόνια, ελαττωμένη, άρα ø7.`],
      piano: [chordPart(buildChord(scale[1], 'm7b5'))],
      explain: `${root}ø7 (= ${root}m7♭5): ${names(buildChord(scale[1], 'm7b5'))}. Η 5η είναι ελαττωμένη, γιατί η κλίμακα έχει ${greekName(scale[5])}.`,
    };
  }
  const lead = minorLeadingTone(minor);
  return {
    item,
    prompt: `Ποιος είναι ο προσαγωγέας στη ${minorName(minor)};`,
    options: plain(withWrong(greekName(lead), shuffle([scale[6], scale[1], scale[4], scale[5]].map(greekName), rand), rand)),
    answer: greekName(lead),
    hint: 'Είναι η νότα ένα ημιτόνιο κάτω από την τονική, με όνομα το αμέσως προηγούμενο γράμμα.',
    steps: [`Τονική: ${greekName(minor)}. Το προηγούμενο όνομα: ${GREEK[lead.l]}.`, `Ένα ημιτόνιο κάτω από το ${greekName(minor)}: ${greekName(lead)}.`],
    piano: [linePart([lead, spell(lead, 1, 1)])],
    explain: `Ο προσαγωγέας είναι ένα ημιτόνιο κάτω από την τονική: ${greekName(lead)} → ${greekName(minor)}. Η φυσική ελάσσονα έχει ${greekName(scale[6])}, γι' αυτό τον ανεβάζουμε.`,
  };
}

/* ---------- scales and blues ---------- */

const SC_ITEMS: [string, Level, string][] = [
  ['relmin', 1, 'Σχετική ελάσσονα'],
  ['relmaj', 1, 'Σχετική μείζονα'],
  ['majpenta', 2, 'Μείζονα πεντατονική'],
  ['penta', 2, 'Ελάσσονα πεντατονική'],
  ['blue', 2, 'Blue note στην ελάσσονα'],
  ['avoid', 2, 'Avoid note'],
  ['majblue', 3, 'Blue note στη μείζονα'],
  ['majblues', 3, 'Σχετική blues'],
];

function scQuestion(item: Item, lv: Level, rand: Rand): Question {
  const kind = item.id.slice(3);
  const k = keyFor(lv, rand);
  const major = k.tonic;
  const minor = relativeMinor(major);
  const scale = majorScale(major);
  const nat = naturalMinor(minor);
  const degrees = (ns: Note[]) => ns.map(greekName);
  if (kind === 'relmin') {
    return {
      item,
      prompt: `Ποια είναι η σχετική ελάσσονα της ${greekName(major)} μείζονας;`,
      options: plain(withWrong(minorName(minor), shuffle([scale[1], scale[2], major, scale[4]], rand).map(minorName), rand)),
      answer: minorName(minor),
      hint: 'Κατέβα 3 ημιτόνια από την τονική (3 ονόματα). Ο οπλισμός μένει ίδιος.',
      piano: [linePart(nat)],
      explain: `Η ${minorName(minor)}: 3 ημιτόνια κάτω από το ${greekName(major)}, με τον ίδιο οπλισμό (${sigTxt(k.fifths).toLowerCase()}).`,
    };
  }
  if (kind === 'relmaj') {
    return {
      item,
      prompt: `Ποια είναι η σχετική μείζονα της ${greekName(minor)} ελάσσονας;`,
      options: plain(withWrong(majorName(major), shuffle([nat[3], nat[5], nat[6], minor], rand).map(majorName), rand)),
      answer: majorName(major),
      hint: 'Ανέβα 3 ημιτόνια από την τονική (3 ονόματα). Ο οπλισμός μένει ίδιος.',
      piano: [linePart(scale)],
      explain: `Η ${majorName(major)}: 3 ημιτόνια πάνω από το ${greekName(minor)}, με τον ίδιο οπλισμό.`,
    };
  }
  if (kind === 'majpenta') {
    const pair = (a: number, b: number) => degrees([scale[a], scale[b]]).join(' και ');
    return {
      item,
      prompt: `Ποιες δύο νότες βγάζεις από τη ${majorName(major)} για να γίνει πεντατονική;`,
      sub: names(scale.slice(0, 7)),
      options: plain(withWrong(pair(3, 6), shuffle([pair(1, 5), pair(2, 6), pair(3, 5), pair(1, 4)], rand), rand)),
      answer: pair(3, 6),
      hint: 'Βγαίνουν δύο νότες, μία από κάθε ημιτόνιο της κλίμακας. Μένουν 1, 2, 3, 5, 6.',
      piano: [linePart([0, 1, 2, 4, 5, 7].map((i) => scale[i]))],
      explain: `Βγάζεις την 4η και την 7η. Μένουν: ${names([0, 1, 2, 4, 5].map((i) => scale[i]))}.`,
    };
  }
  if (kind === 'majblue') {
    const blue = spell(major, 2, 3);
    return {
      item,
      prompt: `Ποια είναι η blue note στη ${greekName(major)} μείζονα blues;`,
      options: plain(withWrong(greekName(blue), shuffle(degrees([scale[1], scale[2], scale[3], scale[5], scale[6]]), rand), rand)),
      answer: greekName(blue),
      hint: 'Είναι 3 ημιτόνια πάνω από την τονική, δίπλα στη 3η μεγάλη.',
      piano: [linePart([scale[0], scale[1], blue, scale[2], scale[4], scale[5], scale[7]])],
      explain: `Η 3η μικρή, ${greekName(blue)}. Γλιστράει στη 3η μεγάλη: ${greekName(blue)} → ${greekName(scale[2])}.`,
    };
  }
  if (kind === 'penta') {
    const pair = (a: number, b: number) => degrees([nat[a], nat[b]]).join(' και ');
    return {
      item,
      prompt: `Ποιες δύο νότες βγάζεις από τη φυσική ${minorName(minor)} για να γίνει πεντατονική;`,
      sub: names(nat.slice(0, 7)),
      options: plain(withWrong(pair(1, 5), shuffle([pair(3, 6), pair(2, 5), pair(1, 4), pair(2, 6)], rand), rand)),
      answer: pair(1, 5),
      hint: 'Βγαίνουν δύο νότες, μία από κάθε ημιτόνιο της κλίμακας. Μένουν 1, 3, 4, 5, 7.',
      piano: [linePart([0, 2, 3, 4, 6, 7].map((i) => nat[i]))],
      explain: `Βγάζεις τη 2η και την 6η. Μένουν: ${names([0, 2, 3, 4, 6].map((i) => nat[i]))}.`,
    };
  }
  if (kind === 'blue') {
    const blue = blueNote(minor);
    return {
      item,
      prompt: `Ποια είναι η blue note στη ${greekName(minor)} ελάσσονα blues;`,
      options: plain(withWrong(greekName(blue), shuffle(degrees([nat[1], nat[2], nat[3], nat[4], nat[5]]), rand), rand)),
      answer: greekName(blue),
      hint: 'Είναι 6 ημιτόνια πάνω από την τονική, ανάμεσα στην 4η και την 5η.',
      piano: [linePart([nat[0], nat[2], nat[3], blue, nat[4], nat[6], nat[7]])],
      explain: `Η 5η ελαττωμένη, 6 ημιτόνια πάνω από το ${greekName(minor)}: ${greekName(blue)}. Βρίσκεται ανάμεσα στην 4η (${greekName(nat[3])}) και την 5η (${greekName(nat[4])}).`,
    };
  }
  if (kind === 'avoid') {
    return {
      item,
      prompt: `Ποια είναι η avoid note στη ${majorName(major)};`,
      options: plain(withWrong(greekName(scale[3]), shuffle(degrees([scale[1], scale[2], scale[5], scale[6]]), rand), rand)),
      answer: greekName(scale[3]),
      hint: 'Ψάξε τη νότα της κλίμακας που απέχει ημιτόνιο από την 3η της τονικής συγχορδίας.',
      piano: [chordPart([scale[0], scale[2], scale[4], scale[6]]), { show: [scale[0], scale[2], scale[3], scale[4], scale[6]], play: [[scale[0], scale[2], scale[3], scale[4], scale[6]]] }],
      explain: `Η 4η βαθμίδα, ${greekName(scale[3])}: τρίβεται με την 3η (${greekName(scale[2])}) πάνω στην τονική.`,
    };
  }
  const blues = (n: Note) => `${greekName(n)} ελάσσονα blues`;
  return {
    item,
    prompt: `Η ${greekName(major)} μείζονα blues έχει τις ίδιες νότες με ποια;`,
    options: plain(withWrong(blues(minor), shuffle([scale[1], scale[2], major, scale[4]], rand).map(blues), rand)),
    answer: blues(minor),
    hint: 'Σκέψου τη σχετική ελάσσονα: 3 ημιτόνια κάτω.',
      piano: [linePart([scale[0], scale[1], spell(major, 2, 3), scale[2], scale[4], scale[5], scale[7]])],
      explain: `Με τη ${blues(minor)}, 3 ημιτόνια πιο κάτω, όπως οι σχετικές.`,
  };
}

/* ---------- swing and rhythm ---------- */

const RH_NAMES: Record<string, string> = {
  quarter: 'τέταρτα',
  swing: 'όγδοα σε swing',
  trip: 'τρίηχα',
  anti: 'αντιχρονισμός',
  sync: 'συγκοπή',
};
const RH_ITEMS: [string, Level, string][] = [
  ['quarter', 1, 'Τέταρτα'],
  ['swing', 1, 'Όγδοα σε swing'],
  ['trip', 1, 'Τρίηχα'],
  ['anti', 2, 'Αντιχρονισμός'],
  ['sync', 2, 'Συγκοπή'],
  ['hold', 3, 'Πού λείπει το χτύπημα'],
];
const RH_WHY: Record<string, string> = {
  quarter: 'Ένα χτύπημα σε κάθε χρόνο, που κρατάει όλο το τρίηχο.',
  swing: 'Χτύπημα στο 1ο και στο 3ο μέρος του τρίηχου: μακρύ–κοντό.',
  trip: 'Ακούγεται και το μεσαίο μέρος, άρα είναι γραμμένο τρίηχο.',
  anti: 'Παύση πάνω στον χρόνο και νότα στο «και».',
  sync: 'Η νότα ξεκινά στο «και» και κρατάει μέσα στον επόμενο χρόνο, που δεν έχει νέο χτύπημα.',
};
const Q = '●──';

function rhQuestion(item: Item, lv: Level, rand: Rand): Question {
  const kind = item.id.slice(3);
  const beats = [Q, Q, Q, Q];
  if (kind === 'swing' || kind === 'trip' || kind === 'anti') {
    const cell = { swing: '●─●', trip: '●●●', anti: '··●' }[kind];
    for (const i of shuffle([0, 1, 2, 3], rand).slice(0, 2 + Math.floor(rand() * 3))) beats[i] = cell;
  }
  let missing = 0;
  if (kind === 'sync' || kind === 'hold') {
    const i = Math.floor(rand() * 3); // the beat whose «και» is tied over
    beats[i] = '●─●';
    beats[i + 1] = rand() < 0.5 ? '───' : '──●';
    missing = i + 2;
  }
  if (kind === 'hold') {
    return {
      item,
      prompt: 'Σε ποιον χρόνο δεν ακούγεται νέο χτύπημα πάνω στον χρόνο;',
      rhythm: beats,
      options: ['1', '2', '3', '4'].map((v) => ({ v, t: `${v}ος` })),
      answer: String(missing),
      hint: 'Ψάξε το κουτί που αρχίζει με ανοιχτό χρώμα: εκεί κρατάει ακόμα η προηγούμενη νότα.',
      explain: `Στον ${missing}ο: η νότα από το «και» του ${missing - 1}ου κρατάει ακόμα. Αυτό είναι συγκοπή.`,
    };
  }
  const known = RH_ITEMS.filter(([id, l]) => RH_NAMES[id] && l <= Math.max(lv, item.level)).map(([id]) => id);
  return {
    item,
    prompt: 'Τι ρυθμός είναι αυτός;',
    sub: 'Κάθε κουτί είναι ένας χρόνος, χωρισμένος στα 3.',
    rhythm: beats,
    options: plain([kind, ...shuffle(known.filter((x) => x !== kind), rand).slice(0, 3)].sort((a, b) => known.indexOf(a) - known.indexOf(b)).map((x) => RH_NAMES[x])),
    answer: RH_NAMES[kind],
    hint: 'Τρεις ερωτήσεις: Ακούγεται το μεσαίο μέρος; Υπάρχει σιωπή πάνω στον χρόνο; Κρατάει κάποια νότα από τον προηγούμενο χρόνο;',
    explain: RH_WHY[kind],
    concept: true,
  };
}

/* ---------- note reading ---------- */

const BOTTOM: Record<Clef, Note> = { treble: note(2, 0, 4), bass: note(4, 0, 2) };
/** The natural note `step` positions above the bottom line. */
const atStep = (clef: Clef, step: number): Note => {
  const d = BOTTOM[clef].l + step;
  return note(((d % 7) + 7) % 7, 0, BOTTOM[clef].o + Math.floor(d / 7));
};
const stepLevel = (s: number): Level => (s >= 0 && s <= 8 ? 1 : s >= -2 && s <= 10 ? 2 : 3);
export const noteItemId = (clef: Clef, n: Note) => `note:${clef}:${formatNote(n)}`;
/** Notes asked on a clef at a level. */
export const notesAt = (clef: Clef, lv: Level): Note[] =>
  Array.from({ length: 17 }, (_, i) => i - 4).filter((s) => stepLevel(s) <= lv).map((s) => atStep(clef, s));

function noteQuestion(item: Item, _lv: Level, rand: Rand): Question {
  const [, clef, name] = item.id.split(':') as [string, Clef, string];
  const n = notesAt(clef, 3).find((x) => formatNote(x) === name)!;
  const near = shuffle([1, 2, 5, 6], rand).slice(0, 3).map((d) => (n.l + d) % 7);
  return {
    item,
    prompt: 'Ποιος φθόγγος είναι;',
    sub: clef === 'treble' ? 'Κλειδί του Σολ' : 'Κλειδί του Φα',
    staff: { ariaLabel: 'Πεντάγραμμο με έναν φθόγγο', clef, chords: [{ notes: [name] }] },
    options: plain([n.l, ...near].sort((a, b) => a - b).map((l) => GREEK[l])),
    answer: GREEK[n.l],
    hint: clef === 'treble' ? 'Γραμμές από κάτω: Μι Σολ Σι Ρε Φα. Διαστήματα από κάτω: Φα Λα Ντο Μι.' : 'Γραμμές από κάτω: Σολ Σι Ρε Φα Λα. Διαστήματα από κάτω: Λα Ντο Μι Σολ.',
    piano: [{ show: [n], play: [[n]] }],
    explain: clef === 'treble' ? `Είναι ${GREEK[n.l]}. Οι γραμμές από κάτω: Μι Σολ Σι Ρε Φα.` : `Είναι ${GREEK[n.l]}. Οι γραμμές από κάτω: Σολ Σι Ρε Φα Λα.`,
  };
}

/* ---------- ear ---------- */

const EAR_LEVELS: [Level, number[]][] = [
  [1, [4, 7, 12]],
  [2, [2, 3, 5, 9]],
  [3, [1, 6, 8, 10, 11]],
];
export const earSemisAt = (lv: Level) => EAR_LEVELS.filter(([l]) => l <= lv).flatMap(([, s]) => s).sort((a, b) => a - b);
export const EAR_DIRS: Record<Level, Direction[]> = { 1: ['up'], 2: ['up', 'down'], 3: ['up', 'down', 'harmonic'] };

/** The opening of a tune that everybody has heard, for each rising interval. */
const TUNES: Record<number, string> = {
  1: '«Τα σαγόνια του καρχαρία»',
  2: '«Happy Birthday» (Hap-py **birth**)',
  3: '«Smoke on the Water»',
  4: '«When the Saints»',
  5: '«Amazing Grace»',
  6: '«Maria» (West Side Story)',
  7: '«Star Wars»',
  8: '«Black Orpheus»',
  9: '«Take the A Train»',
  10: '«Somewhere» (West Side Story)',
  11: '«Take On Me»',
  12: '«Over the Rainbow»',
};
export const earTune = (semis: number) => TUNES[semis].replaceAll('**', '');
export const EAR_HINT = 'Άκου τα ημιτόνια ένα ένα, από τη μία νότα ως την άλλη, και μέτρα πόσες φορές ανεβαίνει ή κατεβαίνει.';
/** Every semitone from the first note to the second. */
export function semitoneRun(q: EarQuestion): number[][] {
  const [a, b] = q.dir === 'down' ? [q.hi, q.lo] : [q.lo, q.hi];
  const step = q.dir === 'down' ? -1 : 1;
  return Array.from({ length: q.iv.semis + 1 }, (_, i) => [frequency(a) * 2 ** ((step * i) / 12)]);
}

function earQuestion(item: Item, lv: Level, rand: Rand): Question {
  const semis = +item.id.slice(4);
  const q = makeQuestion([semis], EAR_DIRS[lv], rand);
  const near = shuffle(earSemisAt(Math.max(lv, item.level) as Level).filter((s) => s !== semis), rand)
    .sort((a, b) => Math.abs(a - semis) - Math.abs(b - semis))
    .slice(0, 3);
  const name = (s: number) => EAR_INTERVALS.find((i) => i.semis === s)!;
  const label = (s: number) => (s === 6 ? 'τρίτονο' : name(s).name);
  const [a, b] = q.dir === 'down' ? [q.hi, q.lo] : [q.lo, q.hi];
  const staff: StaffSpec = q.dir === 'harmonic' ? { chords: [{ notes: [formatNote(a), formatNote(b)] }] } : { melodic: true, groups: [{ notes: [formatNote(a), formatNote(b)] }] };
  return {
    item,
    prompt: 'Ποιο διάστημα ακούς;',
    sub: { up: 'Ανιόν', down: 'Κατιόν', harmonic: 'Αρμονικό: μαζί' }[q.dir],
    sound: playOrder(q).map((g) => g.map(frequency)),
    harmonic: q.dir === 'harmonic',
    options: plain([semis, ...near].sort((x, y) => x - y).map(label)),
    answer: label(semis),
    hint: EAR_HINT,
    hintSound: semitoneRun(q),
    piano: [chordPart([a, b])],
    explain: `${label(semis)}: ${greekName(a)} ${q.dir === 'harmonic' ? '+' : '→'} ${greekName(b)}.${q.dir === 'up' ? ` Όπως αρχίζει το ${earTune(semis)}.` : ''}`,
    after: { ariaLabel: name(semis).name, ...staff },
    concept: true,
  };
}

/* ---------- the bank ---------- */

const listed = (skill: SkillId, rows: [string, Level, string][]): Item[] => rows.map(([id, level, label]) => ({ id: `${skill}:${id}`, skill, level, label }));

export const ITEMS: Item[] = [
  ...IV_LEVELS.flatMap(([level, codes]) => codes.map((c): Item => ({ id: `iv:${c}`, skill: 'iv', level, label: ivName(c) }))),
  ...MAJOR_KEYS.map((k): Item => ({ id: `keys:${k.fifths}`, skill: 'keys', level: keyLevel(k.fifths), label: `${majorName(k.tonic)} (${k.fifths === 0 ? '0' : sigTxt(k.fifths)})` })),
  ...CH_LEVELS.flatMap(([level, ids]) => ids.map((id): Item => ({ id: `ch:${id}`, skill: 'ch', level, label: chordType(id).symbol ? `${chordType(id).name} · ${chordType(id).symbol}` : chordType(id).name }))),
  ...ROMAN.map((d): Item => ({ id: `deg:${d}`, skill: 'deg', level: DEG_LEVEL[d], label: `Βαθμίδα ${d}` })),
  ...ROMAN.map((d): Item => ({ id: `fn:${d}`, skill: 'fn', level: FN_LEVEL[d], label: `Λειτουργία της ${d}` })),
  ...listed('gt', GT_ITEMS),
  ...listed('sc', SC_ITEMS),
  ...listed('rh', RH_ITEMS),
  ...(['treble', 'bass'] as const).flatMap((clef) =>
    notesAt(clef, 3).map((n): Item => {
      const step = (n.o - BOTTOM[clef].o) * 7 + n.l - BOTTOM[clef].l;
      return { id: noteItemId(clef, n), skill: 'note', level: stepLevel(step), label: `${GREEK[n.l]}${n.o}, κλειδί ${clef === 'treble' ? 'Σολ' : 'Φα'}` };
    }),
  ),
  ...EAR_LEVELS.flatMap(([level, ss]) => ss.map((s): Item => ({ id: `ear:${s}`, skill: 'ear', level, label: s === 6 ? 'Τρίτονο' : EAR_INTERVALS.find((i) => i.semis === s)!.name }))),
];

const BY_ID = new Map(ITEMS.map((i) => [i.id, i]));
export const itemById = (id: string) => BY_ID.get(id);
export const itemsOf = (skill: SkillId) => ITEMS.filter((i) => i.skill === skill);
/** Items named by lesson frontmatter: a skill ("gt"), an item ("sc:blue"), or the sharp/flat keys ("keys:+", "keys:-"). */
export const itemsMatching = (tokens: string[]) =>
  ITEMS.filter((i) => tokens.some((t) => t === i.skill || t === i.id || (t === 'keys:+' && /^keys:[1-7]$/.test(i.id)) || (t === 'keys:-' && /^keys:-/.test(i.id))));

export interface LessonRef {
  n: number;
  /** Heading id on the lesson page. */
  id: string;
}
/** Where each item is taught; the first match wins. Tested against the lesson headings. */
const TAUGHT: [RegExp, number, string][] = [
  [/^(iv|ear):/, 1, 'η-μέθοδος-σε-3-βήματα'],
  [/^ch:(maj|min|dim|aug)$/, 2, 'η-δομή'],
  [/^ch:/, 5, 'συγχορδίες-7ης-πάνω-στο-ντο'],
  [/^keys:-/, 5, 'οπλισμοί-με-υφέσεις-το-ποιηματάκι'],
  [/^keys:/, 3, 'ο-κανόνας-του-ποιηματακίου'],
  [/^deg:/, 6, 'οι-διατονικές-7ες'],
  [/^fn:/, 7, 'λειτουργίες-τονική-υποδεσπόζουσα-δεσπόζουσα'],
  [/^gt:(iiVI|next)$/, 9, 'η-άσκηση-iivi-σε-όλες-τις-τονικότητες'],
  [/^gt:(falls|stays)$/, 9, 'voice-leading'],
  [/^gt:minii$/, 9, 'autumn-leaves-δύο-iivi-με-ίδιο-οπλισμό'],
  [/^gt:lead$/, 9, 'προσαγωγέας-γιατί-το-φα'],
  [/^gt:/, 9, 'guide-tones-3η-και-7η'],
  [/^sc:rel/, 4, 'σχετική-ελάσσονα'],
  [/^sc:maj(penta|blue)$/, 3, 'πεντατονική-και-blues-κλίμακα'],
  [/^sc:avoid$/, 6, 'avoid-note'],
  [/^sc:/, 7, 'blues-κλίμακες'],
  [/^rh:(quarter)$/, 8, 'ισχυρά-και-ασθενή-μέρη'],
  [/^rh:(swing|trip)$/, 8, 'swing-τα-όγδοα-πάνω-στο-τρίηχο'],
  [/^rh:/, 8, 'τι-είναι-το-syncopation'],
];
export function taughtIn(itemId: string): LessonRef | undefined {
  const hit = TAUGHT.find(([re]) => re.test(itemId));
  return hit && { n: hit[1], id: hit[2] };
}

const MAKERS: Record<SkillId, (item: Item, lv: Level, rand: Rand) => Question> = {
  iv: ivQuestion,
  keys: keysQuestion,
  ch: chQuestion,
  deg: degQuestion,
  fn: fnQuestion,
  gt: gtQuestion,
  sc: scQuestion,
  rh: rhQuestion,
  note: noteQuestion,
  ear: earQuestion,
};

/** A fresh question for an item, at the difficulty of `lv` (never below the item's own level). */
export function ask(item: Item, lv: Level, rand: Rand = Math.random): Question {
  return MAKERS[item.skill](item, Math.max(lv, item.level) as Level, rand);
}

