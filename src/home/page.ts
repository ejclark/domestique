/**
 * The page "You" (devices.html, ADR 0067). It answers: am I signed in, is what I save copied, how do I leave? What becomes of
 * one ride is said where the ride is (finish.ts, past-ui.ts), never here.
 * Google's sign-in script loads here and nowhere else, and only while signed out.
 */
import { WHERE } from './where.ts';
import { onOff, tick } from '../kit/switch/switch.ts';
import { phone, records } from '../saved.ts';
import { K } from '../saved-keys.ts';
import { asker, markOf, onlyHere, signedIn, SignedOut } from './sync.ts';
import { clockLabel, dayLabel } from '../format.ts';
import { alone, copyNow, hasSets, homeLine, homeWay, HOME_KEYS } from './follow.ts';
import { cardEmail, takeCard } from './signin.ts';
import { handOver, signInByWindow } from './laptop.ts';
import { leaveOut, putBack } from '../strength/leave-out.ts';
import { choose, putBack as putSetBack, setsPage } from './sets.ts';
import { setsHtml } from './sets-words.ts';
import { applyTheme } from '../theme.ts';
import { setupUpdateNote } from '../update-note.ts';
import { cameFrom, goBack } from './return.ts';
import { action } from '../kit/press/button.ts';
import { redraw } from '../kit/open/open.ts';
import { saidLine, say as tell, drawn } from '../kit/say/said.ts';

const GOOGLE = 'https://accounts.google.com/gsi/client';
/** Taps this soon after the question opens are the second half of the tap that opened it. */
export const TAP_MS = 700;

const NOT_IN = 'Not deleted: this phone was signed out before you tapped. Sign in again to delete your account.';

/** What to say after a round. */
export function roundLine({ did, sent = 0, got = 0, sets }: {did: string, sent?: number, got?: number; sets?: any }) {
  const n = (x, w) => `${x} ${w}`;
  if (did === 'all') return sent + got + (sets?.took.length ?? 0) ? `Done: ${[sent && n(sent, 'copied online'), got && n(got, 'came from your other devices'), sets?.took.length && 'your numbers and lifting setup are here'].filter(Boolean).join(', ')}.` : 'Everything is copied.';
  if (did === 'stopped') return 'A ride or lift is still open. Save or finish it, and copying goes on.';
  if (did === 'part') return 'Not everything could be copied. What is on this device is safe here, and it looks again by itself.';
  if (did === 'signed-out') return 'This device was signed out. Sign in to go on copying; what is here stays here.';
  if (did === 'later') return 'Copying didn’t finish this time. What is on this device stays here, and it tries again by itself.';
  return '';
}


const WHO = '<p><b>Who can see it:</b> you, on your devices. The person who runs Domestique and Cloudflare, which stores it, could technically read it too.</p>';
/** Said on a ride or in a workout (words-out.ts). */
const NOTES = '<p><b>What you say to the coach</b> is kept with that ride or workout in your account, and your words are never public. After a workout its report goes there too: your sets, what the app called out, how well the microphone heard you, and on what kind of device. What sounds like it’s about your body, what hurts, and what Claude answered stay on your device. Whoever builds the app reads what is sent, and a program at Cloudflare sorts your remarks. If something is wrong with the app, its public list of fixes gets that and when, picked from the app’s own words; that stays. What is sent stays there if you discard the ride, and goes when you delete your account. You can switch this off in Settings.</p>';
const HERE = 'words that sound like they are about your body or health (some may slip through)';
/** On the laptop's own page, which copies lifts alone. Eric, Dec 29: "synced" beside another workout than his phone had. Said in the open, not in the fold. */
const NOT_YET = '<p><b>Not copied yet:</b> your lifting plan, weights, equipment and settings. Each device still has its own.</p>';
const GOES = '<p><b>Copied:</b> finished rides (time, power, heart rate, cadence, speed) and finished lifts, with your email so it knows you.</p>'
  + '<p><b>Copied too:</b> your lifting plan, days, weights and equipment, and your FTP, heart rate limits and body weight.</p>'
  + '<p><b>Passed on while it lasts:</b> a workout you have open, so your other screens can show it. It is taken off when it ends. What hurts, how you feel and what you said are not in it.</p>'
  + NOTES
  + `<p><b>Stays here:</b> your coach and intervals.icu keys, ${HERE}, a ride still open, and how your ride screens, sensors and dinner picks are set.</p>`
  + WHO;

const LAPTOP_GOES = `<p><b>Copied:</b> finished lifts, with your email so it knows you.</p>${NOTES}<p><b>Stays here:</b> ${HERE}, a lift still open, and the files of your lifts on this laptop.</p>${WHO}`;

const LEFT = {
  deleted: ['Your account is deleted', 'Everything copied online is gone, your numbers too, and you’re signed out on all your devices. The backups behind it run out within 7 days. Whoever signs in here next gets a new copy of what is on this phone: rides, lifts and these numbers.'],
  out: ['You’re signed out', 'New rides, lifts and numbers stay on this phone until you sign in again.'],
  elsewhere: ['You’re signed out', 'You signed out or deleted your account on another device, or the invite ended. New rides and lifts stay on this phone.'],
};

/** Signed in or not, before anything else on the page: a shape, a title and a sentence, so nobody has to work it out from Google's button. */
const MARKS = { in: '<path d="M5 12.5l4.500 4.500L19 7.500"/>', out: '<path d="M6 6l12 12M18 6L6 18"/>' };
const standing = (how, head, line) => `<div class="dv-stand" data-in="${how}"><svg viewBox="0 0 24 24" aria-hidden="true">${MARKS[how]}</svg><div><h1 tabindex="-1">${head}</h1>${line}</div></div>`;

/** You, where Google knows the address. */
const PUBLIC_PAGE = 'https://ejclark.github.io/domestique/devices.html';
/** Whatever becomes of a sign-in on the laptop. */
const SAFE = 'Your workouts are safe on this laptop.';

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** How many are named before the rest is a number. */
const NAMED = 5;
/** Which workouts are on this device alone, by day. */
export function onlyHtml(only: ReturnType<typeof onlyHere>, timeZone?: string) {
  if (!only.length) return '';
  const line = ({ kind, id, name, moving, why }) => `<li>${[kind === 'lift' ? esc(name ?? 'Lift') : 'Ride', `${dayLabel(id, timeZone, { weekday: true })}, ${clockLabel(id, timeZone)}`, moving && esc(moving)].filter(Boolean).join(' · ')}${why ? `<br><small>${why === 413 ? 'Too big to copy.' : 'It was turned down.'} Tried again once a day.</small>` : ''}</li>`;
  return `<div class="dv-what"><p><b>Only on this device</b></p><ul class="dv-only">${only.slice(0, NAMED).map(line).join('')}${only.length > NAMED ? `<li>and ${only.length - NAMED} more</li>` : ''}</ul></div>`;
}

/** On the laptop, before its first copy: the lifts it has, each to go or to leave out. @param lifts their rows, left out ones too */
function liftsHtml(lifts: Loose[], timeZone?: string) {
  if (!lifts.length) return '';
  const line = (r) => tick(['', `<span><b>${esc(r.name ?? 'Lift')}</b><small>${[`${dayLabel(r.id, timeZone, { weekday: true })}, ${clockLabel(r.id, timeZone)}`, r.setsDone && `${Number(r.setsDone)}${r.setsPlanned ? ` of ${Number(r.setsPlanned)}` : ''} sets`].filter(Boolean).join(' · ')}</small></span>`], { on: !r.discarded, 'data-lift': Number(r.id), row: { class: 'dv-auto' } });
  return `<h2>Already on this laptop</h2><p>Untick a workout that was only a try. It isn’t copied, and stops setting your weights here.</p>${[...lifts].sort((a, b) => b.id - a.id).map(line).join('')}`;
}

/** The page on the owner's laptop (ADR 0104): lifts only, one sign-in through a window of the public site, and no way to delete the account. */
function laptopHtml({ me, mark, said, at, round, copied, off, only, was, now, where, lifts, counts }) {
  const say = (text) => saidLine(text, { id: 'dv-said', class: 'dv-said' });
  if (!me) {
    return `<h1 tabindex="-1">${was ? 'Lifting is signed out here' : 'See your lifts on your phone'}</h1><p>${was ? 'New lifts stay on this laptop until you sign in again.' : 'Sign in once, with the account your phone uses. Then every lift you finish here shows there, and lifts from your phone show here.'}</p>
      ${action('Sign in with Google', { does: 'run', class: 'dv-go', 'data-do': 'window', type: 'button' })}${say(said)}${was ? '' : liftsHtml(lifts)}<details class="dv-what"><summary>What is copied, and who can see it</summary>${LAPTOP_GOES}</details>`;
  }
  const to = me.email ? `<b>${esc(me.email)}</b>` : 'the account you picked';
  if (at === 'other') {
    return `<h1 tabindex="-1">Use another account?</h1><p>Lifts go to ${to} now. If your phone uses another one:</p>
      <div class="dv-what"><p><b>Lifts you did here</b> stay on this laptop, and are taken out of that account again.</p><p><b>Lifts that came from that account</b> leave this laptop. They stay in the account.</p></div><p>Then sign in with the account your phone uses.</p>${say(said)}
      <div class="dv-ends">${action('Use another account', { does: 'run', class: 'dv-go', 'data-do': 'another', type: 'button' })}${action('Keep this one', { does: 'open', 'data-do': 'keep', type: 'button' })}</div>`;
  }
  const { state } = homeWay(where, me, mark, round, now);
  const why = !off && state === 'waits' && round && round.did !== 'all' ? roundLine(round) : '';
  const line = off ? 'Copying is off. New lifts stay on this laptop only.' : homeLine(mark, now, only.length, 'Finished lifts');
  return `<h1 tabindex="-1">Your lifts reach your phone</h1><p class="dv-now" data-state="${off ? 'waits' : state}">${line}</p><p>Your lifts go to ${to}.</p>${NOT_YET}${say(copied && state === 'copied' && !only.length ? roundLine(copied) : said)}
    ${why ? `<p>${why}</p>` : ''}${onlyHtml(only)}
    ${why && round.did === 'later' ? action('Try again', { does: 'run', class: 'dv-go', 'data-do': 'copy', type: 'button' }) : `<a class="dv-go" href="strength.html">Back to Lifting</a><p>After a workout, keep the page and Terminal open until the start screen says “Past workouts synced”, a few seconds.${counts.lift ? '' : ' There are no lifts here yet.'}</p>`}
    <details class="dv-what"><summary>What is copied, and who can see it</summary>${LAPTOP_GOES}</details>
    <div class="dv-ends">${action('Use another account…', { does: 'open', 'data-do': 'other', type: 'button' })}${action('Sign out on this laptop', { does: 'run', 'data-do': 'out', type: 'button' })}</div>`;
}

/** The way in where Google knows the address. @param said the page's own line */
const byGoogle = (said: string) => `<h2>Sign in to copy them online</h2>
      <p>Then they are copied right away, and so is each one you save. Do the same on your other device to see them there. Signing in is by invite for now; without one, every app still works on this device.</p>
      <div id="dv-google" class="dv-google"></div>${said}<div class="dv-what">${GOES}</div>`;
/** And on a copy on somebody's own machine (where.ts), where Google would say no after the press. */
const elsewhere = (said: string) => `<h2>You can’t sign in on this copy</h2><p>It runs on your own machine, and Google signs nobody in at this address. Every app still works, and what you do here stays in this browser. <a href="${PUBLIC_PAGE}">Sign in on the public site</a></p>${said}`;
const wayIn = (where: { home?: string|null, copy?: boolean }, said: string) => (where.copy ? elsewhere(said) : byGoogle(said));

/**
 * The page's words and buttons.
 * @param s
 *   at: the question before deleting, or how the sign-in just ended; round: this page's last news (follow.ts); copied: how the round tapped for here ended, when it ended well; off: copying is switched off;
 *   only: what is on this device alone (onlyHere); was: someone was signed in here before, so some may be online; lifts: the lifts' rows, for the laptop's list; sets: setsPage()
 */
export function pageHtml({ where, me, mark, counts, said, at, round = null, copied = null, off = false, only = [], was = false, lifts = [], sets = null, now = Date.now() }: {where: Loose & {home: string}, me?: Loose|null, mark?: Loose, counts: {ride: number, lift: number}, said?: string, at?: ''|'sure'|'deleted'|'out'|'elsewhere'|'other', round?: {did: string, at?: number}|null, copied?: Parameters<typeof roundLine>[0]|null, off?: boolean, only?: ReturnType<typeof onlyHere>, was?: boolean, now?: number; lifts?: any; sets?: any; sure?: boolean }) {
  const title = (t) => `<h1 tabindex="-1">${t}</h1>`;
  const say = (text = said) => saidLine(text, { id: 'dv-said', class: 'dv-said' });
  const has = `${counts.ride} ${counts.ride === 1 ? 'ride' : 'rides'} and ${counts.lift} ${counts.lift === 1 ? 'lift' : 'lifts'}`;
  if (where.startAgain) return `${title('Start Lifting again to sign in')}<p>In Terminal, press Control and C, then start it again. Sign in is on the first screen.</p><p>${SAFE}</p>`;
  if (!where.home) return `${title('Not open yet')}<p>Your rides and lifts are saved on this device only.</p>`;
  if (where.door) return laptopHtml({ me, mark, said, at, round, copied, off, only, was, now, where, lifts, counts });
  if (!me && LEFT[at]) {
    const [head, line] = LEFT[at];
    return `${standing('out', head, `<p>${line}</p>`)}<p><b>Still on this phone:</b> ${has}.</p>${say()}${action('Sign in again', { does: 'open', 'data-do': 'again', type: 'button' })}`;
  }
  if (!me) {
    const some = counts.ride + counts.lift;
    return `${standing('out', 'You’re not signed in', `<p><b>Nothing is being copied.</b> ${!some ? `This device has ${has}.` : was ? `This device has ${has}, and new ones stay only here.` : `${has} ${some === 1 ? 'is' : 'are'} only on this device: lose it, or clear the browser, and they are gone.`}</p>`)}
      ${wayIn(where, say())}`;
  }
  if (at === 'sure') {
    return `${title('Delete your account?')}
      <div class="dv-what"><p><b>Deleted for good:</b> your account and your email, every ride and lift copied online, your numbers, equipment and lifting plan, and what you said to the coach there, workout reports too. You’re signed out on all your devices.</p>
      <p><b>Kept:</b> ${has} on this phone, and what is on your other devices.</p></div>
      <p>It can’t be undone. To clear one ride, <a href="ride.html#past">discard it in Past rides</a> instead.</p>${say()}
      <div class="dv-ends">${action('Keep my account', { does: 'open', class: 'dv-go', 'data-do': 'keep', type: 'button' })}${action('Delete my account', { does: 'delete', class: 'dv-bad', 'data-do': 'delete', type: 'button' })}</div>`;
  }
  const { state } = homeWay(where, me, mark, round, now);
  const stuck = !off && state === 'waits';
  // "Everything is copied" is said only where it is true now: a round that ended well knows nothing of a save after it
  const why = round?.did === 'all' ? '' : roundLine(round ?? { did: 'part' });
  const line = off ? 'Copying is off. New rides and lifts stay on this phone only. What is online already stays there.' : stuck && !only.length && why ? why : homeLine(mark, now, only.length);
  return `${standing('in', 'You’re signed in', `<p class="dv-now" data-state="${off ? 'waits' : state}">${line}</p>`)}${copied && state === 'copied' && !only.length ? say(roundLine(copied)) : say()}
    ${stuck && only.length && round && why ? `<p>${why}</p>` : ''}${onlyHtml(only)}${sets ? setsHtml(sets) : ''}
    ${stuck && round?.did === 'later' ? action('Try again', { does: 'run', class: 'dv-go', 'data-do': 'copy', type: 'button' }) : ''}
    ${onOff(['', '<span><b>Copy online</b><small>Each ride and lift you save, your numbers and your lifting plan. A ride or lift you discard is taken off; what you said on it stays.</small></span>'], { on: !off, 'data-do': 'auto', row: { class: 'dv-auto' } })}
    <details class="dv-what"><summary>What is copied, and who can see it</summary>${GOES}</details>
    <h2>Leaving</h2>
    <div class="dv-ends">${action('Sign out on this device', { does: 'run', 'data-do': 'out', type: 'button' })}${action('Delete my account…', { does: 'open', class: 'dv-bad', 'data-do': 'sure', type: 'button' })}</div>`;
}

/**
 * Sign out here, or delete the account. What is on the device stays.
 * @param {{home: string, storage: Storage, get?: typeof fetch, tried?: boolean}} o tried: a delete was asked before and its answer never came
 * @returns '' when done, else what to say
 */
export async function leave(how: string, { home, storage, get, tried = false }: {home: string, storage: Shelf, get?: typeof fetch, tried?: boolean}): Promise<string> {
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
    for (const k of [K.homeWas, K.homeMark, K.homeSets]) storage.removeItem(k);
  } else await ask('/signin', { method: 'DELETE' }).catch(() => {}); // signed out here either way
  storage.removeItem(K.homeSignIn);
  return '';
}

/**
 * Google's button, drawn by Google's own script. Wide and large, it carries the name and address of an account that was here before, also when nobody
 * is signed in: that read as signed in (the owner, Dec 26). Google leaves them out below 200 px (its guide "Sign in with Google button UX", read Oct 28, 2026).
 */
const PLAIN_PX = 190;
async function googleButton(at, client, onCard) {
  if (!globalThis.google?.accounts?.id) {
    await new Promise((ok, no) => {
      const s = Object.assign(document.createElement('script'), { src: GOOGLE, async: true, onload: ok, onerror: () => no(new Error('no Google script')) });
      document.head.append(s);
    });
  }
  const { id } = globalThis.google.accounts;
  id.initialize({ client_id: client, callback: ({ credential }) => onCard(credential), auto_select: false });
  id.renderButton(at, { theme: 'outline', size: 'large', text: 'signin_with', width: PLAIN_PX });
}

/** The small window that signs in Lifting on the owner's laptop, and nothing else: it keeps nothing here (laptop.ts). */
function door(root) {
  const { opener } = globalThis;
  document.querySelector('.home-line').remove(); // a window for one thing
  root.innerHTML = opener
    ? '<h1>Sign in Lifting on your laptop</h1><p>For the Domestique you started on this computer. If you didn’t just press Sign in there, close this window.</p><div id="dv-google" class="dv-google"></div><div id="dv-sure" hidden><h2 tabindex="-1">Lifts will go to <span id="dv-who"></span></h2><p>Is that the account on your phone?</p><div class="dv-ends">' + action('Yes, that’s the one', { does: 'run', class: 'dv-go', 'data-do': 'yes', type: 'button' }) + action('Pick another account', { does: 'open', 'data-do': 'pick', type: 'button' }) + '</div></div><p id="dv-said" class="dv-said" data-said></p>'
    : '<h1>Start from your laptop</h1><p>This page signs in Lifting on your own laptop. Press Sign in there, and it opens by itself.</p>';
  if (!opener) return;
  const [said, button, sure] = ['dv-said', 'dv-google', 'dv-sure'].map((id) => document.getElementById(id));
  let card = '';
  /** Which account it is, before anything is asked of the home: a wrong one is left with one tap. */
  const show = (picked) => {
    card = picked;
    tell(said, '');
    [button.hidden, sure.hidden] = [Boolean(card), !card];
    document.getElementById('dv-who').textContent = cardEmail(card) || 'the account you picked';
    if (card) sure.querySelector('h2').focus();
  };
  sure.addEventListener('click', async (e) => {
    const what = e.target.closest('[data-do]')?.dataset.do;
    if (what === 'pick') return show('');
    if (what !== 'yes') return;
    const picked = card;
    show('');
    button.hidden = true;
    tell(said, 'Signing in…');
    const no = await handOver(picked, { home: WHERE.home, laptop: WHERE.laptop, opener });
    tell(said, no || 'Signed in. You can close this window.');
    button.hidden = !no; // turned down: another can be picked right here
    if (!no) globalThis.close();
  });
  googleButton(button, WHERE.google, show).catch(() => { tell(said, 'Google’s sign-in didn’t load. Close this window and press Sign in again.'); });
}

const root = globalThis.document?.getElementById?.('devices');
if (root && WHERE.home && WHERE.laptop && location.hash === '#laptop') {
  applyTheme();
  door(root);
} else if (root) {
  applyTheme();
  const from = cameFrom() || (WHERE.door ? 'strength.html' : ''); // the laptop has one app to go back to
  const s: {where: typeof WHERE, said: string, at: Parameters<typeof pageHtml>[0]['at'], round: {did: string, at?: number}|null, copied: {did: string, sent?: number, got?: number, sets?: Loose}|null} = { where: WHERE, said: '', at: '', round: null, copied: null };
  let sureAt = 0;
  const setAt: Loose = {}; // when each was last answered
  let turn = 0;
  let html = '';
  let tried = false;
  let saved = false; // something was saved or discarded here since the last round began
  /** The browser's store can keep a page waiting, right after its data was cleared for one: longer than this it isn't waited for. */
  const SLOW_MS = 2500;
  const rowsOf = async (kind, unread) => {
    const asked = records(kind)?.readable().catch(() => ({ rows: [], unread: 1 }));
    const all = await Promise.race([asked, new Promise<'slow'>((ok) => { setTimeout(ok, SLOW_MS, 'slow'); })]);
    if (all === 'slow') asked.then(() => draw()); // the page and its way to sign in are there without them
    if (all === 'slow') { unread(); return []; }
    if (all?.unread) unread();
    return all?.rows ?? [];
  };
  const kept = (rows) => rows.filter((r) => !r.discarded);
  const draw = async ({ focus = false }: { focus?: boolean } = {}) => {
    const mine = turn += 1;
    let unsure; // rows this device can't read: nothing is known of them, so no tick
    const unread = () => { unsure = 1; };
    const [lifts, rides] = await Promise.all([rowsOf('lift', unread), WHERE.door ? [] : rowsOf('ride', unread)]);
    const here = { ride: kept(rides), lift: kept(lifts) };
    const counts = { ride: here.ride.length, lift: here.lift.length };
    if (mine !== turn) return; // a later draw has newer news
    const me = signedIn(phone);
    const mark = { ...markOf(phone, me?.person), ...(unsure && { unsure }) };
    const next = pageHtml({ ...s, me, mark, counts, only: me ? onlyHere(here, mark) : [], was: Boolean(phone.getItem(K.homeWas)), off: Boolean(phone.getItem(K.homeOff)), lifts, sets: me && hasSets() ? setsPage(phone, me.person) : null });
    if (next === html) return;
    redraw(root, html = next); // news by itself never closes what is being read
    if (['sure', 'other'].includes(s.at)) sureAt = Date.now(); // from when it can be seen
    if (focus) {
      scrollTo({ top: 0, behavior: 'instant' });
      root.querySelector('h1').focus({ preventScroll: true }); // another screen: a screen reader starts at its title
    }
    drawn(root);
    const at = document.getElementById('dv-google');
    if (at) googleButton(at, WHERE.google, async (card) => { s.said = await takeCard(card, { home: WHERE.home, storage: phone }); if (!s.said) return signedNow(); return draw(); }).catch(() => { tell(document.getElementById('dv-said'), 'Google’s sign-in didn’t load. Check the connection and open this page again.'); });
  };
  const copy = async () => {
    [s.at, s.round, s.copied, s.said] = ['', null, null, 'Copying…'];
    await draw();
    saved = false;
    const r = await copyNow();
    if (saved && r.did === 'all') return copy(); // saved after this round had looked at what is here, and only follow.ts's own rounds look again by themselves
    s.round = { did: r.did, at: Date.now() };
    if (r.did === 'signed-out') s.at = 'elsewhere';
    [s.said, s.copied] = ['', r.did === 'all' ? r : null];
    return draw();
  };
  /** Just signed in: back to where it began, which copies and says so by itself (follow.ts). Opened by itself, this page does both. */
  const signedNow = () => (from ? goBack(from) : copy());
  const go = async (how) => {
    s.said = await leave(how, { home: WHERE.home, storage: phone, tried });
    tried = how === 'delete' && Boolean(s.said);
    if (!s.said) s.at = how === 'delete' ? 'deleted' : 'out';
    else if (!signedIn(phone)) s.at = 'elsewhere';
  };
  root.addEventListener('click', async (e) => {
    const what = e.target.closest('[data-do]')?.dataset.do;
    if (!what || what === 'auto' || (['sure', 'other'].includes(s.at) && !(Date.now() - sureAt >= TAP_MS))) return;
    [s.said, s.copied] = ['', null];
    if (what === 'copy') return void copy();
    if (what === 'window') {
      const by = signInByWindow({ where: WHERE, storage: phone }); // in the tap itself, or the browser blocks it
      s.said = `Finish signing in, in the small window. ${SAFE}`; // Google says no in its own window, and this page never hears of it
      draw();
      const said = await by;
      if (said === '') return void signedNow();
      s.said = `${said ?? 'Not signed in: the small window closed first.'} ${SAFE}`;
      return void draw();
    }
    const { set, key } = e.target.closest('[data-do]').dataset;
    if (set) { // which of two values is right, or the other after all: here at once, online with the round it starts
      const { person } = signedIn(phone) ?? {};
      if (setAt[set] && Date.now() - setAt[set] < TAP_MS) return; // the second half of a double tap, on the button that came in its place
      setAt[set] = Date.now();
      try {
        const did = what === 'set-back' ? putSetBack(phone, person, set, { key }) : choose(phone, person, set, what === 'set-here' ? 'here' : 'online', { key });
        if (!did) s.said = 'That changed just now, so nothing was picked. Look again.';
      } catch { s.said = 'That couldn’t be saved. Try once more.'; }
      dispatchEvent(new CustomEvent('domestique:set'));
      return void draw();
    }
    if (what === 'sure') [s.at, sureAt] = ['sure', Infinity];
    if (what === 'other') [s.at, sureAt] = ['other', Infinity];
    if (what === 'another') {
      for (const b of root.querySelectorAll('button')) b.disabled = true;
      const { useAnother } = await import('./another.ts');
      const r = await alone(() => useAnother({ ask: asker(WHERE.home, signedIn(phone)?.token), storage: phone, rows: records('lift') }));
      html = '';
      s.said = r.said || (r.lifts ? `${r.lifts} ${r.lifts === 1 ? 'lift is' : 'lifts are'} here, and no longer in that account. Now sign in with the one your phone uses.` : 'Now sign in with the account your phone uses.');
      if (!signedIn(phone)) [s.at, s.round] = ['', null];
    }
    if (what === 'keep' || what === 'again') [s.at, tried] = ['', false];
    if (what === 'out' || what === 'delete') {
      for (const b of root.querySelectorAll('button')) b.disabled = true;
      await go(what);
      html = ''; // drawn again whatever it says: the buttons are off
    }
    draw({ focus: true });
  });
  let ticks = Promise.resolve();
  root.addEventListener('change', (e) => {
    const { lift } = e.target.dataset;
    if (lift) { // one after the other, each on what the last one left; then drawn as it is now, whatever happened
      const act = e.target.checked ? putBack : leaveOut;
      ticks = ticks.then(() => act(phone, records('lift'), Number(lift))).catch(() => { s.said = 'That couldn’t be saved. Try once more.'; }).then(() => { html = ''; return draw(); });
      return;
    }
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
