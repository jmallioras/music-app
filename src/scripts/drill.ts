/** Δρόμος Πενταγράμμου: name the note as fast as you can. Port of legacy/dromos-pentagrammou. */
import { formatNote, GREEK, LATIN, note, type Note } from '../lib/music';
import { getProgress, onProgress, recordAnswer, recordDrill, startProgress } from '../lib/progress';
import { noteItemId } from '../lib/questions';
import { renderStaff, type Clef, type Color } from '../lib/staff';

type Mode = Clef | 'mixed';
const $ = (id: string) => document.getElementById(id)!;

/** Every natural note from `from` up `count` letters. */
const range = (from: Note, count: number) => Array.from({ length: count }, (_, i) => note((from.l + i) % 7, 0, from.o + Math.floor((from.l + i) / 7)));
// Steps −2…10: one ledger line below and above.
const NOTES: Record<Clef, Note[]> = { treble: range(note(0, 0, 4), 13), bass: range(note(2, 0, 2), 13) };

let mode: Mode = 'treble';
let current: { clef: Clef; n: Note } | undefined;
let score = 0;
let run = 0;
let avg: number | null = null;
let shownAt = 0;
let locked = false;
let timer: ReturnType<typeof setTimeout> | undefined;

const staffEl = $('drill-staff');
const fb = $('feedback');

function draw(color?: Color) {
  if (!current) return;
  const n = formatNote(current.n) + (color ? `:${color}` : '');
  staffEl.innerHTML = renderStaff({ clef: current.clef, ariaLabel: 'Πεντάγραμμο με έναν φθόγγο', chords: [{ notes: [n] }] });
}

function next() {
  clearTimeout(timer);
  const clef: Clef = mode === 'mixed' ? (Math.random() < 0.5 ? 'treble' : 'bass') : mode;
  let n: Note;
  do n = NOTES[clef][Math.floor(Math.random() * 13)];
  while (current && current.clef === clef && current.n === n);
  current = { clef, n };
  draw();
  locked = false;
  shownAt = performance.now();
  fb.textContent = ' ';
  fb.className = 'feedback';
  document.querySelectorAll('.ans').forEach((b) => b.classList.remove('flash-ok', 'flash-no'));
}

function answer(l: number) {
  if (locked || !current) return;
  locked = true;
  const elapsed = performance.now() - shownAt;
  const btn = document.querySelector(`.ans[data-l="${l}"]`);
  recordAnswer(noteItemId(current.clef, current.n), l === current.n.l);
  const name = `${GREEK[current.n.l]}${current.n.o}`;
  if (l === current.n.l) {
    score++;
    run++;
    recordDrill(run);
    avg = avg === null ? elapsed : avg * 0.8 + elapsed * 0.2;
    draw('accent');
    fb.textContent = `✓ ${name}`;
    fb.className = 'feedback ok';
    btn?.classList.add('flash-ok');
  } else {
    run = 0;
    draw('crit');
    fb.textContent = `✗ Ήταν ${name}`;
    fb.className = 'feedback no';
    btn?.classList.add('flash-no');
    document.querySelector(`.ans[data-l="${current.n.l}"]`)?.classList.add('flash-ok');
  }
  $('score').textContent = String(score);
  $('run').textContent = String(run);
  $('avg').textContent = avg === null ? '—' : `${Math.round(avg)} ms`;
  timer = setTimeout(next, l === current.n.l ? 550 : 1100);
}

function setMode(m: Mode) {
  mode = m;
  document.querySelectorAll<HTMLButtonElement>('[data-clef]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.clef === m)));
  next();
}

startProgress();
const showBest = () => ($('best').textContent = String(getProgress().drill.best));
showBest();
onProgress(showBest);

const answers = $('answers');
GREEK.forEach((g, l) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'ans';
  b.dataset.l = String(l);
  b.innerHTML = `${g}<small>${LATIN[l]}</small>`;
  b.addEventListener('click', () => answer(l));
  answers.appendChild(b);
});
document.querySelectorAll<HTMLButtonElement>('[data-clef]').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.clef as Mode)));
document.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const l = LATIN.indexOf(e.key.toUpperCase() as (typeof LATIN)[number]);
  if (l >= 0) answer(l);
});
setMode('treble');
