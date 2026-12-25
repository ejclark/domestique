/**
 * The end of a workout on the page: the climb, "How hard was it, 1 to 10?" and the way on. The workout is saved before any of it
 * shows, and the way on is the same button with or without an answer. By tap here, by voice through the coach (buddy.js), and
 * both write the same answer. The answers stay on this phone (body-log.js).
 */
import { HARD, keepFull, rateHard, readBody } from '../body-log.js';
import { workoutSvg } from '../body-map.js';
import { finishView, nextWorkout } from './view.js';
import { climbSvg } from './scene.js';
import { ASK_LINE, twoHard } from './hard.js';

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
/** Until the 3D lifter grows with him: the app's own figure, plain. */
const figure = () => workoutSvg({ legs: 1 }).replace(/role="img" aria-label="[^"]*"/, 'aria-hidden="true"');

/**
 * @param {{storage: Storage, rows: ReturnType<typeof import('../../saved.js').records>, store: import('../store.js').StrengthStore,
 *   hosts: {climb: HTMLElement, hard: HTMLElement, next: HTMLElement}}} o
 */
export function wireFinish({ storage, rows, store, hosts }) {
  let shown = null, frame = 0;
  const two = () => twoHard(readBody(storage), store.sessions, Date.now());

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

  /** The answer, from a tap or from the coach. @returns {{kept: boolean, two: boolean}} two: that makes two very hard ones in a row */
  function rate(n) {
    if (!shown?.asks) return { kept: false, two: false };
    const kept = rateHard(storage, shown.at, n);
    if (kept) shown.n = n;
    drawHard(kept ? '' : 'Not saved: this device has no room for it.');
    return { kept, two: kept && Boolean(two()) };
  }
  /** Keep the next one full, or make it shorter after all. */
  function full(on = true) {
    const hard = two();
    if (hard) keepFull(storage, on ? hard.at : null);
    drawHard();
  }

  function drawHard(fault = '') {
    const { hard } = hosts;
    hard.hidden = !shown?.asks;
    if (hard.hidden) return void hard.replaceChildren();
    const { n } = shown, pair = n ? two() : null;
    const bars = el('div', { className: 'st-hard-row' }, ...HARD.steps.map((v) => {
      const b = el('button', { type: 'button', ariaLabel: `${v} of 10${v === 1 ? `, ${HARD.low}` : v === 10 ? `, ${HARD.high}` : ''}` }, el('i'), el('span', { textContent: String(v) }));
      b.setAttribute('aria-pressed', String(v === n));
      b.setAttribute('style', `--n: ${v}`);
      b.dataset.on = String(v === n);
      b.addEventListener('click', () => { if (Date.now() - shown.since >= SETTLE_MS) rate(v === shown.n ? null : v); });
      return b;
    }));
    const said = el('p', { className: 'st-hard-said', textContent: fault || (pair ? (pair.full ? 'All your sets in the next workout.' : 'Two very hard in a row, so your next workout is one set less of each lift.') : n ? STAYS : '') });
    said.setAttribute('role', 'status');
    if (pair) said.append(Object.assign(el('button', { type: 'button', className: 'st-link', textContent: pair.full ? 'One set less' : 'Keep all sets' }), { onclick: () => full(!pair.full) }));
    hard.replaceChildren(el('h2', { textContent: ASK_LINE }), bars, said);
  }

  return {
    rate, full,
    /** Are the last two hard, and does the next one have a set less? For the start page and the coach. */
    two,
    /**
     * @param {{at: number, endedAt: number, name: string, row: object|null, saved: Promise<unknown>}|null} w the workout just ended; null: a made-up one, or nothing done
     */
    async show(w) {
      shown = w && { at: w.at, asks: Date.now() - w.endedAt < FRESH_MS, n: null, since: Date.now() };
      const mine = shown, { climb, next } = hosts;
      climb.hidden = true;
      climb.innerHTML = '';
      drawHard();
      next.textContent = '';
      if (!w) return;
      const now = Date.now(), up = nextWorkout({ ...store.data, sessions: store.sessions }, now);
      next.replaceChildren(el('small', { textContent: up.day === 'Next' ? up.day : `Next, ${up.day.toLowerCase().replace(/^(mon|tues|wednes|thurs|fri|satur|sun)/, (d) => d[0].toUpperCase() + d.slice(1))}` }), el('b', { textContent: up.focus }));
      await w.saved?.catch?.(() => {});
      const all = await rows?.all().catch(() => null) ?? [];
      if (shown !== mine) return; // they have moved on
      const list = all.some((r) => r.at === w.at) || !w.row ? all : [...all, w.row]; // a device that keeps no rows still shows this one
      const d = finishView(list, { name: w.name, plan: { ...store.data, sessions: store.sessions }, now, body: { then: figure(), now: figure() } });
      if (!d || (d.view.first && store.sessions.length > 1)) return; // a device that keeps no sets can't call this day one
      climb.hidden = false;
      play(d);
    },
    hide() { shown = null; },
  };
}
