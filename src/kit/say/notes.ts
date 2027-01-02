/**
 * Say something that nobody asked for (ADR 0152): notes that come by themselves over a screen. "Phone is out of room." "New version ready."
 * Each feature makes its note and hands it in; which of them shows is decided here, by ORDER, and nowhere else. One shows at a time. The others wait behind a button that counts them, so that nothing takes its
 * place while he reads or taps, and nothing he may want is out of reach. A note stands until what it says is over, or it was answered: none goes away by a clock.
 * Not for the answer to a press (src/kit/say/said.ts), a question that holds the page (src/kit/open), or a reading.
 * On the page: what holds them has the class notes, and data-more while others wait. It is no part with a name: then the checks of every piece would stop at it, and not look at the notes in it.
 */
import { actionNode } from '../press/button.ts';
import { hear } from './said.ts';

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

/** Which shows. @param waiting keys @param at the one showing @param read it has stood long enough, or never had to @param picked he asked for this one himself */
export function first(waiting: string[], at: string|null, read: boolean, picked: boolean): string|null {
  const top = KEYS.find((k) => waiting.includes(k)) ?? null;
  return at && waiting.includes(at) && (picked || !read) ? at : top;
}

/** Has it a place on the screen now? */
export const fits = (key: string, riding: boolean, paused: boolean) => !riding || ORDER[key].in === 'ride' || (paused && ORDER[key].in === 'pause');

/** The words of a note, with a space between its pieces: two buttons side by side aren't one word. */
const texts = (n) => (n.childNodes?.length ? [...n.childNodes].map(texts).join(' ') : n.textContent);
const words = (n) => (n ? texts(n).replace(/\s+/g, ' ').trim() : '');

function placed(key: string) {
  if (!Object.hasOwn(ORDER, key)) throw new Error(`atom.notes: ${key} has no place in ORDER (src/kit/say/notes.ts): say there what it matters less than`);
}

/** The button says how many wait, and is gone with them; the box says it too, for how it looks. */
function count(box: HTMLElement, next: HTMLElement, others: number) {
  next.hidden = !others; next.textContent = `${others} more`; next.setAttribute('aria-label', `${others} more note${others === 1 ? '' : 's'}`);
  if (others) box.dataset.more = String(others); else delete box.dataset.more;
}

/** Hands on what shows now, once. @param told what was handed on last @returns what the note says */
function heard(n: HTMLElement|undefined, told: string, key: string, tell: typeof hear) {
  const now = words(n);
  if (now && now !== told && n.checkVisibility?.()) tell(now, { urgent: Boolean(ORDER[key].urgent), doc: n.ownerDocument });
  return now;
}

/** It came up by itself under his finger: that press was for the one before. @param slipped did one just come up so */
function guard(box: HTMLElement, next: HTMLElement, slipped: () => boolean) {
  box.addEventListener('click', (e) => { if (slipped() && !next.contains(e.target as Node)) { e.preventDefault(); e.stopImmediatePropagation(); } }, { capture: true });
}

/**
 * @param box what holds the notes, each of them in it or not; the button that counts stands at its end
 * @param o body: says data-riding and data-paused
 * @returns set: this note is to be shown, or (null) is over; the same one with new words is set again. asked: it answers what he just pressed, or the coach is saying it, so it comes at once
 */
export function notes(box: HTMLElement, { clock = Date.now, later = setTimeout, tell = hear, body = document.body }: {clock?: () => number, later?: (go: () => void, ms: number) => unknown, tell?: typeof hear, body?: HTMLElement} = {}): {set: (key: keyof typeof ORDER, node: HTMLElement|null, o?: {asked?: boolean}) => void, at: () => string|null} {
  const on = new Map<string, {node: HTMLElement, said: string}>();
  const waiting = () => KEYS.filter((k) => on.has(k) && fits(k, body.dataset.riding === 'true', body.dataset.paused === 'true'));
  let at = null, since = -Infinity, picked = false, told = '', slipped = -Infinity;
  const next = actionNode('1 more', { does: 'open', type: 'button', class: 'notes-more', about: ' note' }, () => { const all = waiting(); show(all[(all.indexOf(at) + 1) % all.length], true); }, box.ownerDocument);
  next.hidden = true;
  box.append(next);
  guard(box, next, () => clock() - slipped < SLIP_MS);
  function show(key, his = false) {
    if (key !== at) { if (!his && at) slipped = clock(); [at, since, picked] = [key, clock(), his]; }
    const others = waiting().filter((k) => k !== at).length;
    for (const [k, { node }] of on) node.hidden = k !== at;
    count(box, next, others);
    told = heard(on.get(at)?.node, told, at, tell);
  }
  function settle() {
    show(first(waiting(), at, clock() - since >= READ_MS, picked));
    if (at && !picked && clock() - since < READ_MS) later(settle, READ_MS - (clock() - since)); // a better one may be waiting for its time
  }
  /** A note came, or says something new. @param was it was there before, with other words */
  function news(key, asked, was) {
    picked &&= KEYS.indexOf(key) >= KEYS.indexOf(at); // one that matters more than the one he turned to may take its place
    if (asked) { if (waiting().includes(key)) show(key); } // it has its five seconds too
    else if (was && key === at) slipped = clock(); // a button in it may have moved under his finger
  }
  if (globalThis.MutationObserver) new MutationObserver(() => { picked = false; settle(); }).observe(body, { attributes: true, attributeFilter: ['data-riding', 'data-paused'] });
  return {
    set(key, node, { asked = false }: { asked?: boolean } = {}) {
      placed(key);
      const was = on.get(key), said = words(node);
      if (was && was.node !== node) was.node.hidden = true;
      if (!node) { if (on.delete(key)) settle(); return; }
      on.set(key, { node, said });
      if (said !== was?.said) news(key, asked, Boolean(was));
      settle();
    },
    at: () => at,
  };
}
