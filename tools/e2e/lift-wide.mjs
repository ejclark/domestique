/**
 * Every lifting screen on a laptop and a TV, his own window among them: no words over words, none over a button, no button over another or cut off by the window. With the longest lines
 * there are, on two lines, and with the questions still open. Two faults he met on Dec 30 passed every check, because the finish and the start were only looked at with short lines and nothing to ask:
 * "last time" printed over "Bench press, set 2: 10 reps?", and "Gym buddy can't chat" half over Start. A workout's own sets and rests: lift-screens.mjs.
 *   node tools/look/ask.mjs run tools/e2e/run.mjs --only "no words over words" --shots "{out}"
 */
import { writeFileSync } from 'node:fs';
import { seedOf } from '../finish/seed.mjs';
import { finishOn } from '../finish/open.mjs';
import { PLACES } from '../../src/strength/places.js';
import { SPLITS } from '../../src/strength/program.js';

const wait = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
const READY = `document.documentElement.dataset.ready === 'strength'`;
/** His MacBook's window on Dec 30, with Chrome's bars and without them, a laptop, a larger one, a TV. */
const HIS = [1376, 920]; // and the one of Dec 31, with two bars over it: taller than its width asks for, so a row has the least room there is
const SIZES = [[1270, 730], [1280, 800], [1440, 813], [1512, 860], [1920, 1080]];
/** Page code: what is wrong with the screen that is up. All of it has to be in the window where the page can't scroll. */
export const LOOK = `(() => {
  const W = innerWidth, H = innerHeight, root = document.querySelector('main'), PX = 4;
  const gone = (e) => !e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || (() => { for (let n = e; n && n !== root; n = n.parentElement) if (/inset\\(50%\\)/.test(getComputedStyle(n).clipPath)) return true; return false; })();
  const stuck = (e) => { for (let n = e; n && n !== root; n = n.parentElement) if (/fixed|sticky/.test(getComputedStyle(n).position)) return true; return false; };
  /* the part of it that its scrollers show */
  const shown = (e, r) => { const b = { l: r.left, t: r.top, r: r.right, b: r.bottom }; for (let n = e.parentElement; n && n !== document.body; n = n.parentElement) { const s = getComputedStyle(n); if (s.overflowX === 'visible' && s.overflowY === 'visible') continue; const q = n.getBoundingClientRect(); b.l = Math.max(b.l, q.left); b.t = Math.max(b.t, q.top); b.r = Math.min(b.r, q.right); b.b = Math.min(b.b, q.bottom); } return b.r - b.l > 1 && b.b - b.t > 1 ? b : null; };
  const lines = [], walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const e = n.parentElement; if (!n.data.trim() || e.closest('svg, option, select, script, style') || gone(e)) continue;
    const r = document.createRange(); r.selectNodeContents(n);
    for (const q of r.getClientRects()) { const b = q.width > 2 && shown(e, q); if (b) { const air = (q.bottom - q.top) * 0.2; lines.push({ e, say: n.data.trim().slice(0, 40), b: { ...b, t: b.t + air, b: b.b - air }, stuck: stuck(e), ctl: e.closest('button, a, summary, label') }); } }
  }
  const ctls = [...root.querySelectorAll('button, a[href], summary, select, input')].filter((e) => !gone(e) && e.getClientRects().length && getComputedStyle(e).opacity !== '0').map((e) => ({ e, say: (e.innerText || e.getAttribute('aria-label') || e.id).trim().replace(/\\s+/g, ' ').slice(0, 40), full: e.getBoundingClientRect(), b: shown(e, e.getBoundingClientRect()), stuck: stuck(e) })).filter((c) => c.b);
  const over = (p, q, px = PX) => Math.min(p.r, q.r) - Math.max(p.l, q.l) > px && Math.min(p.b, q.b) - Math.max(p.t, q.t) > px;
  /* .st-tile-go, .st-day-go: the clear button that is the whole of a lift's tile or row, its words with it. A button on that tile has to be the one a press lands on */
  const lands = (c) => { const top = document.elementFromPoint((c.b.l + c.b.r) / 2, (c.b.t + c.b.b) / 2); return !top || c.e.contains(top) || top.contains(c.e); };
  const tile = (a, b) => (a.e.matches('.st-tile-go, .st-day-go') ? lands(b) : b.e.matches('.st-tile-go, .st-day-go') && lands(a));
  const kin = (a, b) => a === b || a.contains(b) || b.contains(a), bad = new Set();
  lines.forEach((a, i) => { for (const b of lines.slice(i + 1)) if (a.e !== b.e && a.stuck === b.stuck && over(a.b, b.b)) bad.add('"' + a.say + '" over "' + b.say + '"'); });
  for (const a of lines) for (const c of ctls) if (!kin(a.e, c.e) && a.ctl !== c.e && a.stuck === c.stuck && !c.e.matches('.st-tile-go, .st-day-go') && over(a.b, c.b)) bad.add('"' + a.say + '" over the button "' + c.say + '"');
  ctls.forEach((a, i) => { for (const b of ctls.slice(i + 1)) if (!kin(a.e, b.e) && a.stuck === b.stuck && over(a.b, b.b) && !tile(a, b)) bad.add('the button "' + a.say + '" over "' + b.say + '"'); });
  const still = !$scrolls();
  function $scrolls() { const d = document.scrollingElement; return d.scrollHeight > d.clientHeight + 1 && getComputedStyle(document.documentElement).overflowY !== 'hidden'; }
  const foot = document.getElementById('summary').hidden ? ctls : ctls.filter((c) => ['again', 'sum-copy', 'sum-under', 'sum-not'].includes(c.e.id) || c.e.closest('#hard, #sum-open')); // the finish has more under its first screen
  for (const c of foot) if (c.full.left < -1 || c.full.right > W + 1 || (still && (c.full.top < -1 || c.full.bottom > H + 1))) bad.add('the button "' + c.say + '" is cut off by the window');
  return { bad: [...bad], n: lines.length + ctls.length };
})()`;

/** The rows the start's left column can have, at their longest, as the page's own code words them. */
const SAYS = { 'today-did': 'Done today: 1 set of Easy day, ended early.', 'left-row': ['1 lift left in Easy day ›', 'Open today'], 'buddy-row': ["Gym buddy can't chat", "Add the Claude key: ride page, Preflight, Coach's voice."], 'easy-row': null, 'bonus-row': null };
const WITH = [[], ['buddy-row'], ['today-did', 'left-row'], ['today-did', 'left-row', 'buddy-row'], ['today-did', 'left-row', 'buddy-row', 'easy-row'], ['easy-row', 'buddy-row'], ['today-did', 'bonus-row', 'buddy-row']];
const put = (rows) => `(() => { const says = ${JSON.stringify(SAYS)}, on = ${JSON.stringify(rows)};
  for (const id of Object.keys(says)) { const e = document.getElementById(id), up = on.includes(id);
    if (id === 'today-did') { e.textContent = up ? says[id] : ''; continue; }
    if (id === 'buddy-row') e.dataset.tone = up ? 'warn' : 'on'; else e.hidden = !up;
    if (up && says[id]) { e.querySelector('b').textContent = says[id][0]; e.querySelector('span').textContent = says[id][1]; } } })()`;
/** The finish, each at its hardest: [the title, the line of result, a set that never got its count is asked about]. */
const ENDS = [['Bench and rows done', 'Row: 1 rep more than last time', true], ['Thighs and calves done', 'Single-leg Romanian deadlift: 12 reps more than last time', true], ['Bench and rows done', 'Close-grip press: 5 lb more than last time', false], ['Easy day done', '12 sets in 31 minutes', true]];

export const liftWideScenario = {
  name: 'no words over words and no button cut off, on every lifting screen at a laptop’s and a TV’s size',
  long: true,
  async run(p, base) {
    const bad = [], seen = new Map(); let looked = 0; // the same fault at several sizes is told once
    await p.send('Emulation.setTouchEmulationEnabled', { enabled: false });
    const shot = async (n) => { if (process.env.SHOTS) writeFileSync(`${process.env.SHOTS}/wide-${n.replace(/[^a-z0-9]+/gi, '-')}.png`, Buffer.from((await p.shot({ format: 'png' })).data, 'base64')); };
    /** At every size, as it stands. */
    const look = async (what, prepare = null, sizes = SIZES) => {
      for (const [width, height] of sizes) {
        await p.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }); await wait(120);
        if (prepare) await p.evaluate(prepare);
        const v = await p.evaluate(LOOK); looked += 1; p.doing = `${what} at ${width}x${height}`;
        if (v.n < 3) bad.push(`${what} at ${width}x${height}: nothing on the screen`);
        if (v.bad.length) { for (const b of v.bad) seen.set(`${what}: ${b}`, [...(seen.get(`${what}: ${b}`) ?? []), `${width}x${height}`]); await shot(`${what}-${width}`); } else if (width === 1270) await shot(`${what}-${width}`);
      }
    };
    // the finish, with a set that never got its count: opened once, then worded at its longest
    const seed = seedOf({ days: 24 }), open = seed.open.session.log.filter((r) => r.kind === 'work')[1]; Object.assign(open, { unsure: true, set: 2 });
    await finishOn(p, base, seed);
    for (const [title, line, asks] of ENDS) await look(`the finish, "${line}"${asks ? ', a set still open' : ''}`, `(async () => { const m = await import(new URL('src/strength/finish/scene-end.js', document.baseURI).href), $ = (id) => document.getElementById(id);
      $('sum-title').textContent = ${JSON.stringify(title)}; $('sum-title').setAttribute('style', '--letters: ' + m.lettersInTwo(${JSON.stringify(title)})); m.sayLine ? m.sayLine(${JSON.stringify(line)}) : $('sum-line').textContent = ${JSON.stringify(line)};
      $('sum-copy').hidden = false; $('sum-weights').textContent = '3 of 6 lifts go up next time, 1 of 6 start lighter'; const h = document.querySelector('#hard h2'); if (h && !h.querySelector('small')) h.append(Object.assign(document.createElement('small'), { textContent: ' Say a number' }));
      if (!$('sum-open').children.length) throw new Error('no set is asked about'); $('sum-open').hidden = ${!asks}; })()`);
    // the first screen, and every other one with an address of its own; a workout's are looked at in lift-screens.mjs
    const to = async (hash, more = '') => { await p.evaluate(`window.old = true; location.href = 'strength.html?v=${looked}${more}${hash}'`).catch(() => {}); await p.waitFor(`!window.old && ${READY}`, `the lifting page at ${hash || 'its start'}`); await wait(300); };
    await to('');
    for (const rows of WITH) await look(`the start once today is done, with ${rows.join(', ') || 'nothing more'}`, put(rows));
    for (const place of [...PLACES.filter((x) => !['workout', 'demo', 'done'].includes(x)), 'how-goblet-squat', 'how-sl-rdl', 'position-split-squat']) {
      await p.evaluate(`location.hash = '#${place}'`); await wait(500);
      if ((await p.evaluate('location.hash')) !== `#${place}`) { bad.push(`#${place} didn't open`); continue; }
      await look(`#${place}`);
    }
    // the days with the longest names, before anything is lifted
    for (const day of ['u4a', 'l4a', 'easy']) {
      await p.evaluate(`localStorage.clear(); sessionStorage.clear()`); await to('', `&look=${day}`);
      for (const rows of WITH) await look(`the start on ${day} with ${rows.join(', ') || 'nothing more'}`, put(rows));
    }
    // and every workout there is, in the window where a row is narrowest: one of them had its weight pushed out of the page, and it was none of the three above (Dec 31)
    for (const [days, all] of [[4, ['u4a', 'l4a', 'u4b', 'l4b', 'easy', 'bonus']], [3, SPLITS[3].days], [2, SPLITS[2].days]]) for (const kit of days === 4 ? [{}, { pullbar: true }] : [{}]) {
      await p.evaluate(`(async () => { const { KEY } = await import('./src/strength/store.js'); localStorage.setItem(KEY, JSON.stringify({ days: ${days}, startAt: Date.now(), planAt: Date.now(), gearSeen: true, kit: ${JSON.stringify(kit)}, lifts: Object.fromEntries(['db-bench', 'incline-press', 'cs-row', 'row', 'curl', 'rdl'].map((ex) => [ex, { weight: 52.5, reps: 10, guess: false }])), sessions: [], usual: { at: 1, weights: {} } })); })()`);
      for (const day of all) { await to('', `&look=${day}`); await look(`the start on ${day}, ${days} days${kit.pullbar ? ', with a bar' : ''}`, null, [HIS]); }
    }
    await p.evaluate(`localStorage.clear(); sessionStorage.clear()`);
    for (const [what, sizes] of seen) bad.push(`${what} (${sizes.join(', ')})`);
    if (bad.length) throw new Error(`${bad.length} of ${looked}: ${bad.slice(0, 14).join('; ')}`);
    return { looked };
  },
};
