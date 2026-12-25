/**
 * They said "pause", or nobody has finished the set, or come back from the rest, in a good while (session.js, still): the whole screen says it is
 * paused and what it kept, with the two ways on. The same two by voice: buddy-commands.js.
 */
const $ = (id) => document.getElementById(id);

/** What stands on it. @param {{setsDone: number, setsTotal: number, phase: string}} v session.view() */
export function stillWords(v) {
  const kept = v.setsDone === 0 ? 'Nothing is lost.' : `Your ${v.setsDone === 1 ? 'set is' : `${v.setsDone} sets are`} kept.`;
  return {
    title: 'Paused',
    sub: v.asked ? `${kept} Say carry on.` : `Nothing moved for a while, so the clock stopped. ${kept}`,
    go: v.phase === 'set' && !v.asked ? 'Carry on: this set again' : 'Carry on',
    done: v.phase === 'set' ? 'I did this set' : '',
  };
}

/** @param {{carryOn: () => void, done: () => void, finish: () => void}} act */
export function wireStill(act) {
  $('still-go').addEventListener('click', act.carryOn);
  $('still-done').addEventListener('click', act.done);
  $('still-finish').addEventListener('click', act.finish);
}

/** @param {object|null} v session.view(), or null: no workout on */
export function drawStill(v) {
  const on = Boolean(v?.still);
  if ($('still').hidden === !on) return;
  $('still').hidden = !on;
  if (!on) return;
  const w = stillWords(v);
  $('still-title').textContent = w.title;
  $('still-sub').textContent = w.sub;
  $('still-go').textContent = w.go;
  $('still-done').textContent = w.done;
  $('still-done').hidden = !w.done;
  $('still-go').focus({ preventScroll: true });
}
