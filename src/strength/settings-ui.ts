/**
 * Plan settings on their own screen (strength.html#settings). On top stands the next workout as the settings make it, so every
 * choice shows what it did the moment it is made. Words: week-view.ts and render.ts.
 */
import { SHORTER, SWITCHES } from './render.ts';
import { el } from './week-ui.ts';
import { optionNodes } from '../kit/pick/pick.ts';
import { dress } from './in3d.ts';
import { credit } from './credit.ts';
import { CREDIT, filmed } from '../lifter3d/who.ts';

const $ = (id) => document.getElementById(id);

/** A few choices side by side, one of them on: a word, and under it what it means. Each press draws them anew: whoever presses by key keeps the place, or the next key starts at the top of the page. */
function choices(host, items, onPick) {
  const at = [...host.children].findIndex((c) => c.control === document.activeElement);
  const all = items.map((it) => ({ value: it.value, words: [el('b', { textContent: it.label }), ...it.notes.map((t) => el('span', { textContent: t }))] }));
  const nodes = optionNodes({ name: host.id, now: items.find((it) => it.on)?.value ?? null }, all);
  nodes.forEach((n, i) => n.control.addEventListener('click', () => onPick(items[i].value)));
  host.replaceChildren(...nodes);
  if (at >= 0) nodes[at]?.control.focus({ preventScroll: true });
}

/** What the lifter on the screen wears. */
const TOP = [['tank', 'In a tank', 'dressed for a gym'], ['bare', 'Bare', 'every muscle shows']];
const GOAL = { build: 'gain muscle', lean: 'lose fat' };

export function wireSettings({ store, onChange, warm = () => true }: {store: import('./store.ts').StrengthStore, onChange: () => void; warm?: (...a: any[]) => any }): {draw: (vm: Loose) => void, opened: () => void} {
  const say = (id, name, line) => $(`${id}-line`).replaceChildren(el('b', { textContent: name }), el('span', { textContent: line }));
  for (const [id, [name, line]] of Object.entries(SWITCHES)) say(id, name, line);
  $('top-credit').innerHTML = filmed() ? CREDIT.map(credit).join('<br>') : ''; // whose work he is made with: here, by the choice of him, since he is on every page
  let was = null; // the plan as the screen was opened on it
  /** Back to the number they had: their week goes on where it was. A look at another number is not a new plan. */
  function setDays(n) {
    store.setPrefs({ days: n });
    if (was?.days === n) store.edit((d) => { d.planAt = was.planAt; });
    onChange();
  }
  function draw(vm) {
    const s = vm.settings;
    $('settings-next').textContent = s.next;
    $('settings-counts').textContent = s.counts;
    choices($('days'), s.days.map((d) => ({ label: d.label, notes: [d.note, d.minutes], on: d.on, value: d.n })), setDays);
    choices($('phase'), vm.phases.map((p) => ({ label: p.name, notes: [GOAL[p.id]], on: p.on, value: p.id })), (id) => { store.setPrefs({ phase: id }); onChange(); });
    choices($('top'), TOP.map(([value, label, note]) => ({ label, notes: [note], on: value === (store.data.top ?? 'tank'), value })), (top) => { store.setPrefs({ top }); dress(top); onChange(); });
    $('phase-line').textContent = vm.phaseLine;
    say('short', SHORTER, s.short);
    say('superset', 'Supersets', s.superset);
    say('ease', 'Lighter start', s.ease);
    $('short').checked = vm.short;
    $('superset').checked = vm.superset;
    $('ease-row').hidden = vm.ease === null;
    $('ease').checked = Boolean(vm.ease);
    $('count').checked = store.data.count !== false;
    $('warm').checked = warm();
    $('usual-row-sub').textContent = s.usual;
    $('kit-line').textContent = s.kit;
  }
  return { draw, opened: () => { was = { days: store.data.days, planAt: store.data.planAt }; } };
}
