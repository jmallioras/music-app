/**
 * The ii–V–I cycle widget for lessons (```cycle block): grand staves, two keys
 * per page, rendered at build time. The lesson page script adds paging and sound.
 */
import { ACC_TEXT, GREEK, formatNote, guideToneCycle, semitones, type CycleKey, type Note } from './music';
import { renderGrandStaff, type BarItem, type GrandItem } from './staff';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const name = (n: Note) => GREEK[n.l] + ACC_TEXT[n.a];
const fmt = (n: Note, color?: string) => (color ? `${formatNote(n)}:${color}` : formatNote(n));
/** MIDI number (C4 = 60). */
const midi = (n: Note) => semitones(n) + 12;

export interface CycleSpec {
  perPage?: number;
}

function items(keys: CycleKey[], first: boolean): (GrandItem | BarItem)[] {
  const out: (GrandItem | BarItem)[] = [];
  keys.forEach((k, ki) => {
    if (ki) out.push({ bar: true });
    k.chords.forEach((c, ci) => {
      const lhMoved = c.degree === 'ii' && !(first && ki === 0);
      const rh = c.rh.map((n, v) => fmt(n, c.swapped === v ? 'good' : c.moved[v] ? 'accent' : undefined));
      let tag: GrandItem['tag'];
      if (c.swapped !== undefined) tag = { text: '⇅ 8ve', color: 'good' };
      else if (lhMoved) tag = { text: 'αρ. +½', color: 'warn' };
      else if (ci === 2) tag = { text: name(k.tonic), color: 'good' };
      out.push({ label: `${c.symbol} · ${c.degree}`, rh, lh: [fmt(c.root, lhMoved ? 'warn' : undefined)], tag });
    });
  });
  return out;
}

export function renderCycle(spec: CycleSpec = {}): string {
  const per = spec.perPage ?? 2;
  const all = guideToneCycle();
  const pages: string[] = [];
  for (let i = 0; i < all.length; i += per) {
    const keys = all.slice(i, i + per);
    const seq = keys.flatMap((k) => k.chords.map((c) => [midi(c.root), ...c.rh.map(midi)]));
    const swap = keys.flatMap((k) => k.chords.filter((c) => c.swapped !== undefined).map((c) => `Στη ${name(k.tonic)}: η χαμηλή νότα του δεξιού ανεβαίνει μία οκτάβα (πράσινη) και το δεξί ξαναβρίσκει χώρο.`));
    const title = keys.map((k) => name(k.tonic)).join(' → ');
    const svg = renderGrandStaff({ items: items(keys, i === 0), ariaLabel: `ii–V–I στις τονικότητες ${title}` });
    pages.push(
      `<div class="cycle-page" data-seq="${esc(JSON.stringify(seq))}">` +
        `<p class="cycle-head"><b>${i + 1}–${i + keys.length}</b> ${esc(title)}</p>` +
        `<div class="staff-scroll">${svg}</div>` +
        (swap.length ? `<p class="cycle-note">${esc(swap.join(' '))}</p>` : '') +
        `</div>`,
    );
  }
  const nav =
    `<div class="cycle-nav" hidden>` +
    `<button type="button" class="btn plain" data-prev aria-label="Προηγούμενες">‹</button>` +
    `<button type="button" class="btn ghost" data-play>▶ Άκου</button>` +
    `<span class="cycle-pos" aria-live="polite"></span>` +
    `<button type="button" class="btn" data-next>Επόμενες ›</button>` +
    `</div>`;
  const cap =
    `<figcaption><strong>Ο κύκλος: δύο τονικότητες τη φορά</strong>` +
    `<span>Πάνω δεξί (3η + 7η) · κάτω αριστερό (θεμέλιος) · Μπλε = κατέβηκε ½ · Πορτοκαλί = αριστερό +½ · Πράσινο = αλλαγή οκτάβας</span></figcaption>`;
  return `<figure class="staff cycle" data-cycle>${cap}${pages.join('')}${nav}</figure>`;
}
