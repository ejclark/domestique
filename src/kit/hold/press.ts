/**
 * Hold, the shared half: one press on one button, and how long it lasts (ADR 0143). Both kinds are made of it, hold to end (end.ts) and hold to repeat (repeat.ts),
 * so a sweaty thumb, a slip, a second finger or a call is handled once. The rules are tests: test/kit/hold.test.ts. No other file may time a press (test/kit/one-home.test.ts).
 * - It follows one finger, key or mouse button. A second finger changes nothing where it acts once; where it repeats, that is a new press, and the first one's lift ends nothing.
 * - Sliding off lets go, with as much slack as the kind gives. So does a scroll, a call, a page that goes behind another, and a button that is taken away or turned off.
 * - A long press selects no words and brings up no menu.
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
 * @param o
 *   ms: how long until onHeld. next: it goes on after that, and this is how long until the nth time more; without it, onHeld comes once and the press is over
 *   live: whether a hold means anything now; otherwise only onPress is ever called
 *   onDown: the press began. onTap: lifted before onHeld, still on the button. onLetGo: it is over, however it ended
 *   onPress: a click no finger made here: a screen reader's, a script's, or any click while not live
 */
export function press(btn: HTMLButtonElement, { ms, next, live = () => true, slip = SLIP_PX, onDown = () => {}, onHeld, onTap = () => {}, onLetGo = () => {}, onPress }: {ms: number, next?: (n: number) => number, live?: () => boolean, slip?: number, onDown?: (e: PointerEvent|KeyboardEvent) => void, onHeld: () => void, onTap?: (e: Partial<PointerEvent>) => void, onLetGo?: () => void, onPress: (e: Partial<PointerEvent>) => void}) {
  const page = btn.ownerDocument;
  let finger = null; // the pointer being followed, or 'key'
  let timer = null;
  let ours = false; // the last press began while live, so its click is spent
  let endedAt = -Infinity; // when that press acted or lifted
  let keyDown = false;
  const behind = () => { if (page.hidden) letGo(); };
  const letGo = () => {
    clearTimeout(timer);
    finger = null;
    btn.dataset.holding = 'false';
    page?.removeEventListener('visibilitychange', behind);
    onLetGo();
  };
  const begin = (who, e) => {
    finger = who;
    btn.dataset.holding = 'true';
    page?.addEventListener('visibilitychange', behind);
    let n = 0;
    const due = (wait) => {
      const at = Date.now() + wait;
      timer = setTimeout(() => {
        if (btn.disabled || btn.isConnected === false) return letGo(); // it hears no lift any more
        // A busy page runs this late, before it hears that the finger lifted long ago: hear that first, or a brush ends the ride
        if (Date.now() - at > LATE_MS) return due(LATE_MS);
        if (!next) letGo();
        endedAt = Date.now();
        onHeld();
        if (next && finger !== null) due(next(n += 1));
      }, wait);
    };
    due(ms);
    onDown(e);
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
