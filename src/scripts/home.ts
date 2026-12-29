/** Σήμερα: goals, streak, drill best and the sync settings. */
import { getProgress, getSyncStatus, hasPassphrase, lastSyncedAt, onProgress, onSyncStatus, setPassphrase, startProgress, sync, type SyncStatus } from '../lib/progress';
import { advise, allReports, dueCount } from '../lib/learning';
import { today } from '../lib/progress';
import { nextStation } from '../lib/path';
import { mountStreak } from './goals';
import { h } from './ui';

const $ = (id: string) => document.getElementById(id)!;

startProgress();
mountStreak($('streak'));
$('date').textContent = new Intl.DateTimeFormat('el-GR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
const best = () => ($('drill-best').textContent = String(getProgress().drill.best));
best();
onProgress(best);

/** A daily session left half-way (see session.ts). */
function unfinished() {
  try {
    const d = JSON.parse(sessionStorage.getItem('theoria-session') ?? 'null');
    return d?.url === '/session/' && Date.now() - d.at < 2 * 3600_000;
  } catch {
    return false;
  }
}

/** The one button, what to practise more, and a one-line picture of what he knows. */
function coach() {
  const now = Date.now();
  const p = getProgress();
  const done = today().ses ?? 0;
  const due = dueCount(p, now);
  $('go-title').textContent = done ? 'Έγινε για σήμερα ✓' : '5 λεπτά σήμερα';
  $('go-sub').textContent = due ? `10 ερωτήσεις · ${due} για επανάληψη` : '10 ερωτήσεις από όλα, στο επίπεδό σου';
  $('go').textContent = unfinished() ? 'Συνέχισε' : done ? 'Άλλες 10' : 'Ξεκίνα';
  $('go-card').classList.toggle('done', done > 0);

  const tips = advise(p, now);
  $('tips-title').hidden = $('tips').hidden = !tips.length;
  $('tips').innerHTML = '';
  for (const t of tips) {
    const li = h('li');
    const a = h('a', { class: 'list-row', href: `/session/?skill=${t.skill}` });
    a.innerHTML = `<span class="txt"><span class="t">${t.title}</span><span class="s">${t.why}</span></span><span class="chev" aria-hidden="true">›</span>`;
    li.appendChild(a);
    $('tips').appendChild(li);
  }

  const next = nextStation(p, now);
  $('map-line').textContent = next ? `Επόμενος σταθμός: ${next.name}` : 'Όλοι οι σταθμοί έγιναν';

  const reports = allReports(p, now);
  const good = reports.filter((r) => r.verdict === 'good').length;
  const seen = reports.filter((r) => r.answers > 0).length;
  $('know-line').textContent = !seen ? 'Θα γεμίσει μόλις απαντήσεις μερικές ερωτήσεις' : `${good} από τα ${reports.length} θέματα τα ξέρεις καλά`;
}
coach();
onProgress(coach);

const MSG: Record<SyncStatus, string> = {
  local: 'Η πρόοδος μένει μόνο σε αυτή τη συσκευή.',
  syncing: 'Συγχρονισμός…',
  synced: 'Συγχρονισμένο',
  offline: 'Εκτός σύνδεσης: οι αλλαγές θα σταλούν όταν επιστρέψει το δίκτυο.',
  unauthorized: 'Λάθος κωδικός συγχρονισμού.',
  unconfigured: 'Ο συγχρονισμός δεν έχει ρυθμιστεί στο Netlify (APP_PASSPHRASE).',
  error: 'Ο συγχρονισμός απέτυχε· θα ξαναδοκιμάσει.',
};
const rtf = new Intl.RelativeTimeFormat('el', { numeric: 'auto' });
function ago(t: number) {
  const s = Math.round((t - Date.now()) / 1000);
  if (s > -60) return 'μόλις τώρα';
  if (s > -3600) return rtf.format(Math.round(s / 60), 'minute');
  if (s > -86400) return rtf.format(Math.round(s / 3600), 'hour');
  return rtf.format(Math.round(s / 86400), 'day');
}

const statusEl = $('sync-status');
const form = $('sync-form') as HTMLFormElement;
const input = $('sync-pass') as HTMLInputElement;
const toggle = $('sync-toggle') as HTMLButtonElement;
const forget = $('sync-forget') as HTMLButtonElement;

function render(s: SyncStatus) {
  statusEl.textContent = s === 'synced' ? `${MSG.synced} · ${ago(lastSyncedAt())}` : MSG[s];
  statusEl.dataset.state = s;
  const has = hasPassphrase();
  toggle.textContent = has ? 'Αλλαγή' : 'Ενεργοποίηση';
  forget.hidden = !has;
  if (s === 'unauthorized') form.hidden = false;
}
render(getSyncStatus());
onSyncStatus(render);

toggle.addEventListener('click', () => {
  form.hidden = !form.hidden;
  if (!form.hidden) input.focus();
});
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!input.value.trim()) return;
  await setPassphrase(input.value);
  input.value = '';
  if (getSyncStatus() !== 'unauthorized') form.hidden = true;
});
forget.addEventListener('click', () => {
  void setPassphrase('');
  form.hidden = true;
});
statusEl.addEventListener('click', () => void sync());
