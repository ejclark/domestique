/**
 * The end of a workout on the page: the climb, "How hard was it, 1 to 10?" and the way on. The workout is saved before any of it
 * shows, and the way on is the same button with or without an answer. By tap here, by voice through the coach (buddy.js), and
 * both write the same answer. A set that ended too soon and never got its count is asked about first ("Bench press, set 1: 10?"). The answers stay on this phone (body-log.js).
 */
import { HARD, rateHard, readBody } from '../body-log.js';
import { finishView, nextWorkout } from './view.js';
import { climbSvg } from './scene.js';
import { likely } from '../short-set.js';
import { sayThis } from '../ask-ui.js';
import { WORDS, setNotCounted } from '../not-counted.js';

/** Later than this after the last set the answer is a guess (our own rule). */
export const FRESH_MS = 30 * 60000;
/** A tap this soon after the screen changed was meant for the last screen (main.js settles its own buttons the same way). */
const SETTLE_MS = 600;
/** The page comes up over this long, seconds: the steps land one by one. */
const PLAYS = 3.4;
const STAYS = 'Kept on this device only.';

const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids);
  return n;
};
/** The question over the bars, which carry their own numbers; out loud it says "1 to 10" (hard.js ASK_LINE). */
const TITLE = 'How hard was it?';
/** The start screen's own lifter (day-body/), so there is one body in the app. */
const figure = () => new URL('../day-body/front.webp', import.meta.url).href;

/**
 * @param {{storage: Storage, rows: ReturnType<typeof import('../../saved.js').records>, store: import('../store.js').StrengthStore,
 *   hosts: {climb: HTMLElement, hard: HTMLElement, next: HTMLElement, not: HTMLElement, notSaid: HTMLElement}, log?: object, onNot?: (on: boolean) => void}} o log: what was said (buddy-log.js); onNot: it doesn't count now, or does again
 */
export function wireFinish({ storage, rows, store, hosts, log, onNot = () => {} }) {
  let shown = null, frame = 0;

  /** The drawing in both its shapes; the page's width says which one is seen. */
  function draw(d, t) {
    hosts.climb.innerHTML = climbSvg(d, 'wide', t) + climbSvg(d, 'tall', t);
  }
  function play(d) {
    const still = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? true, began = Date.now(), mine = shown;
    if (still) return draw(d);
    cancelAnimationFrame(frame);
    const step = () => {
      if (shown !== mine) return;
      const t = (Date.now() - began) / 1000;
      if (t >= PLAYS) return draw(d);
      draw(d, t);
      frame = requestAnimationFrame(step);
    };
    step();
  }

  /** The answer, from a tap or from the coach. @returns {{kept: boolean}} */
  function rate(n) {
    if (!shown?.asks) return { kept: false };
    const kept = rateHard(storage, shown.at, n);
    if (kept) shown.n = n;
    drawHard(kept ? '' : 'Not saved: this device has no room for it.');
    return { kept };
  }

  function drawHard(fault = '') {
    const { hard } = hosts;
    hard.hidden = !shown?.asks || shown.not;
    if (hard.hidden) return void hard.replaceChildren();
    const { n } = shown;
    const bars = el('div', { className: 'st-hard-row' }, ...HARD.steps.map((v) => {
      const b = el('button', { type: 'button', ariaLabel: `${v} of 10${v === 1 ? `, ${HARD.low}` : v === 10 ? `, ${HARD.high}` : ''}` }, el('i'), el('span', { textContent: String(v) }));
      b.setAttribute('aria-pressed', String(v === n));
      b.setAttribute('style', `--n: ${v}`);
      b.dataset.on = String(v === n);
      b.addEventListener('click', () => { if (Date.now() - shown.since >= SETTLE_MS) rate(v === shown.n ? null : v); });
      return b;
    }));
    const said = el('p', { className: 'st-hard-said', textContent: fault || STAYS }); // there from the start: a line that came with the answer pushed the bars up under the finger. On a laptop the title's own line says it
    said.dataset.fault = String(Boolean(fault));
    said.setAttribute('role', 'status');
    hard.replaceChildren(el('h2', { textContent: TITLE }, el('small', { textContent: shown.hears && !n ? ' Say a number' : ' On this device only' })), bars, said);
  }

  /** The first set nobody has spoken for. @returns {{i: number, lift: string, set: number, reps: number, near: boolean}|null} */
  const openSet = () => (shown?.not ? null : shown?.sets[0] ?? null);

  /** How many it was, from a tap or from the coach. @returns {boolean} false: it couldn't be saved */
  function fixSet(i, reps) {
    const mine = shown, done = mine?.fix(i, reps);
    if (!done) return drawOpen('Not saved: this device has no room for it.'), false;
    Object.assign(mine, { sets: mine.sets.filter((s) => s.i !== i), list: null, since: Date.now() });
    drawOpen();
    if (done.row) Promise.resolve(done.saved).catch(() => {}).then(() => drawClimb({ ...mine.w, row: done.row }, mine, (d) => { cancelAnimationFrame(frame); draw(d); }));
    return true;
  }

  function drawOpen(fault = '') {
    const { open } = hosts, set = openSet();
    open.hidden = !set;
    if (!set) return void open.replaceChildren();
    const { near, reps } = set, more = shown.sets.length - 1; // near: the number is what the count had got to, not the plan's
    const list = shown.list ?? (near ? likely(reps) : likely(reps, true));
    const tap = (text, go, word = true) => {
      const b = el('button', { type: 'button', textContent: text });
      b.dataset.word = String(word);
      b.addEventListener('click', () => { if (Date.now() - shown.since >= SETTLE_MS) go(); });
      return b;
    };
    const move = (to) => () => { Object.assign(shown, { list: to, since: Date.now() }); drawOpen(); };
    open.replaceChildren(
      el('h2', { textContent: `${set.lift}, set ${set.set}: ${reps} rep${reps === 1 ? '' : 's'}?` }),
      el('p', { className: 'st-open-say', textContent: fault || [!shown.hears ? 'It ended early. How many was it?' : sayThis([`I got ${list.at(-1)}`]), more ? `${more} more to answer` : ''].filter(Boolean).join(' · ') }),
      el('div', { className: 'st-open-row' },
        ...(list[0] > 1 ? [tap('Fewer', move(likely(list[0], true)))] : []),
        ...list.map((n) => tap(String(n), () => fixSet(set.i, n), false)),
        list.includes(reps) || near || shown.list ? tap('More', move(likely(list.at(-1) + 2))) : tap(`All ${reps}`, () => fixSet(set.i, reps))));
  }

  /** The one button for a lift that isn't to count, and what it did. Nothing asks for it. */
  function drawNot(said = '') {
    hosts.not.hidden = !shown || !rows;
    hosts.not.textContent = shown?.not ? WORDS.undo : WORDS.tap;
    hosts.notSaid.textContent = said || (shown?.not ? WORDS.kept : '');
  }

  function drawNext() {
    if (shown?.w.rest && !shown.not) return void hosts.next.replaceChildren(el('small', { textContent: 'Still open' }), el('b', { textContent: shown.w.rest })); // the rest of today first (visits.js)
    const now = Date.now(), up = nextWorkout({ ...store.data, sessions: store.sessions }, now);
    hosts.next.replaceChildren(el('small', { textContent: up.day === 'Next' ? up.day : `Next, ${up.day.toLowerCase().replace(/^(mon|tues|wednes|thurs|fri|satur|sun)/, (d) => d[0].toUpperCase() + d.slice(1))}` }), el('b', { textContent: up.focus }));
  }

  /** Everything the page says about it as a workout, gone or back. */
  function drawAs(said) {
    drawNot(said);
    drawOpen();
    drawHard();
    drawNext();
    if (shown.not) hosts.climb.hidden = true;
    onNot(shown.not);
  }

  /** Not counted, or counted after all, by tap or out loud. @param {boolean} on @returns {Promise<boolean>} whether it is on the device */
  async function not(on) {
    const mine = shown;
    if (!mine || !rows) return false;
    await mine.w.saved?.catch?.(() => {}); // its row comes first
    const done = await setNotCounted({ storage, rows, store, log }, mine.at, on);
    if (shown !== mine) return done;
    if (!done) drawNot(WORDS.fault);
    else {
      Object.assign(mine, { not: on, since: Date.now() });
      drawAs(on ? '' : WORDS.back);
      if (!on) drawClimb(mine.w, mine, (d) => { cancelAnimationFrame(frame); draw(d); });
    }
    return done;
  }
  hosts.not.addEventListener('click', () => { if (shown && Date.now() - shown.since >= SETTLE_MS) { shown.since = Date.now(); not(!shown.not); } });

  async function drawClimb(w, mine, paint) {
    const all = await rows?.all().catch(() => null) ?? [];
    if (shown !== mine || mine.not) return; // they have moved on, or it isn't counted
    const list = !w.row ? all : all.some((r) => r.at === w.at) ? all.map((r) => (r.at === w.at ? { ...r, ...w.row } : r)) : [...all, w.row]; // a device that keeps no rows still shows this one
    const d = finishView(list, { name: w.name, plan: { ...store.data, sessions: store.sessions }, now: Date.now(), body: { then: figure(), now: figure() } });
    if (!d || (d.view.first && store.sessions.length > 1)) return; // a device that keeps no sets can't call this day one
    hosts.climb.hidden = false;
    paint(d);
  }

  return {
    not,
    /** Is the workout on the page one that doesn't count? */
    isNot: () => Boolean(shown?.not),
    rate,
    openSet,
    fixSet,
    /** Is it answered, by voice or by tap, or is it not asked: the page is gone, or the workout isn't to count? */
    rated: () => !shown?.asks || shown.not || Boolean(shown.n),
    /**
     * @param {{at: number, endedAt: number, name: string, row: object|null, saved: Promise<unknown>, sets?: object[], fix?: Function, hears?: boolean, not?: boolean, wasNot?: boolean, rest?: string}|null} w the workout just ended; null: a made-up one, or nothing done.
     *   not: it was ended as one not to count; wasNot: it was that when this tab last showed it
     *   sets: those that never got their count; fix(i, reps): saves one, { row, saved } or null; hears: somebody listens, so it can be said; rest: the next lifts of what is still open
     */
    async show(w) {
      shown = w && { at: w.at, asks: Date.now() - w.endedAt < FRESH_MS, n: readBody(storage).hard.find((e) => e.at === w.at)?.n ?? null, since: Date.now(), sets: w.sets ?? [], fix: w.fix, hears: Boolean(w.hears), list: null, w, not: Boolean(w.not || w.wasNot) };
      const mine = shown, { climb, next } = hosts;
      climb.hidden = true;
      climb.innerHTML = '';
      drawOpen();
      drawHard();
      next.textContent = '';
      drawNot();
      if (!w) return;
      drawNext();
      onNot(mine.not);
      await w.saved?.catch?.(() => {});
      const is = Boolean((await rows?.get(w.at).catch(() => null))?.notCounted); // as the device has it: it may have been changed under Your progress
      if (shown !== mine) return;
      if (w.not && !is) return void (await not(true) || (mine.not = false, drawAs(WORDS.fault), await drawClimb(w, mine, play)));
      if (is !== mine.not) { mine.not = is; drawAs(); }
      await drawClimb(w, mine, play);
    },
    /** The next lifts of what is still open, known only once the sets of the other goes are read. */
    rest(names) { if (shown && shown.w.rest !== names) { shown.w.rest = names; drawNext(); } },
    hide() { shown = null; },
  };
}
