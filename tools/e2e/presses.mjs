/**
 * Every plain button does what it says (src/kit/press, ADR 0145): each one the kit drew (data-part="atom.action") is pressed, on a fresh page after any press that changed something, and what happened is compared with its data-does.
 * Three things are looked at: what is kept on the phone, what left the app (the clipboard, a share, a file), and what stands on the screen.
 *   node tools/look/ask.mts run tools/e2e/run.mts --only "buttons do"        node tools/look/ask.mts run tools/e2e/presses-plants.mts puts lies in: each has to be seen
 * Not seen: a wrong word between open and run, what an open or a run does later than the first thing it shows, a lie on a button no screen here shows, and what is kept in a database of its own (rides).
 */
import { DAYS } from '../../src/strength/program.js';
import { KEY, StrengthStore, memoryStorage } from '../../src/strength/store.js';

const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
/** Made up. With a key and an account the buttons that take them away are there to press; with a ride that is over, there is a file to take. */
const KEPT = { 'ride-coach:current-log': JSON.stringify({ startedAt: '2026-01-02T10:00:00.000Z', open: false, samples: [{ t: 1767348000000, watts: 150 }, { t: 1767348001000, watts: 150 }], events: [{ t: 1767348002000, type: 'ride-stop' }] }), 'ride-coach:claude': 'sk-ant-fake-not-real', 'ride-coach:icu': '{"athlete":"i0","key":"not-real"}' };
/** Where, and how to get to the buttons that stand further in. Settings of the ride are shown all at once, so that one visit meets them all. */
const ALL = `for (const d of document.querySelectorAll('details')) d.open = true;`;
export const PRESSED = [
  ['the ride\'s settings', 'ride.html#prefs', ALL], ['the ride\'s samples and checks', 'ride.html#build', ALL],
  ['two riders', 'ride.html#try-link', ALL], ['the power curve', 'ride.html#curve', ALL], ['the demo page', 'ride.html#demo', ''],
  ['today', 'today.html', ''], ['today\'s week', 'today.html#week', ''], ['devices', 'devices.html', ''], ['dinner', 'dinner.html', ''],
];
/** Lifting's screens, a walk of its own beside the other so that neither takes long. A made-up lifter with two workouts behind them and a weight of their own on every lift; the coach's ears are off, so nobody is asked for a microphone. */
const DAY = 86400000, LIFTED = (n, dayId) => ({ at: Date.now() - n * DAY, dayId, name: 'Bench and rows', coached: true, setsDone: 18, setsPlanned: 19, minutes: 40, lifts: [{ ex: 'db-bench', done: 4, top: 20, sets: '4x10 at 20 lb' }] });
/** As the app itself writes it, whole: what it adds the first time it saves would hide that something else went. */
const written = (data) => { const at = memoryStorage(); at.setItem(KEY, JSON.stringify(data)); new StrengthStore(at, Date.now()).edit(() => {}); return at.getItem(KEY); };
export const LIFTER = { [KEY]: written({ days: 4, daysAt: 1, buddy: false, startAt: Date.now() - 9 * DAY, planAt: Date.now() - 9 * DAY, sessions: [LIFTED(2, 'u4a'), LIFTED(5, 'l4b')], lifts: Object.fromEntries(Object.values(DAYS).flatMap((d) => d.items.map((it) => [it.ex, { weight: 20, own: Date.now() - 9 * DAY }]))), usual: { at: Date.now() - 9 * DAY, weights: { press: 20 } } }), 'domestique:strength:warm-up': 'off' };
const lift = `document.documentElement.dataset.ready === 'strength'`, up = (id) => `document.getElementById('${id}').checkVisibility()`;
/** Where, how to get to the rest, and when it stands: what has to be there first, and what comes of going further in. */
export const LIFTING = [
  ['lifting, the days', 'strength.html', '', lift, up('day-week')], ['lifting, and its plan', 'strength.html#settings', ALL, lift, up('mark')], ['lifting\'s week', 'strength.html#week', '', lift, up('week-close')],
  ['lifting\'s progress', 'strength.html#progress', ALL, lift, up('progress-close')], ['a tape reading', 'strength.html#measure', '', lift, up('tape-save')], ['the body map', 'strength.html#body', '', lift, up('body-close')],
  ['how a lift is done', 'strength.html#how-db-bench', '', lift, up('tech-done')],
  ['in a workout', 'strength.html', `document.getElementById('start').click()`, `${lift} && !document.getElementById('start').disabled`, `${up('finish')} && [...document.querySelectorAll('#live button')].filter((b) => b.checkVisibility()).length > 3 && performance.now() - (window.__up ??= performance.now()) > 700`], // a screen takes no press in its first moment: that one was meant for what stood there before
];

/** Before the page's own scripts: what leaves the app is written down and goes nowhere, and nobody is asked over the network. */
const doors = (kept) => `(() => { if (!location.protocol.startsWith('http')) return; window.__sent = [];
  addEventListener('beforeunload', (e) => e.stopImmediatePropagation()); /* a press may start a ride, and a ride asks "Leave site?": nobody answers, and the browser hangs (Dec 31, twice; Hold met it too) */
  window.confirm = () => true; window.alert = () => {}; window.prompt = () => null; const gone = (what) => async () => { window.__sent.push(what); };
  localStorage.clear(); for (const [k, v] of Object.entries(${JSON.stringify(kept)})) localStorage.setItem(k, v); /* here, before the page reads it: after, dinner went on where the last press had left it */
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: gone('copied'), write: gone('copied') } }); navigator.share = gone('shared'); navigator.canShare = () => true;
  const click = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.hasAttribute('download')) window.__sent.push('a file'); else click.call(this); };
  const ask = window.fetch; window.fetch = (u, o) => (new URL(u?.url ?? u, location.href).origin === location.origin ? ask(u, o) : Promise.resolve(new Response('{}', { status: 401 })));
})()`;
const EYES = `window.__press = {
  all: () => [...document.querySelectorAll('button[data-part="atom.action"]')].filter((b) => !b.disabled && b.checkVisibility({ visibilityProperty: true })),
  key: (b) => b.id ? '#' + b.id : JSON.stringify({ ...b.dataset, part: undefined, does: undefined }) + b.textContent,
  list: () => window.__press.all().map((b) => ({ key: window.__press.key(b), does: b.dataset.does, words: b.textContent.trim(), open: b.getAttribute('aria-expanded') })),
  see: (key) => { const b = window.__press.all().find((x) => window.__press.key(x) === key); return { kept: { ...localStorage }, sent: window.__sent.length, at: location.href, boxes: document.querySelectorAll('dialog[open]').length, open: b?.getAttribute('aria-expanded') ?? null, up: location.href + document.body.innerText + [...document.querySelectorAll('input, textarea')].map((i) => i.checkVisibility()).join() + document.activeElement?.id + [...document.querySelectorAll('[data-open], dialog')].map((d) => d.dataset.open + d.open).join() }; },
  go: (key) => { const b = window.__press.all().find((x) => window.__press.key(x) === key); b?.click(); return Boolean(b); } }; true`;

/** What is wrong with one press, in words; '' when it did what it says. @param a before @param b after */
export function unlike(does        , a       , b       ) {
  const lost = Object.keys(a.kept).filter((k) => a.kept[k].length > 2 && (b.kept[k] ?? '').length <= 2), kept = JSON.stringify(a.kept) !== JSON.stringify(b.kept), moved = a.up !== b.up, sent = b.sent > a.sent;
  if (lost.length && !['delete', 'discard', 'undo'].includes(does)) return `takes ${lost.join(', ')} away and doesn't say so`;
  if (sent && does !== 'send') return 'takes something out of the app and doesn\'t say so';
  if (a.open !== null && b.open !== null && a.open === b.open) return 'says that it opens or shuts something, and says the same after';
  if (does === 'send' && !sent) return 'sends nothing';
  if (does === 'delete' && !Object.keys(a.kept).some((k) => a.kept[k].length > (b.kept[k] ?? '').length)) return 'says something is gone for good, and nothing is gone';
  if (['open', 'save', 'undo', 'discard'].includes(does) && !moved && !kept) return `nothing changed`;
  return '';
}

/** Fewer than this and a screen no longer shows what it did: 16 were met on the first six screens (Dec 31), of about 75 in the app. The rest stand in a ride, on its summary or further into dinner. */
const LEAST = 16;
/** It takes about 20 s. A walk that stands still says where, before it takes the whole run with it. */
const MOST_MS = 120000;
/** Lifting's seven screens show this many at least (counted on Dec 31). */
const LEAST_LIFTING = 20;

/** least: how many have to be met, for a walk over all of them */
export const pressesScenario = {
  name: 'the plain buttons do what they say',
  async run(p, base, device, o = {}) {
    if (device && !device.metrics.mobile) return { skipped: 'a press is the same on every size' };
    let late; const cut = new Promise((_, no) => { late = setTimeout(() => no(new Error(`no end after ${MOST_MS / 1000} s, at ${p.doing}`)), MOST_MS); });
    try { return await Promise.race([pressesScenario.walk(p, base, o), cut]); } finally { clearTimeout(late); }
  },
  async walk(p, base, { screens = PRESSED, plant, kept = KEPT, least = screens === PRESSED ? LEAST : 0 }                                                          = {}) {
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: doors(kept) });
    const bad = [], gone = []; let pressed = 0;
    for (const [where, at, further, first = `document.querySelectorAll('button').length > 0`, stands] of screens) {
      const url = `${base}${at}`;
      /** Loaded again where only the part after # would change, as by-keys.mts does: to an empty page and back hung (Dec 31). */
      const open = async () => {
        if ((await p.evaluate('window.__old = 1, location.href')).split('#')[0] === url.split('#')[0]) { await p.evaluate(`history.replaceState(null, '', ${JSON.stringify(url)})`); await p.send('Page.reload'); } else await p.go(url);
        await p.waitFor(`!window.__old && document.readyState === 'complete' && ${first}`, where); await wait(400);
        await p.evaluate(`${further} ;0`); if (stands) { await p.waitFor(stands, `${where}, further in`); }
        await p.evaluate(`${plant ?? ''}; ${EYES}`); await wait(100);
      };
      await open();
      let used = false; // a press that changed what is kept, or went somewhere, gets the next one a fresh page; the rest save a load
      for (const b of await p.evaluate('window.__press.list()')) {
        p.doing = `${where}: "${b.words}"`;
        const key = JSON.stringify(b.key), see = () => p.evaluate(`window.__press?.see(${key}) ?? null`).catch(() => null), go = () => p.evaluate(`window.__press?.go(${key}) ?? false`, { userGesture: true }).catch(() => false);
        if (used) { await open(); used = false; }
        let was = await see(); if (!was || !(await go())) { await open(); was = await see(); if (!(await go())) { gone.push(b.words); continue; } } // gone by itself since the list was made
        pressed += 1; let now = null, why = '';
        for (let i = 0; i < 12; i += 1) { // a busy machine is given time; what is right at once is not waited for
          await wait(150); now = await see();
          why = now ? unlike(b.does, was, now) : b.does === 'open' || b.does === 'run' ? '' : 'goes to another page'; if (!why) break;
        }
        used = !now || now.at !== was.at || now.boxes !== was.boxes || JSON.stringify(now.kept) !== JSON.stringify(was.kept);
        if (why) bad.push(`${where}: "${b.words}" (${b.does}): ${why}`);
      }
      if (used || where === screens.at(-1)[0]) await open(); // left as it was found: the look at every piece on the page comes after
    }
    if (pressed < least) bad.push(`only ${pressed} buttons pressed${gone.length ? `; gone when it came to them: ${gone.join(', ')}` : ''}`);
    if (bad.length) throw Object.assign(new Error(bad.join('\n')), { found: true });
    return { screens: screens.length, pressed, gone };
  },
};

/** The same in Lifting, which moved over on Dec 31. */
export const liftPressesScenario = { name: 'lifting\'s plain buttons do what they say', run: (p, base, device) => pressesScenario.run(p, base, device, { screens: LIFTING, kept: LIFTER, least: LEAST_LIFTING }) };
