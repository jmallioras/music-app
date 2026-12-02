/** Daily goals strip + streak, live-updating from the progress store. */
import { GOAL_KINDS, GOALS, getProgress, onProgress, streak, today, type GoalKind } from '../lib/progress';

const TXT: Record<GoalKind, string> = { iv: 'Διαστήματα', keys: 'Τονικότητες', ch: 'Συγχορδίες' };
const UNIT: Record<GoalKind, string> = { iv: 'σωστά', keys: 'πλήρεις', ch: 'νότα, όλα τα είδη' };

export function mountGoals(el: HTMLElement, streakEl: HTMLElement | null, onGoal: (k: GoalKind) => void, asLinks = false) {
  const render = () => {
    const d = today();
    el.innerHTML = '';
    for (const k of GOAL_KINDS) {
      const v = Math.min(d[k], GOALS[k]);
      const done = d[k] >= GOALS[k];
      const b = document.createElement(asLinks ? 'a' : 'button');
      b.className = 'goal' + (done ? ' done' : '');
      if (b instanceof HTMLAnchorElement) b.href = `/practice/#${k}`;
      else b.type = 'button';
      b.title = `Στόχος: ${GOALS[k]} ${UNIT[k]}`;
      b.innerHTML = `<span class="gl">${TXT[k]}</span><span class="gv">${done ? '✓ ' : ''}${v}/${GOALS[k]}</span><span class="bar"><i style="width:${(v / GOALS[k]) * 100}%"></i></span>`;
      if (!asLinks) b.addEventListener('click', () => onGoal(k));
      el.appendChild(b);
    }
    if (streakEl) streakEl.textContent = String(streak(getProgress()));
  };
  render();
  onProgress(render);
  // The date can change while the page stays open.
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && render());
}
