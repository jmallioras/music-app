/**
 * Questions for the jazz path beyond the lessons: one topic per mini lesson
 * (src/content/minis). Same shapes as questions.ts; music data from music.ts.
 */
import { midi } from './ear';
import {
  buildChord,
  diatonicSevenths,
  dominantOf,
  greekName,
  harmonicMinor,
  jazzBlues,
  latinName,
  majorScale,
  melodicMinor,
  minorLeadingTone,
  MODES,
  modeOf,
  naturalMinor,
  relativeMinor,
  ROMAN,
  rootless,
  spell,
  tension,
  tritoneSub,
  type Note,
  type Tension,
} from './music';
import { chordPart, chordParts, linePart, type PianoPart } from './piano';
import type { Level } from './progress-model';
import { keyFor, majorName, minorName, names, pc, pick, plain, PRESS_SHARE, shuffle, withWrong, type Item, type JazzSkillId, type Question, type Rand } from './question-kit';

interface JazzSkill {
  id: JazzSkillId;
  name: string;
  levels: [string, string, string];
  mini: string;
}

export const JAZZ_SKILLS: JazzSkill[] = [
  { id: 'mode', name: 'Τρόποι', mini: 'modes', levels: ['Δώριος, μιξολύδιος, ιώνιος', 'Και λύδιος, αιόλιος, ως 3 αλλοιώσεις', 'Και φρύγιος, λόκριος, ως 6 αλλοιώσεις'] },
  { id: 'ten', name: 'Tensions', mini: 'tensions', levels: ['9η και 13η', 'Και 11η, και ποια νότα αποφεύγεις', 'Και ♯11'] },
  { id: 'voic', name: 'Voicings χωρίς ρίζα', mini: 'voicings', levels: ['Shell και θέση Α της ii', 'Και V, I στο ii–V–I', 'Και από την άλλη θέση'] },
  { id: 'min', name: 'ii–V–i σε ελάσσονα', mini: 'minor-251', levels: ['Οι συγχορδίες', 'Και τι αλλάζει στη V', 'Και αρμονική ελάσσονα, guide tones'] },
  { id: 'sec', name: 'Δευτερεύουσες δεσπόζουσες', mini: 'secondary-dominants', levels: ['V7/ii και V7/V', 'Και V7/vi, V7/IV', 'Και V7/iii, και πού λύνεται'] },
  { id: 'form', name: 'Jazz blues', mini: 'jazz-blues', levels: ['Μέτρα 1 και 5', 'Και το ii–V των μέτρων 9–10', 'Και μέτρα 4, 8 και turnaround'] },
  { id: 'tri', name: 'Tritone substitution', mini: 'tritone-sub', levels: ['Βρες τη sub, και γιατί δουλεύει', 'Και μέσα στο ii–V–I', 'Και αντίστροφα, και ♯11'] },
  { id: 'alt', name: 'Altered δεσπόζουσα', mini: 'altered', levels: ['♭9 και ♭13', 'Και ♯9, ♯11', 'Και η κλίμακα, και πότε ταιριάζει'] },
];
export const MINI_OF: Partial<Record<string, string>> = Object.fromEntries(JAZZ_SKILLS.map((s) => [s.id, s.mini]));

const DEGREE_OF_MODE = ['ion', 'dor', 'phr', 'lyd', 'mix', 'aeo', 'loc'];
const ROWS: Record<JazzSkillId, [string, Level, string][]> = {
  mode: [
    ['dor', 1, 'Δώριος (ii)'],
    ['mix', 1, 'Μιξολύδιος (V)'],
    ['ion', 1, 'Ιώνιος (I)'],
    ['lyd', 2, 'Λύδιος (IV)'],
    ['aeo', 2, 'Αιόλιος (vi)'],
    ['phr', 3, 'Φρύγιος (iii)'],
    ['loc', 3, 'Λόκριος (vii)'],
  ],
  ten: [
    ['9', 1, 'Η 9η'],
    ['13', 1, 'Η 13η'],
    ['11', 2, 'Η 11η'],
    ['avoid', 2, 'Η νότα που αποφεύγεις'],
    ['s11', 3, 'Η ♯11'],
  ],
  voic: [
    ['shell', 1, 'Shell voicing'],
    ['iiA', 1, 'ii, θέση Α (3-5-7-9)'],
    ['VB', 2, 'V, θέση Β (7-9-3-13)'],
    ['IA', 2, 'I, θέση Α (3-5-7-9)'],
    ['iiB', 3, 'ii, θέση Β (7-9-3-5)'],
    ['VA', 3, 'V, θέση Α (3-13-7-9)'],
  ],
  min: [
    ['chords', 1, 'Οι συγχορδίες του ii–V–i'],
    ['V', 1, 'Η V της ελάσσονας'],
    ['third', 2, 'Η ξένη νότα της V'],
    ['b9', 2, 'Η ♭9 της V'],
    ['harm', 3, 'Αρμονική ελάσσονα'],
    ['gt', 3, 'Guide tones σε ελάσσονα'],
  ],
  sec: [
    ['ii', 1, 'V7/ii'],
    ['V', 1, 'V7/V'],
    ['vi', 2, 'V7/vi'],
    ['IV', 2, 'V7/IV'],
    ['iii', 3, 'V7/iii'],
    ['res', 3, 'Πού λύνεται μια ξένη 7'],
  ],
  form: [
    ['bar1', 1, 'Μέτρο 1'],
    ['bar5', 1, 'Μέτρο 5'],
    ['bar9', 2, 'Μέτρο 9'],
    ['bar10', 2, 'Μέτρο 10'],
    ['bar4', 3, 'Μέτρο 4: προς την IV'],
    ['bar8', 3, 'Μέτρο 8: προς τη ii'],
    ['turn', 3, 'Turnaround'],
  ],
  tri: [
    ['find', 1, 'Βρες την tritone sub'],
    ['common', 1, 'Οι κοινές νότες'],
    ['iiVI', 2, 'Στη θέση της V'],
    ['bass', 2, 'Το μπάσο'],
    ['back', 3, 'Πού λύνεται'],
    ['s11', 3, 'Η ♯11 της sub'],
  ],
  alt: [
    ['b9', 1, '♭9'],
    ['b13', 1, '♭13'],
    ['s9', 2, '♯9'],
    ['s11', 2, '♯11'],
    ['scale', 3, 'Altered κλίμακα'],
    ['choose', 3, 'Πότε altered, πότε φυσικές'],
  ],
};
export const JAZZ_ITEMS: Item[] = JAZZ_SKILLS.flatMap((s) => ROWS[s.id].map(([id, level, label]): Item => ({ id: `${s.id}:${id}`, skill: s.id, level, label })));

/* ---------- helpers ---------- */

interface Draft {
  prompt: string;
  sub?: string;
  answer: string;
  wrong: string[];
  hint: string;
  steps: string[];
  explain?: string;
  piano: PianoPart[];
  /** Can also be asked as «Παίξε …» on the keyboard. */
  press?: { prompt: string; sub?: string; notes: Note[]; from: Note };
  concept?: boolean;
}
function make(item: Item, d: Draft, rand: Rand): Question {
  const { wrong, press, prompt, sub, ...rest } = d;
  const shared = { ...rest, piano: inReach(d.piano), item, explain: d.explain ?? d.steps.join(' ') };
  if (press && rand() < PRESS_SHARE) return { ...shared, prompt: press.prompt, sub: press.sub, options: [], press: { pcs: press.notes.map(pc), from: press.from }, concept: false };
  return { ...shared, prompt, sub, options: plain(withWrong(d.answer, wrong, rand)) };
}
/** Same pitch, one or more octaves down: easier to read and to reach. */
const down = (n: Note, k = 1): Note => ({ ...n, o: n.o - k });
/** The whole example in the octave around middle C. */
function inReach(parts: PianoPart[]): PianoPart[] {
  const lo = Math.min(...parts.flatMap((p) => p.show.map(midi)));
  const k = Math.floor((lo - 52) / 12);
  const move = (ns: Note[]) => ns.map((n) => down(n, k));
  return k ? parts.map((p) => ({ show: move(p.show), play: p.play.map(move) })) : parts;
}
/** Root-position chords in a row, each root in the octave nearest the one before. */
function progression(chords: Note[][]): PianoPart[] {
  let prev = 60;
  return chordParts(
    chords.map((c) => {
      const k = Math.ceil((midi(c[0]) - prev - 6) / 12);
      prev = midi(c[0]) - 12 * k;
      return c.map((n) => down(n, k));
    }),
  );
}
const ok = (ns: Note[]) => ns.every((n) => Math.abs(n.a) <= 1);
/** A key at this level in which `f` needs no double accidentals. */
function keyWith<T>(lv: Level, rand: Rand, f: (tonic: Note) => { notes: Note[]; value: T }): T {
  for (let i = 0; i < 50; i++) {
    const r = f(keyFor(i < 40 ? lv : 1, rand).tonic);
    if (ok(r.notes)) return r.value;
  }
  return f({ l: 0, a: 0, o: 4 }).value;
}
const key = (lv: Level, rand: Rand) => keyFor(lv, rand).tonic;
const arrow = (x: string[]) => x.join(' → ');
const greek = (ns: Note[]) => ns.map(greekName);

/* ---------- modes ---------- */

/** What sets each mode apart from plain major or natural minor. */
const COLOUR: Record<string, { degree: number; like: string; text: string }> = {
  dor: { degree: 5, like: 'τη φυσική ελάσσονα', text: '6η μεγάλη' },
  mix: { degree: 6, like: 'τη μείζονα', text: '7η μικρή' },
  lyd: { degree: 3, like: 'τη μείζονα', text: '4η αυξημένη' },
  phr: { degree: 1, like: 'τη φυσική ελάσσονα', text: '2η μικρή' },
};

function modeQuestion(item: Item, lv: Level, rand: Rand): Question {
  const id = item.id.split(':')[1];
  const i = DEGREE_OF_MODE.indexOf(id);
  const tonic = key(lv, rand);
  const notes = modeOf(tonic, i);
  const seven = notes.slice(0, 7);
  const chord = diatonicSevenths(tonic)[i];
  const root = greekName(chord.root);
  const name = `${root} ${MODES[i]}`;
  const piano = [linePart(notes)];
  const steps = [`Η ${chord.symbol} είναι η ${chord.degree} της ${greekName(tonic)} μείζονας.`, `Παίζεις τις ίδιες νότες, με αρχή το ${root}: ${names(seven)}.`, `Αυτός είναι ο ${name}.`];
  const others = shuffle(MODES.filter((_, k) => k !== i), rand);
  const r = rand();
  const c = COLOUR[id];
  if (c && r < 0.3) {
    const special = seven[c.degree];
    return make(
      item,
      {
        prompt: `Ποια νότα ξεχωρίζει τον ${name.replace(/ος$/, 'ο')} από ${c.like};`,
        answer: greekName(special),
        wrong: shuffle(greek(seven.filter((n) => n !== special)), rand),
        hint: `Βάλε δίπλα δίπλα τις δύο κλίμακες από το ${root}. Διαφέρουν σε μία μόνο νότα.`,
        steps: [`${name}: ${names(seven)}.`, `Μόνη διαφορά από ${c.like}: η ${c.text}, ${greekName(special)}.`],
        piano,
        press: { prompt: `Παίξε τη νότα που ξεχωρίζει τον ${name.replace(/ος$/, 'ο')} από ${c.like}`, notes: [special], from: chord.root },
      },
      rand,
    );
  }
  if (r < 0.65) {
    return make(
      item,
      {
        prompt: `Ποιος τρόπος ταιριάζει στην ${chord.symbol} μέσα στη ${majorName(tonic)};`,
        answer: MODES[i],
        wrong: [...others],
        hint: 'Βρες ποια βαθμίδα είναι η συγχορδία. Οι τρόποι με τη σειρά, από την I: ιώνιος, δώριος, φρύγιος, λύδιος, μιξολύδιος, αιόλιος, λόκριος.',
        steps,
        piano: [chordPart(chord.notes), linePart(notes)],
        concept: true,
      },
      rand,
    );
  }
  const wrongKeys = shuffle([1, 2, 3, 4, 5].map((k) => majorScale(tonic)[k]), rand).map(majorName);
  return make(
    item,
    {
      prompt: `Ο ${name} έχει τις ίδιες νότες με ποια μείζονα;`,
      answer: majorName(tonic),
      wrong: wrongKeys,
      hint: `Ο ${MODES[i]} ξεκινά από την ${i + 1}η νότα μιας μείζονας. Ποιας μείζονας είναι ${i + 1}η το ${root};`,
      steps: [`Ο ${MODES[i]} είναι ο τρόπος της ${i + 1}ης βαθμίδας.`, `Το ${root} είναι η ${i + 1}η νότα της ${greekName(tonic)} μείζονας.`, `Νότες: ${names(seven)}.`],
      piano,
    },
    rand,
  );
}

/* ---------- tensions ---------- */

function tensionDraft(root: Note, symbol: string, chord: Note[], t: Tension, others: Tension[]): Draft {
  const n = tension(root, t);
  const simple = Number(t.replace(/\D/g, '')) - 7;
  const acc = t.replace(/\d/g, '');
  const plainNote = tension(root, t.replace(/\D/g, '') as Tension);
  const said = acc ? t : `${t}η`;
  const colour = acc === '♭' ? ', και μετά ημιτόνιο κάτω' : acc === '♯' ? ', και μετά ημιτόνιο πάνω' : '';
  const pool = [...others.map((o) => tension(root, o)), chord[1], chord[2], chord[3]];
  return {
    prompt: `Ποια είναι η ${said} της ${symbol};`,
    sub: names(chord),
    answer: greekName(n),
    wrong: greek(pool.filter((x) => Math.abs(x.a) <= 1)),
    hint: `Είναι η ${simple}η της μείζονας από το ${greekName(root)}, μία οκτάβα πιο ψηλά${colour}.`,
    steps: [
      `${t.replace(/\D/g, '')} − 7 = ${simple}: είναι η ${simple}η από το ${greekName(root)}, μία οκτάβα πιο πάνω.`,
      acc ? `Η φυσική ${simple}η είναι ${greekName(plainNote)}. Ημιτόνιο ${acc === '♭' ? 'κάτω' : 'πάνω'}, με το ίδιο όνομα: ${greekName(n)}.` : `Άρα ${greekName(n)}.`,
    ],
    piano: [chordPart([...chord, n])],
    press: { prompt: `Παίξε την ${said} της ${symbol}`, sub: names(chord), notes: [n], from: root },
  };
}

function tenQuestion(item: Item, lv: Level, rand: Rand): Question {
  const id = item.id.slice(4);
  const tonic = key(lv, rand);
  const [I, ii, , IV, V] = diatonicSevenths(tonic);
  if (id === 'avoid') {
    const c = pick([I, V], rand);
    const n = tension(c.root, '11');
    return make(
      item,
      {
        prompt: `Ποια νότα της κλίμακας αποφεύγεις να κρατήσεις πάνω στην ${c.symbol};`,
        sub: names(c.notes),
        answer: greekName(n),
        wrong: greek([tension(c.root, '9'), tension(c.root, '13'), c.notes[2]]),
        hint: 'Ψάξε τη νότα που πέφτει ημιτόνιο πάνω από την 3η της συγχορδίας.',
        steps: [`3η της ${c.symbol}: ${greekName(c.notes[1])}.`, `Ημιτόνιο πάνω της είναι η 11η, το ${greekName(n)}: τρίβεται με την 3η.`, 'Την περνάς γρήγορα, ή την ανεβάζεις σε ♯11.'],
        piano: [chordPart([...c.notes, n])],
      },
      rand,
    );
  }
  if (id === 's11') return make(item, tensionDraft(IV.root, IV.symbol, IV.notes, '♯11', ['9', '13']), rand);
  if (id === '11') return make(item, tensionDraft(ii.root, ii.symbol, ii.notes, '11', ['9']), rand);
  const c = pick(id === '9' ? [ii, V, I] : [V, I], rand);
  return make(item, tensionDraft(c.root, c.symbol, c.notes, id as Tension, id === '9' ? ['13'] : ['9']), rand);
}

/* ---------- voicings ---------- */

const FORM_TXT = { iiA: '3-5-7-9', IA: '3-5-7-9', iiB: '7-9-3-5', VB: '7-9-3-13', VA: '3-13-7-9' } as const;

function voicQuestion(item: Item, lv: Level, rand: Rand): Question {
  const id = item.id.slice(5);
  const tonic = key(lv, rand);
  const [I, ii, , , V] = diatonicSevenths(tonic);
  if (id === 'shell') {
    const c = pick([ii, V, I], rand);
    const [r, t3, t5, t7] = c.notes;
    return make(
      item,
      {
        prompt: `Ποιες νότες έχει το shell της ${c.symbol};`,
        answer: names([r, t3, t7]),
        wrong: [names([r, t3, t5]), names([r, t5, t7]), names([t3, t5, t7])],
        hint: 'Shell = ρίζα, 3η και 7η. Ποια νότα της συγχορδίας λείπει;',
        steps: [`${c.symbol} = ${names(c.notes)}.`, `Βγάζεις την 5η (${greekName(t5)}): μένουν ${names([r, t3, t7])}.`],
        piano: [chordPart([r, t3, t7])],
        press: { prompt: `Παίξε το shell της ${c.symbol}`, sub: 'Ρίζα + 3η + 7η', notes: [r, t3, t7], from: r },
      },
      rand,
    );
  }
  const form = id.at(-1) as 'A' | 'B';
  const c = { ii, V, I }[id.slice(0, -1) as 'ii' | 'V' | 'I'];
  const type = c.type.id as 'm7' | 'dom7' | 'maj7';
  const notes = rootless(c.root, type, form);
  const txt = FORM_TXT[id as keyof typeof FORM_TXT];
  const other = names(rootless(c.root, type, form === 'A' ? 'B' : 'A'));
  // The step before or after it in a ii–V–I, to hear how little moves.
  const f2 = form === 'A' ? 'B' : 'A';
  const line = [rootless(ii.root, 'm7', c === V ? f2 : form), rootless(V.root, 'dom7', c === V ? form : f2), rootless(I.root, 'maj7', c === V ? f2 : form)];
  const settled = settle(line);
  return make(
    item,
    {
      prompt: `${c.symbol} χωρίς ρίζα, ${txt}: ποιες νότες;`,
      sub: `Από κάτω προς τα πάνω`,
      answer: names(notes),
      wrong: shuffle([other, names(c.notes), names([...notes.slice(0, 3), c.root]), names([notes[1], notes[2], notes[3], notes[0]])], rand),
      hint: `Χτίσε πρώτα την ${c.symbol} και βρες την 9η, έναν τόνο πάνω από τη ρίζα. ${c === V ? 'Στη δεσπόζουσα η 13η παίρνει τη θέση της 5ης.' : 'Η ρίζα μένει στο μπάσο, δεν την παίζεις.'}`,
      steps: [`${c.symbol} = ${names(c.notes)}, 9η = ${greekName(tension(c.root, '9'))}${c === V ? `, 13η = ${greekName(tension(c.root, '13'))}` : ''}.`, `Με τη σειρά ${txt}: ${names(notes)}.`],
      piano: [chordPart(settled[c === ii ? 0 : c === V ? 1 : 2]), ...chordParts(settled)],
      press: { prompt: `Παίξε την ${c.symbol} χωρίς ρίζα`, sub: `${txt} · 4 νότες, σε όποια σειρά θες`, notes, from: c.root },
    },
    rand,
  );
}
/** Bring each voicing to the octave nearest the previous one. */
function settle(line: Note[][]): Note[][] {
  const height = (c: Note[]) => c[0].o * 7 + c[0].l;
  return line.reduce<Note[][]>((out, c) => {
    const prev = out.at(-1);
    const k = prev ? Math.round((height(c) - height(prev)) / 7) : 0;
    return [...out, c.map((n) => down(n, k))];
  }, []);
}

/* ---------- ii–V–i in minor ---------- */

function minQuestion(item: Item, lv: Level, rand: Rand): Question {
  const id = item.id.slice(4);
  const { minor, dom } = keyWith(lv, rand, (t) => {
    const minor = relativeMinor(t);
    const dom = dominantOf(minor);
    return { notes: [...dom, tension(dom[0], '♭9'), ...harmonicMinor(minor)], value: { minor, dom } };
  });
  const nat = naturalMinor(minor);
  const ii = buildChord(nat[1], 'm7b5');
  const i = buildChord(minor, 'm7');
  const [s2, s5, s1] = [latinName(nat[1]), latinName(dom[0]), latinName(minor)];
  const chords = progression([ii, dom, i]);
  const lead = minorLeadingTone(minor);
  if (id === 'chords') {
    return make(
      item,
      {
        prompt: `Ποιο είναι το ii–V–i στη ${minorName(minor)};`,
        answer: arrow([`${s2}ø7`, `${s5}7`, `${s1}m7`]),
        wrong: shuffle([arrow([`${s2}m7`, `${s5}7`, `${s1}maj7`]), arrow([`${s2}ø7`, `${s5}m7`, `${s1}m7`]), arrow([`${s2}m7`, `${s5}7`, `${s1}m7`])], rand),
        hint: 'Ρίζες: 2η, 5η, 1η. Η ii έχει 5η ελαττωμένη, η V μένει δεσπόζουσα, η i είναι ελάσσονα.',
        steps: [`Ρίζες: ${arrow([nat[1], nat[4], minor].map(greekName))}.`, 'Είδη: ø7 → 7 → m7.', `${arrow([`${s2}ø7`, `${s5}7`, `${s1}m7`])}.`],
        piano: chords,
      },
      rand,
    );
  }
  if (id === 'V') {
    return make(
      item,
      {
        prompt: `Ποια V παίζουμε στο ii–V–i της ${greekName(minor)} ελάσσονας;`,
        answer: `${s5}7`,
        wrong: [`${s5}m7`, `${s5}maj7`, `${s5}ø7`],
        hint: 'Η φυσική ελάσσονα δίνει m7 στη V. Τι πρέπει να αλλάξει για να τραβάει προς την i;',
        steps: [`5η νότα: ${greekName(nat[4])}.`, `Η φυσική ελάσσονα δίνει ${s5}m7, χωρίς προσαγωγέα.`, `Ανεβάζουμε το ${greekName(nat[6])} σε ${greekName(lead)}: γίνεται ${s5}7.`],
        piano: progression([dom, i]),
        press: { prompt: `Παίξε τη V7 της ${greekName(minor)} ελάσσονας`, sub: '4 νότες', notes: dom, from: dom[0] },
      },
      rand,
    );
  }
  if (id === 'third') {
    return make(
      item,
      {
        prompt: `Ποια νότα της ${s5}7 δεν ανήκει στη φυσική ${minorName(minor)};`,
        sub: names(dom),
        answer: greekName(lead),
        wrong: greek([dom[0], dom[2], dom[3]]),
        hint: 'Είναι ο προσαγωγέας: ημιτόνιο κάτω από την τονική. Ποια θέση έχει μέσα στη συγχορδία;',
        steps: [`Φυσική ελάσσονα: ${names(nat.slice(0, 7))}.`, `Το ${greekName(lead)} δεν υπάρχει εκεί: είναι ο προσαγωγέας, και η 3η της ${s5}7.`],
        piano: [chordPart(dom)],
        press: { prompt: `Παίξε τη νότα της ${s5}7 που δεν ανήκει στη φυσική ${minorName(minor)}`, notes: [lead], from: dom[0] },
      },
      rand,
    );
  }
  if (id === 'b9') {
    const d = tensionDraft(dom[0], `${s5}7`, dom, '♭9', ['9', '♭13']);
    return make(item, { ...d, prompt: `Στη ${minorName(minor)}, ποια είναι η ♭9 της ${s5}7;`, steps: [...d.steps, `Είναι η 6η της ${greekName(minor)} ελάσσονας, άρα μέσα στην τονικότητα.`] }, rand);
  }
  if (id === 'harm') {
    const h = harmonicMinor(minor);
    const mel = melodicMinor(minor);
    const up2 = nat.map((n, k) => (k === 5 ? mel[5] : n));
    return make(
      item,
      {
        prompt: `Ποιες νότες έχει η αρμονική ${minorName(minor)};`,
        answer: names(h.slice(0, 7)),
        wrong: shuffle([names(nat.slice(0, 7)), names(mel.slice(0, 7)), names(up2.slice(0, 7))], rand),
        hint: 'Ξεκίνα από τη φυσική ελάσσονα και ανέβασε μόνο μία νότα, αυτή που γίνεται προσαγωγέας.',
        steps: [`Φυσική: ${names(nat.slice(0, 7))}.`, `Ανεβαίνει μόνο η 7η: ${greekName(nat[6])} → ${greekName(lead)}.`, `Αρμονική: ${names(h.slice(0, 7))}.`],
        piano: [linePart(h)],
      },
      rand,
    );
  }
  const c = pick([{ n: ii, s: `${s2}ø7` }, { n: dom, s: `${s5}7` }], rand);
  const pair = (a: Note, b: Note) => `${greekName(a)} + ${greekName(b)}`;
  const [r, t3, t5, t7] = c.n;
  return make(
    item,
    {
      prompt: `Ποια είναι τα guide tones της ${c.s};`,
      sub: `ii–V–i στη ${minorName(minor)}`,
      answer: pair(t3, t7),
      wrong: [pair(t3, t5), pair(t5, t7), pair(r, t7)],
      hint: 'Όπως πάντα: 3η + 7η. Στην ø7 αλλάζει η 5η, όχι τα guide tones.',
      steps: [`${c.s} = ${names(c.n)}.`, `3η: ${greekName(t3)}. 7η: ${greekName(t7)}.`],
      piano: [chordPart([r, t3, t7])],
      press: { prompt: `Παίξε τα guide tones της ${c.s}`, sub: '3η + 7η, χωρίς τη ρίζα', notes: [t3, t7], from: r },
    },
    rand,
  );
}

/* ---------- secondary dominants ---------- */

function secQuestion(item: Item, lv: Level, rand: Rand): Question {
  const id = item.id.slice(4);
  const degree = (id === 'res' ? pick(['ii', 'V', 'vi'], rand) : id) as (typeof ROMAN)[number];
  const { tonic, target, dom } = keyWith(lv, rand, (tonic) => {
    const target = diatonicSevenths(tonic).find((c) => c.degree === degree)!;
    const dom = dominantOf(target.root);
    return { notes: dom, value: { tonic, target, dom } };
  });
  const symbol = `${latinName(dom[0])}7`;
  const scale = majorScale(tonic);
  const foreign = dom.filter((n) => !scale.some((s) => pc(s) === pc(n)));
  const piano = progression([dom, target.notes]);
  const steps = [
    `Στόχος: η ${degree}, ${target.symbol}.`,
    `Μία 5η πάνω από το ${greekName(target.root)} είναι το ${greekName(dom[0])}, και το κάνεις δεσπόζουσα: ${symbol} (${names(dom)}).`,
    `${foreign.length > 1 ? 'Ξένες νότες' : 'Ξένη νότα'} στη ${majorName(tonic)}: ${foreign.map(greekName).join(', ')}.`,
  ];
  if (id === 'res') {
    const all = diatonicSevenths(tonic);
    return make(
      item,
      {
        prompt: `Βλέπεις ${symbol} στη ${majorName(tonic)}. Πού θέλει να λυθεί;`,
        answer: target.symbol,
        wrong: shuffle(all.filter((c) => c !== target && c.degree !== 'vii').map((c) => c.symbol), rand),
        hint: 'Κάθε δεσπόζουσα κατεβαίνει μία 5η (ή ανεβαίνει μία 4η). Μέτρα από τη ρίζα της.',
        steps: [`Μία 5η κάτω από το ${greekName(dom[0])}: ${greekName(target.root)}.`, `Μέσα στη ${majorName(tonic)} εκεί είναι η ${target.symbol}, η ${degree}.`],
        piano,
      },
      rand,
    );
  }
  const near = [`${latinName(dom[0])}m7`, `${latinName(target.root)}7`, `${latinName(spell(target.root, 3, 5))}7`, `${latinName(tonic)}7`];
  return make(
    item,
    {
      prompt: `Ποια είναι η V7/${degree} στη ${majorName(tonic)};`,
      sub: `Η δεσπόζουσα που οδηγεί στην ${target.symbol}`,
      answer: symbol,
      wrong: near,
      hint: `Βρες πρώτα τη ρίζα της ${degree}. Ανέβα μία 5η καθαρή (7 ημιτόνια) και κάνε εκεί μια 7.`,
      steps,
      piano,
      press: { prompt: `Παίξε την V7/${degree} στη ${majorName(tonic)}`, sub: `Οδηγεί στην ${target.symbol} · 4 νότες`, notes: dom, from: dom[0] },
    },
    rand,
  );
}

/* ---------- jazz blues ---------- */

function formQuestion(item: Item, lv: Level, rand: Rand): Question {
  const id = item.id.slice(5);
  const tonic = keyWith(lv, rand, (t) => ({ notes: jazzBlues(t).flatMap((b) => b.chords.flatMap((c) => buildChord(c.root, c.type))), value: t }));
  const bars = jazzBlues(tonic);
  const show = (i: number) => bars[i].chords.map((c) => c.symbol).join(' ');
  const where = `${greekName(tonic)} jazz blues`;
  const play = (idx: number[]) => progression(idx.flatMap((i) => bars[i].chords.map((c) => buildChord(c.root, c.type))));
  const why: Record<string, [string, string]> = {
    bar1: ['Στο blues ακόμα και η τονική είναι 7.', 'Ξεκινάς από την I. Τι είδους συγχορδία έχει το blues παντού;'],
    bar5: ['Στο 5ο μέτρο πάντα πας στην IV7.', 'Εδώ αρχίζει η δεύτερη τετράδα: φεύγεις για πρώτη φορά από την I.'],
    bar9: ['Τα μέτρα 9–10 είναι ii–V: εδώ η ii.', 'Η τρίτη τετράδα αρχίζει με ένα ii–V. Ποιο είναι το πρώτο μισό;'],
    bar10: ['Τα μέτρα 9–10 είναι ii–V: εδώ η V.', 'Η τρίτη τετράδα αρχίζει με ένα ii–V. Ποιο είναι το δεύτερο μισό;'],
    bar4: ['Είναι το ii–V που οδηγεί στην IV7 του 5ου μέτρου.', 'Το επόμενο μέτρο είναι η IV. Ποιο ii–V οδηγεί εκεί;'],
    bar8: ['Είναι η V7/ii: οδηγεί στη ii του 9ου μέτρου.', 'Το επόμενο μέτρο είναι η ii. Ποια δεσπόζουσα οδηγεί εκεί;'],
    turn: ['I7 VI7 | ii V7: σε γυρνάει στην αρχή.', 'Σε δύο μέτρα πρέπει να γυρίσεις στην I. Πήγαινε με 5ες: VI → ii → V.'],
  };
  const [reason, hint] = why[id];
  if (id === 'turn') {
    const t = (a: string[]) => a.join(' | ');
    const [I, IV, V, VI, ii] = [show(0), show(1), show(9), show(7), show(8)];
    return make(
      item,
      {
        prompt: `${where}: ποιο είναι το turnaround, μέτρα 11–12;`,
        answer: t([show(10), show(11)]),
        wrong: shuffle([t([`${I} ${IV}`, `${I} ${V}`]), t([`${ii} ${V}`, I]), t([`${I} ${VI}`, `${IV} ${V}`])], rand),
        hint,
        steps: [`${reason}`, `Στο ${greekName(tonic)}: ${t([show(10), show(11)])}.`],
        piano: play([10, 11, 0]),
      },
      rand,
    );
  }
  const n = Number(id.slice(3));
  const right = show(n - 1);
  const wrongs = [...new Set(bars.map((_, i) => show(i)))].filter((s) => s !== right && s.includes(' ') === right.includes(' '));
  const pool = id === 'bar4' ? [show(10), show(11), `${show(8)} ${show(7)}`] : wrongs;
  const c = bars[n - 1].chords[0];
  return make(
    item,
    {
      prompt: `${where}: τι παίζεις στο ${n}ο μέτρο;`,
      sub: n > 1 ? `Στο ${n - 1}ο μέτρο είναι: ${show(n - 2)}` : 'Η αρχή της φόρμας',
      answer: right,
      wrong: shuffle(pool, rand),
      hint,
      steps: [reason, `Στο ${greekName(tonic)}: ${right}.`],
      piano: play(n > 1 ? [n - 2, n - 1, n % 12] : [0, 1]),
      press: id === 'bar4' ? undefined : { prompt: `${where}: παίξε τη συγχορδία του ${n}ου μέτρου`, sub: '4 νότες', notes: buildChord(c.root, c.type), from: tonic },
    },
    rand,
  );
}

/* ---------- tritone substitution ---------- */

function triQuestion(item: Item, lv: Level, rand: Rand): Question {
  const id = item.id.slice(4);
  const { tonic, I, ii, V, sub } = keyWith(lv, rand, (tonic) => {
    const [I, ii, , , V] = diatonicSevenths(tonic);
    return { notes: [...buildChord(tritoneSub(V.root), 'dom7')], value: { tonic, I, ii, V, sub: tritoneSub(V.root) } };
  });
  const s7 = `${latinName(sub)}7`;
  const chord = buildChord(sub, 'dom7');
  const where = `Στη ${majorName(tonic)}`;
  const rootStep = `Η ${V.symbol} πάει στο ${greekName(tonic)}. Ένα ημιτόνιο πάνω από το ${greekName(tonic)} είναι το ${greekName(sub)}.`;
  const other7 = [spell(V.root, 4, 7), spell(V.root, 1, 2), spell(V.root, 3, 5), spell(V.root, 6, 10)].filter((n) => Math.abs(n.a) < 2).map((n) => `${latinName(n)}7`);
  if (id === 'find') {
    return make(
      item,
      {
        prompt: `Ποια είναι η tritone sub της ${V.symbol};`,
        answer: s7,
        wrong: shuffle(other7, rand),
        hint: 'Μέτρα 6 ημιτόνια από τη ρίζα. Ή πιο γρήγορα: ημιτόνιο πάνω από τη συγχορδία όπου θέλεις να πας.',
        steps: [rootStep, `Άρα ${s7}, 6 ημιτόνια από το ${greekName(V.root)}.`],
        piano: progression([V.notes, chord]),
        press: { prompt: `Παίξε την tritone sub της ${V.symbol}`, sub: '4 νότες', notes: chord, from: sub },
      },
      rand,
    );
  }
  if (id === 'common') {
    const pair = (a: Note, b: Note) => `${greekName(a)} και ${greekName(b)}`;
    const [r, t3, t5, t7] = V.notes;
    return make(
      item,
      {
        prompt: `Ποιες δύο νότες (πλήκτρα) έχουν κοινές η ${V.symbol} και η ${s7};`,
        answer: pair(t3, t7),
        wrong: [pair(r, t5), pair(r, t3), pair(t5, t7)],
        hint: 'Σκέψου τα guide tones της V. Στην άλλη συγχορδία είναι τα ίδια πλήκτρα, με αλλαγμένους ρόλους.',
        steps: [`${V.symbol}: 3η ${greekName(t3)}, 7η ${greekName(t7)}.`, `${s7}: 3η ${greekName(chord[1])}, 7η ${greekName(chord[3])}. Τα ίδια πλήκτρα, ανάποδα.`],
        piano: chordParts([[V.root, t3, t7], [down(sub, Math.ceil((midi(sub) - midi(t3)) / 12)), t3, t7]]),
        press: { prompt: `Παίξε τις δύο κοινές νότες της ${V.symbol} και της ${s7}`, notes: [t3, t7], from: V.root },
      },
      rand,
    );
  }
  if (id === 'iiVI') {
    const line = (m: string) => arrow([ii.symbol, m, I.symbol]);
    return make(
      item,
      {
        prompt: `${where}, ποιο είναι το ii–V–I με tritone sub;`,
        answer: line(s7),
        wrong: shuffle([line(V.symbol), line(`${latinName(sub)}maj7`), line(other7[0]), line(other7[1])], rand),
        hint: 'Η ii και η I μένουν ίδιες. Αλλάζει μόνο η μεσαία, και είναι πάντα 7.',
        steps: [`Κανονικά: ${line(V.symbol)}.`, rootStep, `Με sub: ${line(s7)}.`],
        piano: progression([ii.notes, chord, I.notes]),
      },
      rand,
    );
  }
  if (id === 'bass') {
    const line = (m: Note) => arrow([ii.root, m, tonic].map(greekName));
    return make(
      item,
      {
        prompt: `${ii.symbol} → ${s7} → ${I.symbol}: πώς κινείται το μπάσο;`,
        answer: `${line(sub)}: ημιτόνια κάτω`,
        wrong: [`${line(V.root)}: με 5ες`, `${line(sub)}: με 5ες`, `${line(V.root)}: ημιτόνια κάτω`],
        hint: 'Γράψε τις τρεις ρίζες και μέτρα πόσο απέχουν.',
        steps: [`Ρίζες: ${line(sub)}.`, 'Δύο φορές ένα ημιτόνιο κάτω. Γι’ αυτό ακούγεται τόσο ομαλό.'],
        piano: progression([[ii.root], [sub], [tonic]]),
      },
      rand,
    );
  }
  if (id === 'back') {
    return make(
      item,
      {
        prompt: `Η ${s7} παίζεται σαν tritone sub. Σε ποια συγχορδία λύνεται;`,
        answer: I.symbol,
        wrong: shuffle([`${latinName(spell(sub, 3, 5))}maj7`, `${latinName(sub)}maj7`, `${latinName(V.root)}maj7`], rand),
        hint: 'Η sub δεν κατεβαίνει μία 5η όπως μια κανονική δεσπόζουσα. Κατεβαίνει ένα ημιτόνιο.',
        steps: [`Ένα ημιτόνιο κάτω από το ${greekName(sub)}: ${greekName(tonic)}.`, `Αντικαθιστά τη ${V.symbol}, άρα λύνεται στην ${I.symbol}.`],
        piano: progression([chord, I.notes]),
      },
      rand,
    );
  }
  return make(
    item,
    {
      prompt: `Η ♯11 της ${s7} είναι το ίδιο πλήκτρο με ποια νότα της ${V.symbol};`,
      answer: `Τη ρίζα, ${greekName(V.root)}`,
      wrong: [`Την 3η, ${greekName(V.notes[1])}`, `Την 5η, ${greekName(V.notes[2])}`, `Την 7η, ${greekName(V.notes[3])}`],
      hint: 'Η ♯11 απέχει 6 ημιτόνια (και μία οκτάβα) από τη ρίζα. Πόσο απέχουν οι ρίζες των δύο συγχορδιών;',
      steps: [`Από το ${greekName(sub)}, 6 ημιτόνια πάνω: ${greekName(V.root)}.`, `Γι’ αυτό πάνω στην ${s7} παίζουμε ♯11: κρατάει μέσα την αρχική ${V.symbol}.`],
      piano: [chordPart([...chord, down(V.root, -Math.ceil((midi(chord[3]) - midi(V.root)) / 12))])],
    },
    rand,
  );
}

/* ---------- altered dominants ---------- */

const ALT_ID: Record<string, Tension> = { b9: '♭9', b13: '♭13', s9: '♯9', s11: '♯11' };

function altQuestion(item: Item, lv: Level, rand: Rand): Question {
  const id = item.id.slice(4);
  const { tonic, dom } = keyWith(lv, rand, (tonic) => {
    const dom = dominantOf(tonic);
    return { notes: [...dom, ...Object.values(ALT_ID).map((t) => tension(dom[0], t)), ...melodicMinor(spell(dom[0], 1, 1))], value: { tonic, dom } };
  });
  const symbol = `${latinName(dom[0])}7`;
  if (id in ALT_ID) return make(item, tensionDraft(dom[0], symbol, dom, ALT_ID[id], (Object.values(ALT_ID) as Tension[]).filter((t) => t !== ALT_ID[id])), rand);
  if (id === 'scale') {
    const up = spell(dom[0], 1, 1);
    const mel = melodicMinor(up);
    const name = (n: Note) => `${greekName(n)} μελωδική ελάσσονα`;
    return make(
      item,
      {
        prompt: `Η altered κλίμακα της ${symbol} έχει τις ίδιες νότες με ποια;`,
        answer: name(up),
        wrong: [dom[0], tonic, spell(dom[0], 4, 7)].map(name),
        hint: 'Μελωδική ελάσσονα, από ένα ημιτόνιο πάνω από τη ρίζα.',
        steps: [`Ημιτόνιο πάνω από το ${greekName(dom[0])}: ${greekName(up)}.`, `${name(up)}: ${names(mel.slice(0, 7))}.`, `Πάνω στην ${symbol} είναι η ρίζα, ♭9, ♯9, 3η, ♯11, ♭13 και 7η.`],
        piano: [linePart([...mel.slice(6, 7).map((n) => down(n)), ...mel.slice(0, 7)])],
      },
      rand,
    );
  }
  const minor = rand() < 0.5;
  const target = `${latinName(tonic)}${minor ? 'm7' : 'maj7'}`;
  const pair = (a: Tension, b: Tension) => `${a} και ${b}`;
  const [a, b]: [Tension, Tension] = minor ? ['♭9', '♭13'] : ['9', '13'];
  const scale = minor ? naturalMinor(tonic) : majorScale(tonic);
  return make(
    item,
    {
      prompt: `${symbol} → ${target}: ποιες tensions βγαίνουν από την ίδια την τονικότητα;`,
      answer: pair(a, b),
      wrong: [pair('9', '13'), pair('♭9', '♭13'), pair('9', '♭13'), pair('♯9', '13')],
      hint: 'Κοίτα πού λύνεται. Βρες τη 2η και την 6η πάνω από τη ρίζα της V, μέσα στην κλίμακα του στόχου.',
      steps: [
        `Στόχος: ${minor ? minorName(tonic) : majorName(tonic)}. Νότες: ${names(scale.slice(0, 7))}.`,
        `Πάνω από το ${greekName(dom[0])} δίνει ${greekName(tension(dom[0], a))} (${a}) και ${greekName(tension(dom[0], b))} (${b}).`,
        minor ? 'Προς ελάσσονα οι ♭ είναι οι φυσικές.' : 'Προς μείζονα μπορείς να βάλεις και altered, αλλά τότε είναι επιλογή σου για ένταση.',
      ],
      piano: progression([[...dom, tension(dom[0], a), tension(dom[0], b)], buildChord(tonic, minor ? 'm7' : 'maj7')]),
    },
    rand,
  );
}

export const JAZZ_MAKERS: Record<JazzSkillId, (item: Item, lv: Level, rand: Rand) => Question> = {
  mode: modeQuestion,
  ten: tenQuestion,
  voic: voicQuestion,
  min: minQuestion,
  sec: secQuestion,
  form: formQuestion,
  tri: triQuestion,
  alt: altQuestion,
};
