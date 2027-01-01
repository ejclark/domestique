/**
 * Say something that nobody asked for (ADR 0152): notes that come by themselves over a screen. "Phone is out of room." "New version ready."
 * Each feature makes its note and hands it in; which of them shows is decided here, by ORDER, and nowhere else. One shows at a time. The others wait behind a button that counts them, so that nothing takes its
 * place while he reads or taps, and nothing he may want is out of reach. A note stands until what it says is over, or it was answered: none goes away by a clock.
 * Not for the answer to a press (src/kit/say/said.js), a question that holds the page (src/kit/open), or a reading.
 * On the page: what holds them has the class notes, and data-more while others wait. It is no part with a name: then the checks of every piece would stop at it, and not look at the notes in it.
 */
import { actionNode } from '../press/button.js';
import { hear } from './said.js';

/**
 * What matters most comes first: something of his is about to be lost; something he rides by is missing; something he may want; something that can wait.
 * why it stands where it does; urgent: it can't wait for the end of a sentence; in: 'ride' is in a ride too, 'pause' only once he has stopped in one, and none is before and after
 */
export const ORDER = {
  room: { why: 'the ride isn\'t being written down, and is gone if the page closes', urgent: true, in: 'ride' },
  ride: { why: 'what became of the ride just ended, with its Undo: never in a ride, and after one nothing else is as easily lost' },
  sensors: { why: 'a strap or pedals the ride had are silent, and the coach steers by them', urgent: true, in: 'ride' },
  voice: { why: 'the coach can\'t be heard', urgent: true, in: 'ride' },
  wake: { why: 'the screen goes dark in a minute or so', urgent: true, in: 'ride' },
  update: { why: 'a newer version, and it waits well', in: 'pause' },
  bluetooth: { why: 'this browser never rides with sensors: true every day, so it stands behind any news' },
};
const KEYS = Object.keys(ORDER);
/** What came up by itself stands this long before something that matters more takes its place (WCAG 2.2.1 asks for time to read; five seconds is React Aria's least for a toast), ms. */
export const READ_MS = 5000;
/** Right after another note came up by itself, a press was meant for the one before it, ms. */
export const SLIP_MS = 400;

/** Which shows. @param {string[]} waiting keys @param {string|null} at the one showing @param {boolean} read it has stood long enough, or never had to @param {boolean} picked he asked for this one himself @returns {string|null} */
export function first(waiting, at, read, picked) {
  const top = KEYS.find((k) => waiting.includes(k)) ?? null;
  return at && waiting.includes(at) && (picked || !read) ? at : top;
}

/** Has it a place on the screen now? @param {string} key @param {boolean} riding @param {boolean} paused */
export const fits = (key, riding, paused) => !riding || ORDER[key].in === 'ride' || (paused && ORDER[key].in === 'pause');

/** The words of a note, with a space between its pieces: two buttons side by side aren't one word. */
const texts = (n) => (n.childNodes?.length ? [...n.childNodes].map(texts).join(' ') : n.textContent);

/**
 * @param {HTMLElement} box what holds the notes, each of them in it or not; the button that counts stands at its end
 * @param {{clock?: () => number, later?: typeof setTimeout, tell?: typeof hear, body?: HTMLElement}} [o] body: says data-riding and data-paused
 * @returns {{set: (key: keyof typeof ORDER, node: HTMLElement|null, o?: {asked?: boolean}) => void, at: () => string|null}} set: this note is to be shown, or (null) is over; the same one with new words is set again. asked: it answers what he just pressed, or the coach is saying it, so it comes at once
 */
export function notes(box, { clock = Date.now, later = setTimeout, tell = hear, body = document.body } = {}) {
  const on = new Map(), heldWords = new Map(), words = (n) => texts(n).replace(/\s+/g, ' ').trim();
  const waiting = () => KEYS.filter((k) => on.has(k) && fits(k, body.dataset.riding === 'true', body.dataset.paused === 'true'));
  let at = null, since = -Infinity, picked = false, told = '', slipped = -Infinity;
  const next = actionNode('1 more', { does: 'open', type: 'button', class: 'notes-more', about: ' note' }, () => { const all = waiting(); show(all[(all.indexOf(at) + 1) % all.length], true); }, box.ownerDocument);
  next.hidden = true;
  box.append(next);
  // it came up by itself under his finger: that press was for the one before
  box.addEventListener('click', (e) => { if (clock() - slipped < SLIP_MS && !next.contains(e.target)) { e.preventDefault(); e.stopImmediatePropagation(); } }, { capture: true });
  function show(key, his = false) {
    if (key !== at) { if (!his && at) slipped = clock(); [at, since, picked] = [key, clock(), his]; }
    const others = waiting().filter((k) => k !== at).length;
    for (const [k, n] of on) n.hidden = k !== at;
    next.hidden = !others; next.textContent = `${others} more`; next.setAttribute('aria-label', `${others} more note${others === 1 ? '' : 's'}`);
    if (others) box.dataset.more = String(others); else delete box.dataset.more;
    const n = on.get(at), now = n ? words(n) : '';
    if (now && now !== told && n.checkVisibility?.()) tell(now, { urgent: Boolean(ORDER[at].urgent), doc: n.ownerDocument });
    told = now;
  }
  function settle() {
    show(first(waiting(), at, clock() - since >= READ_MS, picked));
    if (at && !picked && clock() - since < READ_MS) later(settle, READ_MS - (clock() - since)); // a better one may be waiting for its time
  }
  if (globalThis.MutationObserver) new MutationObserver(() => { picked = false; settle(); }).observe(body, { attributes: true, attributeFilter: ['data-riding', 'data-paused'] });
  return {
    set(key, node, { asked = false } = {}) {
      if (!Object.hasOwn(ORDER, key)) throw new Error(`atom.notes: ${key} has no place in ORDER (src/kit/say/notes.js): say there what it matters less than`);
      const was = on.get(key), before = was && heldWords.get(key);
      if (was && was !== node) was.hidden = true;
      if (!node && !was) return;
      if (node) { on.set(key, node); heldWords.set(key, words(node)); } else on.delete(key);
      if (node && before !== words(node) && KEYS.indexOf(key) < KEYS.indexOf(at)) picked = false; // news that matters more than the one he turned to
      if (node && !asked && was && key === at && before !== words(node)) slipped = clock(); // a button in it may have moved under his finger
      if (node && asked && before !== words(node) && waiting().includes(key)) show(key); // it has its five seconds too
      settle();
    },
    at: () => at,
  };
}
