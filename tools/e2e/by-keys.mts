/**
 * By key, on every screen a person opens before and after a workout: what is pressed keeps its place, and a box over the page takes it, holds it, shuts by Escape and gives it back. Nobody could see this
 * go wrong: a tap by a finger doesn't show it, no name or color is wrong, and the checker most people use (axe) finds nothing on a page that loses the place at every press (Dec 31, 2026). Whoever goes
 * by key, by switch or by ear starts again at the top each time.
 *   node tools/look/ask.mts run tools/e2e/run.mts --only "by key"        node tools/look/ask.mts run tools/e2e/by-keys-plants.mts puts faults in: each has to be seen
 */
import { readFileSync } from 'node:fs';

const WEEK = JSON.parse(readFileSync(new URL('../look/lifting-week.json', import.meta.url), 'utf8'));
const wait = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
const CODES = { Tab: 9, Enter: 13, Escape: 27, Space: 32 };
/** One press, as a keyboard sends it. */
async function press(p, key) {
  const text = { Enter: '\r', Space: ' ' }[key], ev = { key: key === 'Space' ? ' ' : key, code: key, windowsVirtualKeyCode: CODES[key] };
  await p.send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', ...ev, ...(text && { text }) });
  await p.send('Input.dispatchKeyEvent', { type: 'keyUp', ...ev });
  await wait(60);
}
const lift = `document.documentElement.dataset.ready === 'strength'`, there = `document.readyState === 'complete'`;
/** Where, and when it stands; how to get further in, when that stands, and the one button walked there: in a workout most of the others are the workout itself. */
type Screen = [name: string, at: string, ready: string, further?: { then?: string, stands?: string, only?: string, round?: string, out?: string }];
export const SCREENS: Screen[] = [
  ['today', 'today.html', there], ['lifting', 'strength.html?look=u4a', lift], ['plan settings', 'strength.html#settings', `${lift} && !document.getElementById('settings-panel').hidden`],
  ['your gear', 'strength.html#gear', `${lift} && !document.getElementById('gear').hidden`],
  ['the week', 'strength.html#week', `${lift} && !document.getElementById('week-panel').hidden`], ['in a workout', 'strength.html?look=u4a', lift, { then: `document.getElementById('start').click()`, stands: `document.getElementById('finish').checkVisibility()`, only: '#finish' }],
  ['a stopped workout', 'strength.html?look=u4a', lift, { then: `{ const seen = (s) => [...document.querySelectorAll(s)].find((b) => b.checkVisibility()), t = setInterval(() => { if (seen('#still')) return clearInterval(t); ([...document.querySelectorAll('#ask-box button')].find((b) => b.innerText.trim() === 'No') ?? seen('#count-wait') ?? seen('#more') ?? seen('#done'))?.click(); }, 400); document.getElementById('start').click(); }`, stands: `!document.getElementById('still').hidden`, round: '#still, #buddy-mic' }], ['the ride’s start', 'ride.html', `${there} && Boolean(document.getElementById('demo'))`],
  ['in a ride', 'ride.html', `${there} && Boolean(document.getElementById('demo'))`, { then: `document.getElementById('demo').click()`, stands: `document.body.dataset.riding === 'true' && document.getElementById('effort-up').checkVisibility({ opacityProperty: true })`, only: '#effort-up', out: `for (const id of ['pause', 'start', 'start']) document.getElementById(id).click()` }], ['dinner', 'dinner.html', there],
];
/**
 * What is wrong today, said by its name. The list only gets shorter: one that is no longer wrong stops the release too, until its line is taken out here.
 * @type the fault as the check says it, and why it is still there
 */
export const KNOWN: Record<string, string> = {};

/** In-page: what can be pressed now, a number each; and what stands after a press. */
const EYES = `(() => {
  const CTL = 'button, a[href], summary, select, input:not([type=hidden]), textarea, [role=button], [role=tab], [role=switch], [role=radio]', BOX = 'dialog[open], [role=dialog], [role=alertdialog]';
  const flat = (t) => (t ?? '').replace(/\\s+/g, ' ').trim(), up = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const name = (e) => flat(e.getAttribute('aria-label') || [...(e.labels ?? [])].map((l) => l.innerText).join(' ') || e.innerText || e.title).slice(0, 48);
  const same = (e) => (e.id ? '#' + e.id : e.localName + ' ' + name(e).replace(/[\\d.,:]+/g, '0')); /* a count in its words may change with the press */
  const boxes = () => [...document.querySelectorAll(BOX)].filter(up);
  window.__keys2 = {
    list: () => [...document.querySelectorAll(CTL)].filter((e) => up(e) && !e.disabled && !e.closest('#google')).map((e) => ({ same: same(e), name: name(e), leaves: e.localName === 'a' && !/^#/.test(e.getAttribute('href')), words: /^(text|search|number|password|email|)$/.test(e.type ?? 'x') && e.matches('input, textarea'), pick: e.localName === 'select', tick: /checkbox|radio/.test(e.type ?? '') || e.localName === 'summary' })),
    to: (n) => { const e = [...document.querySelectorAll(CTL)].filter((x) => up(x) && !x.disabled && !x.closest('#google'))[n]; if (!e) return null; e.focus(); window.__was = { e, same: same(e), boxes: boxes().length, at: location.href }; return document.activeElement === e ? same(e) : null; },
    after: () => { const w = window.__was, a = document.activeElement, nowhere = !a || a === document.body || a === document.documentElement || !up(a), b = boxes();
      return { nowhere, on: a && !nowhere ? same(a) : '', twin: !w.e.isConnected && [...document.querySelectorAll(CTL)].some((x) => up(x) && same(x) === w.same), opened: b.length > w.boxes, inBox: Boolean(a?.closest(BOX)), moved: location.href !== w.at, boxes: b.length, box: name(b.at(-1) ?? document.body) }; },
  }; return true; })()`;

/** @returns every fault of one screen, in words */
async function walk(p, base, [where, at, ready, { then, stands, only, round, out } = {}]: Screen, plant, last): Promise<{ bad: string[], missed: string[] }> {
  const bad = new Set<string>(), url = `${base}${at}`;
  /** Fresh each time: loaded again where only the part after # would change, since that alone draws nothing anew. */
  const open = async () => {
    const bare = (u) => u.split('#')[0], now = await p.evaluate('window.__old = 1, location.href');
    if (bare(now) === bare(url)) { if (now !== url) await p.evaluate(`history.replaceState(null, '', ${JSON.stringify(url)})`); await p.send('Page.reload'); } else await p.go(url);
    await p.waitFor(`!window.__old && ${ready}`, where); await wait(500);
    if (then) { await p.evaluate(then, { userGesture: true }); await p.waitFor(stands, `${where}, further in`).catch(async (e) => { throw new Error(`${e.message}; saved by then: ${await p.evaluate(`Object.entries(localStorage).map(([k, v]) => k + ' ' + v.slice(0, 700)).join(' | ')`)}`); }); await wait(500); } if (plant) await p.evaluate(plant); await p.evaluate(EYES);
  };
  await open();
  if (round) { // a screen over the page nobody opened by a button of its own: Tab goes round it, there and back
    const at = []; for (let i = 0; i < 9; i += 1) { await press(p, 'Tab'); at.push(await p.evaluate(`document.activeElement.closest(${JSON.stringify(round)}) ? document.activeElement.id : ''`)); }
    return { bad: at.every(Boolean) && new Set(at).size > 1 ? [] : [`${where}: Tab leaves it, or stands still: ${at.map((x) => x || 'outside').join(', ')}`], missed: [] };
  }
  const all = await p.evaluate('window.__keys2.list()');
  if (only && !all.some((c) => c.same === only)) throw new Error(`${where}: nothing there is ${only}`);
  const missed = [], /* the same button by its name, wherever it stands now */ to = (n, c) => p.evaluate(`(() => { const l = window.__keys2.list().map((x) => x.same), same = ${JSON.stringify(c.same)}, n = l[${n}] === same ? ${n} : l.indexOf(same); return n < 0 ? null : window.__keys2.to(n); })()`);
  for (const [n, c] of all.entries()) {
    if (c.leaves || c.words || c.pick || (only && c.same !== only)) continue;
    p.doing = `${where}, "${c.name}" by key`;
    if (!(await p.evaluate(`Boolean(window.__keys2)`).catch(() => false)) || (await to(n, c)) !== c.same) { await open(); if ((await to(n, c)) !== c.same) { missed.push(`${where}: "${c.name}"`); continue; } }
    await press(p, c.tick ? 'Space' : 'Enter'); await wait(260);
    const r = await p.evaluate('window.__keys2?.after() ?? null').catch(() => null);
    if (!r) { await open(); continue; } // on to another page
    if (r.nowhere && r.twin) bad.add(`${where}: "${c.name}" is drawn anew when it is pressed, and the place on it is lost`);
    if (r.opened && !r.moved) {
      if (!r.inBox) bad.add(`${where}: "${c.name}" opens a box, and the place stays outside it`);
      else {
        let out = 0; for (let i = 0; i < 8; i += 1) { await press(p, 'Tab'); const s = await p.evaluate('window.__keys2.after()'); if (!s.nowhere && !s.inBox) out += 1; }
        if (out) bad.add(`${where}: Tab leaves the box "${c.name}" opened while it is open`);
        await press(p, 'Escape'); await wait(260);
        const s = await p.evaluate('window.__keys2.after()');
        if (s.boxes < r.boxes && s.on === c.same && !out) continue; // all as it was: a load less
        if (s.boxes >= r.boxes) bad.add(`${where}: Escape doesn't shut the box "${c.name}" opened`);
        else if (s.on !== c.same) bad.add(`${where}: the box "${c.name}" opened is shut, and the place isn't back on it`);
      }
      await open();
    } else if (r.moved) { await p.evaluate('history.back()'); await wait(350); } // a screen of the same page: back again, a load less for the walks beside this one. Wasn't it one, the next round opens the page anew
    else if (r.opened) await open();
  }
  if (out) { await p.evaluate(out); await wait(300); } // a ride holds on to its page: it is ended first
  if (last) await open(); // left as it was found: the look at every piece on the page comes after
  return { bad: [...bad], missed };
}

/** The walk over some of the screens. Two, because on a full machine one of all of them took 220 s, near where the run gives a walk up. */
const byKeys = (name, own) => ({
  name,
  async run(p, base, _device, { screens = own, plant, known = KNOWN }: { screens?: any; plant?: any; known?: any } = {}) {
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `if (location.protocol.startsWith('http')) for (const [k, v] of Object.entries(${JSON.stringify(WEEK)})) if (!localStorage.getItem(k)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));` });
    const found = [], missed = []; for (const s of screens) { const w = await walk(p, base, s, plant, s === screens.at(-1)); found.push(...w.bad); missed.push(...w.missed); }
    const fresh = found.filter((f) => !Object.hasOwn(known, f)), gone = Object.keys(known).filter((k) => !found.includes(k) && screens.some(([w]) => k.startsWith(`${w}:`)));
    if (fresh.length || gone.length) throw Object.assign(new Error([...fresh, ...gone.map((g) => `mended, so take its line out of KNOWN in tools/e2e/by-keys.mts: ${g}`)].join('\n')), { found });
    return { screens: screens.length, known: found.length, missed };
  },
});
const LIFTING = SCREENS.filter(([, at]) => at.startsWith('strength'));
export const byKeysLiftScenario = byKeys('by key, on Lifting: what is pressed keeps its place, a box holds it and gives it back', LIFTING);
export const byKeysScenario = byKeys('by key, on the other apps: what is pressed keeps its place, a box holds it and gives it back', SCREENS.filter((s) => !LIFTING.includes(s)).reverse());
