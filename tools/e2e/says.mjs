/**
 * Every message on the screen appears for real, and what is heard is what shows (src/kit/say, ADR 0152). In a real browser, by the way each one comes about:
 *   an answer to a press: it shows, its words are the ones meant, and a screen reader is handed them once; drawn again with nothing new, it says nothing;
 *   notes that come by themselves, several at the same moment: one shows, the most important; the rest are one press away; in a ride none of them covers a number or Pause.
 *   node tools/look/ask.mts run tools/e2e/run.mts --only "what it says" --pieces        node tools/look/ask.mts run tools/e2e/says-plants.mts puts faults in: each has to be seen
 *   node tools/look/ask.mts run tools/e2e/says.mts --out "{out}"   the pile-ups as pictures, and what stood on each
 * Not seen: a real screen reader (this listens as one is told to by the page), and the notes only a Bluetooth sensor brings by itself.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });

/** The phone that everything goes wrong on: no voice, a screen that falls asleep, and no room for the ride when window.__full says so. A newer version is live when __newer is set. */
export const PHONE = (more = '') => `if (location.protocol.startsWith('http')) {
  addEventListener('beforeunload', (e) => e.stopImmediatePropagation());
  if (!sessionStorage.getItem('says')) { localStorage.clear(); sessionStorage.setItem('says', 'on'); }
  { const r = sessionStorage.getItem('ridden'); if (r) { localStorage.setItem('ride-coach:current-log', r); sessionStorage.removeItem('ridden'); } }
  const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (sessionStorage.getItem('full') && this === localStorage && (sessionStorage.getItem('full') === 'all' || k === 'ride-coach:current-log')) throw new DOMException('no room', 'QuotaExceededError'); return set.call(this, k, v); };
  const real = window.fetch; window.fetch = (u, o) => (String(u).endsWith('version.json') ? Promise.resolve(new Response(JSON.stringify({ version: (sessionStorage.getItem('newer') ? 'bbbbbbb' : 'aaaaaaa') + ' 2026-12-31T00:00Z' }))) : real(u, o));
  const built = () => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'data:text/css,?v=aaaaaaa'; l.setAttribute('href', 'styles.css?v=aaaaaaa'); document.head.prepend(l); };
  if (document.head) built(); else new MutationObserver((_, o) => { if (document.head) { o.disconnect(); built(); } }).observe(document, { childList: true, subtree: true });
  ${more}
}`;
const DEAD = `Object.defineProperty(Navigator.prototype, 'wakeLock', { value: undefined, configurable: true }); delete Navigator.prototype.wakeLock; Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true }); delete window.SpeechSynthesisUtterance;`;

/** In-page: the notes that show, and where they and the things they may never cover stand. */
const NOTES = `(() => {
  const up = (e) => Boolean(e) && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }), at = (e) => { const r = e.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right) }; };
  const notes = [...document.querySelectorAll('#notes > :not(.notes-more, #platform-note), #platform-note > *, #warn, #ride-note, #update-note, .warn:not(#notes *, #platform-note *)')].filter(up).map((e) => ({ words: e.innerText.replace(/\\s+/g, ' ').trim(), ...at(e) }));
  const keep = ['pause', 'start'].map((id) => document.getElementById(id)).filter(up).map((e) => ({ what: e.innerText.trim().split('\\n')[0] || e.id, ...at(e) }));
  return { notes, keep, more: [...document.querySelectorAll('.notes-more')].filter(up).map((e) => e.innerText.trim()).join(), high: innerHeight, tall: document.documentElement.scrollHeight, riding: document.body.dataset.riding === 'true', paused: document.body.dataset.paused === 'true' };
})()`;

/** A ride that was under way when the page closed, with power and heart rate on it: gone on with, neither strap nor pedals are there. */
async function strandedRide(p, base) {
  await p.evaluate(`sessionStorage.removeItem('full'); sessionStorage.removeItem('newer'); localStorage.clear()`).catch(() => {});
  await p.go(`${base}ride.html?ride=${Date.now()}`);
  await p.waitFor(`document.readyState === 'complete' && !document.documentElement.dataset.bootFailed && Boolean(document.getElementById('start')) && document.getElementById('pf-summary').textContent.length > 0`, 'the ride page');
  await p.evaluate(`document.getElementById('start').click()`, { userGesture: true });
  await p.waitFor(`document.body.dataset.riding === 'true'`, 'a ride without sensors');
  await p.waitFor(`(JSON.parse(localStorage.getItem('ride-coach:current-log') ?? '{}').samples ?? []).length > 4`, 'the ride to be written down', 20000);
  await p.evaluate(`{ const k = 'ride-coach:current-log', d = JSON.parse(localStorage.getItem(k)); for (const s of d.samples) Object.assign(s, { watts: 150, hr: 120 }); sessionStorage.setItem('ridden', JSON.stringify(d)); }`);
  await p.send('Page.reload');
  await p.waitFor(`Boolean(document.querySelector('[data-finish-act="resume"]')?.checkVisibility())`, 'the ride to be offered again'); await wait(1000); // a tap right after it came up is taken for a slip
}

/** Each pile: how several features come to speak at the same moment. */
export const PILES = {
  'in a ride gone on with': async (p, base) => {
    await strandedRide(p, base);
    await p.evaluate(`sessionStorage.setItem('full', 'log'); document.querySelector('[data-finish-act="resume"]').click()`, { userGesture: true });
    await p.waitFor(`document.body.dataset.riding === 'true'`, 'the ride to go on'); await wait(12500); // two saves without room
  },
  'the same ride, paused': async (p) => {
    await p.evaluate(`document.getElementById('pause').click()`, { userGesture: true }); await wait(1500);
  },
  'after a ride, with a newer version': async (p, base) => {
    await strandedRide(p, base);
    await p.evaluate(`sessionStorage.setItem('newer', '1'); document.querySelector('[data-finish-act="discard"]').click()`, { userGesture: true }); await wait(900);
    await p.evaluate(`document.dispatchEvent(new Event('visibilitychange'))`); await wait(1500);
  },
};

/** In-page: what a screen reader would be handed, as the page's own marks tell it. A region counts only once it was there and to be seen before its words changed; behind a box that holds the page back, none does. */
const EAR = `{ window.__heard = []; let known = new Set(); const KIND = { status: 'polite', log: 'polite', alert: 'assertive' };
  const live = (n) => { for (n = n.nodeType === 1 ? n : n.parentElement; n; n = n.parentElement) { const l = n.getAttribute('aria-live') ?? KIND[n.getAttribute('role')]; if (l === 'off') return null; if (l) return n; } return null; };
  const there = (r) => { const d = [...document.querySelectorAll('dialog[open]')].findLast((x) => x.matches(':modal')); return r.isConnected && r.checkVisibility() && (!d || d.contains(r)); };
  new MutationObserver((list) => { const told = new Map();
    for (const m of list) { if (m.type === 'attributes' || (m.type === 'childList' && !m.addedNodes.length)) continue;
      const r = live(m.target); if (r && known.has(r) && there(r)) { const one = r.getAttribute('role') === 'log' && m.type === 'childList'; told.set(one ? m.addedNodes[0] : r, one ? [...m.addedNodes].map((n) => n.textContent).join(' ') : r.textContent); }
      if (!r) for (const n of m.addedNodes) if (n.nodeType === 1) for (const a of [n, ...n.querySelectorAll('[role="alert"]')]) if (a.getAttribute('role') === 'alert' && there(a)) told.set(a, a.textContent); }
    for (const w of told.values()) if (w.trim()) window.__heard.push(w.replace(/\\s+/g, ' ').trim());
    known = new Set([...document.querySelectorAll('[aria-live], [role="status"], [role="log"], [role="alert"]')].filter(there));
  }).observe(document, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['hidden', 'open', 'class', 'role', 'aria-live', 'data-riding', 'data-page'] }); }`;
/** A clipboard that takes it, or doesn't; nobody is asked over the network. */
const DOORS = `Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { if (window.__refuse) throw new Error('no'); } } }); navigator.share = async () => {};
  { const ask = window.fetch; window.fetch = (u, o) => (new URL(u?.url ?? u, location.href).origin === location.origin ? ask(u, o) : Promise.resolve(new Response('{}', { status: 401 }))); }`;
const SHOW = `for (const d of document.querySelectorAll('details')) d.open = true;`, click = (id) => `document.getElementById('${id}').click();`, type = (id, v) => `{ const i = document.getElementById('${id}'); i.value = '${v}'; i.dispatchEvent(new Event('change', { bubbles: true })); }`;
/** The answers: [what, where, what he does there, the line, its words, the same once more? 'same': then it is heard again]. A page is opened once for all that stand on it. */
export const ANSWERS = [
  ['Copy diagnostics', 'ride.html#build', click('diag-copy'), '#diag-note', /^Copied .* KB\./, 'same'],
  ['the same, refused', 'ride.html#build', `window.__refuse = true; ${click('diag-copy')}`, '#diag-note', /^Couldn't copy here/, 'same'],
  ['laps by themselves', 'ride.html#prefs', type('auto-lap-unit', 'min'), '#auto-lap-said', /^A lap closes every/],
  ['a lap too long', 'ride.html#prefs', type('auto-lap', '9999'), '#auto-lap-said', /^From 1 to 180\./, 'same'],
  ['a heart rate too high', 'ride.html#prefs', type('max-hr', '9999'), '#wrong-max-hr', /^From \d+ to \d+\./, 'same'],
  ['a file that is no ride', 'ride.html#prefs', `{ const d = new DataTransfer(), i = document.getElementById('fit-files'); d.items.add(new File(['x'], 'x.fit')); i.files = d.files; i.dispatchEvent(new Event('change', { bubbles: true })); }`, '#fit-result', /^No Garmin rides found/],
  ['no key for intervals.icu', 'ride.html#prefs', click('icu-connect'), '#icu-head', /^Paste your API key first/],
  ['the wrong kind of key', 'ride.html#prefs', `document.getElementById('talk-key').value = 'zzz'; ${click('talk-save')}`, '#talk-state', /\w{3}/],
  ['the code of a friend', 'ride.html#try-link', `{ const on = document.querySelector('input[data-lab="link"]'); if (on && !on.checked) on.click(); document.getElementById('link-join').click(); document.getElementById('ls-code').value = 'zzz'; setTimeout(() => document.getElementById('ls-use').click(), 600); }`, '#ls-say', /Try again|code/i],
  ['dinner, copied', 'dinner.html', `document.querySelector('[data-act="picks"]').click()`, '#copied2', /^Copied\.$/, 'same'],
  ['a measure that can\'t be', 'strength.html#measure', `${type('tape-arm', '99')} ${click('tape-save')}`, '#tape-said', /^Nothing saved yet: the arm/, 'same'],
  ['the week, no room', 'today.html#week', `sessionStorage.setItem('full', 'all'); document.querySelector('.td-go').click();`, '.td-warn', /^This phone didn.t keep it/],
];
const MOST_MS = 100000;

export const saysScenario = {
  name: 'what it says is seen, and heard once; of several notes one shows',
  async run(p, base, device, o = {}) {
    if (device && !device.metrics.mobile) return { skipped: 'the same on every size' };
    let late; const cut = new Promise((_, no) => { late = setTimeout(() => no(new Error(`no end after ${MOST_MS / 1000} s, at ${p.doing}`)), MOST_MS); });
    const bad = []; try { return await Promise.race([saysScenario.walk(p, base, o, bad), cut]); } catch (e) { if (!e.found && bad.length) e.message = `${e.message}\nbefore that: ${bad.join('\n')}`; throw e; } finally { clearTimeout(late); }
  },
  /** plant: put into every page once it stands; answers: fewer of them; piles: names of PILES; shot: takes a picture of a pile. */
  async walk(p, base, { plant = '', answers = ANSWERS, piles = Object.keys(PILES), shot = null }                                                             = {}, bad = []) {
    const met = { answers: [], piles: {} }, no = (ok, why) => { if (!ok) bad.push(`${p.doing}: ${why}`); return ok; };
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: PHONE(`${piles.length ? DEAD : ''} ${DOORS} ${EAR} `) });
    let on = '';
    for (const one of answers) {
      const at = one[1]; p.doing = one[0];
      if (on !== at) { await open(p, `${base}${at.split('#')[0]}?says=${met.answers.length}#${at.split('#')[1] ?? ''}`, at, plant); on = at; }
      await answer(p, one, no, met.answers);
    }
    for (const name of piles) await pile(p, base, name, { plant, shot, no, met: met.piles });
    if (bad.length) throw Object.assign(new Error(bad.join('\n')), { found: true, met });
    return met;
  },
};

/** The page that answers stand on, with everything folded open. */
async function open(p, url, at, plant) {
  await p.go(url);
  await p.waitFor(`document.readyState === 'complete' && document.querySelectorAll('button').length > 0`, at); await wait(700);
  await p.evaluate(`${SHOW} ${plant}`); await wait(at === 'dinner.html' ? 0 : 300);
  if (at === 'dinner.html') await pickDinner(p);
}
/** Dinner answers only once the dishes have been gone through. */
async function pickDinner(p) {
  await p.evaluate(`document.querySelector('[data-act="begin"]').click()`);
  for (let i = 0; i < 10; i += 1) { await wait(260); await p.evaluate(`document.querySelector('#v2')?.click()`); }
  await wait(300);
  for (const a of ['done', 'solo']) { await p.evaluate(`document.querySelector('[data-act="${a}"]')?.click()`); await wait(500); }
  await p.evaluate(SHOW);
}
const lineOf = (sel) => `(() => { const e = document.querySelector(${JSON.stringify(sel)}); return e && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) ? e.innerText.replace(/\\s+/g, ' ').trim() : ''; })()`;
const until = async (look, ok, ms = 4000) => { let v; for (let i = 0; i < ms / 80; i += 1) { v = await look(); if (ok(v)) return v; await wait(80); } return v; };
/** How what is heard differs from what shows, or ''. */
function unheard(shows, heard) {
  const times = heard.filter((h) => h.includes(shows)).length;
  if (times) return times === 1 ? '' : `"${shows.slice(0, 60)}" is heard ${times} times`;
  return `shows "${shows.slice(0, 60)}", and is not heard${heard.length ? `; heard: ${heard.join(' | ').slice(0, 90)}` : ''}`;
}
/** One answer: it shows, its words are the ones meant, and it is heard once. */
async function answer(p, [what, , act, sel, words, again], no, met) {
  for (const time of again ? ['', ', pressed once more'] : ['']) {
    p.doing = what + time; await p.evaluate(`window.__heard.length = 0`); await p.evaluate(act, { userGesture: true });
    const shows = await until(() => p.evaluate(lineOf(sel)), (v) => words.test(v));
    if (!no(words.test(shows), shows ? `shows "${shows}", and not ${words}` : 'shows nothing')) return;
    await wait(350); const wrong = unheard(shows, await p.evaluate('window.__heard')); no(!wrong, wrong);
    met.push(what + time);
  }
}
const apart = (n, k) => n.bottom <= k.top || n.top >= k.bottom || n.right <= k.left || n.left >= k.right;
/** What each pile has to show besides. */
const PILE_SAYS = {
  'after a ride, with a newer version': (first) => (/discarded/.test(first) ? '' : `he pressed Discard, and the note that answers it isn't the one that shows: "${first}"`),
  'in a ride gone on with': (_, all) => (all.length === 4 && /out of room/.test(all[0]) ? '' : `of no room, no sensors, no voice and no screen lock it shows ${all.join(' | ')}`),
};
/** One pile: one note shows, over nothing he needs, and the button brings each of the others. */
async function pile(p, base, name, { plant, shot, no, met }) {
  p.doing = name; await PILES[name](p, base); if (plant) { await p.evaluate(plant); await wait(600); }
  const s = await p.evaluate(NOTES); met[name] = s.notes.map((n) => n.words); await shot?.(name, s);
  if (!no(s.notes.length > 0, 'nothing shows')) return;
  no(s.notes.length === 1, `${s.notes.length} notes at once: ${s.notes.map((n) => `"${n.words}"`).join(', ')}`);
  for (const n of s.notes) for (const k of s.keep) no(apart(n, k), `"${n.words}" lies over ${k.what}`);
  if (s.riding) no(s.keep.every((k) => k.top >= 0 && k.bottom <= s.high), `${s.keep.filter((k) => k.bottom > s.high).map((k) => k.what)} is pushed off the screen`);
  const others = Number(/^\d+/.exec(s.more)?.[0] ?? 0), all = [...await theOthers(p, others, s.notes.map((n) => n.words), no)];
  no(all.length === others + 1, `it counts ${others} more, and ${all.length - 1} can be reached`); met[name] = all;
  const wrong = PILE_SAYS[name]?.(s.notes[0].words, all); no(!wrong, wrong);
}
/** Every note that the button brings, with those that showed first. */
async function theOthers(p, others, first, no) {
  const all = new Set(first);
  for (let i = 0; i < others; i += 1) {
    await p.evaluate(`window.__heard.length = 0; document.querySelector('.notes-more').click()`); await wait(300);
    const now = await p.evaluate(NOTES); now.notes.forEach((n) => all.add(n.words)); no(now.notes.length === 1, `after ${i + 1} more, ${now.notes.length} show`);
    const h = await p.evaluate('window.__heard'); no(h.length === 1, `the next one is heard ${h.length} times`); no(!/[a-z][A-Z]/.test(h.join()), `two words run together: "${h}"`);
  }
  return all;
}

const mine = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (mine) (async () => { // the pile-ups, as pictures; not awaited at the top, since run.mts takes this file in
  const { PIXEL_6 } = await import('./devices.mjs'), { Cdp, findChrome, launch, serve } = await import('./run.mjs');
  const out = process.argv[process.argv.indexOf('--out') + 1], at = process.argv.indexOf('--root'), site = await serve(at > 0 ? `${process.argv[at + 1]}/`.replace('//', '/') : fileURLToPath(new URL('../../', import.meta.url))), b = await launch(findChrome()), cdp = await Cdp.open(b.ws), p = await cdp.page(PIXEL_6); let n = 0;
  const shot = async (name, s) => { const { data } = await p.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(out, `${n += 1}.png`), Buffer.from(data, 'base64')); console.log(`${n}.png`, name, JSON.stringify(s)); };
  await saysScenario.run(p, site.url, null, { shot }).then((m) => console.log('all well', JSON.stringify(m)), (e) => console.log(e.message));
  cdp.ws.close(); await b.stop(); site.close(); process.exit(0);
})();
