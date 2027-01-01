/**
 * The Today page (today.html): reads what this phone already keeps, builds the day (day.js) and draws it (draw.js).
 * Levels: the day, one thing (#one-<id>), your usual week (#week). They live in the address, so the phone's back gesture
 * steps out again. It writes one thing only, your usual week; rides and lifts are read, never touched.
 */
import { SYSTEMS } from './systems.js';
import { dayOf } from './day.js';
import { drawDay, drawOne, drawWeek } from './draw.js';
import { loadWeek, saveWeek, cleanWeek } from './week.js';
import { rodeMinutes } from './ride.js';
import { applyTheme } from '../theme.js';
import { History } from '../history.js';
import { PLAN_KEY } from '../start-steps.js';
import { loadCoach } from '../coach-ui.js';
import { ownNumbers } from '../preflight.js';
import { StrengthStore } from '../strength/store.js';
import { setWears } from '../strength/wears.js';
import { framed } from '../strength/stills.js';
import { loadIcu, authHeader, ICU_LAST } from '../icu.js';
import { parseWellness } from '../readiness.js';
import { dayAt, localDay } from '../day.js';
import { dayLabel } from '../format.js';
import { setupUpdateNote } from '../update-note.js';
import { readFrom, seen } from '../apps/from.js';
import { exampleHtml, openExample, tourSystems } from '../apps/example.js';
import { phone, records } from '../saved.js';
import { keepsDays } from '../strength/week-plan.js';
import { drawn } from '../kit/say/said.js';

const DAY = 86400000;

/** Minutes after midnight, by this phone's clock. */
const minuteOf = (ms) => { const d = new Date(ms); return d.getHours() * 60 + d.getMinutes(); };

/**
 * Everything the systems read, for today (ahead 0) or tomorrow (ahead 1).
 * @param {{storage: Storage, rides: object[], wellness: object[], nowMs: number, ahead?: number}} o
 */
export function readDay({ storage, rides, wellness, nowMs, ahead = 0 }) {
  const midnight = dayAt(nowMs);
  const then = new Date(nowMs);
  then.setDate(then.getDate() + ahead);
  const store = new StrengthStore({ getItem: (k) => storage.getItem(k), setItem: () => {} }, nowMs); // read only: opening this page must not start the program
  setWears(store.data.top); // the lift's picture is the man they chose
  const coach = loadCoach(storage);
  const rode = rides.filter((r) => r.id >= dayAt(nowMs, -1) && r.id < midnight).reduce((t, r) => t + (rodeMinutes(r) ?? 0), 0);
  return {
    now: ahead ? 0 : minuteOf(nowMs), nowMs, midnight, ahead, minuteOf,
    dow: (then.getDay() + 6) % 7, iso: localDay(then.getTime()),
    week: loadWeek(storage), rides, rode, wellness,
    strength: { ...store.data, kit: store.kit, lifts: store.lifts, sessions: store.sessions },
    planned: keepsDays(store.data.days), planKey: storage.getItem(PLAN_KEY),
    coach: { mode: coach.mode, anchor: coach.anchors[coach.mode], own: ownNumbers(storage)[coach.mode] },
  };
}

/** The wellness days the ride page last read. */
export function keptWellness(storage) {
  try {
    const kept = JSON.parse(storage.getItem(ICU_LAST));
    return kept?.read?.wellness ?? kept?.good?.wellness ?? [];
  } catch {
    return [];
  }
}

/** Last night's sleep, fresh from intervals.icu with the key saved on the ride page; null when it can't be read. */
export async function freshWellness(storage, { fetchFn = globalThis.fetch, nowMs = Date.now() } = {}) {
  const icu = loadIcu(storage);
  if (!icu) return null;
  try {
    const res = await fetchFn(`https://intervals.icu/api/v1/athlete/${encodeURIComponent(icu.athlete || '0')}/wellness?oldest=${localDay(nowMs - 90 * DAY)}&newest=${localDay(nowMs)}`, { headers: { Authorization: authHeader(icu.key), Accept: 'application/json' } });
    if (!res.ok) return null;
    const days = parseWellness(await res.json());
    return days.length ? days : null;
  } catch {
    return null;
  }
}

/** @param {{root: HTMLElement, storage: Storage, history: History, clock?: () => number, systems?: object[], links?: boolean}} o */
export function setupToday({ root, storage, history, clock = Date.now, systems = SYSTEMS, links = false }) {
  let rides = [];
  let wellness = keptWellness(storage);
  let edit = null; // the usual week while it is being changed
  let failed = false;
  let was = null;
  let inside = false; // one step in from the day, made here: Today goes back over it
  let shown = ''; // the last HTML drawn
  let readAt = 0; // when sleep was last asked for, and
  let readOk = false; // whether it had last night

  /** Put it on the page: nothing when nothing changed; else focus stays on the same thing, or goes to the new view's title. */
  function put(html, hash) {
    if (html === shown && was === hash) return;
    const at = document.activeElement?.dataset?.open;
    root.innerHTML = html;
    shown = html;
    if (was === null) return;
    const to = was !== hash ? 'h1, h2' : at ? `[data-open="${CSS.escape(at)}"]` : null;
    if (to) root.querySelector(to)?.focus({ preventScroll: true });
    drawn(root);
  }

  function draw() {
    const nowMs = clock();
    const hash = decodeURIComponent(location.hash.slice(1));
    if (hash === 'week') {
      edit ??= loadWeek(storage);
      put(drawWeek(edit, { failed, planned: readDay({ storage, rides, wellness, nowMs }).planned }), hash);
    } else {
      edit = null;
      failed = false;
      const ctx = readDay({ storage, rides, wellness, nowMs });
      const day = dayOf(ctx, systems);
      if (day.failed.length) console.warn('Today left out:', day.failed.join(', '));
      const tomorrow = dayOf(readDay({ storage, rides, wellness, nowMs, ahead: 1 }), systems).items.filter((x) => x.go);
      put(hash.startsWith('one-') ? drawOne(day, hash.slice(4), { now: ctx.now })
        : drawDay(day, { now: ctx.now, date: dayLabel(nowMs, undefined, { weekday: true }), set: ctx.week.set, tomorrow, links, planned: ctx.planned }), hash);
    }
    const level = hash === 'week' || hash.startsWith('one-') ? 1 : 0;
    if (!level) inside = false;
    root.dataset.level = String(level);
    if (was !== null && was !== hash) { root.dataset.move = level ? 'in' : 'out'; globalThis.scrollTo?.(0, 0); } else delete root.dataset.move;
    was = hash;
    root.querySelector('.td-strip [aria-current]')?.scrollIntoView?.({ block: 'nearest', inline: 'center' });
  }

  /** The form as a week. */
  const read = () => {
    const v = (n) => root.querySelector(`#wk-${n}`)?.value ?? '';
    return cleanWeek({ ...edit, lift: { ...edit.lift, at: v('lift-at'), weekend: v('lift-weekend') }, ride: { ...edit.ride, at: v('ride-at'), weekend: v('ride-weekend') }, work: { ...edit.work, from: v('work-from'), to: v('work-to'), back: v('work-back') } });
  };

  root.addEventListener('click', (e) => {
    const day = e.target.closest('[data-kind]');
    if (day) {
      const list = edit[day.dataset.kind].days;
      const d = Number(day.dataset.day);
      edit[day.dataset.kind].days = list.includes(d) ? list.filter((x) => x !== d) : [...list, d];
      day.setAttribute('aria-pressed', String(edit[day.dataset.kind].days.includes(d)));
      return;
    }
    const b = e.target.closest('[data-open]');
    if (!b) return;
    const id = b.dataset.open;
    if (!id) return out();
    const to = id === 'week' ? 'week' : `one-${encodeURIComponent(id)}`;
    if (location.hash) return location.replace(`#${to}`); // along the foot: no new step, so one back is always the day
    inside = true;
    location.hash = to;
  });
  /** Out to the day: back over the step in, so the phone's own back gesture isn't left with it. */
  function out() {
    if (inside) globalThis.history.back();
    else location.hash = '';
  }
  root.addEventListener('submit', (e) => {
    e.preventDefault();
    edit = read();
    failed = !saveWeek(storage, edit);
    if (failed) return draw();
    out();
  });
  globalThis.addEventListener('hashchange', draw);
  // Coming back to the page (after a ride or lift) or the clock moving on can change what leads; never redraw over the form
  const again = () => { if (document.visibilityState === 'visible' && location.hash !== '#week') { applyTheme(); draw(); load(); } };
  document.addEventListener('visibilitychange', again);
  globalThis.addEventListener('pageshow', (e) => e.persisted && again());
  setInterval(() => { if (document.visibilityState === 'visible' && location.hash !== '#week') draw(); }, 60000);

  /** Rides from this phone, then last night's sleep. Each redraws on its own; neither is needed for the page to work. */
  async function load() {
    const list = await history.list().catch(() => null);
    if (list) { rides = list; if (location.hash !== '#week') draw(); }
    if (clock() - readAt < (readOk ? 60 : 10) * 60000) return; // an hour between reads, as the ride page waits; ten minutes while last night isn't in
    readAt = clock();
    const fresh = await freshWellness(storage, { nowMs: clock() });
    readOk = Boolean(fresh?.some((d) => d.day === localDay(clock()) && d.sleepSecs));
    if (fresh) { wellness = fresh; if (location.hash !== '#week') draw(); }
  }
  draw();
  return load();
}

if (globalThis.document?.getElementById?.('today')) {
  applyTheme(); framed(document);
  const root = document.getElementById('today');
  if (readFrom(location.search).from === 'tour') {
    // the front door's example day: a made-up person's phone, never this one's (src/apps/example.js)
    root.insertAdjacentHTML('beforebegin', `<div class="fr-example">${exampleHtml(seen())}</div>`);
    root.insertAdjacentHTML('afterend', '<a class="fr-own" href="today.html?from=apps">Set up my own day</a>');
    document.body.dataset.example = 'true';
    setupToday({ root, ...openExample(), systems: tourSystems(SYSTEMS), links: true });
  } else setupToday({ root, storage: phone, history: new History(records('ride')) });
  setupUpdateNote({ isHeld: () => location.hash === '#week' }); // the usual week may be half filled in
}
