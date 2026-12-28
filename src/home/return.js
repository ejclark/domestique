/**
 * Signing in ends where it began (the owner, Dec 26: it left him on the account page, hunting for a small link back to Lifting). The way to sign in
 * carries the address it is on (follow.js), and the page You goes back there once someone is in (page.js). Only to a page of ours that has that way.
 */
const PAGES = ['index.html', 'ride.html', 'strength.html'];

/**
 * An address as it is carried and gone back to: the page, what it was asked for and the part of it, never another site.
 * @param {string} [address] @param {string} [base] the folder the app is in, or any page of it @returns {string} '' when it is none of ours
 */
export function ours(address, base = globalThis.location?.href) {
  if (!address || !base) return '';
  let at;
  try { at = new URL(address, base); } catch { return ''; }
  const folder = new URL('./', base);
  const file = at.pathname.slice(folder.pathname.length) || 'index.html';
  return at.origin === folder.origin && at.pathname.startsWith(folder.pathname) && PAGES.includes(file) ? `${file}${at.search}${at.hash}` : '';
}

/** The way to the page You. @param {string} [from] the whole address of the page it is on */
export function wayTo(from) {
  const at = ours(from, from);
  return at ? `devices.html?from=${encodeURIComponent(at)}` : 'devices.html';
}

/** Where the page You was opened from. @param {string} [href] @returns {string} '' when it doesn't say */
export function cameFrom(href = globalThis.location?.href) {
  return href ? ours(new URL(href).searchParams.get('from') ?? '', href) : '';
}

/**
 * Back to it: by the browser's own Back when that is the page before this one, so a workout's end is still on it and Back leads on from there; else in this page's place.
 * @param {string} to as cameFrom gives it @param {{location: Location, history: History, navigation?: object}} [win]
 */
export function goBack(to, win = globalThis) {
  const nav = win.navigation;
  const before = nav?.entries?.()[(nav.currentEntry?.index ?? 0) - 1];
  if (before?.url && ours(before.url, win.location.href) === to) win.history.back();
  else win.location.replace(new URL(to, win.location.href).href);
}
