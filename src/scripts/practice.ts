/** Ασκήσεις ημέρας: intervals, keys + diatonic 7ths, all chord types from a root. Port of legacy/theoria-imeras. */
import {
  ACC_TEXT,
  buildChord,
  diatonicSevenths,
  formatNote,
  GREEK,
  greekName,
  latinName,
  MAJOR_KEYS,
  majorScale,
  ROMAN,
  type MajorKey,
  type Note,
} from '../lib/music';
import { levelOf, nextItem } from '../lib/learning';
import { chordPart, linePart } from '../lib/piano';
import { bump, getProgress, recordAnswer, startProgress, type GoalKind, type Level } from '../lib/progress';
import { chordRootsAt, chordTypesAt, chordSteps, explainInterval, intervalHint, intervalPair, intervalPiano, intervalSteps, itemById, keyHint, keySteps } from '../lib/questions';
import { renderStaff } from '../lib/staff';
import { mountEar } from './ear-practice';
import { mountGoals, mountStreak } from './goals';
import { helpBox, lessonLink, stepsHtml } from './help';
import { levelUpToast, mountLevel } from './levels';
import { pianoPanel } from './piano-view';
import { button, chipRow, h, mark, pick, staffBox } from './ui';

const KINDS: GoalKind[] = ['iv', 'keys', 'ch', 'ear'];
const $ = (id: string) => document.getElementById(id)!;

/* ---------- tabs ---------- */

function showTab(t: GoalKind, focus = false) {
  for (const k of KINDS) {
    const tab = $(`tab-${k}`);
    tab.setAttribute('aria-selected', String(k === t));
    tab.tabIndex = k === t ? 0 : -1;
    if (k === t && focus) tab.focus();
    $(`p-${k}`).toggleAttribute('hidden', k !== t);
  }
  history.replaceState(null, '', `#${t}`);
}

/** Remember an answer and celebrate a new level. */
function remember(id: string, ok: boolean, helped: boolean, picked?: string) {
  const up = recordAnswer(id, ok, { helped, mixup: ok ? undefined : picked });
  if (up) levelUpToast(itemById(id)!.skill, up);
}

/* ---------- 1. intervals ---------- */

interface IvQ {
  id: string;
  lo: Note;
  hi: Note;
  n: number;
  q: string;
}
let lastIv: string | undefined;

/** The next interval at the current level, favouring what he gets wrong. */
function genIv(): IvQ {
  const item = nextItem(getProgress(), 'iv', Date.now(), lastIv);
  lastIv = item.id;
  const [num, q] = item.label.split(' ');
  return { id: item.id, ...intervalPair(item.id.slice(3), levelOf(getProgress(), 'iv')), n: parseInt(num, 10), q };
}
/** Answer chips per level: no point in offering what cannot come up. */
const IV_NUMBERS: Record<Level, number[]> = { 1: [3, 5, 8], 2: [2, 3, 4, 5, 6, 7, 8], 3: [2, 3, 4, 5, 6, 7, 8] };
const IV_QUALITIES: Record<Level, string[]> = { 1: ['μικρή', 'μεγάλη', 'καθαρή'], 2: ['μικρή', 'μεγάλη', 'καθαρή'], 3: ['μικρή', 'μεγάλη', 'καθαρή', 'ελαττωμένη', 'αυξημένη'] };

function renderIv() {
  const lv = levelOf(getProgress(), 'iv');
  const Q = genIv();
  const ans: { n?: number; q?: string } = {};
  const p = $('b-iv');
  p.innerHTML = `<p class="q">Ποιο διάστημα είναι αυτό;<small>${greekName(Q.lo)} → ${greekName(Q.hi)}</small></p>`;
  p.appendChild(staffBox(renderStaff({ ariaLabel: 'Διάστημα', melodic: true, groups: [{ notes: [formatNote(Q.lo), formatNote(Q.hi)] }] })));

  const l1 = h('div', {}, '<p class="label">Αριθμός</p>');
  const r1 = chipRow(IV_NUMBERS[lv].map((n) => ({ t: `${n}η`, v: n })), (v) => {
    ans.n = +v;
    upd();
  });
  l1.appendChild(r1);
  const l2 = h('div', {}, '<p class="label">Είδος</p>');
  const r2 = chipRow(IV_QUALITIES[lv].map((q) => ({ t: q, v: q })), (v) => {
    ans.q = v;
    upd();
  });
  l2.appendChild(r2);
  const act = h('div', { class: 'actions' });
  const chk = button('Έλεγχος');
  chk.disabled = true;
  const nxt = button('Επόμενο');
  nxt.hidden = true;
  nxt.addEventListener('click', renderIv);
  act.append(chk, nxt);
  const fb = h('div', { class: 'fb', 'aria-live': 'polite' });
  const help = helpBox(intervalHint(Q.lo));
  p.append(l1, l2, help.el, act, fb);

  function upd() {
    chk.disabled = !(ans.n && ans.q);
  }
  chk.addEventListener('click', () => {
    const ok = ans.n === Q.n && ans.q === Q.q;
    mark(r1, Q.n, ans.n);
    mark(r2, Q.q, ans.q);
    chk.hidden = true;
    nxt.hidden = false;
    nxt.focus();
    fb.className = `fb ${ok ? 'ok' : 'no'}`;
    fb.innerHTML = ok ? `<b>Σωστά!</b> ${explainInterval(Q.lo, Q.hi, Q.n, Q.q)}` : `<b>Όχι ακόμα.</b> Είναι <b>${Q.n}η ${Q.q}</b>. ${stepsHtml(intervalSteps(Q.lo, Q.hi, Q.n, Q.q))}`;
    if (!ok) fb.append(lessonLink(Q.id)!);
    fb.after(pianoPanel(intervalPiano(Q.lo, Q.hi)));
    help.close();
    remember(Q.id, ok, help.used(), `${ans.n}η ${ans.q}`);
    if (ok) bump('iv');
  });
}

/* ---------- 2. keys & diatonic 7ths ---------- */

const sigTxt = (n: number) => (n === 0 ? 'καμία αλλοίωση' : n > 0 ? `${n}♯` : `${-n}♭`);
const QUALS = ['maj7', 'm7', '7', 'ø7'];
let lastKey: MajorKey | undefined;

function renderKeys() {
  const item = nextItem(getProgress(), 'keys', Date.now(), lastKey && `keys:${lastKey.fifths}`);
  const k = MAJOR_KEYS.find((x) => `keys:${x.fifths}` === item.id)!;
  lastKey = k;
  let sig: number | undefined;
  let sigOk = false;
  const p = $('b-keys');
  p.innerHTML = `<p class="q">${greekName(k.tonic)} μείζονα<small>Βήμα 1: πόσες αλλοιώσεις έχει ο οπλισμός;</small></p>`;
  const opts = [{ t: '0', v: 0 }];
  for (let i = 1; i <= 7; i++) opts.push({ t: `${i}♯`, v: i });
  for (let i = 1; i <= 7; i++) opts.push({ t: `${i}♭`, v: -i });
  const r = chipRow(opts, (v) => {
    sig = +v;
    c1.disabled = false;
  });
  const a1 = h('div', { class: 'actions' });
  const c1 = button('Έλεγχος οπλισμού');
  c1.disabled = true;
  a1.appendChild(c1);
  const fb1 = h('div', { class: 'fb', 'aria-live': 'polite' });
  const step2 = h('div', { class: 'card-inner' });
  step2.hidden = true;
  const help = helpBox(keyHint(k.fifths));
  p.append(r, help.el, a1, fb1, step2);

  c1.addEventListener('click', () => {
    const ok = sig === k.fifths;
    sigOk = ok;
    help.close();
    remember(item.id, ok, help.used());
    mark(r, k.fifths, sig);
    a1.hidden = true;
    fb1.className = `fb ${ok ? 'ok' : 'no'}`;
    fb1.innerHTML = `<b>${ok ? 'Σωστά!' : 'Όχι.'}</b> Η ${greekName(k.tonic)} μείζονα έχει ${sigTxt(k.fifths)}. ${stepsHtml(keySteps(k.fifths))}`;
    if (!ok) fb1.append(lessonLink(item.id)!);
    const scale = majorScale(k.tonic);
    fb1.after(
      pianoPanel([linePart(scale)]),
    );
    fb1.after(
      staffBox(
        renderStaff({
          ariaLabel: `${greekName(k.tonic)} μείζονα`,
          key: k.fifths,
          melodic: true,
          groups: scale.map((t) => ({ label: greekName(t), notes: [formatNote(t)] })),
        }),
      ),
    );
    buildStep2();
  });

  function buildStep2() {
    step2.hidden = false;
    step2.innerHTML = `<p class="q" style="font-size:17px">Βήμα 2: οι διατονικές συγχορδίες 7ης<small>Για κάθε βαθμίδα διάλεξε την αλλοίωση της ρίζας και το είδος.</small></p>`;
    const chords = diatonicSevenths(k.tonic);
    const ans: { a?: number; q?: string }[] = chords.map(() => ({}));
    const grid = h('div', { class: 'tones' });
    const rows = chords.map((c, i) => {
      const row = h('div', { class: 'deg' }, `<div class="dn">${ROMAN[i]}<span>${GREEK[c.root.l]}…</span></div>`);
      const right = h('div', { class: 'row', style: 'gap:10px' });
      const ra = chipRow(
        [
          { t: '♭', v: -1 },
          { t: '♮', v: 0 },
          { t: '♯', v: 1 },
        ],
        (v) => {
          ans[i].a = +v;
          upd2();
        },
        'acc',
      );
      const rq = chipRow(QUALS.map((q) => ({ t: q, v: q })), (v) => {
        ans[i].q = v;
        upd2();
      });
      right.append(ra, rq);
      row.appendChild(right);
      grid.appendChild(row);
      return { ra, rq };
    });
    const a2 = h('div', { class: 'actions' });
    const c2 = button('Έλεγχος συγχορδιών');
    c2.disabled = true;
    const nx = button('Νέα τονικότητα');
    nx.hidden = true;
    nx.addEventListener('click', renderKeys);
    a2.append(c2, nx);
    const fb2 = h('div', { class: 'fb', 'aria-live': 'polite' });
    step2.append(grid, a2, fb2);

    function upd2() {
      c2.disabled = !ans.every((x) => x.a !== undefined && x.q);
    }
    c2.addEventListener('click', () => {
      let good = 0;
      chords.forEach((c, i) => {
        const q = c.type.symbol;
        mark(rows[i].ra, c.root.a, ans[i].a);
        mark(rows[i].rq, q, ans[i].q);
        if (ans[i].a === c.root.a && ans[i].q === q) good++;
      });
      c2.hidden = true;
      nx.hidden = false;
      nx.focus();
      fb2.className = `fb ${good === 7 ? 'ok' : 'no'}`;
      fb2.innerHTML = `<b>${good}/7 σωστές.</b> ` + chords.map((c) => `${c.degree} = <b>${c.symbol}</b> (${c.notes.map(greekName).join(' ')})`).join('<br>');
      fb2.after(
        staffBox(
          renderStaff({
            ariaLabel: 'Διατονικές 7ες',
            key: k.fifths,
            chords: chords.map((c) => ({ label: `${c.degree} · ${c.symbol}`, notes: c.notes.map(formatNote) })),
          }),
        ),
        h('p', { class: 'hint' }, 'Με οπλισμό στην αρχή, οι νότες δεν χρειάζονται δικές τους αλλοιώσεις.'),
      );
      if (good === 7 && sigOk) bump('keys');
      else if (good === 7) fb2.insertAdjacentHTML('beforeend', '<br>Ο στόχος μετράει όταν είναι σωστά και ο οπλισμός και οι 7 συγχορδίες.');
    });
  }
}

/* ---------- 3. all chord types from one root ---------- */

const TONE = ['3η', '5η', '7η'];
let chRoot: Note | undefined;
let chIdx = 0;
let chScore = 0;
/** The chord types of this round; fixed while it runs, even if he levels up. */
let chTypes = chordTypesAt(1);

function newRoot() {
  const lv = levelOf(getProgress(), 'ch');
  chTypes = chordTypesAt(lv);
  chRoot = pick(chordRootsAt(lv).filter((r) => greekName(r) !== (chRoot && greekName(chRoot))));
  chIdx = 0;
  chScore = 0;
  renderCh();
}

function renderCh() {
  const root = chRoot!;
  const p = $('b-ch');
  p.innerHTML = '';
  if (chIdx >= chTypes.length) {
    p.innerHTML = `<p class="q">Ολοκληρώθηκε: ${greekName(root)}<small>${chScore}/${chTypes.length} σωστές με την πρώτη.</small></p>`;
    p.appendChild(
      staffBox(
        renderStaff({
          ariaLabel: `Όλα τα είδη από ${greekName(root)}`,
          chords: chTypes.map((t) => ({ label: latinName(root) + t.symbol, notes: buildChord(root, t).map(formatNote) })),
        }),
      ),
    );
    const a = h('div', { class: 'actions' });
    const b = button('Νέα νότα');
    b.addEventListener('click', newRoot);
    a.appendChild(b);
    p.appendChild(a);
    return;
  }
  const T = chTypes[chIdx];
  const tones = buildChord(root, T).slice(1);
  const ans: (number | undefined)[] = tones.map(() => undefined);
  p.innerHTML = `<p class="q">${greekName(root)} ${T.name}<small>${latinName(root)}${T.symbol} · <span class="prog">${chIdx + 1} από ${chTypes.length}</span></small></p>`;
  const pre = staffBox(renderStaff({ ariaLabel: 'Ρίζα', chords: [{ notes: [formatNote(root)] }] }));
  p.appendChild(pre);
  const grid = h('div', { class: 'tones' });
  grid.innerHTML = `<div class="tone"><div class="tn">Ρίζα<span>${greekName(root)}</span></div><div class="hint">Τα ονόματα πάνε ανά 3η· διάλεξε την αλλοίωση κάθε νότας.</div></div>`;
  const rows = tones.map((t, j) => {
    const row = h('div', { class: 'tone' }, `<div class="tn">${TONE[j]}<span>${GREEK[t.l]}…</span></div>`);
    const r = chipRow(
      [-2, -1, 0, 1, 2].map((v) => ({ t: v === 0 ? '♮' : ACC_TEXT[v], v })),
      (v) => {
        ans[j] = +v;
        c.disabled = ans.some((x) => x === undefined);
      },
      'acc',
    );
    row.appendChild(r);
    grid.appendChild(row);
    return r;
  });
  const a = h('div', { class: 'actions' });
  const c = button('Έλεγχος');
  c.disabled = true;
  const hint = button('Δείξε τη συνταγή', 'btn ghost');
  const n = button(chIdx === chTypes.length - 1 ? 'Τέλος' : 'Επόμενο είδος');
  n.hidden = true;
  n.addEventListener('click', () => {
    chIdx++;
    renderCh();
  });
  a.append(c, hint, n);
  const fb = h('div', { class: 'fb', 'aria-live': 'polite' });
  p.append(grid, a, fb);
  hint.addEventListener('click', () => {
    hint.disabled = true;
    hint.textContent = `${T.recipe} · ημιτόνια ${T.semis.join(', ')}`;
  });
  c.addEventListener('click', () => {
    let ok = true;
    rows.forEach((r, j) => {
      mark(r, tones[j].a, ans[j]);
      if (ans[j] !== tones[j].a) ok = false;
    });
    if (ok && !hint.disabled) chScore++;
    remember(`ch:${T.id}`, ok, hint.disabled);
    c.hidden = true;
    hint.hidden = true;
    n.hidden = false;
    n.focus();
    fb.className = `fb ${ok ? 'ok' : 'no'}`;
    fb.innerHTML = `<b>${ok ? 'Σωστά!' : 'Όχι ακόμα.'}</b> ${latinName(root)}${T.symbol} = <b>${[root, ...tones].map(greekName).join(' – ')}</b>${stepsHtml(chordSteps(root, T).slice(0, 2))}`;
    if (!ok) fb.append(lessonLink(`ch:${T.id}`)!);
    fb.after(pianoPanel([chordPart([root, ...tones])]));
    pre.innerHTML = renderStaff({ ariaLabel: `${latinName(root)}${T.symbol}`, chords: [{ notes: [root, ...tones].map(formatNote) }] });
    if (chIdx === chTypes.length - 1) bump('ch');
  });
}

/* ---------- boot ---------- */

startProgress();
mountGoals($('today'), (k) => showTab(k));
mountStreak($('streak'));
mountLevel($('l-iv'), 'iv', renderIv);
mountLevel($('l-keys'), 'keys', renderKeys);
mountLevel($('l-ch'), 'ch', newRoot);
KINDS.forEach((k, i) => {
  const tab = $(`tab-${k}`);
  tab.addEventListener('click', () => showTab(k));
  tab.addEventListener('keydown', (e) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (d) showTab(KINDS[(i + d + KINDS.length) % KINDS.length], true);
  });
});
const initial = location.hash.slice(1) as GoalKind;
showTab(KINDS.includes(initial) ? initial : 'iv');
renderIv();
renderKeys();
newRoot();
mountEar($('p-ear'));
