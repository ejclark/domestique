/**
 * What the coach says that a rider can do without (ADR 0068), each a switch in Settings, What the coach says. What to do
 * next, push or ease, a heart rate near its max and a lost sensor are always said, so they have no switch here.
 *
 * "How you're doing" is the status cue, which already has its seconds in Coaching and a row in Adjust: its switch reads and
 * writes that one number (0 is off), so the three always agree. Off until it is asked for: on target the coach is quiet, and a rider in
 * the band heard their numbers read out twenty times in twenty minutes (critics, ADR 0094).
 */
import { onOff } from './kit/switch/switch.js';
import { phone } from './saved.js';
import { K } from './saved-keys.js';
import { savedPicks } from './lab-state.js';

export const SAYS = [
  { id: 'records', name: 'New bests', line: 'You beat your best power for 1 minute or longer' },
  { id: 'laps', name: 'Laps', line: 'Each lap\u2019s time, power and heart rate as it ends', on: true },
  { id: 'mid', name: 'Halfway and last minute', line: 'During an interval', on: true },
  { id: 'minute', name: 'How you\u2019re doing', line: 'Every minute, on a ride with no workout' },
  { id: 'facts', name: 'Zone facts', line: 'What your effort level means, on an easy stretch', on: true },
];

/** The switches kept on this phone. New bests was an experiment: a phone that had it on keeps it. @param {Storage} [storage] @returns {Record<string, boolean>} */
export function loadSays(storage = phone) {
  let kept = null;
  try { kept = JSON.parse(storage?.getItem?.(K.says) ?? 'null'); } catch { /* unreadable: as on a new phone */ }
  const was = kept && typeof kept === 'object' ? kept : { records: savedPicks(storage).records === true };
  return Object.fromEntries(SAYS.filter((s) => s.id !== 'minute').map((s) => [s.id, typeof was[s.id] === 'boolean' ? was[s.id] : Boolean(s.on)]));
}

/** @param {string} id @param {Storage} [storage] */
export const says = (id, storage = phone) => loadSays(storage)[id] === true;

/** "Every minute", "Every 2 minutes", "Every 90 seconds": the status cue's own time in its line. @param {number} sec */
export const every = (sec) => (sec === 60 ? 'Every minute' : sec % 60 === 0 ? `Every ${sec / 60} minutes` : `Every ${sec} seconds`);

/** One switch as a row. @param {{id: string, name: string, line: string}} s @param {boolean} on */
const row = (s, on) => onOff([`<span><b>${s.name}</b><small data-says-line="${s.id}">${s.line}</small></span>`], { on, 'data-says': s.id, row: { class: 'lb-row' } });

/** @param {Record<string, boolean>} on @returns {string} */
export const saysHtml = (on) => SAYS.map((s) => row(s, on[s.id] === true)).join('');

/** With no room left on the phone the switches still work the page, and are as they were next time. */
const keep = (storage, on) => {
  try { storage.setItem(K.says, JSON.stringify(on)); } catch { /* full or blocked */ }
};

/** Draw the switches and keep what they say. @param {Document} [doc] @param {Storage} [storage] */
export function setupSays(doc = globalThis.document, storage = phone) {
  const list = doc.getElementById('says-list');
  const cue = doc.getElementById('cue-sec');
  if (!list || !cue) return;
  keep(storage, loadSays(storage)); // carried over from the Lab before its picks are written again
  cue.value = storage?.getItem?.(K.cueSec) ?? cue.value; // the box is filled by app.js, later than this: the switch said off while the cue was on
  const sec = () => Math.max(0, Number(cue.value) || 0);
  let last = sec() || 60; // the time to go back to when it is switched on again
  list.innerHTML = saysHtml({ ...loadSays(storage), minute: sec() > 0 });
  const minute = () => {
    if (sec()) last = sec();
    list.querySelector('[data-says="minute"]').checked = sec() > 0;
    list.querySelector('[data-says-line="minute"]').textContent = `${every(last)}, on a ride with no workout`;
  };
  minute();
  cue.addEventListener('change', minute);
  list.addEventListener('change', (e) => {
    const id = e.target?.dataset?.says;
    if (!id) return;
    if (id === 'minute') {
      cue.value = String(e.target.checked ? last : 0);
      cue.dispatchEvent(new Event('change'));
    } else keep(storage, { ...loadSays(storage), [id]: e.target.checked });
  });
}
