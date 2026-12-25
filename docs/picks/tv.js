/**
 * What the big screen does, with no screen in it (docs/picks/README.md): what is up, what waits, and what gets written down
 * when he says something. screen.js draws it; test/local/tv.test.js runs it in Node.
 *
 * The one promise: nothing that arrives by itself ever takes the screen while something is on it. It waits in line. Only a
 * hand does that: a key, a click, or show().
 */

/** @typedef {{id: string, card: object, now?: boolean, before?: {guess?: object, critics?: object}}} Item */

/**
 * @param {{up?: string[], at?: number, line?: string[], held?: boolean}} [was] as state() gave it
 * up: what has been shown, oldest first; at: which of them is on now, -1 for none; line: what has come and not been seen
 */
export function makeDeck(was = {}) {
  let up = [...(was.up ?? [])];
  let at = Math.min(was.at ?? up.length - 1, up.length - 1);
  let line = [...(was.line ?? [])];
  let held = was.held === true;
  const put = (id) => {
    line = line.filter((x) => x !== id);
    if (up[at] === id) return id;
    up = [...up.slice(0, at + 1), ...up.slice(at + 1).filter((x) => x !== id), id].slice(-200);
    if (up.at(-2) === id) up.pop();
    at = up.length - 1;
    return id;
  };
  return {
    /** Something came by itself. now: whoever sent it wants it up; held beats that. @returns {boolean} whether it took the screen */
    arrive(id, now = false) {
      if (line.includes(id)) return false;
      if (!held && (now || at < 0)) return put(id), true;
      line.push(id);
      return false;
    },
    show: put,
    /** Forward through what was seen, then the next in line. @returns {string|null} what is on now, or null when there is no more */
    next() {
      if (at < up.length - 1) return up[at += 1];
      return line.length ? put(line[0]) : null;
    },
    back: () => (at > 0 ? up[at -= 1] : null),
    hold(on = true) { held = on === true; return held; },
    drop(id) { line = line.filter((x) => x !== id); },
    on: () => up[at] ?? null,
    /** What next() would bring, then the rest of the line. */
    coming: () => [...up.slice(at + 1), ...line],
    state: () => ({ up: [...up], at, line: [...line], held }),
    /** Back to how it was, when what was asked for could not be put up. */
    restore(s) { up = [...s.up]; at = s.at; line = [...s.line]; held = s.held; },
  };
}

const KINDS = ['html', 'pair', 'both', 'picture', 'open', 'map'];
/** An address, of any kind, that isn't a file of this server's own: the screen shows only what it is handed. */
const outside = (p) => /^\s*([a-z][a-z\d+.-]*:|\/\/|\\)/i.test(p);
const isPage = (p) => /^\s*</.test(p);

/** What is wrong with a card handed to the screen, or nothing. @returns {string|null} */
export function wrongCard(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return 'hand me a card: { ask, html }';
  const kinds = KINDS.filter((k) => k in c);
  if (kinds.length > 1) return `one thing a card: this has ${kinds.join(' and ')}`;
  if (c.map === true) return null;
  if (typeof c.ask !== 'string' || !c.ask.trim()) return 'a card needs a question, as ask';
  if (c.html !== undefined && (typeof c.html !== 'string' || !isPage(c.html))) return 'html is the page itself, starting with <, not where to find it';
  if (c.pair && !(Array.isArray(c.pair) && c.pair.length >= 2 && c.pair.length <= 9)) return 'a pair is two things, or up to nine';
  if (c.open !== undefined && !/^\/(?![/\\])/.test(c.open)) return 'open takes a page of the app, starting with /';
  if (c.seconds !== undefined && !(c.seconds > 0 && (c.picture || c.html))) return 'seconds go with one picture';
  const bad = [c.pair, c.both, c.picture].flat().filter((p) => p !== undefined).find((p) => typeof p !== 'string' || !p.trim() || outside(p));
  return bad === undefined ? null : `not from another address: ${String(bad).slice(0, 60)}`;
}

/** The pictures a card names, leaving out pages written into the card itself. @returns {string[]} */
export const named = (c) => [c.pair, c.both, c.picture].flat().filter((p) => p && !isPage(p));

/** What is left of a saved deck when some of what it names is gone. */
export function without(was, here) {
  const up = (was.up ?? []).filter(here);
  const on = was.up?.[was.at];
  return { ...was, up, at: on !== undefined && here(on) ? up.lastIndexOf(on) : up.length - 1, line: (was.line ?? []).filter(here) };
}

/** Few words for the strip. */
export const title = (card) => {
  const t = card?.map ? 'The map' : (card?.name ?? card?.ask ?? '').trim();
  return t.length > 34 ? `${t.slice(0, 33).replace(/\s+\S*$/, '')}…` : t;
};

/** What was on at a moment, from the list of what went up when. @param {{id: string, from: string}[]} shows oldest first */
export const onAt = (shows, at) => shows.findLast((s) => Date.parse(s.from) <= Date.parse(at)) ?? null;

/**
 * One reaction, as it is kept. His words go in exactly as handed over; what isn't known is null, never filled in.
 * @param {{id: string, at: string, words: string|null, tapped?: string, show: object, before?: object}} o
 *   show: the entry of what was on; before: what we and the critics said, each only if it was there before he saw it
 */
export function reaction({ id, at, words, tapped = null, show, before = {} }) {
  if (typeof words !== 'string' && !tapped) throw new Error('his words, exactly, as text');
  if (!show) throw new Error('nothing was on the screen then');
  const first = Date.parse(show.first ?? show.from);
  const fair = (x) => (x && Date.parse(x.at) <= first ? x : null);
  return {
    type: 'reaction', id, at, words: words ?? null, tapped,
    on: { id: show.name ?? show.id, version: show.version, ask: show.ask, since: show.from, seconds: Math.max(0, Math.round((Date.parse(at) - Date.parse(show.from)) / 1000)), ...(show.mock && { mock: show.mock }) },
    guess: fair(before.guess), critics: fair(before.critics),
  };
}
