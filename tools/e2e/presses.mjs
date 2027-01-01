/**
 * Every plain button does what it says (src/kit/press, ADR 0145): each one the kit drew (data-part="atom.action") is pressed, on a fresh page after any press that changed something, and what happened is compared with its data-does.
 * Three things are looked at: what is kept on the phone, what left the app (the clipboard, a share, a file), and what stands on the screen.
 *   node tools/look/ask.mjs run tools/e2e/run.mjs --only "buttons do"        node tools/look/ask.mjs run tools/e2e/presses-plants.mjs puts lies in: each has to be seen
 * Not seen: a wrong word between open and run, what an open or a run does later than the first thing it shows, a lie on a button no screen here shows, and what is kept in a database of its own (rides).
 */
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

/** Before the page's own scripts: what leaves the app is written down and goes nowhere, and nobody is asked over the network. */
const DOORS = `(() => { if (!location.protocol.startsWith('http')) return; window.__sent = [];
  addEventListener('beforeunload', (e) => e.stopImmediatePropagation()); /* a press may start a ride, and a ride asks "Leave site?": nobody answers, and the browser hangs (Dec 31, twice; Hold met it too) */
  window.confirm = () => true; window.alert = () => {}; window.prompt = () => null; const gone = (what) => async () => { window.__sent.push(what); };
  for (const [k, v] of Object.entries(${JSON.stringify(KEPT)})) if (!localStorage.getItem(k)) localStorage.setItem(k, v);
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

/** What is wrong with one press, in words; '' when it did what it says. @param {string} does @param {object} a before @param {object} b after */
export function unlike(does, a, b) {
  const lost = Object.keys(a.kept).filter((k) => a.kept[k].length > 2 && (b.kept[k] ?? '').length <= 2), kept = JSON.stringify(a.kept) !== JSON.stringify(b.kept), moved = a.up !== b.up, sent = b.sent > a.sent;
  if (lost.length && !['delete', 'discard', 'undo'].includes(does)) return `takes ${lost.join(', ')} away and doesn't say so`;
  if (sent && does !== 'send') return 'takes something out of the app and doesn\'t say so';
  if (a.open !== null && b.open !== null && a.open === b.open) return 'says that it opens or shuts something, and says the same after';
  if (does === 'send' && !sent) return 'sends nothing';
  if (does === 'delete' && !lost.length) return 'says something is gone for good, and nothing is gone';
  if (['open', 'save', 'undo', 'discard'].includes(does) && !moved && !kept) return `nothing changed`;
  return '';
}

/** Fewer than this and a screen no longer shows what it did: 16 were met on the first six screens (Dec 31), of about 75 in the app. The rest stand in a ride, on its summary or further into dinner. */
const LEAST = 16;
/** It takes about 20 s. A walk that stands still says where, before it takes the whole run with it. */
const MOST_MS = 120000;

export const pressesScenario = {
  name: 'the plain buttons do what they say',
  async run(p, base, device, o = {}) {
    if (device && !device.metrics.mobile) return { skipped: 'a press is the same on every size' };
    let late; const cut = new Promise((_, no) => { late = setTimeout(() => no(new Error(`no end after ${MOST_MS / 1000} s, at ${p.doing}`)), MOST_MS); });
    try { return await Promise.race([pressesScenario.walk(p, base, o), cut]); } finally { clearTimeout(late); }
  },
  async walk(p, base, { screens = PRESSED, plant } = {}) {
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: DOORS });
    const bad = [], gone = []; let pressed = 0;
    for (const [where, at, further] of screens) {
      const url = `${base}${at}`;
      /** Loaded again where only the part after # would change, as by-keys.mjs does: to an empty page and back hung (Dec 31). */
      const open = async () => {
        if ((await p.evaluate('window.__old = 1, location.href')).split('#')[0] === url.split('#')[0]) { await p.evaluate(`history.replaceState(null, '', ${JSON.stringify(url)})`); await p.send('Page.reload'); } else await p.go(url);
        await p.waitFor(`!window.__old && document.readyState === 'complete' && document.querySelectorAll('button').length > 0`, where); await wait(400);
        await p.evaluate(`localStorage.clear(); for (const [k, v] of Object.entries(${JSON.stringify(KEPT)})) localStorage.setItem(k, v); ${further} ${plant ?? ''}; ${EYES}`); await wait(100);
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
    if (screens === PRESSED && pressed < LEAST) bad.push(`only ${pressed} buttons pressed${gone.length ? `; gone when it came to them: ${gone.join(', ')}` : ''}`);
    if (bad.length) throw Object.assign(new Error(bad.join('\n')), { found: true });
    return { screens: screens.length, pressed, gone };
  },
};
