/** «5 λεπτά σήμερα» and «Εξάσκησε αυτό»: ten questions, chosen by what needs practice. */
import { playSequence, stopAudio, unlockAudio } from '../lib/audio';
import { bump, finishSession, getProgress, recordAnswer, startProgress, type Level } from '../lib/progress';
import { chooseItems, dueCount, levelOf, SESSION_LENGTH } from '../lib/learning';
import { ask, itemsMatching, itemsOf, LEVEL_NAME, SKILL_IDS, skillById, type Item, type Question, type SkillId } from '../lib/questions';
import { renderStaff } from '../lib/staff';
import { button, h, staffBox } from './ui';

const $ = (id: string) => document.getElementById(id)!;
const MAX_REPEATS = 3;

const params = new URLSearchParams(location.search);
const skill = SKILL_IDS.find((s) => s === params.get('skill'));
const lesson = params.get('lesson');
const focusTokens = params.get('focus')?.split(',') ?? [];

let queue: Item[] = [];
let index = 0;
let repeats = 0;
let mute = false;
let results: { item: Item; ok: boolean; repeat: boolean }[] = [];
let ups = new Map<SkillId, Level>();

startProgress();
const card = $('ses-card');
const bar = $('ses-bar');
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
    h('p', { class: 'q' }, `${q.prompt.replace('ii–V–I', '<span class="nb">ii–V–I</span>')}${q.sub ? `<small>${q.sub}</small>` : ''}`),
  );
  if (q.staff) card.appendChild(staffBox(renderStaff(q.staff)));
  if (q.rhythm) card.append(rhythmBox(q.rhythm), h('p', { class: 'hint' }, '<i class="key hit"></i> νέο χτύπημα <i class="key hold"></i> κρατάει <i class="key"></i> σιωπή'));
  if (q.sound) card.appendChild(player(q));

  const list = h('div', { class: 'opts' + (q.options.every((o) => o.t.length <= 16) ? ' two' : '') });
  const fb = h('div', { class: 'fb', 'aria-live': 'polite' });
  const foot = h('div', { class: 'actions' });
  for (const o of q.options) {
    const b = button(o.t, 'opt');
    b.dataset.v = o.v;
    b.addEventListener('click', () => answer(o.v, b));
    list.appendChild(b);
  }
  card.append(list, fb, foot);

  function answer(v: string, btn: HTMLButtonElement) {
    const ok = v === q.answer;
    list.querySelectorAll<HTMLButtonElement>('.opt').forEach((b) => {
      b.disabled = true;
      if (b.dataset.v === q.answer) b.classList.add('ok');
    });
    if (!ok) btn.classList.add('no');
    results.push({ item, ok, repeat });
    const up = recordAnswer(item.id, ok, !ok && q.concept ? v : undefined);
    if (up) ups.set(item.skill, up);
    if (ok && (item.skill === 'iv' || item.skill === 'ear')) bump(item.skill); // also fills today's rings
    if (!ok && repeats < MAX_REPEATS) {
      repeats++;
      queue.push(item);
    }
    fb.className = `fb ${ok ? 'ok' : 'no'}`;
    fb.innerHTML = `<b>${ok ? 'Σωστά!' : 'Όχι.'}</b> ${q.explain}${up ? `<br><b>Ανέβηκες επίπεδο: ${LEVEL_NAME[up]}!</b>` : ''}`;
    if (q.after) fb.after(staffBox(renderStaff(q.after)));
    const next = button(index + 1 >= queue.length ? 'Αποτέλεσμα' : 'Συνέχεια', 'btn wide');
    next.addEventListener('click', () => {
      index++;
      show();
      scrollTo({ top: 0 });
    });
    foot.appendChild(next);
    next.focus({ preventScroll: true });
    next.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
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
    if (skill === 'ear') return void (location.href = '/');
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
  finishSession();
  const first = results.filter((r) => !r.repeat);
  const good = first.filter((r) => r.ok).length;
  const wrong = [...new Map(first.filter((r) => !r.ok).map((r) => [r.item.id, r.item])).values()];
  const fixed = new Set(results.filter((r) => r.repeat && r.ok).map((r) => r.item.id));
  const share = good / Math.max(first.length, 1);
  card.innerHTML =
    `<div class="ses-score"><b>${good}/${first.length}</b><span>${share === 1 ? 'Όλα σωστά!' : share >= 0.8 ? 'Πολύ καλά!' : share >= 0.5 ? 'Καλή δουλειά' : 'Έτσι μαθαίνεται'}</span></div>` +
    [...ups].map(([s, lv]) => `<p class="fb ok"><b>Ανέβηκες επίπεδο:</b> ${skillById(s).name}, ${LEVEL_NAME[lv]}</p>`).join('') +
    (wrong.length
      ? `<div><p class="label">Θα τα ξαναδείς τις επόμενες μέρες</p><ul class="ses-wrong">${wrong.map((i) => `<li><span>${i.label}<small>${skillById(i.skill).name}</small></span>${fixed.has(i.id) ? '<em>το βρήκες μετά</em>' : ''}</li>`).join('')}</ul></div>`
      : '');
  const due = dueCount(getProgress(), Date.now());
  if (due) card.appendChild(h('p', { class: 'hint' }, `Μένουν ${due} για επανάληψη.`));
  const row = h('div', { class: 'actions' });
  const more = button('Άλλες 10', 'btn ghost');
  more.addEventListener('click', start);
  const done = h('a', { class: 'btn wide', href: lesson ? `/lessons/${lesson}/` : '/' }, 'Τέλος');
  const know = h('a', { class: 'list-row know', href: '/progress/' }, '<span>Πόσο καλά τα ξέρω</span><span class="chev" aria-hidden="true">›</span>');
  row.append(more, done);
  card.append(row, know);
}

document.addEventListener('visibilitychange', () => document.hidden && stopAudio());
start();
