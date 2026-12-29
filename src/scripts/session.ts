/** «5 λεπτά σήμερα» and «Εξάσκησε αυτό»: ten questions, chosen by what needs practice. */
import { playSequence, stopAudio, unlockAudio } from '../lib/audio';
import { bump, finishSession, getProgress, recordAnswer, startProgress, type Level } from '../lib/progress';
import { chooseItems, dueCount, levelOf, SESSION_LENGTH } from '../lib/learning';
import { ask, itemById, itemsMatching, itemsOf, LEVEL_NAME, SKILL_IDS, skillById, type Item, type Question, type SkillId } from '../lib/questions';
import { renderStaff } from '../lib/staff';
import { helpBox, lessonLink, stepsHtml } from './help';
import { pianoPanel, pressBoard } from './piano-view';
import { button, h, staffBox } from './ui';

const $ = (id: string) => document.getElementById(id)!;
const MAX_REPEATS = 3;

const params = new URLSearchParams(location.search);
const skill = SKILL_IDS.find((s) => s === params.get('skill'));
const lesson = params.get('lesson');
const home = lesson ? `/lessons/${lesson}/` : params.get('from') === 'map' ? '/map/' : '/';
const focusTokens = params.get('focus')?.split(',') ?? [];

let queue: Item[] = [];
let index = 0;
let repeats = 0;
let mute = false;
interface Result {
  item: Item;
  ok: boolean;
  repeat: boolean;
  helped: boolean;
}
let results: Result[] = [];
let ups = new Map<SkillId, Level>();

startProgress();
const card = $('ses-card');
const bar = $('ses-bar');
($('ses-close') as HTMLAnchorElement).href = home;
$('ses-title').textContent = lesson ? `Μάθημα ${lesson}` : skill ? skillById(skill).name : '5 λεπτά σήμερα';

/** Everything to choose from; undefined means "all skills". */
function focusItems(): Item[] | undefined {
  if (skill) {
    const lv = levelOf(getProgress(), skill);
    return itemsOf(skill).filter((i) => i.level <= lv || getProgress().items[i.id]);
  }
  const items = itemsMatching(focusTokens);
  return items.length ? items : undefined;
}

/* Looking something up in a lesson, or closing the app, must not lose the session. */
const SAVED = 'theoria-session';
const KEEP_MS = 2 * 3600_000;
const here = location.pathname + location.search;
function save() {
  const r = results.map((x) => [x.item.id, x.ok, x.repeat, x.helped]);
  try {
    sessionStorage.setItem(SAVED, JSON.stringify({ at: Date.now(), url: here, queue: queue.map((i) => i.id), index, repeats, mute, r, ups: [...ups] }));
  } catch {}
}
function forget() {
  try {
    sessionStorage.removeItem(SAVED);
  } catch {}
}
function resume(): boolean {
  try {
    const d = JSON.parse(sessionStorage.getItem(SAVED) ?? 'null');
    if (!d || d.url !== here || Date.now() - d.at > KEEP_MS) return false;
    const items = (d.queue as string[]).map(itemById);
    const past = (d.r as [string, boolean, boolean, boolean][]).map(([id, ok, repeat, helped]) => ({ item: itemById(id)!, ok, repeat, helped }));
    if (!items.length || items.some((i) => !i) || past.some((x) => !x.item)) return false;
    queue = items as Item[];
    results = past;
    index = d.index;
    repeats = d.repeats;
    mute = d.mute;
    ups = new Map(d.ups);
    show();
    return true;
  } catch {
    return false;
  }
}

function start() {
  queue = chooseItems(getProgress(), Date.now(), SESSION_LENGTH, { focus: focusItems(), avoid: mute ? itemsOf('ear').map((i) => i.id) : [] });
  index = 0;
  repeats = 0;
  results = [];
  ups = new Map();
  show();
}

function paintBar() {
  const total = queue.length;
  bar.setAttribute('aria-valuemax', String(total));
  bar.setAttribute('aria-valuenow', String(index));
  (bar.firstElementChild as HTMLElement).style.width = `${(100 * index) / total}%`;
  $('ses-count').textContent = index < total ? `${index + 1}/${total}` : '';
}

/** Four beats of three triplet slots, drawn as blocks. */
function rhythmBox(beats: string[]) {
  const box = h('div', { class: 'rhythm', role: 'img', 'aria-label': 'Ρυθμός σε τέσσερις χρόνους' });
  beats.forEach((b, i) => {
    const cells = [...b].map((c) => `<i class="${c === '●' ? 'hit' : c === '─' ? 'hold' : ''}"></i>`).join('');
    box.appendChild(h('div', { class: 'beat' }, `<span class="cells">${cells}</span><span class="num">${i + 1}</span>`));
  });
  return box;
}

function show() {
  stopAudio();
  paintBar();
  if (index >= queue.length) return finish();
  const item = queue[index];
  const repeat = index >= SESSION_LENGTH;
  const q = ask(item, levelOf(getProgress(), item.skill));
  card.innerHTML = '';
  card.append(
    h('p', { class: 'label ses-skill' }, `${skillById(item.skill).name}${repeat ? ' · ξανά' : ''}`),
    h('p', { class: 'q' }, `${q.prompt.replace(/ii–V–I/i, '<span class="nb">$&</span>')}${q.sub ? `<small>${q.sub}</small>` : ''}`),
  );
  if (q.staff) card.appendChild(staffBox(renderStaff(q.staff)));
  if (q.rhythm) card.append(rhythmBox(q.rhythm), h('p', { class: 'hint' }, '<i class="key hit"></i> νέο χτύπημα <i class="key hold"></i> κρατάει <i class="key"></i> σιωπή'));
  if (q.sound) card.appendChild(player(q));
  const help = helpBox(q.hint, mute ? undefined : q.hintSound);

  const fb = h('div', { class: 'fb', 'aria-live': 'polite' });
  const after = h('div', { class: 'after' });
  const foot = h('div', { class: 'actions foot' });

  if (q.press) {
    const need = q.press.pcs.length;
    const check = button('Έλεγχος', 'btn wide');
    check.disabled = true;
    const board = pressBoard(q.press, { names: levelOf(getProgress(), item.skill) === 1, silent: () => mute, onChange: (n) => (check.disabled = n !== need) });
    check.addEventListener('click', () => {
      check.remove();
      settle(board.reveal());
    });
    foot.appendChild(check);
    card.append(board.el, help.el, fb, after, foot);
  } else {
    const list = h('div', { class: 'opts' + (q.options.every((o) => o.t.length <= 16) ? ' two' : '') });
    for (const o of q.options) {
      const b = button(o.t, 'opt');
      b.dataset.v = o.v;
      b.addEventListener('click', () => {
        const ok = o.v === q.answer;
        list.querySelectorAll<HTMLButtonElement>('.opt').forEach((x) => {
          x.disabled = true;
          if (x.dataset.v === q.answer) x.classList.add('ok');
        });
        if (!ok) b.classList.add('no');
        settle(ok, o.v);
      });
      list.appendChild(b);
    }
    card.append(list, help.el, fb, after, foot);
  }

  function settle(ok: boolean, picked?: string) {
    const helped = help.used();
    help.close();
    results.push({ item, ok, repeat, helped });
    const up = recordAnswer(item.id, ok, { helped, mixup: !ok && q.concept ? picked : undefined });
    if (up) ups.set(item.skill, up);
    if (ok && (item.skill === 'iv' || item.skill === 'ear')) bump(item.skill); // also fills today's rings
    if (!ok && repeats < MAX_REPEATS) {
      repeats++;
      queue.push(item);
    }
    index++;
    save();
    fb.className = `fb ${ok ? 'ok' : 'no'}`;
    const answer = q.press ? ` Σωστή απάντηση: <b>${q.answer}</b>.` : '';
    fb.innerHTML =
      (ok ? `<b>Σωστά!</b> ${q.explain}` : `<b>Όχι.</b>${answer} ${stepsHtml(q.steps ?? [q.explain])}`) +
      (up ? `<br><b>Ανέβηκες επίπεδο: ${LEVEL_NAME[up]}!</b>` : '');
    const link = ok ? undefined : lessonLink(item.id, true);
    if (link) fb.appendChild(link);
    if (q.piano) after.appendChild(pianoPanel(q.piano));
    if (q.after) after.appendChild(staffBox(renderStaff(q.after)));
    const next = button(index >= queue.length ? 'Αποτέλεσμα' : 'Συνέχεια', 'btn wide');
    next.addEventListener('click', () => {
      show();
      scrollTo({ top: 0 });
    });
    foot.appendChild(next);
    next.focus({ preventScroll: true });
    fb.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
}

function player(q: Question) {
  const box = h('div', { class: 'ses-player' });
  const b = h('button', { type: 'button', class: 'btn ghost' }, '▶ Άκου');
  const play = async () => {
    try {
      await unlockAudio();
      await playSequence(q.sound!, { gap: 0.85, dur: q.harmonic ? 1.8 : 1.05 });
    } catch {
      b.textContent = '▶ Πάτα για να ακούσεις';
    }
  };
  b.addEventListener('click', () => void play());
  const skip = button('Χωρίς ήχο τώρα', 'link-btn');
  skip.addEventListener('click', () => {
    mute = true;
    if (skill === 'ear') return void (location.href = home);
    // Swap this and every later listening question for something silent.
    const left = queue.slice(index).filter((i) => i.skill === 'ear').length;
    const others = chooseItems(getProgress(), Date.now(), left, { focus: focusItems(), avoid: [...itemsOf('ear'), ...queue].map((i) => i.id) });
    let k = 0;
    queue = queue.map((it, i) => (i >= index && it.skill === 'ear' ? others[k++] ?? it : it)).filter((it, i) => i < index || it.skill !== 'ear');
    show();
  });
  box.append(b, skip);
  // The tap that brought this question here lets it sound at once; the first question may need one.
  if (index > 0) void play();
  return box;
}

function finish() {
  forget();
  finishSession();
  const first = results.filter((r) => !r.repeat);
  const good = first.filter((r) => r.ok).length;
  const wrong = [...new Map(first.filter((r) => !r.ok).map((r) => [r.item.id, r.item])).values()];
  const fixed = new Set(results.filter((r) => r.repeat && r.ok).map((r) => r.item.id));
  const helped = first.filter((r) => r.ok && r.helped).length;
  const share = good / Math.max(first.length, 1);
  card.innerHTML =
    `<div class="ses-score"><b>${good}/${first.length}</b><span>${share === 1 ? 'Όλα σωστά!' : share >= 0.8 ? 'Πολύ καλά!' : share >= 0.5 ? 'Καλή δουλειά' : 'Έτσι μαθαίνεται'}</span>${helped ? `<small>${helped} με βοήθεια</small>` : ''}</div>` +
    [...ups].map(([s, lv]) => `<p class="fb ok"><b>Ανέβηκες επίπεδο:</b> ${skillById(s).name}, ${LEVEL_NAME[lv]}</p>`).join('') +
    (wrong.length
      ? `<div><p class="label">Θα τα ξαναδείς τις επόμενες μέρες</p><ul class="ses-wrong">${wrong.map((i) => `<li><span>${i.label}<small>${skillById(i.skill).name}</small></span>${fixed.has(i.id) ? '<em>το βρήκες μετά</em>' : ''}</li>`).join('')}</ul></div>`
      : '');
  const due = dueCount(getProgress(), Date.now());
  if (due) card.appendChild(h('p', { class: 'hint' }, `Μένουν ${due} για επανάληψη.`));
  const row = h('div', { class: 'actions' });
  const more = button('Άλλες 10', 'btn ghost');
  more.addEventListener('click', start);
  const done = h('a', { class: 'btn wide', href: home }, 'Τέλος');
  const know = h('a', { class: 'list-row know', href: '/progress/' }, '<span>Πόσο καλά τα ξέρω</span><span class="chev" aria-hidden="true">›</span>');
  row.append(more, done);
  card.append(row, know);
}

document.addEventListener('visibilitychange', () => document.hidden && stopAudio());
if (!resume()) start();
