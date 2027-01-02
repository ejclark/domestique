/**
 * An address bar with a history for the stand-in page (page-dom.ts), and what a person does with it: Back, Forward, a refresh, a typed or a
 * shared address, another tab. A page that loads again is the page script read afresh over the same saved values; its clocks and listeners are gone.
 */
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { plain } from '../../tools/ts/js.mts';
import { byId, html, El } from './page-dom.ts';
import { madeUp } from '../../tools/types/made-up.mts';

/** Each script without its types, by the text it was made from: the page loads many times in a test, and Node took the types out of every script again each time. Only for this run. */
const stripped = new Map<string, string>();
/** A page loaded again starts every one of its modules again, not only the first. */
registerHooks({ resolve(spec, ctx, next) {
  const r = next(spec, ctx);
  const load = /\?load=\d+/.exec(ctx.parentURL ?? '')?.[0];
  return load && r.url.includes('/src/') && !r.url.includes('?') ? { ...r, url: r.url + load } : r;
}, load(url, ctx, next) {
  if (!/\/src\/.*\.ts\?load=/.test(url)) return next(url, ctx);
  const text = readFileSync(new URL(url), 'utf8'); if (!stripped.has(text)) stripped.set(text, plain(text));
  return { format: 'module', source: stripped.get(text), shortCircuit: true };
} });

const tabs = new Map();
let steps = [];
let at = 0;
let listeners: Loose = {};
const url = () => new URL(steps[at].url);
const fire = (type) => { for (const fn of listeners[type] ?? []) fn({ type }); };
const enter = (to, state) => { steps = [...steps.slice(0, at + 1), { url: String(new URL(to, steps[at].url)), state: structuredClone(state) }]; at += 1; };

export const everySeen = new Set<string>(); // every address there was
const note = () => everySeen.add(steps[at].url);

globalThis.location = madeUp({
  get hash() { return url().hash; }, get search() { return url().search; }, get pathname() { return url().pathname; }, get href() { return url().href; }, get origin() { return url().origin; },
});
globalThis.history = madeUp({
  get state() { return structuredClone(steps[at].state); },
  pushState(state, _, to) { enter(to, state); note(); },
  replaceState(state, _, to) { steps[at] = { url: String(new URL(to ?? '', steps[at].url)), state: structuredClone(state) }; note(); },
  back() { queue.push(() => step(-1)); }, // later, as in a browser
});
const queue = [];
export const settle = () => { while (queue.length) queue.shift()(); };
function step(by) {
  if (!steps[at + by]) return;
  const was = location.hash;
  at += by;
  if (location.hash !== was) fire('hashchange');
}
globalThis.addEventListener = (t, fn) => (listeners[t] ??= []).push(fn);
globalThis.sessionStorage = madeUp({ getItem: (k) => tabs.get(k) ?? null, setItem: (k, v) => tabs.set(k, v), removeItem: (k) => tabs.delete(k) });

Object.defineProperty(navigator, 'locks', { value: undefined, configurable: true }); // Node 24 has them, one for all pages of this process: a refreshed page would find itself still open

/** The other tabs' line (one-tab.ts), and what this page said on it. */
export const line: { said: string[], hear: null, page?: { hear(data: string): void } } = { said: [], hear: null };
globalThis.BroadcastChannel = madeUp(class { declare onmessage: (e: { data: unknown }) => void; constructor() { line.page = this; } postMessage(m) { line.said.push(m); } hear(data) { this.onmessage({ data }); } });

let loads = 0;
let type = 'navigate';
Object.defineProperty(globalThis, 'performance', { value: { getEntriesByType: () => [{ type }], now: () => Date.now() }, configurable: true });

async function load(mock) {
  const now = Date.now();
  mock.timers.reset();
  mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now });
  listeners = {};
  queue.length = 0;
  for (const m of html.matchAll(/<(\w+)([^>]*)\bid="([^"]+)"([^>]*)>/g)) { // each element as the page has it, itself the same one
    const fresh = new El(m[1], { id: m[3], ...(/\shidden(?=[\s>]|$)/.test(`${m[2]}${m[4]} `) && { hidden: '' }) });
    Object.assign(byId[m[3]], { children: [], _text: '', listeners: {}, dataset: fresh.dataset, hidden: fresh.hidden, value: '' });
  }
  document.body.dataset = {};
  await import(`../../src/strength/main.ts?load=${loads += 1}`);
  await later(mock);
}
/** What was asked of the browser is answered, and another tab has had its time to speak. */
export async function later(mock) {
  for (let i = 0; i < 6; i += 1) { for (let k = 0; k < 30; k += 1) await Promise.resolve(); mock.timers.tick(50); }
  settle();
}

/** A new tab at this address: nothing kept in it. */
export async function open(mock, to = '') {
  tabs.clear();
  steps = [{ url: `http://localhost/strength.html${to}`, state: null }];
  at = 0;
  type = 'navigate';
  await load(mock);
}
export async function refresh(mock) { type = 'reload'; await load(mock); }
export const back = () => step(-1);
export const forward = () => step(1);
export function type_(hash) { enter(hash || '?', null); note(); fire('hashchange'); }
export const depth = () => at;
/** Which screen is seen: the ids of the page's screens that show. */
export const seen = () => ['pick', 'live', 'summary', 'week-panel', 'settings-panel', 'usual', 'body', 'tech', 'gear', 'progress-sheet', 'position'].filter((id) => !byId[id].hidden);
