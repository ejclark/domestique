/** The plan of a pretend lifter, and the app's own Your gear over it. */
import { wireGear } from '../../../src/strength/gear-ui.js';
import { StrengthStore, memoryStorage } from '../../../src/strength/store.js';
import { dayPlan } from '../../../src/strength/build-up.js';
import { DAYS, SPLITS } from '../../../src/strength/program.js';
import { EXERCISES } from '../../../src/strength/library.js';

const $ = (id) => document.getElementById(id);
const L = (weight, reps) => ({ weight, reps, guess: false, last: 'up' });
const now = Date.now();
let box = memoryStorage();
try { localStorage.setItem('t', '1'); localStorage.removeItem('t'); box = localStorage; } catch { /* kept for this visit alone */ }
const store = new StrengthStore(box, now - 20 * 864e5);
if (!store.data.lifts['db-bench']) {
  store.setPrefs({ days: 4, ease: false });
  store.setLifts({ 'db-bench': L(35, 9), row: L(35, 10), 'close-press': L(20, 11), 'hammer-curl': L(17.5, 10), 'lateral-raise': L(7.5, 15), 'incline-press': L(30, 9), curl: L(20, 11), 'cs-row': L(27.5, 10), 'db-squat': L(30, 9), rdl: L(35, 10), 'db-hip-thrust': L(45, 9), 'reverse-lunge': L(15, 10) });
}
const today = 'u4a';
let shown = today;
const state = () => ({ ...store.data, lifts: store.lifts, sessions: [], now: Date.now(), away: null });
const plan = (id) => dayPlan(id, { ...state(), kit: id === today ? store.kit : store.data.kit, away: id === today ? store.away() : null });
const usual = Object.fromEntries(SPLITS[4].days.map((id) => [id, dayPlan(id, { ...state(), kit: new StrengthStore(memoryStorage()).data.kit }).items.map((i) => i.ex)]));
const li = (it) => {
  const n = document.createElement('li'), b = document.createElement('b'), s = document.createElement('span'), ex = EXERCISES[it.ex];
  b.textContent = ex.name.replace(/ \(.*\)$/, '');
  s.textContent = `${it.sets} sets of ${it.reps}${ex.load === 'body' ? '' : ex.load === 'band' ? ', band' : ` at ${it.weight} lb`}${it.guess && !['body', 'band'].includes(ex.load) ? ', a first guess' : ''}${it.swappedFrom ? `, in for ${EXERCISES[it.swappedFrom].name.replace(/ \(.*\)$/, '').toLowerCase()}` : ''}`;
  if (!usual[shown].includes(it.ex)) n.dataset.new = '';
  n.append(b, s);
  return n;
};
function draw() {
  $('day-name').textContent = DAYS[shown].name;
  $('today-note').textContent = shown === today ? 'Today’s workout' : 'Later this week';
  $('days').replaceChildren(...SPLITS[4].days.map((id, k) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = k ? `Day ${k + 1}` : 'Today'; b.setAttribute('aria-pressed', String(id === shown)); b.addEventListener('click', () => { shown = id; draw(); }); return b; }));
  $('plan').replaceChildren(...plan(shown).items.map(li));
}
wireGear({ store, canOpen: () => true, plan: () => ({ s: state(), today }), onChange: draw });
draw();
