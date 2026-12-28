/** Ακουστική εξάσκηση διαστημάτων: hear an interval (up, down or together) and name it. */
import { playSequence, unlockAudio } from '../lib/audio';
import { DIRECTION_LABEL, EAR_INTERVALS, earInterval, frequency, makeQuestion, playOrder, type Direction, type EarQuestion } from '../lib/ear';
import { formatNote, greekName } from '../lib/music';
import { levelOf, nextItem } from '../lib/learning';
import { bump, getProgress, recordAnswer } from '../lib/progress';
import { EAR_DIRS, EAR_HINT, earSemisAt, earTune, semitoneRun } from '../lib/questions';
import { renderStaff } from '../lib/staff';
import { chordPart } from '../lib/piano';
import { helpBox, type Help } from './help';
import { levelUpToast, mountLevel } from './levels';
import { pianoPanel } from './piano-view';
import { button, h, staffBox } from './ui';

type Mode = 'up' | 'down' | 'mixed' | 'harmonic';
const MODES: { v: Mode; t: string }[] = [
  { v: 'up', t: 'Ανιόντα' },
  { v: 'down', t: 'Κατιόντα' },
  { v: 'mixed', t: 'Μικτά' },
  { v: 'harmonic', t: 'Αρμονικά' },
];
const DIRS: Record<Mode, Direction[]> = { up: ['up'], down: ['down'], mixed: ['up', 'down'], harmonic: ['harmonic'] };
const PRESETS: { t: string; semis: number[] }[] = [
  { t: 'Βασικά', semis: [3, 4, 5, 7, 12] },
  { t: '2ες και 3ες', semis: [1, 2, 3, 4] },
  { t: 'Όλα', semis: EAR_INTERVALS.map((i) => i.semis) },
];
const KEY = 'theoria-ear-settings';

interface Settings {
  /** His own choice of intervals instead of a level. */
  own: boolean;
  mode: Mode;
  semis: number[];
}
function loadSettings(): Settings {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    const semis = (s?.semis ?? []).filter((n: unknown) => EAR_INTERVALS.some((i) => i.semis === n));
    if (semis.length && MODES.some((m) => m.v === s.mode)) return { own: s.own === true, mode: s.mode, semis };
  } catch {}
  return { own: false, mode: 'up', semis: PRESETS[0].semis };
}
const saveSettings = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {}
};

const settings = loadSettings();
let q: EarQuestion | undefined;
let answered = false;
let right = 0;
let total = 0;
let autoNext: ReturnType<typeof setTimeout> | undefined;

const semisNow = () => (settings.own ? settings.semis : earSemisAt(levelOf(getProgress(), 'ear')));
const dirsNow = () => (settings.own ? DIRS[settings.mode] : EAR_DIRS[levelOf(getProgress(), 'ear')]);

const freqs = (x: EarQuestion) => playOrder(x).map((g) => g.map(frequency));
const play = (x: EarQuestion) => playSequence(freqs(x), { gap: 0.85, dur: x.dir === 'harmonic' ? 1.8 : 1.05 });

/** Two-line label: "3η" + "μικρή"; the tritone gets its own word. */
function answerLabel(semis: number) {
  const iv = earInterval(semis);
  if (semis === 6) return '<b>Τρίτονο</b><small>4η αυξ. · 5η ελ.</small>';
  const [num, ...rest] = iv.name.split(' ');
  return `<b>${num}</b><small>${rest.join(' ')}</small>`;
}

export function mountEar(panel: HTMLElement) {
  panel.innerHTML = '';
  panel.classList.add('ear');

  // --- levels, or his own choice
  const levels = h('div');
  const ownBtn = button('', 'link-btn own');
  const ownBox = h('div', { class: 'after' });
  ownBtn.addEventListener('click', () => {
    settings.own = !settings.own;
    saveSettings();
    paintOwn();
    newQuestion(true);
  });
  const paintOwn = () => {
    levels.hidden = settings.own;
    ownBox.hidden = !settings.own;
    ownBtn.textContent = settings.own ? '‹ Πίσω στα επίπεδα' : 'Διάλεξε εσύ διαστήματα ›';
  };

  // --- settings
  const modeSeg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Κατεύθυνση' });
  for (const m of MODES) {
    const b = button(m.t, '');
    b.setAttribute('aria-pressed', String(settings.mode === m.v));
    b.addEventListener('click', () => {
      settings.mode = m.v;
      saveSettings();
      modeSeg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      newQuestion(true);
    });
    modeSeg.appendChild(b);
  }

  const setBox = h('details', { class: 'ear-set' });
  const summary = h('summary');
  const pickRow = h('div', { class: 'row' });
  const presetRow = h('div', { class: 'row' });
  setBox.append(summary, presetRow, pickRow);
  const paintSummary = () => {
    summary.innerHTML = `<span>Διαστήματα</span><span class="v">${settings.semis.length === 12 ? 'όλα' : settings.semis.map((s) => earInterval(s).short).join(' · ')}</span>`;
  };
  const paintPicks = () => {
    pickRow.querySelectorAll<HTMLButtonElement>('.chip').forEach((c) => c.classList.toggle('sel', settings.semis.includes(+c.dataset.v!)));
    paintSummary();
    paintAnswers();
  };
  for (const p of PRESETS) {
    const b = button(p.t, 'chip small');
    b.addEventListener('click', () => {
      settings.semis = [...p.semis];
      saveSettings();
      paintPicks();
      newQuestion(true);
    });
    presetRow.appendChild(b);
  }
  for (const iv of EAR_INTERVALS) {
    const c = button(iv.short, 'chip');
    c.dataset.v = String(iv.semis);
    c.title = iv.name;
    c.addEventListener('click', () => {
      const has = settings.semis.includes(iv.semis);
      if (has && settings.semis.length <= 2) return; // need at least two to choose between
      settings.semis = has ? settings.semis.filter((s) => s !== iv.semis) : [...settings.semis, iv.semis].sort((a, b) => a - b);
      saveSettings();
      paintPicks();
      newQuestion(true);
    });
    pickRow.appendChild(c);
  }
  pickRow.after(h('p', { class: 'hint' }, 'Τουλάχιστον δύο διαστήματα.'));

  // --- player
  const player = h('div', { class: 'player' });
  const playBtn = h('button', { type: 'button', class: 'play', 'aria-label': 'Παίξε το διάστημα' }, '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z"/></svg>');
  const status = h('p', { class: 'ear-status', 'aria-live': 'polite' }, 'Πάτα για να ακούσεις');
  const score = h('p', { class: 'ear-score' });
  player.append(playBtn, status, score);

  const answers = h('div', { class: 'ear-answers' });
  const fb = h('div', { class: 'fb', 'aria-live': 'polite' });
  const after = h('div', { class: 'after' });
  after.hidden = true;

  ownBox.append(modeSeg, setBox);
  const helpSlot = h('div');
  let help: Help | undefined;
  panel.append(levels, ownBox, player, answers, helpSlot, fb, after, ownBtn);

  function paintScore() {
    score.textContent = total ? `${right}/${total} σωστά σε αυτή τη συνεδρία` : '';
  }

  function paintAnswers() {
    answers.innerHTML = '';
    for (const s of semisNow()) {
      const b = h('button', { type: 'button', class: 'ans', 'data-v': String(s) }, answerLabel(s));
      b.addEventListener('click', () => answer(s, b));
      answers.appendChild(b);
    }
    answers.classList.toggle('locked', !q || answered);
  }

  function newQuestion(silent = false) {
    clearTimeout(autoNext);
    // By level the next interval is the one that needs it most; his own set stays random.
    const allowed = settings.own ? settings.semis : [+nextItem(getProgress(), 'ear', Date.now(), q && `ear:${q.iv.semis}`).id.slice(4)];
    q = makeQuestion(allowed, dirsNow(), Math.random, q);
    answered = false;
    fb.className = 'fb';
    fb.innerHTML = '';
    after.hidden = true;
    after.innerHTML = '';
    help = helpBox(EAR_HINT, semitoneRun(q));
    helpSlot.replaceChildren(help.el);
    paintAnswers();
    if (silent) {
      status.textContent = 'Πάτα για να ακούσεις';
      answers.classList.add('locked');
      heard = false;
    } else void listen();
  }

  let heard = false;
  async function listen() {
    if (!q) newQuestion(true);
    heard = true;
    answers.classList.toggle('locked', answered);
    playBtn.classList.add('on');
    status.textContent = answered ? DIRECTION_LABEL[q!.dir] : 'Ποιο διάστημα είναι;';
    try {
      await play(q!);
    } catch {
      status.textContent = 'Ο ήχος δεν ξεκίνησε. Πάτα ξανά.';
    }
    playBtn.classList.remove('on');
  }

  function answer(semis: number, btn: HTMLElement) {
    if (!q || answered || !heard) return;
    answered = true;
    total++;
    const ok = semis === q.iv.semis;
    if (ok) {
      right++;
      bump('ear');
    }
    const up = recordAnswer(`ear:${q.iv.semis}`, ok, { helped: help?.used(), mixup: ok ? undefined : semis === 6 ? 'τρίτονο' : earInterval(semis).name });
    help?.close();
    if (up) levelUpToast('ear', up);
    answers.classList.add('locked');
    btn.classList.add(ok ? 'ok' : 'no');
    answers.querySelector(`[data-v="${q.iv.semis}"]`)?.classList.add('ok');
    const [first, second] = q.dir === 'down' ? [q.hi, q.lo] : [q.lo, q.hi];
    fb.className = `fb ${ok ? 'ok' : 'no'}`;
    fb.innerHTML = `<b>${ok ? 'Σωστά!' : 'Όχι.'}</b> ${q.iv.name}, ${DIRECTION_LABEL[q.dir]}: ${greekName(first)} ${q.dir === 'harmonic' ? '+' : '→'} ${greekName(second)}.${q.dir === 'up' ? ` Όπως αρχίζει το ${earTune(q.iv.semis)}.` : ''}`;
    paintScore();

    after.hidden = false;
    const notes = q.dir === 'harmonic' ? { chords: [{ notes: [formatNote(q.lo), formatNote(q.hi)] }] } : { melodic: true, groups: [{ notes: [formatNote(first), formatNote(second)] }] };
    after.append(staffBox(renderStaff({ ariaLabel: q.iv.name, ...notes })));
    if (!ok) after.append(pianoPanel([chordPart([first, second])]));
    const row = h('div', { class: 'actions' });
    if (!ok) {
      const cur = q;
      // Same first note, the interval you chose: hear the difference.
      const yours = button(`Άκου ${semis === 6 ? 'το τρίτονο' : `τη ${earInterval(semis).name}`}`, 'btn plain');
      yours.addEventListener('click', () => {
        const r = 2 ** (semis / 12);
        const lo = frequency(cur.lo);
        const top = frequency(cur.hi);
        const groups = cur.dir === 'harmonic' ? [[lo, lo * r]] : cur.dir === 'up' ? [[lo], [lo * r]] : [[top], [top / r]];
        void playSequence(groups, { gap: 0.85, dur: cur.dir === 'harmonic' ? 1.8 : 1.05 });
      });
      row.append(yours);
    }
    const next = button(ok ? 'Επόμενο' : 'Επόμενο διάστημα', 'btn wide');
    next.addEventListener('click', () => newQuestion());
    row.append(next);
    after.append(row);
    if (ok) autoNext = setTimeout(() => panel.isConnected && !panel.hidden && newQuestion(), 1400);
  }

  playBtn.addEventListener('click', async () => {
    await unlockAudio().catch(() => {});
    if (!q || answered) newQuestion();
    else void listen();
  });

  mountLevel(levels, 'ear', () => newQuestion(true));
  paintOwn();
  paintPicks();
  paintScore();
  newQuestion(true);
}
