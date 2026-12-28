/** Daily goals as activity rings + streak, live-updating from the progress store. */
import { GOAL_KINDS, GOALS, getProgress, onProgress, streak, today, type GoalKind } from '../lib/progress';

export const GOAL_TXT: Record<GoalKind, string> = { iv: 'Διαστήματα', keys: 'Τονικότητες', ch: 'Συγχορδίες', ear: 'Ακοή' };
const UNIT: Record<GoalKind, string> = { iv: 'σωστά', keys: 'πλήρεις', ch: 'νότα, όλα τα είδη', ear: 'σωστά' };
const R = 23;
const C = 2 * Math.PI * R;

function ring(value: number, goal: number) {
  const f = Math.min(value / goal, 1);
  return `<span class="ring"><svg viewBox="0 0 52 52" aria-hidden="true"><circle class="track" cx="26" cy="26" r="${R}"/><circle class="val" cx="26" cy="26" r="${R}" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - f)}"/></svg><b>${value >= goal ? '✓' : `${value}/${goal}`}</b></span>`;
}

/** Renders the rings into `el`; each ring links to (or opens) its exercise. */
export function mountGoals(el: HTMLElement, onGoal?: (k: GoalKind) => void) {
  const render = () => {
    const d = today();
    el.innerHTML = '';
    for (const k of GOAL_KINDS) {
      const done = d[k] >= GOALS[k];
      const b = document.createElement(onGoal ? 'button' : 'a');
      b.className = 'goal' + (done ? ' done' : '');
      if (b instanceof HTMLAnchorElement) b.href = `/practice/#${k}`;
      else b.type = 'button';
      b.setAttribute('aria-label', `${GOAL_TXT[k]}: ${Math.min(d[k], GOALS[k])} από ${GOALS[k]} ${UNIT[k]}`);
      b.innerHTML = `${ring(d[k], GOALS[k])}<span class="gl">${GOAL_TXT[k]}</span>`;
      if (onGoal) b.addEventListener('click', () => onGoal(k));
      el.appendChild(b);
    }
  };
  render();
  onProgress(render);
  // The date can change while the page stays open.
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && render());
}

export function mountStreak(el: HTMLElement) {
  const render = () => {
    const n = streak(getProgress());
    el.textContent = String(n);
    el.classList.toggle('on', n > 0);
  };
  render();
  onProgress(render);
}
