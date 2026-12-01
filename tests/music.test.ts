import { describe, expect, it } from 'vitest';
import {
  buildChord,
  chordSymbol,
  CHORD_TYPES,
  diatonicSevenths,
  formatNote,
  greekName,
  intervalBetween,
  intervalUp,
  keySignature,
  latinName,
  MAJOR_KEYS,
  majorKeyFifths,
  majorScale,
  parseNote,
  type Note,
} from '../src/lib/music';

const n = (s: string): Note => {
  const { l, a, o } = parseNote(s);
  return { l, a, o };
};
const names = (ns: Note[]) => ns.map(greekName).join(' ');

describe('parseNote / formatNote', () => {
  it('parses letters, accidentals, octaves', () => {
    expect(parseNote('C4')).toEqual({ l: 0, a: 0, o: 4, natural: false });
    expect(parseNote('Eb4')).toEqual({ l: 2, a: -1, o: 4, natural: false });
    expect(parseNote('F##5')).toEqual({ l: 3, a: 2, o: 5, natural: false });
    expect(parseNote('Bbb4')).toEqual({ l: 6, a: -2, o: 4, natural: false });
    expect(parseNote('En4')).toEqual({ l: 2, a: 0, o: 4, natural: true });
  });
  it('rejects junk', () => {
    for (const s of ['H4', 'C', 'Cx4', 'C#b4', '']) expect(() => parseNote(s)).toThrow();
  });
  it('round-trips', () => {
    for (const s of ['C4', 'Eb4', 'F##5', 'Bbb2', 'G#3']) expect(formatNote(n(s))).toBe(s);
  });
});

describe('major keys and signatures', () => {
  const expected: [string, number, string][] = [
    ['Ντο♭', -7, 'Σι♭ Μι♭ Λα♭ Ρε♭ Σολ♭ Ντο♭ Φα♭'],
    ['Σολ♭', -6, 'Σι♭ Μι♭ Λα♭ Ρε♭ Σολ♭ Ντο♭'],
    ['Ρε♭', -5, 'Σι♭ Μι♭ Λα♭ Ρε♭ Σολ♭'],
    ['Λα♭', -4, 'Σι♭ Μι♭ Λα♭ Ρε♭'],
    ['Μι♭', -3, 'Σι♭ Μι♭ Λα♭'],
    ['Σι♭', -2, 'Σι♭ Μι♭'],
    ['Φα', -1, 'Σι♭'],
    ['Ντο', 0, ''],
    ['Σολ', 1, 'Φα♯'],
    ['Ρε', 2, 'Φα♯ Ντο♯'],
    ['Λα', 3, 'Φα♯ Ντο♯ Σολ♯'],
    ['Μι', 4, 'Φα♯ Ντο♯ Σολ♯ Ρε♯'],
    ['Σι', 5, 'Φα♯ Ντο♯ Σολ♯ Ρε♯ Λα♯'],
    ['Φα♯', 6, 'Φα♯ Ντο♯ Σολ♯ Ρε♯ Λα♯ Μι♯'],
    ['Ντο♯', 7, 'Φα♯ Ντο♯ Σολ♯ Ρε♯ Λα♯ Μι♯ Σι♯'],
  ];

  it('has exactly the 15 major keys', () => {
    expect(MAJOR_KEYS.map((k) => [greekName(k.tonic), k.fifths])).toEqual(expected.map(([t, f]) => [t, f]));
  });

  it.each(expected)('%s μείζονα: %i → %s', (tonic, fifths, sig) => {
    expect(names(keySignature(fifths))).toBe(sig);
    const key = MAJOR_KEYS.find((k) => greekName(k.tonic) === tonic)!;
    expect(majorKeyFifths(key.tonic)).toBe(fifths);
  });

  it.each(MAJOR_KEYS.map((k) => [greekName(k.tonic), k] as const))(
    'the scale of %s uses exactly the signature accidentals',
    (_, k) => {
      const scale = majorScale(k.tonic);
      expect(scale).toHaveLength(8);
      expect(scale[7]).toEqual({ ...k.tonic, o: k.tonic.o + 1 });
      // Seven distinct letters.
      expect(new Set(scale.slice(0, 7).map((x) => x.l)).size).toBe(7);
      const altered = scale.slice(0, 7).filter((x) => x.a !== 0);
      expect(altered).toHaveLength(Math.abs(k.fifths));
      expect(altered.every((x) => x.a === Math.sign(k.fifths))).toBe(true);
    },
  );

  it('spells E♭ major', () => {
    expect(names(majorScale(n('Eb4')))).toBe('Μι♭ Φα Σολ Λα♭ Σι♭ Ντο Ρε Μι♭');
  });

  it('returns undefined for non-keys', () => {
    expect(majorKeyFifths(n('D#4'))).toBeUndefined();
  });
});

describe('diatonic seventh chords', () => {
  it('Σολ μείζονα: Gmaj7 Am7 Bm7 Cmaj7 D7 Em7 F♯ø7', () => {
    const ch = diatonicSevenths(n('G4'));
    expect(ch.map((c) => c.symbol)).toEqual(['Gmaj7', 'Am7', 'Bm7', 'Cmaj7', 'D7', 'Em7', 'F♯ø7']);
    expect(ch.map((c) => c.degree)).toEqual(['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii']);
    expect(names(ch[4].notes)).toBe('Ρε Φα♯ Λα Ντο');
    expect(names(ch[6].notes)).toBe('Φα♯ Λα Ντο Μι');
  });

  it('Ντο μείζονα: V is G7 (7ης), not Gmaj7', () => {
    const ch = diatonicSevenths(n('C4'));
    expect(ch.map((c) => c.symbol)).toEqual(['Cmaj7', 'Dm7', 'Em7', 'Fmaj7', 'G7', 'Am7', 'Bø7']);
  });

  it('every chord in every key stays inside the key', () => {
    for (const k of MAJOR_KEYS) {
      const scale = majorScale(k.tonic).slice(0, 7);
      for (const c of diatonicSevenths(k.tonic)) {
        for (const x of c.notes) expect(scale.some((s) => s.l === x.l && s.a === x.a)).toBe(true);
      }
    }
  });

  it('Ρε♭ μείζονα', () => {
    const ch = diatonicSevenths(n('Db4'));
    expect(ch.map((c) => c.symbol)).toEqual(['D♭maj7', 'E♭m7', 'Fm7', 'G♭maj7', 'A♭7', 'B♭m7', 'Cø7']);
  });
});

describe('chord spelling', () => {
  it('B♭dim7 = Σι♭ Ρε♭ Φα♭ Λα𝄫', () => {
    expect(names(buildChord(n('Bb4'), 'dim7'))).toBe('Σι♭ Ρε♭ Φα♭ Λα𝄫');
    expect(chordSymbol(n('Bb4'), 'dim7')).toBe('B♭dim7');
  });

  it('all ten types from Ντο', () => {
    const got = Object.fromEntries(CHORD_TYPES.map((t) => [t.id, names(buildChord(n('C4'), t))]));
    expect(got).toEqual({
      maj: 'Ντο Μι Σολ',
      min: 'Ντο Μι♭ Σολ',
      dim: 'Ντο Μι♭ Σολ♭',
      aug: 'Ντο Μι Σολ♯',
      maj7: 'Ντο Μι Σολ Σι',
      dom7: 'Ντο Μι Σολ Σι♭',
      m7: 'Ντο Μι♭ Σολ Σι♭',
      m7b5: 'Ντο Μι♭ Σολ♭ Σι♭',
      dim7: 'Ντο Μι♭ Σολ♭ Σι𝄫',
      mMaj7: 'Ντο Μι♭ Σολ Σι',
    });
  });

  it('double sharps and flats where the names demand them', () => {
    expect(names(buildChord(n('F#4'), 'aug'))).toBe('Φα♯ Λα♯ Ντο𝄪');
    expect(names(buildChord(n('G#4'), 'maj7'))).toBe('Σολ♯ Σι♯ Ρε♯ Φα𝄪');
    expect(names(buildChord(n('Db4'), 'dim'))).toBe('Ρε♭ Φα♭ Λα𝄫');
    expect(names(buildChord(n('E4'), 'dim7'))).toBe('Μι Σολ Σι♭ Ρε♭');
  });

  it('octaves carry across C', () => {
    expect(buildChord(n('A4'), 'm7').map(formatNote)).toEqual(['A4', 'C5', 'E5', 'G5']);
  });

  it('every chord is stacked in thirds with the right sizes', () => {
    for (const k of MAJOR_KEYS) {
      for (const t of CHORD_TYPES) {
        const ns = buildChord(k.tonic, t);
        ns.slice(1).forEach((x, j) => {
          const iv = intervalBetween(ns[0], x);
          expect(iv.number).toBe(2 * (j + 1) + 1);
          expect(iv.semis).toBe(t.semis[j]);
        });
      }
    }
  });

  it('latin names', () => {
    expect(latinName(n('F#4'))).toBe('F♯');
    expect(latinName(n('Bbb4'))).toBe('B𝄫');
  });
});

describe('intervals', () => {
  const cases: [string, string, number, string, number][] = [
    ['C4', 'E4', 3, 'μεγάλη', 4],
    ['C4', 'Eb4', 3, 'μικρή', 3],
    ['C4', 'Ebb4', 3, 'ελαττωμένη', 2],
    ['C4', 'E#4', 3, 'αυξημένη', 5],
    ['C4', 'G4', 5, 'καθαρή', 7],
    ['C4', 'Gb4', 5, 'ελαττωμένη', 6],
    ['C4', 'G#4', 5, 'αυξημένη', 8],
    ['F4', 'B4', 4, 'αυξημένη', 6],
    ['B4', 'F5', 5, 'ελαττωμένη', 6],
    ['E4', 'F4', 2, 'μικρή', 1],
    ['D4', 'C5', 7, 'μικρή', 10],
    ['Eb4', 'D5', 7, 'μεγάλη', 11],
    ['A4', 'F#5', 6, 'μεγάλη', 9],
    ['G#4', 'F5', 7, 'ελαττωμένη', 9],
    ['C4', 'C5', 8, 'καθαρή', 12],
    ['C4', 'D#4', 2, 'αυξημένη', 3],
  ];

  it.each(cases)('%s → %s = %iη %s (%i ημιτόνια)', (lo, hi, num, q, semis) => {
    expect(intervalBetween(n(lo), n(hi))).toEqual({ number: num, quality: q, semis });
    expect(formatNote(intervalUp(n(lo), num, q as never))).toBe(hi);
  });

  it('C4 → D#4 and C4 → Eb4 are the same key but different intervals', () => {
    expect(intervalBetween(n('C4'), n('D#4')).semis).toBe(intervalBetween(n('C4'), n('Eb4')).semis);
    expect(intervalBetween(n('C4'), n('D#4')).number).not.toBe(intervalBetween(n('C4'), n('Eb4')).number);
  });

  it('rejects impossible qualities', () => {
    expect(() => intervalUp(n('C4'), 5, 'μεγάλη')).toThrow();
    expect(() => intervalUp(n('C4'), 3, 'καθαρή')).toThrow();
  });
});
