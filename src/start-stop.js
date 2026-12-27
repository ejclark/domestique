/**
 * The ride bar, one control at the foot of every ride view (Eric, Dec 21:
 * joined, easy to hit). Riding, it is one wide Pause; paused, it splits into
 * Resume and Finish (Eric, Dec 22), so nothing mid-effort can end the ride.
 * ride-bar.css shows the half that applies. Both halves share one way of being
 * pressed (`press` below), so a sweaty thumb, a second finger or a slip is
 * handled once:
 * - Pause and Resume are a tap: nothing is lost by a stray one. A longer
 *   press does the same thing once, so a held Pause never does nothing.
 * - Finish, which ends the ride, is a hold (HOLD_MS), with a fill showing it.
 * - Sliding well off either half (SLIP_PX) lets go without doing anything,
 *   and a press begun on one half never works the other.
 * - Keyboard: Enter or Space taps Pause, and is held for Finish. A screen
 *   reader's press can't be held, so Finish asks for a second one.
 * The same button starts the ride, with a plain tap.
 */

/** How long Finish is held. */
export const HOLD_MS = 900;
/** A Pause held this long acts without waiting for the finger to lift. */
export const PAUSE_HELD_MS = 500;
/** How far off its half a finger may drift, in CSS px, before the press lets go. */
export const SLIP_PX = 40;
/** How long Finish waits for the second press of a rider who can't hold it. */
export const ASK_MS = 6000;
/** A hold's timer this late means the page was busy, and a lift may still be waiting to be heard. */
export const LATE_MS = 100;
/** A lifting finger's own click comes within this of the lift. */
const CLICK_MS = 1000;

/**
 * The hold, in the words the button uses: "1 second" (HOLD_MS rounded to
 * whole seconds), spelled out because the button was in capitals and "1 S"
 * read as a letter in the deploy shots.
 */
const holdSec = Math.max(1, Math.round(HOLD_MS / 1000));
export const holdWords = `${holdSec} second${holdSec === 1 ? '' : 's'}`;

/**
 * The Finish half's words: how long to hold, said up front (F-6: a
 * rider didn't know a press does nothing until held), with a second line
 * (stopNote) saying what comes next.
 * @param {boolean} practice a demo or practice ride
 */
export const stopLabel = (practice) => `Hold ${holdWords} to finish`;

/**
 * The line under them: what comes next, in plain words beside the
 * button itself (F-6, held-out ho-13). Stopping loses nothing: the finish
 * screen asks whether to save or discard (ADR 0046). A practice ride isn't
 * saved, so it says that instead of promising it.
 * @param {boolean} practice a demo or practice ride
 */
export const stopNote = (practice) => (practice ? 'Practice ride: not saved' : 'Then save it or discard it');

/** What Finish says aloud to a rider who can't hold it. */
export const STOP_AGAIN = 'Press Finish again to end the ride.';

/** Under Pause: where the way out is, since Finish shows only once paused. */
export const PAUSE_HINT = 'Pause to finish';
/** In its place while a newer version waits for a pause (update-note.js). */
export const READY_HINT = 'New version: pause to get it';

/** Is this point further than SLIP_PX outside the button? */
function slipped(btn, e) {
  const r = btn.getBoundingClientRect?.();
  if (!r) return false;
  return e.clientX < r.left - SLIP_PX || e.clientX > r.right + SLIP_PX || e.clientY < r.top - SLIP_PX || e.clientY > r.bottom + SLIP_PX;
}

/**
 * One half of the bar being pressed. Follows the first finger only, keeps it
 * through a small drift, and sorts what happened into one of three calls.
 * @param {HTMLButtonElement} btn
 * @param {{ms: number, live: () => boolean, onHeld: () => void, onTap?: (e: Event) => void, onPress: (e: Event) => void}} o
 *   live: whether the bar's rules apply now (a ride is on); otherwise only onPress is ever called
 *   onHeld: held for `ms`. onTap: lifted before that, still on the button.
 *   onPress: a click no finger made here: a key, a screen reader, or any click while not live
 */
function press(btn, { ms, live, onHeld, onTap = () => {}, onPress }) {
  let finger = null; // the pointer being followed, or 'key'
  let timer = null;
  let ours = false; // the last press began while live, so its click is spent
  let endedAt = -Infinity; // when that press acted or lifted
  let keyDown = false;
  const letGo = () => {
    clearTimeout(timer);
    finger = null;
    btn.dataset.holding = false;
  };
  const begin = (who) => {
    finger = who;
    btn.dataset.holding = true;
    const due = (wait) => {
      const at = Date.now() + wait;
      timer = setTimeout(() => {
        // A busy page runs this late, before it hears that the finger lifted long ago: hear that first, or a brush ends the ride
        if (Date.now() - at > LATE_MS) return due(LATE_MS);
        letGo();
        endedAt = Date.now();
        onHeld();
      }, wait);
    };
    due(ms);
  };
  const mine = (e) => finger === e.pointerId;

  btn.addEventListener('pointerdown', (e) => {
    if (finger !== null) return; // a second finger changes nothing
    ours = live();
    if (!ours) return;
    // Keep the press on the button through a small finger drift: without
    // capture, sliding a few pixels off fired pointerleave and dropped the hold
    try { btn.setPointerCapture?.(e.pointerId); } catch { /* a made-up press has no pointer to capture */ }
    begin(e.pointerId);
  });
  btn.addEventListener('pointermove', (e) => { if (mine(e) && slipped(btn, e)) letGo(); });
  btn.addEventListener('pointerup', (e) => {
    if (ours) endedAt = Date.now();
    if (!mine(e)) return;
    letGo();
    onTap(e);
  });
  for (const ev of ['pointerleave', 'pointercancel']) btn.addEventListener(ev, (e) => { if (mine(e)) letGo(); });

  // A held key repeats, and Enter clicks on every repeat: while the bar is live the key is a press like a finger's
  const isKey = (e) => e.key === 'Enter' || e.key === ' ';
  btn.addEventListener('keydown', (e) => {
    if (!isKey(e)) return;
    if (!e.repeat) keyDown = live();
    if (!keyDown) return;
    e.preventDefault();
    if (!e.repeat && finger === null) begin('key');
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
  // CSS turns selection off (polish.css); this backs it up.
  for (const ev of ['contextmenu', 'selectstart']) btn.addEventListener(ev, (e) => e.preventDefault());

  btn.addEventListener('click', (e) => {
    const spent = ours && Date.now() - endedAt < CLICK_MS;
    ours = false;
    if (!spent) onPress(e);
  });
}

/**
 * The Pause half: a tap pauses, a tap resumes; held, it acts once.
 * @param {HTMLButtonElement} btn
 * @param {{isRiding: () => boolean, onToggle: () => void}} handlers
 */
export function pauseButton(btn, { isRiding, onToggle }) {
  press(btn, { ms: PAUSE_HELD_MS, live: isRiding, onHeld: onToggle, onTap: () => onToggle(), onPress: () => onToggle() });
}

/**
 * The Start and Stop half: Start is a tap; Stop is held for HOLD_MS. A press
 * no finger made (a screen reader's, or a quick key) can't be held, so it asks
 * once and a second one within ASK_MS stops. A finger's short tap does nothing:
 * that is the sweaty brush the hold is there for.
 * @param {HTMLButtonElement} btn
 * @param {{isRiding: () => boolean, onStart: () => void, onStop: () => void, onAsk?: (asking: boolean) => void}} handlers
 *   onAsk: Stop is waiting for the second press (true), or gave up waiting (false)
 */
export function startStopButton(btn, { isRiding, onStart, onStop, onAsk = () => {} }) {
  let asking = null;
  const answered = () => { clearTimeout(asking); asking = null; };
  const stop = () => { answered(); onStop(); };
  const ask = () => {
    if (asking) return stop();
    asking = setTimeout(() => { answered(); if (isRiding()) onAsk(false); }, ASK_MS);
    onAsk(true);
  };
  press(btn, {
    ms: HOLD_MS,
    live: isRiding,
    onHeld: stop,
    onTap: (e) => { if (!e.pointerType) ask(); }, // a finger, mouse or pen names itself
    onPress: (e) => {
      if (!isRiding()) onStart();
      // A tap on the wide Pause splits the bar under the finger, and Chrome hands that tap's click to whatever is there now:
      // Finish, on the right. So a click that names a finger or a mouse is never the first press of two.
      else if (!e.pointerType) ask();
    },
  });
}
