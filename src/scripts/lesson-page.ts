/** Behaviour of lesson and mini-lesson pages: checklists, sound, the way back to a question. */
import { playSequence, stopAudio } from '../lib/audio';
import { pianoRange, renderPiano, type PianoData } from '../lib/piano';
import { hz, light, player } from './piano-view';
import { getProgress, onProgress, setTasks, startProgress } from '../lib/progress';

// Task-list checkboxes: tappable, saved with the progress (synced across devices).
const article = document.querySelector<HTMLElement>('article[data-lesson]');
if (article) {
  const n = Number(article.dataset.lesson);
  startProgress();
  const boxes = [...article.querySelectorAll<HTMLInputElement>('.task-list-item input[type=checkbox]')];
  // One-time move of checklists saved before sync existed.
  const oldKey = `theoria-tasks-${n}`;
  try {
    const old = localStorage.getItem(oldKey);
    if (old && !getProgress().tasks[n]) setTasks(n, JSON.parse(old));
    localStorage.removeItem(oldKey);
  } catch {}
  const paint = () => {
    const done = getProgress().tasks[n]?.done ?? [];
    boxes.forEach((b, i) => (b.checked = done.includes(i)));
  };
  boxes.forEach((box) => {
    box.disabled = false;
    box.setAttribute('aria-label', box.parentElement?.textContent?.trim() ?? '');
    box.addEventListener('change', () => setTasks(n, boxes.flatMap((b, j) => (b.checked ? [j] : []))));
  });
  paint();
  onProgress(paint);
}

// Every staff figure can be heard, with its keys on a piano.
document.querySelectorAll<HTMLElement>('figure[data-play]').forEach((fig) => {
  const data: PianoData[] = JSON.parse(fig.dataset.play!);
  fig.appendChild(player(data, renderPiano({ range: pianoRange(data.flatMap((d) => d.show)) })));
});

// Came from a question: a way back to it.
if (new URLSearchParams(location.search).has('back')) {
  try {
    const saved = JSON.parse(sessionStorage.getItem('theoria-session') ?? 'null');
    if (saved?.url?.startsWith('/session/')) {
      const a = document.createElement('a');
      a.className = 'btn back-pill';
      a.href = saved.url;
      a.textContent = '‹ Πίσω στις ερωτήσεις';
      document.body.appendChild(a);
    }
  } catch {}
}

// ```cycle widgets: one page at a time, with sound and the current chord highlighted.
document.querySelectorAll<HTMLElement>('[data-cycle]').forEach((fig) => {
  const pages = [...fig.querySelectorAll<HTMLElement>('.cycle-page')];
  const nav = fig.querySelector<HTMLElement>('.cycle-nav')!;
  const pos = nav.querySelector<HTMLElement>('.cycle-pos')!;
  const prev = nav.querySelector<HTMLButtonElement>('[data-prev]')!;
  const next = nav.querySelector<HTMLButtonElement>('[data-next]')!;
  const play = nav.querySelector<HTMLButtonElement>('[data-play]')!;
  let i = 0;
  let playing = false;
  const seqs: number[][][] = pages.map((p) => JSON.parse(p.dataset.seq ?? '[]'));
  // One keyboard for the whole cycle, so the hands visibly move on it.
  const keys = document.createElement('div');
  keys.innerHTML = renderPiano({ range: pianoRange(seqs.flat(2)) });
  nav.before(keys);
  const mark = (k: number) => {
    pages[i].querySelectorAll('.st-hl').forEach((r) => r.classList.toggle('on', r.getAttribute('data-i') === String(k)));
    light(keys, k < 0 ? seqs[i][0] : [], k < 0 ? [] : seqs[i][k]);
  };
  const idle = () => {
    playing = false;
    play.textContent = '▶ Άκου';
    play.setAttribute('aria-pressed', 'false');
    mark(-1);
  };
  const stop = () => {
    if (playing) stopAudio();
    idle();
  };
  const show = (k: number) => {
    stop();
    i = (k + pages.length) % pages.length;
    pages.forEach((p, j) => (p.hidden = j !== i));
    mark(-1);
    pos.textContent = `${i + 1} / ${pages.length}`;
    prev.disabled = i === 0;
    next.textContent = i === pages.length - 1 ? 'Από την αρχή' : 'Επόμενες ›';
  };
  prev.addEventListener('click', () => show(i - 1));
  next.addEventListener('click', () => show(i + 1));
  play.addEventListener('click', async () => {
    if (playing) return stop();
    playing = true;
    play.textContent = '■ Σταμάτα';
    play.setAttribute('aria-pressed', 'true');
    const page = i;
    const seq = seqs[page];
    let done = false;
    try {
      done = await playSequence(seq.map((c) => c.map(hz)), { gap: 1.4, dur: 1.3, onStep: (k) => page === i && mark(k) });
    } catch {
      if (page === i) idle();
    }
    if (done && page === i) idle();
  });
  // Leaving the page or the app stops the sound.
  document.addEventListener('visibilitychange', () => document.hidden && stop());
  nav.hidden = false;
  show(0);
});
