/**
 * Music core: notes, intervals, key signatures, scales and chord spelling.
 * Pure data and functions: no DOM, safe at build time and in the browser.
 *
 * A note is a diatonic letter (0 = C … 6 = B), an alteration in semitones
 * (−2 … +2) and an octave (scientific pitch: C4 = middle C).
 */

export interface Note {
  /** Letter index: 0 C, 1 D, 2 E, 3 F, 4 G, 5 A, 6 B. */
  l: number;
  /** Alteration: −2 𝄫, −1 ♭, 0 ♮, +1 ♯, +2 𝄪. */
  a: number;
  /** Octave, scientific pitch notation. */
  o: number;
}

export const GREEK = ['Ντο', 'Ρε', 'Μι', 'Φα', 'Σολ', 'Λα', 'Σι'] as const;
export const LATIN = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const;
/** Semitones of the natural letters above C. */
export const NATURAL = [0, 2, 4, 5, 7, 9, 11] as const;

/** Text accidentals for names (♮ is never written in a name). */
export const ACC_TEXT: Record<number, string> = { [-2]: '𝄫', [-1]: '♭', 0: '', 1: '♯', 2: '𝄪' };
/** Accidental glyphs for the staff (Noto Music code points). */
export const ACC_GLYPH: Record<number, string> = {
  [-2]: '\u{1D12B}',
  [-1]: '♭',
  0: '♮',
  1: '♯',
  2: '\u{1D12A}',
};

const mod = (n: number, m: number) => ((n % m) + m) % m;

export const note = (l: number, a = 0, o = 4): Note => ({ l, a, o });

/** Absolute pitch in semitones (C0 = 0). */
export const semitones = (n: Note) => n.o * 12 + NATURAL[n.l] + n.a;
/** Absolute diatonic position (C0 = 0). */
export const diatonic = (n: Note) => n.o * 7 + n.l;

export const greekName = (n: Note) => GREEK[n.l] + ACC_TEXT[n.a];
export const latinName = (n: Note) => LATIN[n.l] + ACC_TEXT[n.a];

export const sameNote = (x: Note, y: Note) => x.l === y.l && x.a === y.a && x.o === y.o;
/** Same letter and alteration, any octave. */
export const samePitchClassName = (x: Note, y: Note) => x.l === y.l && x.a === y.a;

/** Diatonic step up by `k` letters; the result is natural (a = 0). */
export function stepUp(n: Note, k: number): Note {
  const d = n.l + k;
  return { l: mod(d, 7), a: 0, o: n.o + Math.floor(d / 7) };
}

/**
 * The note `k` letters above `root` that lies `semis` semitones above it.
 * This is how every interval and chord is spelled: names first, then the
 * alteration that makes the size right.
 */
export function spell(root: Note, k: number, semis: number): Note {
  const t = stepUp(root, k);
  t.a = semitones(root) + semis - semitones(t);
  return t;
}

/* ---------- parsing: "C4", "Eb4", "F##5", "Bbb4", "En4" ---------- */

export interface ParsedNote extends Note {
  /** True when the source wrote `n` (an explicit ♮). */
  natural: boolean;
}

const NOTE_RE = /^([A-G])(##|#|bb|b|n)?(-?\d)$/;
const ACC_PARSE: Record<string, number> = { '##': 2, '#': 1, '': 0, n: 0, b: -1, bb: -2 };

export function parseNote(src: string): ParsedNote {
  const m = NOTE_RE.exec(src.trim());
  if (!m) throw new Error(`Invalid note "${src}" (expected e.g. C4, Eb4, F#5, Bbb4, En4)`);
  const acc = m[2] ?? '';
  return { l: LATIN.indexOf(m[1] as (typeof LATIN)[number]), a: ACC_PARSE[acc], o: Number(m[3]), natural: acc === 'n' };
}

export function formatNote(n: Note): string {
  const acc = { [-2]: 'bb', [-1]: 'b', 0: '', 1: '#', 2: '##' }[n.a];
  if (acc === undefined) throw new Error(`Unsupported alteration ${n.a}`);
  return LATIN[n.l] + acc + n.o;
}

/* ---------- intervals ---------- */

export type IntervalQuality = 'μικρή' | 'μεγάλη' | 'καθαρή' | 'ελαττωμένη' | 'αυξημένη' | 'διπλά ελαττωμένη' | 'διπλά αυξημένη';

/** Interval numbers 1–8: semitones of the major/perfect form and its family. */
export const INTERVAL_REF: Record<number, { semis: number; perfect: boolean }> = {
  1: { semis: 0, perfect: true },
  2: { semis: 2, perfect: false },
  3: { semis: 4, perfect: false },
  4: { semis: 5, perfect: true },
  5: { semis: 7, perfect: true },
  6: { semis: 9, perfect: false },
  7: { semis: 11, perfect: false },
  8: { semis: 12, perfect: true },
};

const PERFECT_Q: Record<number, IntervalQuality> = {
  [-2]: 'διπλά ελαττωμένη',
  [-1]: 'ελαττωμένη',
  0: 'καθαρή',
  1: 'αυξημένη',
  2: 'διπλά αυξημένη',
};
const MAJOR_Q: Record<number, IntervalQuality> = {
  [-3]: 'διπλά ελαττωμένη',
  [-2]: 'ελαττωμένη',
  [-1]: 'μικρή',
  0: 'μεγάλη',
  1: 'αυξημένη',
  2: 'διπλά αυξημένη',
};

export interface Interval {
  /** 1 = unison … 8 = octave (simple intervals only). */
  number: number;
  quality: IntervalQuality;
  semis: number;
}

/** Interval from `lo` up to `hi` (must be ascending and within an octave). */
export function intervalBetween(lo: Note, hi: Note): Interval {
  const number = diatonic(hi) - diatonic(lo) + 1;
  const semis = semitones(hi) - semitones(lo);
  const ref = INTERVAL_REF[number];
  if (!ref) throw new Error(`Only simple ascending intervals (1–8) are supported, got ${number}`);
  const diff = semis - ref.semis;
  const quality = (ref.perfect ? PERFECT_Q : MAJOR_Q)[diff];
  if (!quality) throw new Error(`No quality for ${number} with ${semis} semitones`);
  return { number, quality, semis };
}

/** The note a given interval above `root`, e.g. intervalUp(C4, 3, 'μικρή') = E♭4. */
export function intervalUp(root: Note, number: number, quality: IntervalQuality): Note {
  const ref = INTERVAL_REF[number];
  if (!ref) throw new Error(`Unsupported interval number ${number}`);
  const table = ref.perfect ? PERFECT_Q : MAJOR_Q;
  const entry = Object.entries(table).find(([, q]) => q === quality);
  if (!entry) throw new Error(`${number}η cannot be ${quality}`);
  return spell(root, number - 1, ref.semis + Number(entry[0]));
}

/* ---------- key signatures and major keys ---------- */

/** Order in which sharps / flats enter a key signature (letter indices). */
export const SHARP_ORDER = [3, 0, 4, 1, 5, 2, 6] as const; // F C G D A E B
export const FLAT_ORDER = [6, 2, 5, 1, 4, 0, 3] as const; // B E A D G C F

/** Alteration a key signature (+n sharps / −n flats) gives a letter. */
export function keyAccidental(fifths: number, l: number): number {
  if (fifths > 0) return SHARP_ORDER.slice(0, fifths).includes(l as never) ? 1 : 0;
  if (fifths < 0) return FLAT_ORDER.slice(0, -fifths).includes(l as never) ? -1 : 0;
  return 0;
}

/** The accidentals of a key signature, in order (octave-less, o = 0). */
export function keySignature(fifths: number): Note[] {
  if (fifths > 0) return SHARP_ORDER.slice(0, fifths).map((l) => note(l, 1, 0));
  return FLAT_ORDER.slice(0, -fifths).map((l) => note(l, -1, 0));
}

export interface MajorKey {
  tonic: Note;
  /** +n sharps, −n flats. */
  fifths: number;
}

/** The 15 major keys, from C♭ (7♭) to C♯ (7♯). */
export const MAJOR_KEYS: MajorKey[] = Array.from({ length: 15 }, (_, i) => {
  const fifths = i - 7;
  // Each fifth up moves the tonic 4 letters up; the alteration follows the signature.
  const l = mod(fifths * 4, 7);
  return { fifths, tonic: note(l, keyAccidental(fifths, l), 4) };
});

/** Signature of the major key on `tonic`, or undefined if it is not one of the 15. */
export function majorKeyFifths(tonic: Note): number | undefined {
  return MAJOR_KEYS.find((k) => samePitchClassName(k.tonic, tonic))?.fifths;
}

const MAJOR_STEPS = [0, 2, 4, 5, 7, 9, 11, 12];

/** Major scale from `tonic` up to its octave (8 notes). */
export function majorScale(tonic: Note): Note[] {
  return MAJOR_STEPS.map((s, i) => spell(tonic, i, s));
}

/* ---------- chords ---------- */

export interface ChordType {
  id: string;
  /** Greek name, as used in lessons. */
  name: string;
  /** Latin suffix after the root, e.g. "m7", "ø7". */
  symbol: string;
  /** Semitones above the root of the 3rd, 5th and (optionally) 7th. */
  semis: number[];
  /** How the chord is built, in words. */
  recipe: string;
}

export const CHORD_TYPES: ChordType[] = [
  { id: 'maj', name: 'μείζονα', symbol: '', semis: [4, 7], recipe: '3η μεγάλη + 5η καθαρή' },
  { id: 'min', name: 'ελάσσονα', symbol: 'm', semis: [3, 7], recipe: '3η μικρή + 5η καθαρή' },
  { id: 'dim', name: 'ελαττωμένη', symbol: 'dim', semis: [3, 6], recipe: '3η μικρή + 5η ελαττωμένη' },
  { id: 'aug', name: 'αυξημένη', symbol: 'aug', semis: [4, 8], recipe: '3η μεγάλη + 5η αυξημένη' },
  { id: 'maj7', name: 'ματζόρε 7ης', symbol: 'maj7', semis: [4, 7, 11], recipe: 'μείζονα + 7η μεγάλη' },
  { id: 'dom7', name: '7ης (δεσπόζουσας)', symbol: '7', semis: [4, 7, 10], recipe: 'μείζονα + 7η μικρή' },
  { id: 'm7', name: 'μινόρε 7ης', symbol: 'm7', semis: [3, 7, 10], recipe: 'ελάσσονα + 7η μικρή' },
  { id: 'm7b5', name: 'ημιελαττωμένη', symbol: 'ø7', semis: [3, 6, 10], recipe: 'ελαττωμένη + 7η μικρή' },
  { id: 'dim7', name: 'ελαττωμένη 7ης', symbol: 'dim7', semis: [3, 6, 9], recipe: 'ελαττωμένη + 7η ελαττωμένη' },
  { id: 'mMaj7', name: 'μινόρε με ματζόρε 7η', symbol: 'mMaj7', semis: [3, 7, 11], recipe: 'ελάσσονα + 7η μεγάλη' },
];

export function chordType(id: string): ChordType {
  const t = CHORD_TYPES.find((c) => c.id === id);
  if (!t) throw new Error(`Unknown chord type "${id}"`);
  return t;
}

/** Root position, stacked in thirds: root, 3rd, 5th (, 7th). */
export function buildChord(root: Note, type: ChordType | string): Note[] {
  const t = typeof type === 'string' ? chordType(type) : type;
  return [root, ...t.semis.map((s, j) => spell(root, 2 * (j + 1), s))];
}

export const chordSymbol = (root: Note, type: ChordType | string) =>
  latinName(root) + (typeof type === 'string' ? chordType(type) : type).symbol;

/* ---------- diatonic seventh chords of a major key ---------- */

export const ROMAN = ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii'] as const;
const DIATONIC_7TH_TYPES = ['maj7', 'm7', 'm7', 'maj7', 'dom7', 'm7', 'm7b5'] as const;

export interface DiatonicChord {
  degree: (typeof ROMAN)[number];
  root: Note;
  type: ChordType;
  symbol: string;
  notes: Note[];
}

export function diatonicSevenths(tonic: Note): DiatonicChord[] {
  return majorScale(tonic)
    .slice(0, 7)
    .map((root, i) => {
      const type = chordType(DIATONIC_7TH_TYPES[i]);
      return { degree: ROMAN[i], root, type, symbol: chordSymbol(root, type), notes: buildChord(root, type) };
    });
}

/* ---------- ii–V–I guide-tone cycle (Μάθημα 9) ---------- */

/**
 * Tonics of the cycle: from each Imaj7 the left hand steps up a semitone and
 * lands on the ii of the key a semitone lower, so the keys go down chromatically.
 */
export const CYCLE_TONICS: Note[] = [
  note(0), note(6), note(6, -1), note(5), note(5, -1), note(4),
  note(4, -1), note(3), note(2), note(2, -1), note(1), note(1, -1),
];

export interface CycleChord {
  degree: 'ii' | 'V' | 'I';
  symbol: string;
  /** Left hand: the root, between F2 and E3 (no ledger lines on the bass staff). */
  root: Note;
  /** Right hand: the 3rd and 7th, low note first. */
  rh: [Note, Note];
  /** Which right-hand voices moved by step from the previous chord. */
  moved: [boolean, boolean];
  /** Index of the voice that jumped up an octave (position change), if any. */
  swapped?: number;
  /** True for the 3rd (lower) voice being the 3rd of the chord: position A. */
  thirdBelow: boolean;
}

export interface CycleKey {
  tonic: Note;
  chords: [CycleChord, CycleChord, CycleChord];
}

/** `pc` (letter + accidental) in the octave closest to semitone `ref`. */
function nearestOctave(pc: Note, ref: number): Note {
  const base = { l: pc.l, a: pc.a, o: 0 };
  const o = Math.round((ref - semitones(base)) / 12);
  return { ...base, o };
}

/** The right hand stays at or above this (middle C). */
export const RH_FLOOR = note(0, 0, 4);
const BASS_LOW = semitones(note(3, 0, 2)); // F2

/**
 * The ii–V–I cycle through all keys with left-hand roots and right-hand guide tones.
 * Each voice moves to the nearest note of the next chord; at a ii, if the coming
 * Imaj7 would take the low voice under middle C, that voice jumps up an octave.
 */
export function guideToneCycle(tonics: Note[] = CYCLE_TONICS): CycleKey[] {
  const floor = semitones(RH_FLOOR);
  let prev: [Note, Note] | undefined;
  return tonics.map((tonic) => {
    const specs = [
      { degree: 'ii', root: spell(tonic, 1, 2), type: 'm7' },
      { degree: 'V', root: spell(tonic, 4, 7), type: 'dom7' },
      { degree: 'I', root: tonic, type: 'maj7' },
    ] as const;
    const chords = specs.map(({ degree, root, type }) => {
      const c = buildChord(root, type);
      const [third, seventh] = [c[1], c[3]];
      let rh: [Note, Note];
      let moved: [boolean, boolean] = [false, false];
      let swapped: number | undefined;
      if (!prev) {
        const lo = nearestOctave(third, floor + 6);
        while (semitones(lo) < floor) lo.o++;
        const hi = nearestOctave(seventh, semitones(lo) + 6);
        rh = [lo, hi];
      } else {
        const p = prev;
        const cost = (x: Note, y: Note) => Math.abs(semitones(x) - semitones(p[0])) + Math.abs(semitones(y) - semitones(p[1]));
        const a: [Note, Note] = [nearestOctave(third, semitones(p[0])), nearestOctave(seventh, semitones(p[1]))];
        const b: [Note, Note] = [nearestOctave(seventh, semitones(p[0])), nearestOctave(third, semitones(p[1]))];
        rh = cost(...a) <= cost(...b) ? a : b;
        moved = [semitones(rh[0]) !== semitones(p[0]), semitones(rh[1]) !== semitones(p[1])];
        // Both voices fall a semitone on the way to the I: make room first.
        if (degree === 'ii' && semitones(rh[0]) - 1 < floor) {
          rh = [rh[1], { ...rh[0], o: rh[0].o + 1 }];
          swapped = 1;
          moved = [false, false];
        }
      }
      const r = nearestOctave(root, BASS_LOW + 5);
      while (semitones(r) < BASS_LOW) r.o++;
      while (semitones(r) > BASS_LOW + 11) r.o--;
      prev = rh;
      const thirdBelow = rh[0].l === third.l && rh[0].a === third.a;
      return { degree, symbol: chordSymbol(root, type), root: r, rh, moved, swapped, thirdBelow } as CycleChord;
    });
    return { tonic, chords: chords as CycleKey['chords'] };
  });
}

/* ---------- functions, minor scales, blues (Μαθήματα 3, 4, 6, 7, 9) ---------- */

export type HarmonicFunction = 'τονική' | 'υποδεσπόζουσα' | 'δεσπόζουσα';

/** Without the scale's 4th → tonic; with the 4th only → subdominant; with the 4th and the 7th → dominant. */
export function harmonicFunction(tonic: Note, chord: DiatonicChord): HarmonicFunction {
  const scale = majorScale(tonic);
  const has = (n: Note) => chord.notes.some((x) => samePitchClassName(x, n));
  if (!has(scale[3])) return 'τονική';
  return has(scale[6]) ? 'δεσπόζουσα' : 'υποδεσπόζουσα';
}

const MINOR_STEPS = [0, 2, 3, 5, 7, 8, 10, 12];
/** Natural minor from `tonic` up to its octave (8 notes). */
export const naturalMinor = (tonic: Note): Note[] => MINOR_STEPS.map((s, i) => spell(tonic, i, s));
/** The relative minor's tonic: the 6th degree of the major scale. */
export const relativeMinor = (tonic: Note): Note => majorScale(tonic)[5];
/** The raised 7th of a minor key: a semitone under the tonic. */
export const minorLeadingTone = (tonic: Note): Note => spell(tonic, 6, 11);
/** The blue note of a minor blues scale (5η ελαττωμένη). */
export const blueNote = (tonic: Note): Note => spell(tonic, 4, 6);

/* ---------- jazz harmony (src/content/minis) ---------- */

/** The seven modes, by the degree of the major scale they start on. */
export const MODES = ['ιώνιος', 'δώριος', 'φρύγιος', 'λύδιος', 'μιξολύδιος', 'αιόλιος', 'λόκριος'] as const;
/** The major scale of `tonic` from its degree `i` (0–6) up to the octave: 8 notes. */
export function modeOf(tonic: Note, i: number): Note[] {
  const s = majorScale(tonic).slice(0, 7);
  return [...s.slice(i), ...s.slice(0, i + 1).map((n) => ({ ...n, o: n.o + 1 }))];
}

const MELODIC_MINOR_STEPS = [0, 2, 3, 5, 7, 9, 11, 12];
/** Melodic minor, ascending form both ways, as jazz uses it. */
export const melodicMinor = (tonic: Note): Note[] => MELODIC_MINOR_STEPS.map((s, i) => spell(tonic, i, s));
/** Natural minor with the leading tone. */
export const harmonicMinor = (tonic: Note): Note[] => naturalMinor(tonic).map((n, i) => (i === 6 ? minorLeadingTone(tonic) : n));

/** Tensions above a root: letters up, semitones up. */
export const TENSIONS = {
  '♭9': [8, 13],
  '9': [8, 14],
  '♯9': [8, 15],
  '11': [10, 17],
  '♯11': [10, 18],
  '♭13': [12, 20],
  '13': [12, 21],
} as const;
export type Tension = keyof typeof TENSIONS;
export const tension = (root: Note, t: Tension): Note => spell(root, TENSIONS[t][0], TENSIONS[t][1]);

/** Rootless left-hand voicings. A starts on the 3rd, B on the 7th; a dominant takes 13 for 5. */
export function rootless(root: Note, type: 'm7' | 'dom7' | 'maj7', form: 'A' | 'B'): Note[] {
  const [, third, fifth, seventh] = buildChord(root, type);
  const colour = type === 'dom7' ? spell(root, 5, 9) : fifth;
  const up = (n: Note): Note => ({ ...n, o: n.o + 1 });
  const nine = tension(root, '9');
  return form === 'A' ? [third, colour, seventh, nine] : [seventh, nine, up(third), up(colour)];
}

/** Roots as jazz charts write them, one per pitch class. */
const CHART_ROOTS: [number, number][] = [[0, 0], [1, -1], [1, 0], [2, -1], [2, 0], [3, 0], [4, -1], [4, 0], [5, -1], [5, 0], [6, -1], [6, 0]];
/** The dominant a tritone away: a semitone above where the original resolves. */
export function tritoneSub(root: Note): Note {
  const s = semitones(root) + 6;
  const [l, a] = CHART_ROOTS[mod(s, 12)];
  return note(l, a, Math.floor(s / 12));
}

/** The dominant seventh that leads to `target`: a fifth above it. */
export const dominantOf = (target: Note): Note[] => buildChord(spell(target, 4, 7), 'dom7');

export interface BluesBar {
  chords: { root: Note; type: string; symbol: string }[];
}
/** The standard twelve-bar jazz blues. */
export function jazzBlues(tonic: Note): BluesBar[] {
  const at = (k: number, semis: number, type: string) => {
    const root = spell(tonic, k, semis);
    return { root, type, symbol: chordSymbol(root, type) };
  };
  const I = at(0, 0, 'dom7');
  const IV = at(3, 5, 'dom7');
  const V = at(4, 7, 'dom7');
  const VI = at(5, 9, 'dom7');
  const ii = at(1, 2, 'm7');
  return [[I], [IV], [I], [at(4, 7, 'm7'), I], [IV], [IV], [I], [VI], [ii], [V], [I, VI], [ii, V]].map((chords) => ({ chords }));
}
