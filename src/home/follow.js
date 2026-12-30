/**
 * On every page with rides or lifts (ADR 0067): once signed in, copies what is finished, a few seconds after the page opens and
 * after each save, and again when the page is looked at after a while. Signed out, or with no home yet, it does nothing at all:
 * the code that copies isn't even loaded. Also draws the
 * way to sign in, which becomes the way to your account, wherever the page has a `data-home` place.
 */
import { WHERE } from './where.js';
import { K, phone, records } from '../saved.js';
import { asker, markOf, signedIn, sync, writeMark } from './sync.js';
import { RideLog } from '../ride-log.js';
import { wayTo } from './return.js';

/** Long enough for the page to have drawn and said what is under way, or for a save's own work to end. */
const SOON = 4000;
/** The lifting page asks at once as it opens: whose plan it shows waits for it (strength/whose-plan.js). */
const AT_ONCE = 150;
/** Looked at again: ask for news when the last answer is older than this. */
const STALE = 10 * 60_000;

/** Is a ride or lift under way: on this page, or left open on the phone? */
export function busyNow(doc, storage) {
  const lifting = doc.documentElement?.dataset.ready === 'strength' && doc.getElementById('live')?.hidden === false;
  return doc.body?.dataset.riding === 'true' || lifting || Boolean(storage.getItem(K.liftOpen)) || Boolean(RideLog.waiting(storage));
}

const ago = (at, now) => {
  const min = Math.floor((now - at) / 60_000);
  return min < 1 ? 'just now' : min < 60 ? `${min} min ago` : min < 48 * 60 ? `${Math.floor(min / 60)} h ago` : `${Math.floor(min / 1440)} days ago`;
};

/** Where this device stands, once signed in, as a sentence (devices.html). @param {{at: number|null}} mark @param {number} [only] workouts on this device alone @param {string} [what] where not everything is, what is copied from here */
export const homeLine = (mark, now = Date.now(), only = 0, what = '') => (mark.unsure && !only ? 'Copying…' : only ? `${only} ${only === 1 ? 'workout is' : 'workouts are'} only on this device` : mark.at ? `${what ? `${what} are copied` : 'Copied'} online, checked ${ago(mark.at, now)}` : 'Copying…');

/**
 * The way to sign in, which becomes the way to your account: what it says, or null while there is no home.
 * @param {{home: string|null, door?: string, place?: string}} where @param {object|null} me signedIn() @param {{at: number|null, only?: number, unsure?: number}} mark
 * @param {{did: string, at: number}|null} [round] this page's last news and when: how a round ended (sync's `did`), or 'kept', a save not copied yet
 * @param {{off?: boolean, was?: boolean, some?: boolean, sets?: string}} [o] off: copying is switched off; was: someone was signed in here before; some: there are rides or lifts here; sets: setsNews()
 * @returns {{state: 'out'|'going'|'copied'|'waits', title: string, note: string}|null}
 */
export function homeWay(where, me, mark, round = null, now = Date.now(), { off = false, was = false, some = false, sets = '' } = {}) {
  if (!where.home) return null;
  if (!me) return { state: 'out', title: 'Sign in', note: was || (some && !where.door) ? 'Nothing is copied' : where.door ? 'See lifts on your phone' : 'By invite' }; // a stranger is turned away while the list is short: said before the tap
  const title = 'Signed in';
  if (off) return { state: 'waits', title, note: 'Copying is off' };
  if (sets === 'ask') return { state: 'waits', title, note: 'Two devices differ' };
  const did = round && round.at >= (mark.at ?? 0) ? round.did : ''; // this page's own may end within the same millisecond; another page's round may have ended well since
  const alone = mark.only ? `${mark.only} only on this ${where.place ?? 'phone'}` : '';
  if (did === 'later' || did === 'stopped' || did === 'part') return { state: 'waits', title, note: alone || 'Will sync later' };
  if (!mark.at || mark.unsure || did === 'kept' || sets) return { state: 'going', title, note: 'Syncing…' };
  if (alone) return { state: 'waits', title, note: alone };
  return { state: now - mark.at <= STALE ? 'copied' : 'going', title, note: `${hasSets(where) ? 'Synced' : 'Past workouts synced'} ${ago(mark.at, now)}` };
}

const FACE = '<circle cx="12" cy="8.5" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>';
const SIGN = { copied: '<path class="hw-ok" d="M15 18.500l2.500 2.500 5-6"/>', waits: '<circle class="hw-wait" cx="19.500" cy="18.500" r="3"/>' };
/** The same small button on every page that has one. @param {string} [from] the address of that page, to come back to */
export const wayHtml = ({ state, title, note }, from) => `<a href="${wayTo(from)}" data-state="${state}"><svg viewBox="0 0 24 24" aria-hidden="true">${FACE}${SIGN[state] ?? ''}</svg><span><b>${title}</b><small>${note}</small></span></a>`;

/** Something was saved here: until the next look nobody may call it copied, also after this page closes. @param {Storage} storage */
export function doubt(storage) {
  const me = signedIn(storage);
  if (!me) return;
  const mark = markOf(storage, me.person);
  writeMark(storage, { ...mark, unsure: Math.max(Date.now(), (mark.unsure ?? 0) + 1) }); // always another than the last: a round tells a new save by it
}

/**
 * Ask the browser not to clear what is saved to make room, once something worth keeping is: a ride or a lift, whichever page.
 * Chrome decides by itself and asks nobody (ADR 0085). It never stops the person clearing it, or losing the phone.
 * @param {{persist?: () => Promise<boolean>, persisted?: () => Promise<boolean>}} [store] @returns {Promise<boolean>} whether it is protected
 */
export async function protect(store = globalThis.navigator?.storage) {
  try {
    return Boolean((await store?.persisted?.()) || (await store?.persist?.()));
  } catch {
    return false;
  }
}

/** What another tab may change about being signed in. */
export const HOME_KEYS = [K.homeSignIn, K.homeMark, K.homeOff, K.homeSets];

/** Not while another tab of this browser copies. @param {() => Promise<any>} run */
export const alone = (run) => (navigator.locks ? navigator.locks.request('domestique-home', run) : run());

/** Are the numbers and lifting setup copied from here too (sets.js)? Not from a place that names its kinds without them. */
export const hasSets = (where = WHERE) => Boolean(where.home) && (!where.kinds || where.kinds.includes('set'));
let sets = null; // sets.js, once someone is signed in here: a stranger's front door doesn't load it
const loadSets = async () => (sets ??= await import('./sets.js'));
/** @returns {''|'ask'|'going'} */
const setsState = (storage, me, where = WHERE) => (me && sets && hasSets(where) ? sets.setsNews(storage, me.person) : '');

/**
 * Everything once: the numbers and lifting setup are taken first, then the rides and lifts have their round (sync.js), then the numbers from here go.
 * That way the weights a device takes have the lifts of before in them, and those it sends have all it knows of.
 * @param {{ask: ReturnType<typeof asker>, storage: Storage, person: number, rows: Record<string, object|null>, busy: () => boolean, both: boolean, handheld?: boolean, came?: () => void}} o
 *   both: the numbers too; came: something from another device is in place, told as it happens
 */
export async function oneRound({ ask, storage, person, rows, busy, both, handheld = false, came = () => {} }) {
  const [{ rideCame }, { settleLift, settleLifts, unlisted }, { syncSets, settled, inWeights, setsWaiting }] = await Promise.all([import('./arrive.js'), import('../strength/settle.js'), loadSets()]);
  let some = false;
  const lifts = new Map((await rows.lift?.readable().catch(() => null))?.rows.map((r) => [r.id, r])); // to tell which weights a lift that comes may set
  const seqs = new Map(); // each lift's number on the home's list
  const known = (l) => both && seqs.has(String(l.id)) && inWeights(storage, person, l.id, seqs.get(String(l.id)));
  const settle = (fn) => (both ? settled(storage, person, fn) : fn());
  const any = async (kind) => Boolean((await rows[kind]?.ids().catch(() => [0]))?.length);
  const used = both && { ride: await any('ride'), lift: await any('lift') };
  const setsRound = async (send) => {
    const { had = {} } = markOf(storage, person);
    const late = new Set(unlisted(storage, [...lifts.values()]).map((l) => String(l.id))); // here, but not in the list or the weights yet: a full phone
    const r = await syncSets({ ask, storage, person, busy, used, send, handheld, has: (id, changed) => had[`lift:${id}`] >= changed && !late.has(id) });
    for (const [id, seq] of r.lifts) seqs.set(id, seq);
    // the weights just taken don't know of these: a workout on a device that sends none, or one still on its way then
    const unknown = [...lifts.values()].filter((l) => r.took.includes('weights') && !l.discarded && seqs.has(String(l.id)) && !known(l)).sort((x, y) => x.id - y.id);
    for (const row of unknown) settle(() => settleLift(storage, row, [...lifts.values()]));
    if (r.took.length) came(); // now: a workout may be started while the rest still comes
    return r;
  };
  let sets = both ? await setsRound(false) : null;
  const gone = []; // discarded elsewhere: what each had set is taken back once all the others are here to compare with
  const r = await sync({
    ask, storage, person, rows, busy,
    // told at once: a page closed halfway through a first copy must not leave lifts that no list shows
    came: (kind, row, had, seq) => {
      some = true;
      if (kind === 'lift') {
        lifts.set(row.id, row);
        seqs.set(String(row.id), seq);
        settle(() => settleLift(storage, row, [...lifts.values()], known(row)));
      } else if (row.discarded) gone.push([row, had]);
      else rideCame(storage, row, had);
    },
  });
  const kept = gone.length ? await rows.ride.readable().catch(() => null) : null;
  if (kept) for (const [row, had] of gone) rideCame(storage, row, had, kept.rows.filter((x) => !x.discarded).map((x) => x.sum ?? {}));
  const now = await rows.lift?.readable().catch(() => null);
  if (now) lifts.clear();
  for (const l of now?.rows ?? []) lifts.set(l.id, l);
  if (now && settle(() => settleLifts(storage, now.rows, known))) some = true; // what an earlier round, or a full phone, left undone
  if (sets && !['stopped', 'signed-out'].includes(r.did) && sets.did !== 'stopped' && (sets.toSend.length || setsWaiting(storage, person))) {
    const { took } = sets;
    sets = await setsRound(true);
    sets.took = [...new Set([...took, ...sets.took])];
  }
  if (some) came();
  if (r.did === 'all' && ['part', 'later', 'signed-out'].includes(sets?.did)) return { ...r, did: sets.did === 'part' ? 'part' : 'later', why: sets.why };
  return { ...r, ...(sets && { sets }) };
}

/** Is this a phone? A laptop with a touch screen isn't one. */
export const isPhone = (nav = globalThis.navigator) => nav?.userAgentData?.mobile ?? /iPhone|Android.+Mobile/.test(nav?.userAgent ?? '');

let going = null;
/** One round at a time, across this browser's tabs too. @returns {Promise<{did: string, sent?: number, got?: number, why?: string}>} */
export function copyNow({ doc = document, storage = phone, where = WHERE } = {}) {
  going ??= (async () => {
    const me = signedIn(storage);
    if (!where.home || !me || storage.getItem(K.homeOff)) return { did: 'nothing' };
    if (busyNow(doc, storage)) return { did: 'stopped', sent: 0, got: 0 };
    const rows = Object.fromEntries((where.kinds ?? ['ride', 'lift']).filter((k) => k !== 'set').map((k) => [k, records(k)]));
    if (where.door) rows.lift &&= (await import('./another.js')).tagged(rows.lift, me.person);
    const busy = () => doc.body?.dataset.riding === 'true' || busyNowCheap(doc, storage) || Boolean(storage.getItem(K.homeOff)) || signedIn(storage)?.token !== me.token;
    return alone(async () => {
      const r = await oneRound({ ask: asker(where.home, me.token), storage, person: me.person, rows, busy, both: hasSets(where), handheld: isPhone(), came: () => dispatchEvent(new CustomEvent('domestique:came')) });
      if (r.did === 'signed-out' && signedIn(storage)?.token === me.token) storage.removeItem(K.homeSignIn);
      return r;
    });
  })().catch((err) => ({ did: 'later', why: String(err?.message ?? err) })).finally(() => { going = null; });
  return going;
}
/** Asked before each row, so without reading a whole ride's log. */
const busyNowCheap = (doc, storage) => Boolean(storage.getItem(K.liftOpen)) || (doc.documentElement?.dataset.ready === 'strength' && doc.getElementById('live')?.hidden === false);

/** Where the numbers stand, and a workout ends: that nobody copies them, while nobody is signed in. Small, and only then. */
export function drawOnly(doc = document, me = signedIn(phone), where = WHERE) {
  for (const at of doc.querySelectorAll('[data-only]')) at.hidden = Boolean(me) || !hasSets(where);
}

/** Fill the page's place for it. @param {{did: string, at: number}} [o.round] as in homeWay */
export function drawWay({ doc = document, storage = phone, where = WHERE, round, some = false } = {}) {
  const me = signedIn(storage);
  drawOnly(doc, me, where);
  const way = homeWay(where, me, markOf(storage, me?.person), round, Date.now(), { off: Boolean(storage.getItem(K.homeOff)), was: Boolean(storage.getItem(K.homeWas)), some, sets: setsState(storage, me, where) });
  for (const at of doc.querySelectorAll('[data-home]')) {
    at.hidden = !way;
    at.innerHTML = way ? wayHtml(way, doc.location?.href) : '';
  }
}

if (globalThis.document?.querySelector) addEventListener('domestique:kept', () => protect());

if (globalThis.document?.querySelector && WHERE.home) {
  // every way to the page You brings back here; as it is at the tap, since the part of the page that shows may have changed
  document.addEventListener('click', (e) => { const a = e.target.closest?.('a[href^="devices.html"]'); if (a) a.href = wayTo(location.href); }, true);
  let timer = null;
  let round = null;
  let again = false; // something was saved or discarded while a round was going
  let some = false; // is there anything here that a copy would keep? Looked at only while nobody is signed in
  const draw = (did) => {
    if (did) round = { did, at: Date.now() };
    drawWay({ round, some });
    if (did && did !== 'nothing') dispatchEvent(new CustomEvent('domestique:round', { detail: round })); // the account page says it too
  };
  const soon = (ms = SOON) => {
    if (!signedIn(phone)) return;
    if (going) return void (again = true);
    clearTimeout(timer);
    timer = setTimeout(() => {
      again = false;
      copyNow().then((r) => {
        draw(again && r.did === 'all' ? 'kept' : r.did);
        if (again) soon();
      });
    }, ms);
  };
  draw();
  soon(document.documentElement.dataset.app === 'lift' ? AT_ONCE : SOON);
  if (!signedIn(phone)) {
    Promise.all((WHERE.kinds ?? ['ride', 'lift']).map((k) => records(k)?.ids().catch(() => []) ?? []))
      .then((all) => { some = all.some((ids) => ids.length > 0); if (some) draw(); }).catch(() => {});
  }
  if (signedIn(phone) && hasSets()) loadSets().then(() => draw()).catch(() => {}); // is anything of the numbers only here, or to be chosen?
  addEventListener('domestique:kept', (e) => { if (!e.detail?.came) { doubt(phone); draw('kept'); soon(); } }); // one that came from the home needn't go back
  // a number or the lifting setup was changed here. Looked at a moment later: one that a round just put in place is no news by then
  addEventListener('domestique:set', () => queueMicrotask(() => { if (!busyNow(document, phone) && setsState(phone, signedIn(phone)) === 'going') { draw(); soon(); } }));
  addEventListener('pageshow', (e) => { if (e.persisted) { draw(); soon(); } }); // back from signing in, or out
  addEventListener('storage', (e) => { if (HOME_KEYS.includes(e.key)) draw(); }); // signed in or out in another tab
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    draw();
    const me = signedIn(phone);
    if (me && (round?.did === 'later' || round?.did === 'stopped' || Date.now() - (markOf(phone, me.person).at ?? 0) > STALE)) soon();
  });
}
