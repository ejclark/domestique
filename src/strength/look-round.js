/**
 * Looking at the 3D lifter from any side, on the page: the words for it, the hand on his picture, and when the chalk beside him is drawn.
 * The camera itself is ../lifter3d/around.js; the count, the clock and the lesson never hear of any of this.
 *
 *   viewIn(text)       "side view", "from the front", "zoom in" -> the name of a view, or null. "Back" is heard as any other "back": a turned lifter goes back first (buddy-commands.js)
 *   drawsNow(o)        may the chalk be there now? While they learn and while they rest; wiped before a set gets hard
 *   wireLook(o)        a finger, a mouse or a wheel on his picture, and a small button for each view beside it
 */

/** What is in front of the view's name, and never changes it. */
const LEAD = /^(ok|okay|hey|coach|now|and|please|can|could|you|i|we|let|me|lets|just|show|see|look|get|give|go|turn|move|have|want|to|at|it|him|that|this|the|lift|a|from) /;
const TAIL = / (please|again|now|on (that|it|this|him))$/;
/** Bare "other side" is the other arm, "from the top" is the count, and "closer to failure" is the effort: none of them is here. */
const VIEWS = [
  ['side', /^((pure )?side( on)?( (view|angle|shot))?|(view|angle) from the side)$/],
  ['other', /^(other|opposite|far) side (view|angle)$|^opposite side$/],
  ['front', /^(front( on)?( (view|angle))?|head on|face on)$/],
  ['behind', /^(behind|(back|rear) (view|angle)|behind him|his back)$/],
  ['above', /^(above|above him|top (view|angle|down)( view)?|overhead (view|angle)|birds eye( view)?)$/],
  ['closer', /^(zoom( it)? in( more)?|come closer|closer|closer (look|view|up)|close up|in closer|move in|zoom)$/],
  ['away', /^(zoom( it)? out( more)?|(further|farther) (away|out|back)|pull back|step back|out further|wide (view|angle|shot)|all of him|the whole (lift|body|picture))$/],
  ['right', /^((rotate|spin|turn|around|round)( (it|him))?( (to the )?right| (a )?round| around)?|(rotate|spin)( (it|him))?)$/],
  ['left', /^(rotate|spin|turn)( (it|him))? (to the )?left$|^(rotate|spin) (it |him )?the other way$/],
  ['home', /^((normal|usual|regular|default|original|first|old|start(ing)?) (view|angle|camera)|reset( the)?( (view|camera|angle|picture))?|back to (the )?(normal|usual|regular|default|original|first|old)( (view|angle|camera))?|(view|camera) back)$/],
];
/** Words that turn into a view only with something said in front of them: "turn right" is one, "right" is an answer. */
const TURNS = /^(?:ok |okay |now |and |please |can you |could you )*(?:turn|move|go|rotate|spin)(?: (?:it|him|the camera))?(?: to the)? (left|right)$/;

/** @param {string} t said, in lower case with no marks (heard.js normal) @returns {string|null} */
export function viewIn(t) {
  const way = TURNS.exec(t); if (way) return way[1];
  let s = t; while (TAIL.test(s)) s = s.replace(TAIL, '');
  const whole = VIEWS.find(([, r]) => r.test(s)); if (whole) return whole[0];
  if (s.split(' ').length > 9) return null;
  while (LEAD.test(s)) { s = s.replace(LEAD, ''); const v = VIEWS.find(([, r]) => r.test(s)); if (v) return v[0]; }
  return null;
}

/** The first reps of a set are for looking; and as long as this after he turned the lifter in one, ms: two reps of the figure's. */
export const LOOK_REPS = 2, LOOK_MS = 9000;
/** @param {{phase: string, reps?: number|null, turnedAt?: number, now?: number}} o reps: how many the count is at, null while nobody counts */
export const drawsNow = ({ phase, reps = null, turnedAt = -Infinity, now = 0 }) => ['ready', 'rest'].includes(phase) || (phase === 'set' && ((reps !== null && reps < LOOK_REPS) || now - turnedAt < LOOK_MS));

/** What each view is called on its button, and in the line that says how to get back. */
export const NAMED = { side: 'Side', other: 'Other side', front: 'Front', behind: 'From behind', above: 'From above', closer: 'Closer', left: 'Turned', right: 'Turned', hand: 'Turned' };
/** px a finger moves before it is a drag and not a tap. */
const STARTS = 6;
/** How long the line says which view this is, ms. */
const SAID_MS = 4000;

/**
 * The top corner of his place where the buttons stand clear of him, on a laptop or a TV: on his right unless he comes too near it there and not on the left (a bent back
 * leaves one corner free, a man who stands tall both). points: where he goes, px; box: his place; size: what the buttons take, px.
 */
export function cornerFor(points, box, [w, h] = [130, 220], near = 40) {
  const gap = (from) => Math.min(Infinity, ...points.map(([x, y]) => Math.hypot(Math.max(from - x, 0, x - from - w), Math.max(box.top - y, 0, y - box.top - h)))), right = gap(box.right - w);
  return right >= near || right >= gap(box.left) ? 'right' : 'left';
}

/**
 * @param {{stage: HTMLElement, fig: HTMLElement, turn: (name: string) => boolean, drag: (way: [number, number]) => boolean, zoom: (by: number) => boolean, now: () => string|null, can: () => boolean, after?: () => void, reach?: () => number[][], what?: () => string}} o
 *   can: is the 3D lifter there to be turned; after: a drag is over; reach: where he goes, px on the window; what: the lift and its side: the buttons keep their corner as long as it is the same
 * @returns {{draw: (o: {buttons: boolean, hears: boolean}) => void}}
 */
export function wireLook({ stage, fig, turn, drag, zoom, now, can, after = () => {}, reach = () => [], what = () => '' }) {
  if (!stage?.append || !globalThis.document?.createElement) return { draw() {} };
  const make = (tag, props) => Object.assign(document.createElement(tag), props);
  const box = make('div', { className: 'st-look', hidden: true }), line = make('p', { className: 'st-look-now', hidden: true });
  line.setAttribute('role', 'status');
  const chips = ['side', 'front', 'closer', 'home'].map((name) => {
    const b = make('button', { type: 'button', className: 'st-look-to', textContent: name === 'home' ? 'Back' : NAMED[name] });
    b.setAttribute('aria-label', { side: 'See the lift from the side', front: 'See the lift from the front', closer: 'Closer', home: 'Back to the usual view' }[name]);
    b.addEventListener('click', () => turn(name)); box.append(b); return [name, b];
  });
  stage.append(box, line);
  const held = new Map(); let moving = false, apart = 0, saidAt = 0, was = null, stands = null;
  const gap = () => { const [a, b] = [...held.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  fig.addEventListener('pointerdown', (e) => { if (!can() || (e.button ?? 0) > 0) return; held.set(e.pointerId, [e.clientX, e.clientY]); if (held.size === 2) { apart = gap(); moving = true; } });
  fig.addEventListener('pointermove', (e) => {
    const at = held.get(e.pointerId); if (!at) return; const way = [e.clientX - at[0], e.clientY - at[1]];
    if (!moving && Math.hypot(...way) < STARTS) return;
    if (!moving) { moving = true; try { fig.setPointerCapture?.(e.pointerId); } catch { /* it has been lifted already */ } fig.dataset.held = 'true'; }
    held.set(e.pointerId, [e.clientX, e.clientY]); const tall = fig.clientHeight || 400;
    if (held.size === 2) { const g = gap(); zoom((g - apart) / tall * 3); apart = g; } else drag([way[0] / tall, way[1] / tall]);
  });
  const up = (e) => { if (!held.delete(e.pointerId) || held.size) return; const was_ = moving; moving = false; fig.dataset.held = 'false'; if (was_) after(); };
  for (const ev of ['pointerup', 'pointercancel']) fig.addEventListener(ev, up);
  fig.addEventListener('wheel', (e) => { if (!can()) return; e.preventDefault(); zoom(-e.deltaY / 400); }, { passive: false });
  return {
    draw({ buttons, hears }) {
      const view = can() ? now() : null, t = Date.now(); if (view !== was) { was = view; saidAt = view ? t : 0; }
      if (can() && view === null && stands !== what()) { stands = what(); stage.dataset.corner = cornerFor(reach(), stage.getBoundingClientRect?.() ?? { left: 0, right: 0, top: 0 }); }
      box.hidden = !can() || !buttons; stage.dataset.turned = String(Boolean(view));
      for (const [name, b] of chips) { b.setAttribute('aria-pressed', String(name === view)); if (name === 'home') b.hidden = !view; }
      line.hidden = !view || !box.hidden || t - saidAt > SAID_MS;
      if (!line.hidden) line.textContent = `${NAMED[view] ?? 'Turned'}${hears ? ' · say “back”' : ''}`;
    },
  };
}
