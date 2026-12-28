/**
 * The question bank: every piece of knowledge the app can test ("item"), grouped
 * in skills with three levels, and a generator that turns an item into a fresh
 * multiple-choice question. Pure: music data from music.ts, no DOM, no storage.
 */
import { EAR_INTERVALS, frequency, makeQuestion, playOrder, type Direction } from './ear';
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

export function explainInterval(lo: Note, hi: Note, n: number, q: string): string {
  const ref = INTERVAL_REF[n];
  const semis = semitones(hi) - semitones(lo);
  const diff = semis - ref.semis;
  const letters = Array.from({ length: n }, (_, i) => GREEK[(lo.l + i) % 7]).join('-');
  return (
    `${greekName(lo)}–${greekName(hi)} = ${n}η ${q}. Ονόματα: ${letters} → ${n}η. Ημιτόνια: ${semis}. Η ${n}η ${ref.perfect ? 'καθαρή' : 'μεγάλη'} έχει ${ref.semis}, ` +
    (diff === 0 ? 'άρα ίδιο μέγεθος.' : `άρα ${diff > 0 ? '+' : '−'}${Math.abs(diff)} → ${q}.`)
  );
}

function ivQuestion(item: Item, lv: Level, rand: Rand): Question {
  const code = item.id.slice(3);
  const { lo, hi } = intervalPair(code, lv, rand);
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
    staff: { ariaLabel: 'Διάστημα', melodic: true, groups: [{ notes: [formatNote(lo), formatNote(hi)] }] },
    options: plain(opts.map(ivName)),
    answer: ivName(code),
    explain: explainInterval(lo, hi, +code[0], Q_CODE[code[1]]),
    concept: true,
  };
}

/* ---------- key signatures ---------- */

const sigTxt = (f: number) => (f === 0 ? 'Καμία' : f > 0 ? `${f}♯` : `${-f}♭`);
const sigNotes = (f: number) => (f > 0 ? SHARP_ORDER.slice(0, f).map((l) => `${GREEK[l]}♯`) : FLAT_ORDER.slice(0, -f).map((l) => `${GREEK[l]}♭`)).join(' ');
const keyByFifths = (f: number) => MAJOR_KEYS.find((k) => k.fifths === f)!;
export const keyLevel = (f: number): Level => (Math.abs(f) <= 2 ? 1 : Math.abs(f) <= 4 ? 2 : 3);

function keysQuestion(item: Item, _lv: Level, rand: Rand): Question {
  const f = +item.id.slice(5);
  const k = keyByFifths(f);
  const near = shuffle([f - 1, f + 1, f === 0 ? 2 : -f, f - 2, f + 2].filter((x) => x !== f && Math.abs(x) <= 7), rand);
  const opts = [f, ...new Set(near)].slice(0, 4).sort((a, b) => a - b);
  const explain = `Η ${majorName(k.tonic)} έχει ${f === 0 ? 'καμία αλλοίωση' : `${sigTxt(f)}: ${sigNotes(f)}`}.`;
  if (f !== 0 && rand() < 0.5) {
    return {
      item,
      prompt: 'Ποια μείζονα έχει αυτόν τον οπλισμό;',
      staff: { ariaLabel: `Οπλισμός με ${sigTxt(f)}`, key: f },
      options: plain(opts.map((x) => majorName(keyByFifths(x).tonic))),
      answer: majorName(k.tonic),
      explain,
    };
  }
  return {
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

function chQuestion(item: Item, lv: Level, rand: Rand): Question {
  const type = chordType(item.id.slice(3));
  const root = pick(chordRootsAt(lv).filter((r) => buildChord(r, type).every((n) => Math.abs(n.a) <= 1)), rand);
  const notes = buildChord(root, type);
  const symbol = latinName(root) + type.symbol;
  const family = shuffle(CHORD_TYPES.filter((t) => t !== type && t.semis.length === type.semis.length), rand);
  const explain = `${symbol} = ${names(notes)}. Συνταγή: ${type.recipe} (ημιτόνια από τη ρίζα: ${type.semis.join(', ')}).`;
  const staff: StaffSpec = { ariaLabel: 'Συγχορδία', chords: [{ notes: notes.map(formatNote) }] };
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
  const explain = `Στη ${majorName(tonic)} η ${d} είναι ${c.symbol} (${names(c.notes)}). Το μοτίβο είναι πάντα: maj7, m7, m7, maj7, 7, m7, ø7.`;
  if (rand() < 0.5) {
    const i = ROMAN.indexOf(d);
    const others = shuffle(ROMAN.filter((x) => x !== d), rand).slice(0, 3);
    return {
      item,
      prompt: `Τι βαθμίδα είναι η ${c.symbol} στη ${majorName(tonic)};`,
      options: plain([ROMAN[i], ...others].sort((a, b) => ROMAN.indexOf(a) - ROMAN.indexOf(b))),
      answer: d,
      explain,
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
      explain: `Στη ${majorName(tonic)}: ii = ${ii.symbol}, V = ${V.symbol}, I = ${I.symbol}. Είδη πάντα m7 → 7 → maj7.`,
    };
  }
  if (kind === 'm7' || kind === 'dom7' || kind === 'maj7') {
    const c = { m7: ii, dom7: V, maj7: I }[kind];
    const [r, t3, t5, t7] = c.notes;
    const pair = (a: Note, b: Note) => `${greekName(a)} + ${greekName(b)}`;
    const flip3 = spell(r, 2, kind === 'm7' ? 4 : 3);
    const flip7 = spell(r, 6, kind === 'maj7' ? 10 : 11);
    return {
      item,
      prompt: `Ποια είναι τα guide tones της ${c.symbol};`,
      sub: '3η + 7η',
      options: plain(withWrong(pair(t3, t7), shuffle([pair(t3, t5), pair(flip3, t7), pair(t3, flip7), pair(t5, t7)], rand), rand)),
      answer: pair(t3, t7),
      explain: `${c.symbol} = ${names(c.notes)}. 3η: ${greekName(t3)}, 7η: ${greekName(t7)}.`,
      after: { ariaLabel: c.symbol, chords: [{ label: c.symbol, notes: c.notes.map((n, i) => formatNote(n) + (i === 1 || i === 3 ? ':accent' : '')) }] },
    };
  }
  if (kind === 'falls' || kind === 'stays') {
    const [a, b] = rand() < 0.5 ? [ii, V] : [V, I];
    const third = a.notes[1];
    const seventh = a.notes[3];
    const right = kind === 'falls' ? seventh : third;
    const target = kind === 'falls' ? b.notes[1] : b.notes[3];
    return {
      item,
      prompt: `${a.symbol} → ${b.symbol}: ποια νότα του δεξιού ${kind === 'falls' ? 'κατεβαίνει ημιτόνιο' : 'μένει ίδια'};`,
      sub: 'Το δεξί παίζει 3η + 7η',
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
      explain: `${root}ø7 (= ${root}m7♭5): ${names(buildChord(scale[1], 'm7b5'))}. Η 5η είναι ελαττωμένη, γιατί η κλίμακα έχει ${greekName(scale[5])}.`,
    };
  }
  const lead = minorLeadingTone(minor);
  return {
    item,
    prompt: `Ποιος είναι ο προσαγωγέας στη ${minorName(minor)};`,
    options: plain(withWrong(greekName(lead), shuffle([scale[6], scale[1], scale[4], scale[5]].map(greekName), rand), rand)),
    answer: greekName(lead),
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
      explain: `Η ${minorName(minor)}: 3 ημιτόνια κάτω από το ${greekName(major)}, με τον ίδιο οπλισμό (${sigTxt(k.fifths).toLowerCase()}).`,
    };
  }
  if (kind === 'relmaj') {
    return {
      item,
      prompt: `Ποια είναι η σχετική μείζονα της ${greekName(minor)} ελάσσονας;`,
      options: plain(withWrong(majorName(major), shuffle([nat[3], nat[5], nat[6], minor], rand).map(majorName), rand)),
      answer: majorName(major),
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
      explain: `Η 5η ελαττωμένη, 6 ημιτόνια πάνω από το ${greekName(minor)}: ${greekName(blue)}. Βρίσκεται ανάμεσα στην 4η (${greekName(nat[3])}) και την 5η (${greekName(nat[4])}).`,
    };
  }
  if (kind === 'avoid') {
    return {
      item,
      prompt: `Ποια είναι η avoid note στη ${majorName(major)};`,
      options: plain(withWrong(greekName(scale[3]), shuffle(degrees([scale[1], scale[2], scale[5], scale[6]]), rand), rand)),
      answer: greekName(scale[3]),
      explain: `Η 4η βαθμίδα, ${greekName(scale[3])}: τρίβεται με την 3η (${greekName(scale[2])}) πάνω στην τονική.`,
    };
  }
  const blues = (n: Note) => `${greekName(n)} ελάσσονα blues`;
  return {
    item,
    prompt: `Η ${greekName(major)} μείζονα blues έχει τις ίδιες νότες με ποια;`,
    options: plain(withWrong(blues(minor), shuffle([scale[1], scale[2], major, scale[4]], rand).map(blues), rand)),
    answer: blues(minor),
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
    explain: `${label(semis)}: ${greekName(a)} ${q.dir === 'harmonic' ? '+' : '→'} ${greekName(b)}.`,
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

