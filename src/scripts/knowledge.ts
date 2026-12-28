/** «Πόσο καλά τα ξέρω»: one row per skill, opening to the items behind it. */
import { getProgress, onProgress, startProgress } from '../lib/progress';
import { advise, allReports, confusedWith, dueCount, VERDICT_TXT, type SkillReport } from '../lib/learning';
import { LEVEL_NAME } from '../lib/questions';
import { h } from './ui';

const el = document.getElementById('skills')!;
const sum = document.getElementById('know-sum')!;

const group = (title: string, cls: string, labels: string[]) => (labels.length ? `<div class="kg ${cls}"><p>${title}</p><ul>${labels.map((l) => `<li>${l}</li>`).join('')}</ul></div>` : '');

function detail(r: SkillReport) {
  const by = (s: string) => r.items.filter((i) => i.state === s);
  const weak = by('weak').map(({ item, stat }) => {
    const mx = confusedWith(stat);
    return `${item.label} <span>${stat!.ok}/${stat!.n}${mx ? ` · βάζεις ${mx}` : ''}</span>`;
  });
  const names = (s: string) => by(s).map((i) => i.item.label);
  return (
    group('Θέλει εξάσκηση', 'weak', weak) +
    group('Το μαθαίνεις', 'mid', names('learning')) +
    group('Το ξέρεις', 'known', names('known')) +
    group('Δεν το έχεις δει ακόμα', 'unseen', names('unseen'))
  );
}

function render() {
  const now = Date.now();
  const p = getProgress();
  const open = new Set([...el.querySelectorAll<HTMLDetailsElement>('details[open]')].map((d) => d.dataset.skill));
  const reports = allReports(p, now);
  const answers = reports.reduce((a, r) => a + r.answers, 0);
  const due = dueCount(p, now);
  const strong = reports.filter((r) => r.verdict === 'good').map((r) => r.name);
  const [top] = advise(p, now, 1);
  sum.textContent = !answers
    ? 'Κάνε μια φορά τα «5 λεπτά» και θα αρχίσει να γεμίζει.'
    : [strong.length ? `Δυνατά σημεία: ${strong.slice(0, 3).join(', ')}.` : '', top ? `Πρώτη προτεραιότητα: ${top.title}.` : '', due ? `${due} για επανάληψη τώρα.` : ''].filter(Boolean).join(' ') || 'Τίποτα δεν χρειάζεται επανάληψη τώρα.';
  el.innerHTML = '';
  for (const r of reports) {
    const d = h('details', { class: `card skill v-${r.verdict}`, 'data-skill': r.skill });
    d.open = open.has(r.skill);
    d.innerHTML =
      `<summary><span class="sk-top"><b>${r.name}</b><span class="sk-pct">${r.answers ? `${r.score}%` : '–'}</span></span>` +
      `<span class="meter"><span style="width:${r.score}%"></span></span>` +
      `<span class="sk-sub"><b>${VERDICT_TXT[r.verdict]}</b>${r.answers ? ` · ${LEVEL_NAME[r.level]}${r.verdict === 'few' ? '' : ` · ${r.accuracy}% σωστά τελευταία`}` : ''}</span></summary>` +
      `<div class="sk-body">${detail(r)}<a class="btn ghost" href="/session/?skill=${r.skill}">Εξάσκησε: ${r.name}</a></div>`;
    el.appendChild(d);
  }
}

startProgress();
render();
onProgress(render);
