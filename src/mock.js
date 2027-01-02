/**
 * Mock mode: open the app with ?mock=icu and every intervals.icu call is
 * answered from the sanitized fixtures in test/fixtures/icu/ instead of the
 * network. Lets any agent, the e2e run (tools/e2e/run.mjs) or a curious
 * rider exercise Settings → intervals.icu end to end with no account, no key
 * and no owner in the loop (Eric, Dec 19: "We need a more effective way to
 * enable you to connect and perform e2e tests").
 *
 * Scenarios: icu (a full account), icu-empty (no curve, no rides),
 * icu-401 (the key is turned down). Any key typed in mock mode is never
 * sent anywhere: the shim answers before the network, even when a real key
 * is saved. Fixture ride dates are moved forward so the newest ride is as
 * recent today as on the day the fixtures were made.
 *
 * Without the flag this module does nothing (loaded like smoke.js; the
 * fixtures themselves are fetched only in mock mode). It must load before
 * app.js, so the shim is in place before Settings reads on page open.
 */

import { greenwichDay } from './day.js';

export const ICU_API = 'https://intervals.icu/api/v1/athlete/';
export const FIXTURE_DIR = 'test/fixtures/icu/';
/** The day the fixtures describe as "now" (their newest ride is 3 days before). */
export const FIXTURE_NOW = Date.parse('2026-12-15T12:00:00Z');
export const SCENARIOS = ['icu', 'icu-empty', 'icu-401'];
const DAY = 86400000;

/** The mock scenario named in a query string, or null. @param {string} search */
export function scenarioOf(search) {
  const s = new URLSearchParams(search).get('mock');
  return SCENARIOS.includes(s) ? s : null;
}

/**
 * Which fixture answers an intervals.icu address, or null for any other address.
 * @param {string} url @returns {'athlete'|'power-curve-42d'|'power-curve-1y'|'activities'|'unknown'|null}
 */
export function route(url) {
  if (!String(url).startsWith(ICU_API)) return null;
  const rest = new URL(url).pathname.slice(new URL(ICU_API).pathname.length).split('/').slice(1).join('/');
  if (rest === '') return 'athlete';
  if (rest === 'power-curves.json') return new URL(url).searchParams.get('curves') === '1y' ? 'power-curve-1y' : 'power-curve-42d';
  if (rest === 'activities') return 'activities';
  return 'unknown';
}

/**
 * Move every YYYY-MM-DD date at the start of a `*_date_local` string by whole days.
 * @template T @param {T} json @param {number} days @returns {T}
 */
export function shiftDates(json, days) {
  if (!days) return json;
  const move = (s) => greenwichDay(Date.parse(`${s.slice(0, 10)}T12:00:00Z`) + days * DAY) + s.slice(10);
  const walk = (v) => {
    if (Array.isArray(v)) return v.map(walk);
    if (!v || typeof v !== 'object') return v;
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k.endsWith('_date_local') && typeof x === 'string' && /^\d{4}-\d\d-\d\d/.test(x) ? move(x) : walk(x)]));
  };
  return walk(json);
}

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/**
 * A fetch that answers intervals.icu from fixtures and passes anything else on.
 * @param {{scenario: string, load: (name: string) => Promise<unknown>, realFetch: typeof fetch, now?: number}} p
 * @returns {typeof fetch}
 */
export function mockFetch({ scenario, load, realFetch, now = Date.now() }) {
  const days = Math.round((now - FIXTURE_NOW) / DAY);
  return async (input, init) => {
    const url = typeof input === 'string' ? input : input?.url ?? String(input);
    const name = route(url);
    if (!name) return realFetch(input, init);
    if (scenario === 'icu-401') return json({ status: 401, error: 'Unauthorized (mock)' }, 401);
    if (name === 'unknown') return json({ error: 'Not in the mock fixtures' }, 404);
    if (scenario === 'icu-empty' && name !== 'athlete') return json(name === 'activities' ? [] : { list: [] });
    return json(shiftDates(await load(name), days));
  };
}

/** Put the shim on window.fetch and mark the page, when the address asks for it. */
function install() {
  const scenario = scenarioOf(location.search);
  if (!scenario) return;
  const realFetch = window.fetch.bind(window);
  const cache = new Map();
  const load = (name) => {
    if (!cache.has(name)) cache.set(name, realFetch(new URL(`${FIXTURE_DIR}${name}.json`, document.baseURI)).then((r) => r.json()));
    return cache.get(name);
  };
  window.fetch = mockFetch({ scenario, load, realFetch });
  document.documentElement.dataset.mock = scenario;
  // A quiet corner label, so a screenshot from mock mode is never mistaken for a real account.
  const tag = () => {
    const el = document.createElement('div');
    el.id = 'mock-tag';
    el.textContent = `Mock data: ${scenario}`;
    el.setAttribute('role', 'note');
    el.style.cssText = 'position:fixed;right:6px;bottom:6px;z-index:99;padding:2px 6px;border-radius:4px;font:12px system-ui;background:#000a;color:#fff;pointer-events:none';
    document.body.append(el);
  };
  if (document.body) tag();
  else document.addEventListener('DOMContentLoaded', tag, { once: true });
}

if (typeof location !== 'undefined' && typeof window !== 'undefined') install();
