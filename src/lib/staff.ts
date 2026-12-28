/**
 * SVG staff renderer. Pure string output: the same code runs at build time
 * (remark plugin for ```staff blocks) and in the browser (exercises).
 *
 * Geometry (tested against Noto Music, where 1em = staff height):
 * - gap between lines = 10 → font-size 40;
 * - step 0 = bottom line, y = base − step·5;
 * - clef glyphs sit with their baseline on the bottom line;
 * - accidental baselines: ♯ 𝄪 ♮ at y + 0.13em, ♭ 𝄫 at y + 0.10em.
 *
 * Colours are CSS classes (see src/styles/staff.css), so the SVG follows
 * light/dark tokens.
 */
import { ACC_GLYPH, diatonic, keyAccidental, keySignature, parseNote, semitones, type ParsedNote } from './music';

export type Clef = 'treble' | 'bass';
export type Color = 'accent' | 'warn' | 'crit' | 'good';
export const COLORS: readonly Color[] = ['accent', 'warn', 'crit', 'good'];

export interface StaffNote extends ParsedNote {
  color?: Color;
}

export interface BarItem {
  bar: true;
}
export interface NotesItem {
  label?: string;
  /** Notes as strings ("Eb4:accent") or parsed. */
  notes: (string | StaffNote)[];
  tag?: { text: string; color?: Color };
}
export type Item = BarItem | NotesItem;

export interface StaffSpec {
  title?: string;
  subtitle?: string;
  clef?: Clef;
  /** +n sharps, −n flats. */
  key?: number;
  /** One label under each accidental of the key signature. */
  keyLabels?: string[];
  /** When true, `groups` are melodies: one note after the other. */
  melodic?: boolean;
  groups?: Item[];
  /** Chords: each item's notes are stacked in one column. */
  chords?: Item[];
  /** Accessible label; defaults to the title. */
  ariaLabel?: string;
}

/* ---------- constants ---------- */

const GAP = 10;
const HALF = GAP / 2;
const EM = GAP * 4;
const CLEF_GLYPH: Record<Clef, string> = { treble: '\u{1D11E}', bass: '\u{1D122}' };
/** Diatonic position of the bottom line: E4 (treble), G2 (bass). */
const BOTTOM: Record<Clef, number> = { treble: 4 * 7 + 2, bass: 2 * 7 + 4 };
/** Key signature positions (steps) on the treble staff; bass is 2 steps lower. */
export const SHARP_STEPS = [8, 5, 9, 6, 3, 7, 4];
export const FLAT_STEPS = [4, 7, 3, 6, 2, 5, 1];
/** Baseline offset of each accidental, in em, below the note's y. */
const ACC_BASELINE: Record<number, number> = { [-2]: 0.1, [-1]: 0.1, 0: 0.13, 1: 0.13, 2: 0.13 };
/** Visible width of each accidental glyph, in px at font-size 40. */
const ACC_WIDTH: Record<number, number> = { [-2]: 17, [-1]: 10, 0: 9, 1: 11, 2: 12 };

const NOTE_RX = 6;
const NOTE_RY = 4.4;
const LABEL_SIZE = 11;
const TAG_SIZE = 10;
const LINE_H = 14;
/** On narrow screens a staff shrinks to at most this scale, then scrolls sideways. */
const MIN_SCALE = 0.8;

/* ---------- helpers ---------- */

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const r = (n: number) => Math.round(n * 100) / 100;
/** Rough text width for layout at build time (no DOM). */
const textWidth = (s: string, size: number) => [...s].length * size * 0.6;

/** Steps above the bottom line for a note on the given clef. */
export function noteStep(n: { l: number; o: number }, clef: Clef = 'treble'): number {
  return diatonic({ l: n.l, a: 0, o: n.o }) - BOTTOM[clef];
}

/** Parse "Eb4:accent" into a staff note. */
export function parseStaffNote(src: string): StaffNote {
  const [name, color, ...rest] = src.split(':');
  if (rest.length) throw new Error(`Invalid note "${src}"`);
  const n: StaffNote = parseNote(name);
  if (color !== undefined) {
    if (!COLORS.includes(color as Color)) throw new Error(`Invalid colour "${color}" in "${src}" (use ${COLORS.join('|')})`);
    n.color = color as Color;
  }
  return n;
}

const toNote = (n: string | StaffNote) => (typeof n === 'string' ? parseStaffNote(n) : n);
const isBar = (it: Item): it is BarItem => (it as BarItem).bar === true;

/** Accidental to draw for a note under a key signature, or null. */
export function shownAccidental(n: StaffNote, key = 0): number | null {
  if (n.natural) return 0;
  return n.a === keyAccidental(key, n.l) ? null : n.a;
}

const colorClass = (c?: Color) => (c ? ` st-${c}` : '');

/* ---------- layout model ---------- */

interface PlacedNote {
  n: StaffNote;
  step: number;
  /** x offset of the notehead (seconds in chords move right). */
  dx: number;
  acc: number | null;
  /** x of the accidental's right edge, relative to the column centre. */
  accX: number;
}

interface Column {
  kind: 'notes' | 'bar';
  x: number;
  notes: PlacedNote[];
}

interface Block {
  /** Centre of the label area. */
  x: number;
  width: number;
  label: string[];
  tag?: { text: string; color?: Color };
}

/** Place a chord: seconds to the right, accidentals in columns to the left. */
function placeChord(notes: StaffNote[], clef: Clef, key: number): { placed: PlacedNote[]; left: number; right: number } {
  const placed: PlacedNote[] = notes
    .map((n) => ({ n, step: noteStep(n, clef), dx: 0, acc: shownAccidental(n, key), accX: 0 }))
    .sort((p, q) => p.step - q.step);
  for (let i = 1; i < placed.length; i++) {
    if (placed[i].step - placed[i - 1].step === 1 && placed[i - 1].dx === 0) placed[i].dx = 2 * NOTE_RX;
  }
  // Accidentals: top to bottom, each into the first column with no clash within a 6th.
  const cols: { steps: number[]; width: number }[] = [];
  for (const p of [...placed].reverse()) {
    if (p.acc === null) continue;
    let c = cols.findIndex((col) => col.steps.every((s) => Math.abs(s - p.step) >= 6));
    if (c < 0) {
      cols.push({ steps: [], width: 0 });
      c = cols.length - 1;
    }
    cols[c].steps.push(p.step);
    cols[c].width = Math.max(cols[c].width, ACC_WIDTH[p.acc]);
    (p as PlacedNote & { col: number }).col = c;
  }
  const colRight: number[] = [];
  let edge = -NOTE_RX - 2;
  for (const col of cols) {
    colRight.push(edge);
    edge -= col.width + 2;
  }
  for (const p of placed as (PlacedNote & { col?: number })[]) if (p.col !== undefined) p.accX = colRight[p.col];
  const right = NOTE_RX + Math.max(0, ...placed.map((p) => p.dx));
  return { placed, left: -edge, right };
}

/* ---------- render ---------- */

/** Render a staff as an SVG string. */
export function renderStaff(spec: StaffSpec): string {
  const clef: Clef = spec.clef ?? 'treble';
  if (clef !== 'treble' && clef !== 'bass') throw new Error(`Unknown clef "${spec.clef}"`);
  const key = spec.key ?? 0;
  if (!Number.isInteger(key) || Math.abs(key) > 7) throw new Error(`Key must be an integer in −7…7, got ${spec.key}`);
  if (spec.groups && spec.chords) throw new Error('Use either "groups" or "chords", not both');
  const melodic = spec.melodic ?? !!spec.groups;
  const items = spec.chords ?? spec.groups ?? [];

  const columns: Column[] = [];
  const blocks: Block[] = [];
  let x = 44; // after the clef

  // Key signature.
  const sig = keySignature(key);
  const sigSteps = (key > 0 ? SHARP_STEPS : FLAT_STEPS).map((s) => (clef === 'bass' ? s - 2 : s));
  const keyLabels = spec.keyLabels ?? [];
  if (keyLabels.length && keyLabels.length !== sig.length) {
    throw new Error(`keyLabels has ${keyLabels.length} labels for ${sig.length} accidentals`);
  }
  const sigSpacing = keyLabels.length ? Math.max(30, ...keyLabels.map((l) => textWidth(l, LABEL_SIZE) + 8)) : 11;
  const sigX: number[] = [];
  if (sig.length) {
    if (keyLabels.length) x += sigSpacing / 2 - 6;
    sig.forEach((_, i) => {
      sigX.push(x);
      if (keyLabels[i]) blocks.push({ x: x + 5, width: sigSpacing, label: [keyLabels[i]] });
      x += sigSpacing;
    });
    x += keyLabels.length ? 0 : 8;
  }
  x += 12;

  for (const it of items) {
    if (isBar(it)) {
      x += 8;
      columns.push({ kind: 'bar', x, notes: [] });
      x += 14;
      continue;
    }
    const notes = it.notes.map(toNote);
    if (!notes.length) throw new Error(`Item "${it.label ?? ''}" has no notes`);
    const label = it.label ? it.label.split(' · ') : [];
    const textW = Math.max(0, ...label.map((l) => textWidth(l, LABEL_SIZE)), it.tag ? textWidth(it.tag.text, TAG_SIZE) + 12 : 0);
    const start = x;
    if (melodic) {
      // Each note in its own column.
      const cols = notes.map((n) => placeChord([n], clef, key));
      const natural = cols.reduce((w, c) => w + c.left + c.right + 10, 0);
      const width = Math.max(natural, textW + 10);
      let cx = start + (width - natural) / 2;
      for (const c of cols) {
        cx += c.left + 5;
        columns.push({ kind: 'notes', x: cx, notes: c.placed });
        cx += c.right + 5;
      }
      blocks.push({ x: start + width / 2, width, label, tag: it.tag });
      x = start + width;
    } else {
      const c = placeChord(notes, clef, key);
      const half = Math.max(c.left, c.right) + 8;
      const width = Math.max(2 * half, textW + 10, 44);
      columns.push({ kind: 'notes', x: start + width / 2, notes: c.placed });
      blocks.push({ x: start + width / 2, width, label, tag: it.tag });
      x = start + width;
    }
  }
  const W = Math.ceil(Math.max(x + 12, 120));

  // Vertical extent.
  const steps = columns.flatMap((c) => c.notes.map((p) => p.step));
  const maxStep = Math.max(8, ...steps);
  const minStep = Math.min(0, ...steps);
  const top = Math.min(-1.34 * EM, -maxStep * HALF - NOTE_RY - 4) - 4; // relative to bottom line
  const base = -top; // y of the bottom line
  const y = (s: number) => base - s * HALF;
  const staffBottom = Math.max(y(0) + 0.4 * EM, y(minStep) + NOTE_RY + 4);
  const labelRows = Math.max(0, ...blocks.map((b) => b.label.length));
  const hasTag = blocks.some((b) => b.tag);
  const H = Math.ceil(staffBottom + labelRows * LINE_H + (hasTag ? LINE_H + 6 : 0) + (labelRows || hasTag ? 6 : 0));

  const out: string[] = [];
  const aria = spec.ariaLabel ?? spec.title ?? 'Πεντάγραμμο';
  out.push(
    `<svg class="staff-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="min-width:${Math.round(W * MIN_SCALE)}px" role="img" aria-label="${esc(aria)}">`,
  );

  // Lines, clef.
  for (let s = 0; s <= 8; s += 2) out.push(`<line class="st-line" x1="4" x2="${W - 4}" y1="${r(y(s))}" y2="${r(y(s))}"/>`);
  out.push(`<text class="st-glyph" x="10" y="${r(y(0))}" font-size="${EM}">${CLEF_GLYPH[clef]}</text>`);

  // Key signature.
  const sigGlyph = ACC_GLYPH[key > 0 ? 1 : -1];
  sig.forEach((_, i) => {
    const yy = y(sigSteps[i]) + ACC_BASELINE[key > 0 ? 1 : -1] * EM;
    out.push(`<text class="st-glyph" x="${r(sigX[i])}" y="${r(yy)}" font-size="${EM}">${sigGlyph}</text>`);
  });

  // Notes and bars.
  for (const col of columns) {
    if (col.kind === 'bar') {
      out.push(`<line class="st-bar" x1="${r(col.x)}" x2="${r(col.x)}" y1="${r(y(8))}" y2="${r(y(0))}"/>`);
      continue;
    }
    const cx = col.x;
    const maxDx = Math.max(0, ...col.notes.map((p) => p.dx));
    const lo = Math.min(...col.notes.map((p) => p.step));
    const hi = Math.max(...col.notes.map((p) => p.step));
    for (let t = -2; t >= lo; t -= 2) out.push(ledger(cx, maxDx, y(t)));
    for (let t = 10; t <= hi; t += 2) out.push(ledger(cx, maxDx, y(t)));
    for (const p of col.notes) {
      const nx = cx + p.dx;
      const ny = y(p.step);
      const cls = colorClass(p.n.color);
      out.push(
        `<ellipse class="st-note${cls}" cx="${r(nx)}" cy="${r(ny)}" rx="${NOTE_RX}" ry="${NOTE_RY}" transform="rotate(-20 ${r(nx)} ${r(ny)})"/>`,
      );
      if (p.acc !== null) {
        const ay = ny + ACC_BASELINE[p.acc] * EM;
        out.push(
          `<text class="st-glyph${cls}" x="${r(cx + p.accX)}" y="${r(ay)}" font-size="${EM}" text-anchor="end">${ACC_GLYPH[p.acc]}</text>`,
        );
      }
    }
  }

  // Labels and tags.
  for (const b of blocks) {
    b.label.forEach((line, i) => {
      const ly = staffBottom + (i + 1) * LINE_H;
      out.push(`<text class="st-label" x="${r(b.x)}" y="${r(ly)}" font-size="${LABEL_SIZE}" text-anchor="middle">${esc(line)}</text>`);
    });
    if (b.tag) {
      const ty = staffBottom + labelRows * LINE_H + 6;
      const tw = textWidth(b.tag.text, TAG_SIZE) + 12;
      const cls = colorClass(b.tag.color ?? 'accent');
      out.push(
        `<rect class="st-tag${cls}" x="${r(b.x - tw / 2)}" y="${r(ty)}" width="${r(tw)}" height="${LINE_H + 2}" rx="${(LINE_H + 2) / 2}"/>`,
        `<text class="st-tagtext${cls}" x="${r(b.x)}" y="${r(ty + LINE_H - 2)}" font-size="${TAG_SIZE}" text-anchor="middle">${esc(b.tag.text)}</text>`,
      );
    }
  }

  out.push('</svg>');
  return out.join('');
}

function ledger(cx: number, dx: number, yy: number): string {
  return `<line class="st-ledger" x1="${r(cx - NOTE_RX - 4)}" x2="${r(cx + dx + NOTE_RX + 4)}" y1="${r(yy)}" y2="${r(yy)}"/>`;
}

/** The notes as MIDI numbers for the lesson page's piano: one line per melodic group, one part per chord. */
function playData(spec: StaffSpec): string {
  const groups = (items?: Item[]) => (items ?? []).flatMap((it) => (isBar(it) || !it.notes.length ? [] : [it.notes.map((n) => semitones(toNote(n)) + 12)]));
  const lines = groups(spec.groups).map((g) => ({ show: g, play: spec.melodic ? g.map((m) => [m]) : [g] }));
  const parts = [...lines, ...groups(spec.chords).map((g) => ({ show: g, play: [g] }))];
  return parts.length ? ` data-play="${esc(JSON.stringify(parts))}"` : '';
}

/** Render a staff inside a <figure> with title and subtitle as HTML (wraps on mobile). */
export function renderStaffFigure(spec: StaffSpec): string {
  const cap =
    spec.title || spec.subtitle
      ? `<figcaption>${spec.title ? `<strong>${esc(spec.title)}</strong>` : ''}${spec.subtitle ? `<span>${esc(spec.subtitle)}</span>` : ''}</figcaption>`
      : '';
  return `<figure class="staff"${playData(spec)}>${cap}<div class="staff-scroll">${renderStaff(spec)}</div></figure>`;
}

/* ---------- grand staff (right hand on treble, left hand on bass) ---------- */

export interface GrandItem {
  /** Shown above the treble staff, e.g. the chord symbol. " · " starts a new line. */
  label?: string;
  rh: (string | StaffNote)[];
  lh: (string | StaffNote)[];
  /** Shown under the bass staff. */
  tag?: { text: string; color?: Color };
}

export interface GrandSpec {
  key?: number;
  items: (GrandItem | BarItem)[];
  ariaLabel?: string;
}

/** Space between the treble's bottom line and the bass's top line. */
const GRAND_GAP = 50;
/** Grand staves are wider; they may shrink a little more before scrolling. */
const GRAND_MIN_SCALE = 0.75;

function drawNotes(out: string[], col: { x: number; notes: PlacedNote[] }, y: (s: number) => number) {
  if (!col.notes.length) return;
  const cx = col.x;
  const maxDx = Math.max(0, ...col.notes.map((p) => p.dx));
  const lo = Math.min(...col.notes.map((p) => p.step));
  const hi = Math.max(...col.notes.map((p) => p.step));
  for (let t = -2; t >= lo; t -= 2) out.push(ledger(cx, maxDx, y(t)));
  for (let t = 10; t <= hi; t += 2) out.push(ledger(cx, maxDx, y(t)));
  for (const p of col.notes) {
    const nx = cx + p.dx;
    const ny = y(p.step);
    const cls = colorClass(p.n.color);
    out.push(`<ellipse class="st-note${cls}" cx="${r(nx)}" cy="${r(ny)}" rx="${NOTE_RX}" ry="${NOTE_RY}" transform="rotate(-20 ${r(nx)} ${r(ny)})"/>`);
    if (p.acc !== null) {
      out.push(`<text class="st-glyph${cls}" x="${r(cx + p.accX)}" y="${r(ny + ACC_BASELINE[p.acc] * EM)}" font-size="${EM}" text-anchor="end">${ACC_GLYPH[p.acc]}</text>`);
    }
  }
}

/** Two staves joined: treble for the right hand, bass for the left, chords aligned. */
export function renderGrandStaff(spec: GrandSpec): string {
  const key = spec.key ?? 0;
  if (!Number.isInteger(key) || Math.abs(key) > 7) throw new Error(`Key must be an integer in −7…7, got ${spec.key}`);
  const sig = keySignature(key);
  let x = 46;
  const sigX = sig.map(() => (x += 11) - 11);
  x += sig.length ? 20 : 12;

  type Col = { kind: 'notes' | 'bar'; x: number; t: PlacedNote[]; b: PlacedNote[] };
  const cols: Col[] = [];
  const blocks: Block[] = [];
  for (const item of spec.items) {
    if ((item as BarItem).bar === true) {
      x += 8;
      cols.push({ kind: 'bar', x, t: [], b: [] });
      x += 14;
      continue;
    }
    const it = item as GrandItem;
    const rh = it.rh.map(toNote);
    const lh = it.lh.map(toNote);
    if (!rh.length && !lh.length) throw new Error(`Item "${it.label ?? ''}" has no notes`);
    const t = placeChord(rh, 'treble', key);
    const b = placeChord(lh, 'bass', key);
    const label = it.label ? it.label.split(' · ') : [];
    const textW = Math.max(0, ...label.map((l, j) => textWidth(l, j ? LABEL_SIZE : LABEL_SIZE + 1)), it.tag ? textWidth(it.tag.text, TAG_SIZE) + 12 : 0);
    const half = Math.max(t.left, t.right, b.left, b.right) + 5;
    const width = Math.max(2 * half, textW + 6, 40);
    cols.push({ kind: 'notes', x: x + width / 2, t: t.placed, b: b.placed });
    blocks.push({ x: x + width / 2, width, label, tag: it.tag });
    x += width;
  }
  const W = Math.ceil(Math.max(x + 12, 120));

  const tSteps = cols.flatMap((c) => c.t.map((p) => p.step));
  const bSteps = cols.flatMap((c) => c.b.map((p) => p.step));
  const labelRows = Math.max(0, ...blocks.map((b) => b.label.length));
  const hasTag = blocks.some((b) => b.tag);
  const labelsH = labelRows ? labelRows * LINE_H + 4 : 0;
  const tTop = labelsH + Math.max(1.34 * EM, Math.max(8, ...tSteps) * HALF + NOTE_RY + 4) + 4; // treble bottom line
  const below = Math.max(0, -Math.min(0, ...tSteps) * HALF + NOTE_RY + 4) + Math.max(0, (Math.max(8, ...bSteps) - 8) * HALF + NOTE_RY + 4);
  const bTop = tTop + Math.max(GRAND_GAP, below + 12) + 8 * HALF; // bass bottom line
  const yt = (s: number) => tTop - s * HALF;
  const yb = (s: number) => bTop - s * HALF;
  const bassBottom = Math.max(yb(0) + 8, yb(Math.min(0, ...bSteps)) + NOTE_RY + 4);
  const H = Math.ceil(bassBottom + (hasTag ? LINE_H + 10 : 4));

  const out: string[] = [];
  out.push(
    `<svg class="staff-svg grand" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="min-width:${Math.round(W * GRAND_MIN_SCALE)}px" role="img" aria-label="${esc(spec.ariaLabel ?? 'Πεντάγραμμο για δύο χέρια')}">`,
  );
  for (const [y, clef] of [[yt, 'treble'], [yb, 'bass']] as const) {
    for (let s = 0; s <= 8; s += 2) out.push(`<line class="st-line" x1="8" x2="${W - 4}" y1="${r(y(s))}" y2="${r(y(s))}"/>`);
    out.push(`<text class="st-glyph" x="14" y="${r(y(0))}" font-size="${EM}">${CLEF_GLYPH[clef]}</text>`);
    const steps = (key > 0 ? SHARP_STEPS : FLAT_STEPS).map((s) => (clef === 'bass' ? s - 2 : s));
    sig.forEach((_, i) => {
      const yy = y(steps[i]) + ACC_BASELINE[key > 0 ? 1 : -1] * EM;
      out.push(`<text class="st-glyph" x="${r(sigX[i])}" y="${r(yy)}" font-size="${EM}">${ACC_GLYPH[key > 0 ? 1 : -1]}</text>`);
    });
  }
  // System line and brace-like bracket on the left.
  out.push(`<line class="st-bar" x1="8" x2="8" y1="${r(yt(8))}" y2="${r(yb(0))}"/>`);
  out.push(`<path class="st-brace" d="M5 ${r(yt(8))} Q0 ${r((yt(8) + yb(0)) / 2 - 20)} 0 ${r((yt(8) + yb(0)) / 2)} Q0 ${r((yt(8) + yb(0)) / 2 + 20)} 5 ${r(yb(0))}"/>`);

  // One highlight band per chord (behind everything else), for playback.
  const bands = blocks.map((b, i) => `<rect class="st-hl" data-i="${i}" x="${r(b.x - b.width / 2 + 2)}" y="1" width="${r(b.width - 4)}" height="${r(H - 2)}" rx="8"/>`);
  out.splice(1, 0, ...bands);
  for (const c of cols) {
    if (c.kind === 'bar') {
      out.push(`<line class="st-bar" x1="${r(c.x)}" x2="${r(c.x)}" y1="${r(yt(8))}" y2="${r(yb(0))}"/>`);
      continue;
    }
    drawNotes(out, { x: c.x, notes: c.t }, yt);
    drawNotes(out, { x: c.x, notes: c.b }, yb);
  }
  for (const b of blocks) {
    b.label.forEach((line, i) => {
      const ly = (i + 1) * LINE_H - 1;
      out.push(`<text class="st-label${i === 0 ? ' st-sym' : ''}" x="${r(b.x)}" y="${r(ly)}" font-size="${i === 0 ? LABEL_SIZE + 2 : LABEL_SIZE}" text-anchor="middle">${esc(line)}</text>`);
    });
    if (b.tag) {
      const ty = bassBottom + 4;
      const tw = textWidth(b.tag.text, TAG_SIZE) + 12;
      const cls = colorClass(b.tag.color ?? 'accent');
      out.push(
        `<rect class="st-tag${cls}" x="${r(b.x - tw / 2)}" y="${r(ty)}" width="${r(tw)}" height="${LINE_H + 2}" rx="${(LINE_H + 2) / 2}"/>`,
        `<text class="st-tagtext${cls}" x="${r(b.x)}" y="${r(ty + LINE_H - 2)}" font-size="${TAG_SIZE}" text-anchor="middle">${esc(b.tag.text)}</text>`,
      );
    }
  }
  out.push('</svg>');
  return out.join('');
}
