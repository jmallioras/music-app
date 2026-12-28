/** Level selector for one exercise, with progress to the next level, and the level-up toast. */
import { getProgress, onProgress, setLevel, type Level } from '../lib/progress';
import { levelOf } from '../lib/learning';
import { LEVEL_NAME, skillById, type SkillId } from '../lib/questions';
import { button, h } from './ui';

const LEVELS: Level[] = [1, 2, 3];

/** The ten-answer window as dots: filled = right, crossed = wrong, empty = still to come. */
function dots(hist: string) {
  return Array.from({ length: 10 }, (_, i) => `<i class="${hist[i] === '1' ? 'y' : hist[i] === '0' ? 'n' : ''}"></i>`).join('');
}

export function mountLevel(el: HTMLElement, skill: SkillId, onChange: () => void) {
  el.classList.add('lv');
  const seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Επίπεδο' });
  const info = h('p', { class: 'hint lv-info' });
  for (const lv of LEVELS) {
    const b = button(LEVEL_NAME[lv], '');
    b.dataset.lv = String(lv);
    b.addEventListener('click', () => {
      if (levelOf(getProgress(), skill) === lv) return;
      setLevel(skill, lv);
      onChange();
    });
    seg.appendChild(b);
  }
  el.append(seg, info);
  const paint = () => {
    const lv = levelOf(getProgress(), skill);
    const hist = getProgress().skills[skill]?.hist ?? '';
    seg.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lv === String(lv))));
    const good = [...hist].filter((c) => c === '1').length;
    info.innerHTML =
      `<span>${skillById(skill).levels[lv - 1]}</span>` +
      (lv < 3 ? `<span class="lv-dots" role="img" aria-label="${good} σωστά στα τελευταία ${hist.length}. Με 8 στα 10 ανεβαίνεις επίπεδο.">${dots(hist)}</span>` : '');
  };
  paint();
  onProgress(paint);
}

let timer: ReturnType<typeof setTimeout> | undefined;
export function levelUpToast(skill: SkillId, lv: Level) {
  document.querySelector('.toast')?.remove();
  clearTimeout(timer);
  const t = h('div', { class: 'toast', role: 'status' });
  t.innerHTML = `<b>Ανέβηκες επίπεδο!</b> ${skillById(skill).name}: ${LEVEL_NAME[lv]}`;
  document.body.appendChild(t);
  timer = setTimeout(() => t.remove(), 3500);
}
