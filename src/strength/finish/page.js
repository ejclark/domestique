/**
 * The end of a workout on the page: the climb, "How hard was it, 1 to 10?" and the way on. The workout is saved before any of it
 * shows, and the way on is the same button with or without an answer. By tap here, by voice through the coach (buddy.js), and
 * both write the same answer. The answers stay on this phone (body-log.js).
 */
import { HARD, rateHard, readBody } from '../body-log.js';
import { finishView, nextWorkout } from './view.js';
import { climbSvg } from './scene.js';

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
 *   hosts: {climb: HTMLElement, hard: HTMLElement, next: HTMLElement}}} o
 */
export function wireFinish({ storage, rows, store, hosts }) {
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
    hard.hidden = !shown?.asks;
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
    const said = el('p', { className: 'st-hard-said', textContent: fault || (n ? STAYS : '') });
    said.setAttribute('role', 'status');
    hard.replaceChildren(el('h2', { textContent: TITLE }), bars, said);
  }

  return {
    rate,
    /** Is it answered, by voice or by tap? */
    rated: () => Boolean(shown?.n),
    /**
     * @param {{at: number, endedAt: number, name: string, row: object|null, saved: Promise<unknown>}|null} w the workout just ended; null: a made-up one, or nothing done
     */
    async show(w) {
      shown = w && { at: w.at, asks: Date.now() - w.endedAt < FRESH_MS, n: readBody(storage).hard.find((e) => e.at === w.at)?.n ?? null, since: Date.now() };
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
