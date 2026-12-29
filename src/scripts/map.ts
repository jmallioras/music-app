/** Χάρτης: paints his progress onto the road rendered at build time. */
import { skillReport } from '../lib/learning';
import { nextStation, STATIONS, stationState } from '../lib/path';
import { getProgress, onProgress, startProgress } from '../lib/progress';

let first = true;
function paint() {
  const now = Date.now();
  const p = getProgress();
  const next = nextStation(p, now);
  let done = 0;
  for (const s of STATIONS) {
    const el = document.querySelector<HTMLDetailsElement>(`[data-station="${s.skill}"]`)!;
    const r = skillReport(p, s.skill, now);
    const state = stationState(r);
    if (state === 'done') done++;
    el.dataset.state = state;
    el.classList.toggle('next', s === next);
    if (first && s === next) el.open = true;
    el.querySelector('.st-state')!.textContent = state === 'done' ? 'Το ξέρεις' : s === next ? (state === 'going' ? `Συνέχισε εδώ · ${r.score}%` : 'Ξεκίνα εδώ') : state === 'going' ? `Το μαθαίνεις · ${r.score}%` : '';
  }
  first = false;
  const total = STATIONS.length;
  document.getElementById('map-sum')!.textContent = done === total ? 'Τα ξέρεις όλα. Τώρα παίξε!' : `${done} από τους ${total} σταθμούς`;
  document.getElementById('map-bar')!.style.width = `${(100 * done) / total}%`;
}
startProgress();
paint();
onProgress(paint);
