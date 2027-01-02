/**
 * Hold to end: for the press that can't be taken back while his hands are busy. It acts once, when full, and shows how far it is.
 * Use it to end or throw away something mid-effort. Not where it can be undone (a plain press, src/kit/press/button.js), nor where he must first read what goes (a question).
 * Ways in: a finger or a mouse, held; Enter or Space, held; a press that can't be held, as a screen reader's, is asked for a second one.
 * The button says how long, and its sheet fills it while data-holding is "true", in the time that stands in --hold (ride-bar.css).
 */
import { press } from './press.js';

/** How long it is held. */
export const HOLD_MS = 900;
/** How long it waits for the second press of a rider who can't hold it. */
export const ASK_MS = 6000;

/**
 * The hold, in the words the button uses: "1 second" (HOLD_MS rounded to
 * whole seconds), spelled out because the button was in capitals and "1 S"
 * read as a letter in the deploy shots.
 */
const holdSec = Math.max(1, Math.round(HOLD_MS / 1000));
export const holdWords = `${holdSec} second${holdSec === 1 ? '' : 's'}`;

/** What the button says while it can end something: `word` is what he calls it, "finish". */
export const holdLabel = (word) => `Hold ${holdWords} to ${word}`;

const no = (why) => { throw new Error(`hold.end: ${why}`); };

/**
 * A finger's short tap does nothing: that is the sweaty brush the hold is there for.
 * What it ends is a value, not words written beside it: the label, what a screen reader hears, the time it fills in and `data-hold="end"` all come from here.
 * @param {HTMLButtonElement} btn
 * @param {{ends: string, word: string, live: () => boolean, onEnd: () => void, onIdle?: () => void, onAsk?: (asking: boolean) => void}} o
 *   ends: what is over once it is full ("the ride"); word: the button's own word for that ("finish"). There is no default for either.
 *   live: there is something to end now. onIdle: pressed while there isn't, when it is a plain button.
 *   onAsk: it waits for the second press (true), or gave up waiting (false)
 * @returns {{say: (note: string, asking?: boolean) => void, hush: () => void}} say: write what it does now, with a line under it on what comes next; hush: there is nothing to end, the words are the screen's own again
 */
export function holdToEnd(btn, { ends, word, live, onEnd, onIdle = () => {}, onAsk = () => {} }) {
  if (!ends?.trim() || !word?.trim()) no(`say what it ends (ends) and in which word (word); this said ${ends} and ${word}`);
  let asking = null;
  const answered = () => { clearTimeout(asking); asking = null; };
  const end = () => { answered(); onEnd(); };
  const ask = () => {
    if (asking) return end();
    asking = setTimeout(() => { answered(); if (live()) onAsk(false); }, ASK_MS);
    onAsk(true);
  };
  press(btn, {
    ms: HOLD_MS,
    live,
    onHeld: end,
    onTap: (e) => { if (!e.pointerType) ask(); }, // a finger, mouse or pen names itself
    onPress: (e) => {
      if (!live()) onIdle();
      // A tap on the wide Pause splits the bar under the finger, and Chrome hands that tap's click to whatever is there now:
      // Finish, on the right. So a click that names a finger or a mouse is never the first press of two.
      else if (!e.pointerType) ask();
    },
  });
  return {
    say(note, again = false) {
      const small = btn.ownerDocument.createElement('small');
      small.textContent = note;
      btn.replaceChildren(again ? `Press again to ${word}` : holdLabel(word), ' ', small); // the space keeps a screen reader from running them together
      btn.dataset.hold = 'end';
      btn.style.setProperty('--hold', `${HOLD_MS}ms`);
      btn.setAttribute('aria-description', `Ends ${ends}. If you can't hold it, press it twice.`);
    },
    hush() { delete btn.dataset.hold; btn.removeAttribute('aria-description'); },
  };
}
