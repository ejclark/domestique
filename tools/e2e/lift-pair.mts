/**
 * Right beside wrong on a lift's how-to page (src/lift-pair.ts), in a real Chrome: two frames as big as each other fill the page, both are drawn from the first moment, they go round in step, the lines come, no
 * words under them, nothing scrolls. What it shows is tested in test/strength/lift-pair.test.ts and test/acceptance/clip-teaches.test.ts.
 *   node tools/look/ask.mts run tools/e2e/lift-pair.mts --out "{out}" [--size phone,360x640,side,laptop,tv] [--only rest] [--all | --lifts rdl,row] [--clip rdl] [--url <the live site>]     the same, with pictures; --clip: a whole round of that lift, 15 a second
 *   ... --only rest --unheard     his question falls in the quarter second in which the microphone is closed
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { worldSource } from '../rehearse/world.ts';
import { fresh } from './lift-mic.mts';
import { HOW } from '../../src/lifter3d/how/index.ts';

const opt = (f, d = null) => (process.argv.includes(f) ? process.argv[process.argv.indexOf(f) + 1] : d);
const must = (ok, why) => { if (!ok) throw new Error(why); };
const LOOK = `(() => { const box = (e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map(Math.round); }, big = document.querySelector('.st-show-big'), halves = [...big.querySelectorAll('.lift-half')];
  return { halves: halves.map(box), kinds: halves.map((h) => h.dataset.kind), inked: halves.map((h) => { const c = h.querySelector('canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 40) n += d[i] + d[i + 1] + d[i + 2] > 120; return n / (d.length / 40); }),
    lines: Boolean(big.querySelector('lift-loop').pair.lines), words: big.querySelectorAll('.st-show-say').length, heard: big.getAttribute('aria-label'), high: document.documentElement.scrollHeight - innerHeight, wide: document.documentElement.scrollWidth - innerWidth, state: big.querySelector('lift-loop').dataset.state, page: [innerWidth, innerHeight] }; })()`;
/** One lift for each kind of line and each side a pair is seen from: what is walked before a release. All of them have their pictures and lines (test/strength/lift-pair.test.ts), and all are walked by hand: --all. */
const KINDS = ['rdl', 'db-bench', 'lateral-raise', 'row', 'incline-press', 'bodyweight-squat', 'calf-raise', 'reverse-lunge', 'band-pull-apart', 'reverse-crunch'], LIFTS = process.argv.includes('--all') ? Object.keys(HOW).filter((id) => HOW[id].pair) : opt('--lifts')?.split(',') ?? KINDS;

async function open(p, base, lift) {
  await p.go(`${base}strength.html#how-${lift}`); await p.waitFor(`document.documentElement.dataset.ready === 'strength'`, 'the lifting page');
  await p.waitFor(`document.querySelector('#tech lift-loop')?.dataset.state === 'plays' && document.querySelector('#tech lift-loop').film?.currentTime > 0 && document.querySelector('#tech lift-loop').pair?.lines`, `${lift}: the clip and its lines`);
}
const stand = (p, t, where = '#tech') => p.evaluate(`new Promise((ok) => { const l = document.querySelector('${where} lift-loop'), v = l.film; l.waitAt = null; v.pause(); const done = () => { l.say(v.currentTime); requestAnimationFrame(() => ok(v.currentTime)); }; if (Math.abs(v.currentTime - ${t}) < 0.01) done(); else { v.addEventListener('seeked', done, { once: true }); v.currentTime = ${t}; } })`);

export const liftPairScenario = {
  name: 'a how-to page shows right beside wrong, in step',
  async run(p, base, device, snap: (...a: any[]) => any = async () => {}) {
    const told: Loose = {};
    for (const lift of LIFTS) {
      await open(p, base, lift); const at = await p.evaluate(LOOK), [a, b] = at.halves, size = ([l, t, r, u]) => [r - l, u - t];
      must(at.kinds.join() === 'right,wrong', at.kinds.join()); must(Math.abs(size(a)[0] - size(b)[0]) <= 1 && a[1] === b[1] && a[3] === b[3] && b[0] >= a[2], `${lift}: ${a} beside ${b}`);
      must(size(a)[1] > at.page[1] * 0.45, `${lift}: ${size(a)[1]} of ${at.page[1]} high`); must(at.high <= 0 && at.wide <= 0, `${lift}: the page scrolls by ${at.high}, ${at.wide}`);
      must(at.inked.every((v) => v > 0.05), `${lift}: drawn ${at.inked}`); must(!at.words && /Right and wrong together/.test(at.heard), `${lift}: ${at.words} words, heard "${at.heard}"`);
      for (const t of [0, 0.75, 2]) { await stand(p, t); await snap(`${lift}-${t}`); } told[lift] = size(a);
    }
    return told;
  },
};

/** Page code: the rest of a workout: what stands where, and the two in the lifter's place. */
const REST = `(() => { const box = (e) => { const b = e?.getBoundingClientRect(); return b?.width ? [b.left, b.top, b.right, b.bottom].map(Math.round) : null; }, q = (s) => document.querySelector(s), over = q('#pair-over'), halves = [...over.querySelectorAll('.lift-half')];
  return { screen: q('#live').dataset.screen, shown: !over.hidden, loop: over.firstElementChild?.dataset.state ?? '', at: over.firstElementChild?.film?.currentTime ?? 0, halves: halves.map(box), inked: halves.map((h) => { const c = h.querySelector('canvas'), d = c.width ? c.getContext('2d').getImageData(0, 0, c.width, c.height).data : []; let n = 0; for (let i = 0; i < d.length; i += 40) n += d[i] + d[i + 1] + d[i + 2] > 60; return n / (d.length / 40 || 1); }),
    lines: Boolean(over.firstElementChild?.pair?.lines), stands: Object.fromEntries(['#stage', '#clock', '.st-load-say', '.st-next-name', '.st-next-target', '#steps', '#skip', '#options'].map((k) => [k, box(q(k))])), page: document.documentElement.scrollHeight - innerHeight }; })()`;

export const liftPairRestScenario = {
  name: 'in a rest, what to avoid is right beside wrong in his place, and nothing else moves',
  async run(p, base, device, snap: (...a: any[]) => any = async () => {}) {
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: worldSource({}) }); await fresh(p, base);
    const run = (ms) => p.evaluate(`rehearsal.run(${ms})`), say = async (t) => { await p.evaluate(`rehearsal.ear.say(${JSON.stringify(t)})`); await run(2500); }, at = () => p.evaluate(REST), wait = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
    const up = () => p.evaluate(`({ s: document.getElementById('live').dataset.screen, ask: !document.getElementById('ask-box').hidden, four: document.querySelectorAll('#steps:not([hidden]) li[data-part]').length > 3, next: document.querySelector('#next .st-next-name')?.textContent ?? '' })`);
    const tap = async (n) => { await p.evaluate(`document.querySelector('#steps li[data-part="${n}"]').click()`); await run(1500); };
    await p.evaluate(`document.getElementById('start').click()`); await run(12000);
    let v; for (let i = 0; i < 240; i += 1) { v = await up(); if (v.s === 'rest' && !v.ask && v.four && /bench/i.test(v.next)) break; if (v.s === 'set') { await run(20000); await say('done'); } else if (v.ask) await say(v.s === 'rest' ? 'yes' : 'no'); else if (v.s === 'ready') await say('ready'); else await run(3000); }
    must(v.s === 'rest' && !v.ask && v.four && /bench/i.test(v.next), `no rest before the bench press with its four lines: ${JSON.stringify(v)}`);
    await tap(1); await snap('rest-step'); const before = await at(); must(!before.shown && before.stands['#stage'], `a step shows him alone: ${JSON.stringify(before)}`);
    await tap(3); await p.evaluate('rehearsal.held = true'); // the line is up for a few seconds only: on a slow machine the film came as the rest went on, and there was nothing left to measure (issue 277)
    await p.waitFor(`document.querySelector('#pair-over lift-loop')?.film?.currentTime > 0 && document.querySelector('#pair-over lift-loop').pair?.lines`, 'right beside wrong in the rest'); await wait(1600); await run(100); await snap('rest-avoid');
    const pair = await at(), [a, b] = pair.halves, [l, t, r, u] = pair.stands['#stage'];
    must(a && b && Math.abs(a[2] - a[0] - b[2] + b[0]) <= 1 && a[1] === b[1] && b[0] >= a[2] && a[0] >= l && b[2] <= r && a[1] >= t - 1 && a[3] <= u + 1, `${a} beside ${b} in ${pair.stands['#stage']}`);
    const kept = await p.evaluate(`(() => { const e = document.getElementById('set-was'); if (e.hidden || !e.getClientRects().length) return null; const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map(Math.round); })()`); must(!kept || kept[3] <= a[1] + 2 || kept[1] >= a[3] || kept[2] <= a[0] || kept[0] >= b[2], `the last set's line, ${kept}, lies under them, ${a}`);
    must(pair.inked.every((n) => n > 0.05), `drawn ${pair.inked}`); const off = Object.keys(before.stands).filter((k) => k !== '#steps' && String(before.stands[k]) !== String(pair.stands[k])); must(!off.length && pair.page <= Math.max(0, before.page), `moved: ${off.map((k) => `${k} ${before.stands[k]} to ${pair.stands[k]}`).join('; ')}, the page by ${pair.page}`);
    await p.evaluate('rehearsal.held = false');
    if (pictures.on) for (const other of LIFTS) { // for the eye: each lift there, as he folds. The line is tapped again for each: the rest goes on by itself
      await tap(3); await p.evaluate(`document.querySelector('#pair-over').innerHTML = '<lift-loop lift="${other}" view="pair" lead></lift-loop>'`);
      await p.waitFor(`document.querySelector('#pair-over lift-loop')?.film?.currentTime > 0 && document.querySelector('#pair-over lift-loop').pair?.lines`, `${other} in the same place`); await stand(p, 3.7, '#pair-over'); await snap(`rest-${other}`);
      await tap(0);
    }
    await tap(0); must(!(await at()).shown, 'the next line brings him back');
    // Chrome closes the microphone after 8 quiet seconds and opens it again 0.25 s later. A word said in between is heard by nobody, and then this waited for an answer to half a question: he speaks when it listens
    const until = async (open) => { for (let i = 0; i < 400 && await p.evaluate('rehearsal.ear.open') !== open; i += 1) await run(50); must(await p.evaluate('rehearsal.ear.open') === open, `the microphone never ${open ? 'opened' : 'closed'}: ${await p.evaluate(`JSON.stringify({ at: rehearsal.sec(), screen: document.getElementById('live').dataset.screen, ask: !document.getElementById('ask-box').hidden, clock: document.getElementById('clock')?.innerText, mic: document.getElementById('buddy-state')?.innerText, talk: document.getElementById('talk')?.outerHTML.slice(0, 200), hidden: document.hidden, lost: rehearsal.ear.lost.slice(-6).join(' '), errors: rehearsal.errors.slice(-2), said: rehearsal.says.slice(-4).map((l) => Math.round((l.at - rehearsal.now()) / 100) / 10 + ' ' + l.text) })`)}`); };
    if (process.argv.includes('--unheard')) await until(false);
    await p.evaluate('rehearsal.held = true'); // between two looks of ours the page's clock went on by itself, and the microphone that was open had closed before the first word
    await until(true); await say('what should I avoid');
    const then = await p.evaluate(`JSON.stringify({ lost: rehearsal.ear.lost.slice(-6).join(' '), said: rehearsal.says.slice(-5).map((l) => Math.round((l.at - rehearsal.now()) / 100) / 10 + ' ' + l.text), heard: rehearsal.heard.slice(-3).map((l) => Math.round((l.at - rehearsal.now()) / 100) / 10 + ' ' + l.text), clock: document.getElementById('clock')?.innerText, on: document.querySelector('#steps li.on, #steps [data-on="true"]')?.innerText })`);
    await p.evaluate('rehearsal.held = false');
    await p.waitFor(`!document.querySelector('#pair-over').hidden`, `asked for by voice: ${then}`); await snap('rest-asked');
    return { half: [a[2] - a[0], a[3] - a[1]], stage: [r - l, u - t] };
  },
};

/** Page code: a lift's rest with "Avoid" on, as the page itself words it, on a wide page, measured with no frame drawn; and which of its words meet each other or the two frames. Its foot line is the longest answer about the set before. */
const WIDE = (lift) => `(async () => { const at = (f) => import(new URL(f, document.baseURI).href), $ = (id) => document.getElementById(id), [ui, words, films, teach, frame] = await Promise.all(['src/strength/live-ui.js', 'src/strength/buddy-words.js', 'src/strength/part-film.js', 'src/strength/teaching/under.js', 'src/strength/frame.js'].map(at));
  const ex = '${lift}', { steps, avoid } = films.partsOf(ex), ink = (e) => { const r = document.createRange(); r.selectNodeContents(e); return [...r.getClientRects()].filter((b) => b.width > 2); }, bad = [];
  $('live').dataset.tall = String(frame.standsTall({ ex })); $('steps').dataset.each = $('steps').dataset.alone = 'false'; document.querySelector('.st-next-name').textContent = words.shortName({ ex }); ui.drawSteps($('steps'), steps, 3, true, 0, { avoid, under: teach.underOf(ex, 3) || 'Too heavy? 2.5 lb lighter' }); ui.drawFoot($('foot'), { say: 'One-leg calf raise, 2 left.', hint: '' });
  $('stage').hidden = $('pair-over').hidden = false; if (!$('pair-over').firstElementChild) $('pair-over').append(Object.assign(document.createElement('div'), { id: 'two-frames' })); // the place alone: 48 films, four times over, took a slow machine minutes
  const lis = [...$('steps').children], last = lis.at(-1).getBoundingClientRect(), more = getComputedStyle(lis.at(-1), '::after'), k = last.height / parseFloat(getComputedStyle(lis.at(-1)).height), under = last.bottom + (7 + parseFloat(more.lineHeight)) * k, foot = ink($('foot'))[0], frames = $('pair-over').firstElementChild.getBoundingClientRect();
  if (under > foot.top + 1) bad.push('what to avoid ends ' + Math.round(under - foot.top) + ' under the top of the foot line');
  const rows = [...document.querySelectorAll('#clock, #set-was, .st-next-set, .st-next-name, .st-next-target .st-cell, #steps li, #foot')].filter((e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && getComputedStyle(e).clipPath === 'none').flatMap((e) => ink(e).map((b) => ({ e, b })));
  for (const { e, b } of rows) if (b.right > frames.left + 2 && b.bottom - b.height * 0.2 > frames.top) bad.push('"' + e.textContent.trim().slice(0, 30) + '" meets the frames');
  const first = ink(lis[0])[0]; for (const { e, b } of rows) if (!$('steps').contains(e) && e.id !== 'foot' && b.left < first.right && b.right > first.left && b.bottom - b.height * 0.2 > first.top + first.height * 0.2 && b.top < first.bottom) bad.push('"' + e.textContent.trim().slice(0, 30) + '" meets the first step');
  if (frames.height < innerHeight * 0.45) bad.push('the frames are only ' + Math.round(frames.height) + ' high'); return { bad, two: lis.filter((li) => new Set(ink(li).map((b) => Math.round(b.top))).size > 1).length }; })()`;
const WIDES = [[1270, 730], [1440, 813], [1512, 860], [1920, 1080]];

export const liftPairWideScenario = {
  name: 'on a laptop and a TV no word of a rest meets right beside wrong, or the line at the foot, on any lift',
  async run(p, base, device, snap: (...a: any[]) => any = async () => {}) {
    await p.send('Emulation.setTouchEmulationEnabled', { enabled: false }); await p.send('Emulation.setDeviceMetricsOverride', { width: 1512, height: 860, deviceScaleFactor: 1, mobile: false });
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: worldSource({}) }); await fresh(p, base);
    const run = (ms) => p.evaluate(`rehearsal.run(${ms})`), say = async (t) => { await p.evaluate(`rehearsal.ear.say(${JSON.stringify(t)})`); await run(2500); }, bad = [], two: Loose = {};
    const up = () => p.evaluate(`({ s: document.getElementById('live').dataset.screen, ask: !document.getElementById('ask-box').hidden, four: document.querySelectorAll('#steps:not([hidden]) li[data-part]').length > 3 })`);
    await p.evaluate(`document.getElementById('start').click()`); await run(12000);
    let v; for (let i = 0; i < 240; i += 1) { v = await up(); if (v.s === 'rest' && !v.ask && v.four) break; if (v.s === 'set') { await run(20000); await say('done'); } else if (v.ask) await say(v.s === 'rest' ? 'yes' : 'no'); else if (v.s === 'ready') await say('ready'); else await run(3000); }
    must(v.s === 'rest' && !v.ask && v.four, `no rest with its four lines: ${JSON.stringify(v)}`); await p.evaluate('rehearsal.held = true');
    for (const [width, height] of WIDES) { await p.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }); await run(100);
      for (const lift of Object.keys(HOW).filter((id) => HOW[id].pair)) { const at = await p.evaluate(WIDE(lift)); if (at.two) two[lift] = at.two; for (const b of at.bad) bad.push(`${lift} at ${width}x${height}: ${b}`); if (pictures.on && (at.bad.length || at.two > 1 || ['curl', 'db-hip-thrust', 'reverse-crunch'].includes(lift)) && width === 1512) await snap(`wide-${lift}`); } }
    must(!bad.length, `${bad.length} of ${WIDES.length * 48}: ${bad.slice(0, 40).join('; ')}`); return { two };
  },
};

/** By itself, with pictures. Not awaited at the top: run.mts reads this file too. */
async function pictures() {
  pictures.on = true;
  const { Cdp, findChrome, launch, serve } = await import('./run.mts');
  const { deviceOf } = await import('../look/shots.mts');
  const out = resolve(opt('--out', 'out')), clip = opt('--clip', null), only = opt('--only', null); mkdirSync(out, { recursive: true });
  const site = await serve(), browser = await launch(findChrome()), cdp = await Cdp.open(browser.ws);
  for (const size of opt('--size', clip ? 'phone' : 'phone,360x640,side,laptop,tv').split(',')) {
    const p = await cdp.page(deviceOf(size)), snap = async (name) => writeFileSync(join(out, `${size}-${name}.png`), Buffer.from((await p.shot({ format: 'png' })).data, 'base64'));
    try {
      if (clip) { await open(p, site.url, clip); for (let i = 0; i < 60; i += 1) { await stand(p, i / 15); await snap(`${clip}-${String(i).padStart(3, '0')}`); } } else for (const one of [liftPairScenario, liftPairRestScenario, liftPairWideScenario].filter((o) => !only || o.name.includes(only))) console.log(size, JSON.stringify(await one.run(p, opt('--url', site.url), null, snap)), p.errors.join(' '));
    } catch (e) { process.exitCode = 1; console.error(size, e.message, p.errors.join(' ')); await snap('stopped-here'); }
    await p.close();
  }
  await browser.stop(); site.close();
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) pictures();
