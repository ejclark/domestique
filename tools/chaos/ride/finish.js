/**
 * The end of a ride in the page: Pause, hold Finish, Save, each by a finger on the real button, whatever else is going on.
 * Handed over as text.
 * @param {{truth: object, until?: 'paused'|'unsaved'|'saving'|null, back?: boolean}} o until: stop there, for the page to close; back: it has been
 *   closed since, and the ride waits on the finish screen
 * @returns {Promise<{found: object[], said: string|null}>}
 */
export async function finish({ truth: T, until = null, back = false }) {
  const w = window.rehearsal;
  const found = [];
  const seen = (e) => Boolean(e?.getClientRects().length);
  const active = T.on.filter((t) => T.sec < t.until + 20).map((t) => t.kind + (t.of === null ? '' : `:${t.of}`));
  const fail = (rule, why) => { if (!T.failed[rule]) { T.failed[rule] = T.sec; found.push({ rule, sec: T.sec, why, amid: active }); } };
  const press = async (sel, ms) => {
    const e = document.querySelector(sel);
    if (!seen(e)) return `${sel} is not on the screen`;
    e.scrollIntoView({ block: 'nearest' });
    const b = e.getBoundingClientRect();
    const [x, y] = [b.left + b.width / 2, b.top + b.height / 2];
    const top = document.elementFromPoint(x, y);
    if (!top || !(e === top || e.contains(top))) return `${sel} is under ${top ? `${top.tagName.toLowerCase()}#${top.id || top.className}` : 'nothing, off the screen'}`;
    const o = { bubbles: true, cancelable: true, pointerId: 1, clientX: x, clientY: y };
    top.dispatchEvent(new PointerEvent('pointerdown', o));
    await w.run(ms);
    top.dispatchEvent(new PointerEvent('pointerup', o));
    top.dispatchEvent(new MouseEvent('click', o));
    return null;
  };
  let why = null;
  if (!back) {
    if (document.body.dataset.paused !== 'true') why = await press('#pause', 60);
    await w.run(700);
    if (until === 'paused') return { found, said: null };
    why ??= await press('#start', 1100);
    await w.run(1200);
  }
  const save = document.querySelector('[data-finish-act="done"]');
  if (!seen(save)) { fail('stop-fails', why ?? 'Finish was held and no Save came up'); return { found, said: null }; }
  if (until === 'unsaved') return { found, said: null };
  why = await press('[data-finish-act="done"]', 60);
  if (until !== 'saving') await w.run(3000);
  if (why) fail('stop-fails', why);
  const err = [...window.chaos.errors, ...w.errors][0];
  if (err) fail('page-error', err.split('\n').slice(0, 3).join(' ').slice(0, 300));
  return { found, said: document.getElementById('ride-note')?.textContent ?? null };
}
