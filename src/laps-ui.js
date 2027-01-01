/**
 * Laps on the page: the ride's laps, the Auto lap boxes in Settings, and marking one by hand. Laps are ride
 * configuration, not a button to manage mid-ride (Eric, Dec 21), so nothing stands on the ride screen: they close by
 * themselves (lap-rule.js), the coach marks or changes them by voice (voice-settings.js), and without a mic the
 * button is in the Adjust sheet, with its Undo beside it.
 */
import { Laps, lapLine, UNDO_SEC } from './laps.js';
import { says } from './says.js';
import { loadRule, saveRule, lapRule, amount, LIMITS } from './lap-rule.js';
import { say as tell } from './kit/say/said.js';

const $ = (id) => document.getElementById(id);

/**
 * @param {{storage: Storage, note: Function, say: (line: string) => void, buzz: () => void, riding: () => boolean}} o
 */
export function setupLaps({ storage, note, say, buzz, riding }) {
  let laps = new Laps(loadRule(storage));
  let timer = null;
  let speed = false; // the last second had a speed, so miles add up
  const btn = $('lap');
  const undo = $('lap-undo');
  const label = () => { btn.textContent = `Mark lap ${laps.done.length + 1}`; };
  const hideUndo = () => {
    clearTimeout(timer);
    undo.hidden = true;
  };
  const closed = (lap) => {
    const line = lapLine(lap);
    note('lap', { text: line, lap: lap.n, ms: lap.ms, watts: lap.watts, hr: lap.hr, auto: lap.auto });
    if (!lap.auto || says('laps', storage)) say(line); // one the rider marked is always answered
    buzz();
    label();
    hideUndo(); // of the lap before
  };
  /** Closes the lap being ridden, at once. @returns {object|null} it, or null with nothing ridden */
  const mark = () => {
    const lap = riding() ? laps.mark() : null;
    if (lap) closed(lap);
    return lap;
  };
  const unmark = () => {
    hideUndo();
    if (!laps.unmark()) return false;
    note('lap-undone', { lap: laps.done.length + 1 });
    label();
    return true;
  };

  const box = { n: $('auto-lap'), unit: $('auto-lap-unit'), said: $('auto-lap-said') };
  const draw = () => {
    const r = loadRule(storage);
    box.unit.value = r.every ? r.unit : 'off';
    box.n.value = r.every ? String(r.every) : '';
    box.n.hidden = !r.every;
    [box.n.min, box.n.max] = (LIMITS[r.unit] ?? LIMITS.mi).map(String);
    tell(box.said, r.every ? `A lap closes every ${amount(r)}.` : 'Laps close only when you mark one.');
  };
  const setRule = (rule) => {
    saveRule(storage, rule);
    laps.follow(rule);
    draw();
  };
  const typed = () => {
    const unit = box.unit.value;
    const rule = unit === 'off' ? lapRule(0) : lapRule(box.n.value || (unit === 'min' ? 10 : 5), unit);
    if (rule && (rule.every || unit === 'off')) return setRule(rule);
    draw();
    tell(box.said, `Pick ${LIMITS[unit][0]} to ${LIMITS[unit][1]} ${unit === 'min' ? 'minutes' : 'miles'}. Still every ${amount(loadRule(storage))}.`, { again: true });
  };
  box.n.addEventListener('change', typed);
  box.unit.addEventListener('change', () => {
    box.n.value = ''; // five miles is not five minutes
    typed();
  });
  btn.addEventListener('click', () => {
    const lap = mark();
    if (!lap) return;
    undo.hidden = false;
    undo.textContent = `Undo lap ${lap.n}`;
    timer = setTimeout(hideUndo, UNDO_SEC * 1000);
  });
  undo.addEventListener('click', () => { if (unmark()) say('Lap undone.'); });
  draw();

  return {
    /** A new ride, or one that goes on with the laps it had (keep). */
    start(was = null) {
      laps = new Laps(loadRule(storage));
      laps.back(was);
      speed = false;
      hideUndo();
      label();
    },
    /** One moving second. @param {object} live @returns {boolean} a lap closed by itself */
    add(live) {
      speed = Number.isFinite(live.mph);
      const lap = laps.add(live);
      if (lap) closed(lap);
      return Boolean(lap);
    },
    all: () => laps.all(),
    keep: () => laps.keep(),
    count: () => laps.done.length,
    speed: () => speed,
    rule: () => laps.rule,
    setRule, mark, unmark,
  };
}
