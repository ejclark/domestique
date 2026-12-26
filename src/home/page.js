/**
 * The page "You" (devices.html, ADR 0067). It answers: am I signed in, is what I save copied, how do I leave? What becomes of
 * one ride is said where the ride is (finish.js, past-ui.js), never here.
 * Google's sign-in script loads here and nowhere else, and only while signed out.
 */
import { WHERE } from './where.js';
import { K, phone, records } from '../saved.js';
import { asker, markOf, onlyHere, signedIn, SignedOut } from './sync.js';
import { clockLabel, dayLabel } from '../format.js';
import { copyNow, doubt, homeLine, homeWay, HOME_KEYS } from './follow.js';
import { applyTheme } from '../theme.js';
import { setupUpdateNote } from '../update-note.js';

const GOOGLE = 'https://accounts.google.com/gsi/client';
/** Taps this soon after the question opens are the second half of the tap that opened it. */
export const TAP_MS = 700;

const NOT_IN = 'Not deleted: this phone was signed out before you tapped. Sign in again to delete your account.';

/** What to say after a round. @param {{did: string, sent?: number, got?: number}} r */
export function roundLine({ did, sent = 0, got = 0 }) {
  const n = (x, w) => `${x} ${w}`;
  if (did === 'all') return sent + got ? `Done: ${[sent && n(sent, 'copied online'), got && n(got, 'came from your other devices')].filter(Boolean).join(', ')}.` : 'Everything is copied.';
  if (did === 'stopped') return 'A ride or lift is still open. Save or finish it, and copying goes on.';
  if (did === 'part') return 'Not everything could be copied. What is on this device is safe here, and it looks again by itself.';
  if (did === 'signed-out') return 'This device was signed out. Sign in to go on copying; what is here stays here.';
  if (did === 'later') return 'Copying didn’t finish this time. What is on this device stays here, and it tries again by itself.';
  return '';
}

/** Why a sign-in didn't work, in words. */
export const refusal = (status) => ({ 403: 'That Google account isn’t on the invite list. Ask the person who sent you here.', 401: 'Google’s sign-in didn’t come through. Try once more.' }[status] ?? 'Couldn’t reach the sign-in just now. Try again in a minute.');

const GOES = '<p><b>Copied:</b> finished rides (time, power, heart rate, cadence, speed) and finished lifts, with your email so it knows you.</p>'
  + '<p><b>Stays here:</b> your coach and intervals.icu keys, what you say to the coach, and a ride or lift still open.</p>'
  + '<p><b>Who can see it:</b> you, on your devices. The person who runs Domestique and Cloudflare, which stores it, could technically read it too.</p>'
  + (WHERE.notes ? '<p><b>Ride feedback you send</b> goes on a public list on GitHub, without your name, and stays there.</p>' : '');

const LEFT = {
  deleted: ['Your account is deleted', 'Everything copied online is gone, and you’re signed out on all your devices. The backups behind it run out within 7 days. Signing in again makes a new account and copies what is on this phone.'],
  out: ['You’re signed out', 'New rides and lifts stay on this phone until you sign in again.'],
  elsewhere: ['You’re signed out', 'You signed out or deleted your account on another device, or the invite ended. New rides and lifts stay on this phone.'],
};

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** How many are named before the rest is a number. */
const NAMED = 5;
/** Which workouts are on this device alone, by day. @param {ReturnType<typeof onlyHere>} only @param {string} [timeZone] */
export function onlyHtml(only, timeZone) {
  if (!only.length) return '';
  const line = ({ kind, id, name, moving, why }) => `<li>${[kind === 'lift' ? esc(name ?? 'Lift') : 'Ride', `${dayLabel(id, timeZone, { weekday: true })}, ${clockLabel(id, timeZone)}`, moving && esc(moving)].filter(Boolean).join(' · ')}${why ? `<br><small>${why === 413 ? 'Too big to copy.' : 'It was turned down.'} Tried again once a day.</small>` : ''}</li>`;
  return `<div class="dv-what"><p><b>Only on this device</b></p><ul class="dv-only">${only.slice(0, NAMED).map(line).join('')}${only.length > NAMED ? `<li>and ${only.length - NAMED} more</li>` : ''}</ul></div>`;
}

/**
 * The page's words and buttons.
 * @param {{where: object, me: object|null, mark: object, counts: {ride: number, lift: number}, said: string, at: ''|'sure'|'deleted'|'out'|'elsewhere', round?: {did: string, at: number}|null, copied?: object|null, off?: boolean, only?: object[], was?: boolean, now?: number}} s
 *   at: the question before deleting, or how the sign-in just ended; round: this page's last news (follow.js); copied: how the round tapped for here ended, when it ended well; off: copying is switched off;
 *   only: what is on this device alone (onlyHere); was: someone was signed in here before, so some may be online
 */
export function pageHtml({ where, me, mark, counts, said, at, round = null, copied = null, off = false, only = [], was = false, now = Date.now() }) {
  const title = (t) => `<h1 tabindex="-1">${t}</h1>`;
  const say = (text = said) => `<p id="dv-said" class="dv-said" role="status">${text}</p>`;
  const has = `${counts.ride} ${counts.ride === 1 ? 'ride' : 'rides'} and ${counts.lift} ${counts.lift === 1 ? 'lift' : 'lifts'}`;
  if (!where.home) return `${title('Not open yet')}<p>Your rides and lifts are saved on this device only.</p>`;
  if (!me && LEFT[at]) {
    const [head, line] = LEFT[at];
    return `${title(head)}<p>${line}</p><p><b>Still on this phone:</b> ${has}.</p>${say()}<button data-do="again" type="button">Sign in again</button>`;
  }
  if (!me) {
    return `${title('Sign in to keep a copy online')}<p>${was || !(counts.ride + counts.lift) ? `This device has ${has}.` : `<b>${has} are only on this device.</b> Lose it, or clear the browser, and they are gone.`} Sign in and they are copied, now and after each one you save. Do the same on your other device to see them there.</p>
      <p>Signing in is by invite for now. Without one, every app still works on this device.</p>
      <div id="dv-google" class="dv-google"></div>${say()}<div class="dv-what">${GOES}</div>`;
  }
  if (at === 'sure') {
    return `${title('Delete your account?')}
      <div class="dv-what"><p><b>Deleted for good:</b> your account and your email, and every ride and lift copied online. You’re signed out on all your devices.</p>
      <p><b>Kept:</b> ${has} on this phone, and what is on your other devices.</p></div>
      <p>It can’t be undone. To clear one ride, <a href="ride.html#past">discard it in Past rides</a> instead.</p>${say()}
      <div class="dv-ends"><button class="dv-go" data-do="keep" type="button">Keep my account</button><button class="dv-bad" data-do="delete" type="button">Delete my account</button></div>`;
  }
  const { state } = homeWay(where, me, mark, round, now);
  const stuck = !off && state === 'waits';
  // "Everything is copied" is said only where it is true now: a round that ended well knows nothing of a save after it
  const why = round?.did === 'all' ? '' : roundLine(round ?? { did: 'part' });
  const line = off ? 'Copying is off. New rides and lifts stay on this phone only. What is online already stays there.' : stuck && !only.length && why ? why : homeLine(mark, now, only.length);
  return `${title('You’re signed in')}<p class="dv-now" data-state="${off ? 'waits' : state}">${line}</p>${copied && state === 'copied' && !only.length ? say(roundLine(copied)) : say()}
    ${stuck && only.length && round && why ? `<p>${why}</p>` : ''}${onlyHtml(only)}
    ${stuck && round?.did === 'later' ? '<button class="dv-go" data-do="copy" type="button">Try again</button>' : ''}
    <label class="dv-auto"><input type="checkbox" role="switch" data-do="auto"${off ? '' : ' checked'}><span><b>Copy online</b><small>Each ride and lift you save. One you discard is taken off.</small></span></label>
    <details class="dv-what"><summary>What is copied, and who can see it</summary>${GOES}</details>
    <h2>Leaving</h2>
    <div class="dv-ends"><button data-do="out" type="button">Sign out on this phone</button><button class="dv-bad" data-do="sure" type="button">Delete my account…</button></div>`;
}

/**
 * Swap Google's card for this device's own sign-in. Rides already here belong to whoever signed in first: someone else's
 * sign-in on the same device would mix the two, so it is turned down.
 * @returns {Promise<string>} '' when signed in, else what to say
 */
export async function takeCard(credential, { home, storage, get = globalThis.fetch.bind(globalThis) }) {
  let res;
  try {
    res = await get(`${home}/signin`, { method: 'POST', body: JSON.stringify({ credential }), credentials: 'omit', signal: AbortSignal.timeout(20_000) });
  } catch {
    return refusal(0);
  }
  if (!res.ok) return refusal(res.status);
  const { token, person, who } = await res.json();
  const was = storage.getItem(K.homeWas);
  if (was && was !== who) {
    await asker(home, token, get)('/signin', { method: 'DELETE' }).catch(() => {});
    return 'The rides and lifts on this device belong to another account. Sign in with that one.';
  }
  storage.setItem(K.homeWas, who);
  storage.setItem(K.homeSignIn, JSON.stringify({ token, person, who }));
  doubt(storage); // what was saved or thrown away while signed out, no note says
  return '';
}

/**
 * Sign out here, or delete the account. What is on the device stays.
 * @param {{home: string, storage: Storage, get?: typeof fetch, tried?: boolean}} o tried: a delete was asked before and its answer never came
 * @returns {Promise<string>} '' when done, else what to say
 */
export async function leave(how, { home, storage, get, tried = false }) {
  const me = signedIn(storage);
  if (!me) return how === 'delete' ? NOT_IN : '';
  const ask = asker(home, me.token, get);
  if (how === 'delete') {
    try {
      await ask('/me', { method: 'DELETE' });
    } catch (err) {
      if (!(err instanceof SignedOut)) return 'No answer, so it may not be deleted. Try again in a minute.';
      if (!tried) { // this phone's sign-in is gone: it can't delete anything
        storage.removeItem(K.homeSignIn);
        return NOT_IN;
      }
    }
    storage.removeItem(K.homeWas);
    storage.removeItem(K.homeMark);
  } else await ask('/signin', { method: 'DELETE' }).catch(() => {}); // signed out here either way
  storage.removeItem(K.homeSignIn);
  return '';
}

/** Google's button, drawn by Google's own script. */
async function googleButton(at, client, onCard) {
  if (!globalThis.google?.accounts?.id) {
    await new Promise((ok, no) => {
      const s = Object.assign(document.createElement('script'), { src: GOOGLE, async: true, onload: ok, onerror: () => no(new Error('no Google script')) });
      document.head.append(s);
    });
  }
  const { id } = globalThis.google.accounts;
  id.initialize({ client_id: client, callback: ({ credential }) => onCard(credential), auto_select: false });
  id.renderButton(at, { theme: 'outline', size: 'large', text: 'signin_with', width: 280 });
}

const root = globalThis.document?.getElementById?.('devices');
if (root) {
  applyTheme();
  const s = { where: WHERE, said: '', at: '', round: null, copied: null };
  let sureAt = 0;
  let turn = 0;
  let html = '';
  let tried = false;
  let saved = false; // something was saved or discarded here since the last round began
  const rowsOf = async (kind, unread) => {
    const all = await records(kind)?.readable().catch(() => ({ rows: [], unread: 1 }));
    if (all?.unread) unread();
    return (all?.rows ?? []).filter((r) => !r.discarded);
  };
  const draw = async ({ focus = false } = {}) => {
    const mine = turn += 1;
    let unsure; // rows this device can't read: nothing is known of them, so no tick
    const unread = () => { unsure = 1; };
    const here = { ride: await rowsOf('ride', unread), lift: await rowsOf('lift', unread) };
    const counts = { ride: here.ride.length, lift: here.lift.length };
    if (mine !== turn) return; // a later draw has newer news
    const me = signedIn(phone);
    const mark = { ...markOf(phone, me?.person), ...(unsure && { unsure }) };
    const next = pageHtml({ ...s, me, mark, counts, only: me ? onlyHere(here, mark) : [], was: Boolean(phone.getItem(K.homeWas)), off: Boolean(phone.getItem(K.homeOff)) });
    if (next === html) return;
    const [open, held] = [root.querySelector('details')?.open, root.contains(document.activeElement) ? document.activeElement.dataset.do : null];
    root.innerHTML = html = next;
    if (open && root.querySelector('details')) root.querySelector('details').open = true; // news by itself never closes what is being read
    if (held) root.querySelector(`[data-do="${held}"]`)?.focus({ preventScroll: true });
    if (s.at === 'sure') sureAt = Date.now(); // from when it can be seen
    if (focus) {
      scrollTo({ top: 0, behavior: 'instant' });
      root.querySelector('h1').focus({ preventScroll: true }); // another screen: a screen reader starts at its title
    }
    const at = document.getElementById('dv-google');
    if (at) googleButton(at, WHERE.google, async (card) => { s.said = await takeCard(card, { home: WHERE.home, storage: phone }); if (!s.said) return copy(); return draw(); }).catch(() => { document.getElementById('dv-said').textContent = 'Google’s sign-in didn’t load. Check the connection and open this page again.'; });
  };
  const copy = async () => {
    [s.at, s.round, s.copied, s.said] = ['', null, null, 'Copying…'];
    await draw();
    saved = false;
    const r = await copyNow();
    if (saved && r.did === 'all') return copy(); // saved after this round had looked at what is here, and only follow.js's own rounds look again by themselves
    s.round = { did: r.did, at: Date.now() };
    if (r.did === 'signed-out') s.at = 'elsewhere';
    [s.said, s.copied] = ['', r.did === 'all' ? r : null];
    return draw();
  };
  const go = async (how) => {
    s.said = await leave(how, { home: WHERE.home, storage: phone, tried });
    tried = how === 'delete' && Boolean(s.said);
    if (!s.said) s.at = how === 'delete' ? 'deleted' : 'out';
    else if (!signedIn(phone)) s.at = 'elsewhere';
  };
  root.addEventListener('click', async (e) => {
    const what = e.target.closest('[data-do]')?.dataset.do;
    if (!what || what === 'auto' || (s.at === 'sure' && !(Date.now() - sureAt >= TAP_MS))) return;
    [s.said, s.copied] = ['', null];
    if (what === 'copy') return void copy();
    if (what === 'sure') [s.at, sureAt] = ['sure', Infinity];
    if (what === 'keep' || what === 'again') [s.at, tried] = ['', false];
    if (what === 'out' || what === 'delete') {
      for (const b of root.querySelectorAll('button')) b.disabled = true;
      await go(what);
      html = ''; // drawn again whatever it says: the buttons are off
    }
    draw({ focus: true });
  });
  root.addEventListener('change', (e) => {
    if (e.target.dataset.do !== 'auto') return;
    [s.said, s.copied] = ['', null];
    if (!e.target.checked) {
      phone.setItem(K.homeOff, '1');
      return void draw();
    }
    phone.removeItem(K.homeOff);
    copy();
  });
  addEventListener('domestique:kept', (e) => { if (!e.detail?.came) saved = true; });
  addEventListener('domestique:round', ({ detail }) => {
    s.round = detail;
    if (detail.did === 'signed-out' && (!s.at || s.at === 'sure')) s.at = 'elsewhere'; // a question about an account this phone is no longer in
    if (s.at !== 'sure') draw(); // else the question stays as it was read
  });
  // signed in or out in another tab, or come back to by the Back button
  addEventListener('storage', (e) => {
    if (!HOME_KEYS.includes(e.key)) return;
    if (e.key === K.homeSignIn) s.at = signedIn(phone) ? '' : 'elsewhere';
    if (s.at !== 'sure') draw();
  });
  addEventListener('pageshow', (e) => { if (e.persisted) draw(); });
  draw();
  setupUpdateNote({ isHeld: () => s.at === 'sure' });
}
