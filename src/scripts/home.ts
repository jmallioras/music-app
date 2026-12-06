/** Σήμερα: goals, streak, drill best and the sync settings. */
import { getProgress, getSyncStatus, hasPassphrase, lastSyncedAt, onProgress, onSyncStatus, setPassphrase, startProgress, sync, type SyncStatus } from '../lib/progress';
import { mountGoals } from './goals';

const $ = (id: string) => document.getElementById(id)!;

startProgress();
mountGoals($('today'), $('streak'));
$('date').textContent = new Intl.DateTimeFormat('el-GR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
const best = () => ($('drill-best').textContent = String(getProgress().drill.best));
best();
onProgress(best);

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
