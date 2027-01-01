/**
 * Hold, the shared half: one press on one button, and how long it lasts (ADR 0143). Both kinds are made of it, hold to end (end.js) and hold to repeat (repeat.js),
 * so a sweaty thumb, a slip, a second finger or a call is handled once. The rules are tests: test/kit/hold.test.js. No other file may time a press (test/kit/one-home.test.js).
 * - It follows one finger, key or mouse button. A second finger changes nothing where it acts once; where it repeats, that is a new press, and the first one's lift ends nothing.
 * - Sliding off lets go, with as much slack as the kind gives. So does a scroll, a call, a page that goes behind another, and a button that is taken away or turned off.
 * - A long press selects no words and brings up no menu.
 * - A screen that draws itself anew at each step gives a new button under the finger: with `heir`, the press goes on with that one.
 * - A key held down is a finger held down. A press nobody can hold, as a screen reader's, comes as `onPress`.
 */

/** How far off its button a finger may drift, in CSS px, where a kind gives it slack: a sweaty thumb rolls. */
export const SLIP_PX = 40;
/** A timer this late means the page was busy, and a lift may still be waiting to be heard. */
export const LATE_MS = 100;
/** A lifting finger's own click comes within this of the lift. */
const CLICK_MS = 1000;

/** Is this point further than this outside the button? */
function slipped(btn, e, slack) {
  const r = btn.getBoundingClientRect?.();
  return Boolean(r) && (e.clientX < r.left - slack || e.clientX > r.right + slack || e.clientY < r.top - slack || e.clientY > r.bottom + slack);
}

/**
 * Follow the presses on a button. While one lasts it carries data-holding="true".
 * @param {HTMLButtonElement} btn
 * @param {{ms: number, next?: (n: number) => number, live?: () => boolean, slip?: number, heir?: () => HTMLButtonElement|null|undefined, onDown?: (e: Event) => boolean|void, onHeld: (btn: HTMLButtonElement) => boolean|void, onTap?: (e: Event) => void, onLetGo?: (btn: HTMLButtonElement|null) => void, onPress: (e: Event) => void}} o
 *   ms: how long until onHeld. next: it goes on after that, and this is how long until the nth time more; without it, onHeld comes once and the press is over
 *   live: whether a hold means anything now; otherwise only onPress is ever called
 *   heir: the button that stands in this one's place, once this one is off the page. For a finger: a key's press is over with its button
 *   onDown: the press began. It and onHeld may answer false: that was the last one, whatever the finger does. onTap: lifted before onHeld, still on the button. onLetGo: it is over, however it ended
 *   onPress: a click no finger made here: a screen reader's, a script's, or any click while not live
 */
export function press(btn, { ms, next, live = () => true, slip = SLIP_PX, heir, onDown = () => {}, onHeld, onTap = () => {}, onLetGo = () => {}, onPress }) {
  const page = btn.ownerDocument;
  let finger = null; // the pointer being followed, or 'key'
  let timer = null;
  let ours = false; // the last press began while live, so its click is spent
  let endedAt = -Infinity; // when that press acted or lifted
  let keyDown = false;
  /** The button this press is on now, or null: gone, and none in its place. */
  const here = () => (btn.isConnected === false ? (finger !== 'key' && heir?.()) || null : btn);
  const behind = () => { if (page.hidden) letGo(); };
  /** Once the button is off the page it hears nothing: then the page hears for it. */
  const over = (e) => { if (btn.isConnected === false && mine(e) && (e.type !== 'pointermove' || !here() || slipped(here(), e, slip))) letGo(); };
  const watch = (on) => { for (const [ev, fn] of [['visibilitychange', behind], ...(heir ? ['pointermove', 'pointerup', 'pointercancel'].map((x) => [x, over]) : [])]) page?.[`${on}EventListener`](ev, fn); };
  const letGo = () => {
    clearTimeout(timer);
    const at = here();
    finger = null;
    for (const b of new Set([btn, at])) if (b) b.dataset.holding = false;
    watch('remove');
    onLetGo(at);
  };
  const begin = (who, e) => {
    finger = who;
    btn.dataset.holding = true;
    watch('add');
    let n = 0;
    const due = (wait) => {
      const at = Date.now() + wait;
      timer = setTimeout(() => {
        const now = here();
        if (!now || now.disabled) return letGo(); // it hears no lift any more
        // A busy page runs this late, before it hears that the finger lifted long ago: hear that first, or a brush ends the ride
        if (Date.now() - at > LATE_MS) return due(LATE_MS);
        if (!next) letGo();
        endedAt = Date.now();
        if (onHeld(now) === false && finger !== null) letGo();
        if (!next || finger === null) return;
        if (here()) here().dataset.holding = true;
        due(next(n += 1));
      }, wait);
    };
    due(ms);
    if (onDown(e) === false && finger !== null) letGo();
  };
  const mine = (e) => finger === e.pointerId;

  btn.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || (finger !== null && !next)) return; // a mouse's other button changes nothing, nor does a second finger
    ours = live();
    if (!ours) return;
    // Keep the press on the button through a small finger drift: without
    // capture, sliding a few pixels off fired pointerleave and dropped the hold
    if (finger !== null) letGo(); // where each press counts, two thumbs drumming on it are two presses: it follows the newer one
    try { btn.setPointerCapture?.(e.pointerId); } catch { /* a made-up press has no pointer to capture */ }
    begin(e.pointerId, e);
  });
  btn.addEventListener('pointermove', (e) => { if (mine(e) && slipped(btn, e, slip)) letGo(); });
  btn.addEventListener('pointerup', (e) => {
    if (ours) endedAt = Date.now();
    if (!mine(e)) return;
    letGo();
    onTap(e);
  });
  for (const ev of ['pointerleave', 'pointercancel', 'lostpointercapture']) btn.addEventListener(ev, (e) => { if (mine(e)) letGo(); });

  // A held key repeats, and Enter clicks on every repeat: while it is live the key is a press like a finger's
  const isKey = (e) => e.key === 'Enter' || e.key === ' ';
  btn.addEventListener('keydown', (e) => {
    if (!isKey(e)) return;
    if (!e.repeat) keyDown = live();
    if (!keyDown) return;
    e.preventDefault();
    if (!e.repeat && finger === null) begin('key', e);
  });
  btn.addEventListener('keyup', (e) => {
    if (!isKey(e) || !keyDown) return;
    keyDown = false;
    e.preventDefault(); // Space clicks as it lifts
    if (finger !== 'key') return;
    letGo();
    onTap(e);
  });
  btn.addEventListener('blur', () => { if (finger === 'key') letGo(); });

  // A long press on Android starts selecting the button's words, and the
  // browser then cancels the pointer, which undid the hold (Eric, Dec 21).
  // CSS turns selection off (polish.css, output.css); this backs it up.
  for (const ev of ['contextmenu', 'selectstart']) btn.addEventListener(ev, (e) => e.preventDefault());

  btn.addEventListener('click', (e) => {
    const spent = ours && Date.now() - endedAt < CLICK_MS;
    ours = false;
    if (!spent) onPress(e);
  });
}
