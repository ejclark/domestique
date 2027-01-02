/**
 * The microphone turned on and off in every screen of a workout (Eric, Dec 26, on his phone: "Content shift happens when toggling the mic"): on, off by a tap,
 * on again, and taken away for good. Whatever it says, what stands on the screen before and after stands in the same place. Buttons may come and go; nothing may
 * move for them. The page's clock stands still meanwhile, but for the moment the page needs to draw.
 */
import { writeFileSync } from 'node:fs';
import { worldSource } from '../rehearse/world.ts';
import { HOLD_SEC } from '../../src/strength/buddy.ts';
import { clock, NOTHING_COUNTED } from '../../src/strength/words.ts';
import { CUT } from './words.mts';

/** px: rounding in a zoomed page. */
const SAME = 1.5;
const SIZES = [['phone', 412, 780, true], ['phone, address bar gone', 412, 844, true], ['phone on its side', 780, 328, true], ['laptop', 1512, 860, false], ['TV', 1920, 1080, false]];

/** Page code: everything drawn in the workout, by what it is: a box by its four sides, words by their top or their middle, and by their size. */
export const PLACES = `(() => { const hit = (e) => { const r = e.getBoundingClientRect(), t = document.elementFromPoint((r.x + r.right) / 2, (r.y + r.bottom) / 2); return !r.width || getComputedStyle(e).visibility === 'hidden' || e.contains(t) ? '' : e.id + ' (' + (t?.id || t?.className || t?.tagName) + ')'; }; for (const a of document.getAnimations()) if (Number.isFinite(a.effect?.getComputedTiming().endTime)) a.finish();
  const seen = (e) => { if (!e.getClientRects().length) return false; for (let n = e; n && n !== document.body; n = n.parentElement) { const s = getComputedStyle(n); if (s.visibility === 'hidden' || s.opacity === '0' || s.clipPath === 'inset(50%)') return false; } return true; };
  const top = document.getElementById('live').hidden ? document.getElementById('summary') : document.getElementById('live');
  const all = [...top.querySelectorAll('[id], [class], button, li')].filter((e) => !e.closest('svg') && seen(e)).concat(document.getElementById('buddy-mic'));
  const out = {}; for (const e of all) { const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue; let k = e.id || e.className.toString().trim() || e.tagName; const p = e.parentElement; if (!e.id) k = (p?.id || p?.className || '') + ' > ' + k + ' ' + [...p.children].indexOf(e);
    out[k] = { x: r.x, y: r.y, b: r.bottom, r: r.right, box: e.matches('.st-stage, .st-demo-fig, button:not(.st-kept), .st-track, .st-rest-line'), size: parseFloat(getComputedStyle(e).fontSize) }; }
  return { screen: document.getElementById('live').hidden ? 'end' : document.getElementById('live').dataset.screen, held: document.getElementById('live').dataset.held === 'true', gate: document.getElementById('live').dataset.wait === 'true', clock: document.getElementById('clock').textContent, count: document.getElementById('live').dataset.count, mic: document.getElementById('buddy-mic').dataset.state, says: document.getElementById('buddy-state').textContent, page: document.documentElement.scrollHeight - innerHeight, low: innerHeight, blocked: ['buddy-mic', 'done', 'options', 'more', 'skip', 'finish'].map((id) => document.getElementById(id)).map(hit).filter(Boolean), out }; })()`;

/** One thing in PLACES: its four sides, drawn as a box or as words of this size. */
type Place = { x: number, y: number, b: number, r: number, box: boolean, size: number };
/** What stands elsewhere now, of all that is there both times. */
export function moved(a, b) {
  const bad = [];
  for (const [k, p] of Object.entries<Place>(a.out)) {
    const q = b.out[k];
    if (!q || (a.screen === 'end' && p.y > a.low)) continue; // the end goes on under the window
    const by = p.box ? Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y), Math.abs(p.b - q.b), Math.abs(p.r - q.r)) : Math.max(Math.min(Math.abs(p.y - q.y), Math.abs((p.y + p.b) - (q.y + q.b)) / 2), Math.abs(p.size - q.size));
    if (by > SAME) bad.push(`${k} ${Math.round(by)} px`);
  }
  return bad;
}

/** Page code: nothing is kept any more, a workout left half done neither (it would stand in today's place). */
export const FORGET = `(async () => { const { records } = await import(new URL('src/saved.js', document.baseURI).href), rows = records('lift'); for (const r of await rows.all()) await rows.remove(r.id); localStorage.clear(); sessionStorage.clear(); })()`;
/** The start screen with nothing kept. Each screen has its own address (places.ts), so from one of them the plain one is no new page: another page of ours comes between, never about:blank (lift-places.mts load). */
export async function fresh(p, base) {
  for (const clear of [true, false]) {
    p.doing = 'leaving the page'; await p.go(`${base}apps.html`);
    p.doing = 'opening the lifting page'; await p.go(`${base}strength.html?look=easy`);
    await p.waitFor(`document.documentElement.dataset.ready === 'strength' && window.rehearsal`, 'the lifting page');
    p.doing = clear ? 'clearing what it kept' : 'the workout'; if (clear) await p.evaluate(FORGET);
  }
}

/**
 * The switch pressed just as a rest comes to wait for them (HOLD_SEC): its word takes the time's place between two looks. By luck a look fell
 * there once in five runs, and the check took that for a fault of the switch (issue 273). Now it goes there every time, and only looks at one state are compared: each has to be, once.
 */
const TURN = 'a rest, as it comes to wait';

/** Page code: what the way on out of a rest says, where a thumb can press it; '' where it can't. */
const PRESS = `(() => { const e = document.getElementById('skip'), r = e.getBoundingClientRect(); return r.width > 0 && e.contains(document.elementFromPoint((r.x + r.right) / 2, (r.y + r.bottom) / 2)) ? e.textContent : ''; })()`;
/** Two halves, held in the hand and standing in the room: in one it took up to 179 s and a slow machine cut it off at 280 (run.mts LONGEST_MS), red with nothing wrong. */
const onOffGone = (where, sizes) => ({
  name: `the microphone on, off or gone: nothing on the lifting page moves, ${where}`,
  long: true,
  apart: 'long', // the five longest of all: each on a machine of its own
  async run(p, base) {
    const only = (process.env.MIC_SIZES ?? '').split(',').filter(Boolean);
    const bad = [], turns = []; let flips = 0;
    const shot = async (n) => { if (process.env.SHOTS) writeFileSync(`${process.env.SHOTS}/${n.replace(/[^a-z0-9]+/gi, '-')}.png`, Buffer.from((await p.shot({ format: 'png' })).data, 'base64')); };
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: worldSource({}) });
    for (const [size, width, height, mobile] of sizes.filter(([s]) => !only.length || only.includes(s))) {
      const run = (ms) => p.evaluate(`rehearsal.run(${ms})`), say = (t) => p.evaluate(`rehearsal.ear.say(${JSON.stringify(t)})`);
      await p.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
      await p.send('Emulation.setTouchEmulationEnabled', { enabled: mobile });
      await fresh(p, base);
      await p.evaluate(`document.getElementById('start').click()`);
      await run(12000);
      const done = new Set(), compared = new Set();
      /** A rest that waits for them goes on waiting, whatever the microphone does: it used to let go, and a set began by itself. Off for longer than its last call. */
      const waits = async () => {
        const see = () => p.evaluate(`({ screen: document.getElementById('live').dataset.screen, held: document.getElementById('live').dataset.held, clock: document.getElementById('clock').textContent, press: ${PRESS} })`);
        await p.evaluate(`document.getElementById('buddy-mic').click()`); await run(20000);
        const off = await see(); await shot(`${size} a wait, long off`);
        if (off.screen !== 'rest' || off.held !== 'true' || off.clock !== 'Tap “ready”' || off.press !== "I'm ready") bad.push(`${size}, a rest that waits, 20 s after the microphone was turned off: ${JSON.stringify(off)}`);
        await p.evaluate(`document.getElementById('buddy-mic').click()`); await run(20000);
        const on = await see();
        if (on.screen !== 'rest' || on.held !== 'true' || on.clock !== 'Say “ready”') bad.push(`${size}, a rest that waits, 20 s after it was turned on again: ${JSON.stringify(on)}`);
      };
      const flip = async (what) => {
        if (done.has(what)) return; done.add(what);
        await run(400);
        const on = await p.evaluate(PLACES), cut = await p.evaluate(CUT('#live')); for (const c of cut) bad.push(`${size}, ${what}: ${c}`); await shot(`${size} ${what} on`);
        await p.evaluate(`document.getElementById('buddy-mic').click()`); await run(400);
        const off = await p.evaluate(PLACES); await shot(`${size} ${what} off`);
        await p.evaluate(`document.getElementById('buddy-mic').click()`); await run(400);
        const again = await p.evaluate(PLACES);
        flips += 1;
        if (what !== TURN && on.screen === 'rest' && [off, again].some((v) => v.screen === 'rest' && (v.held !== on.held || v.gate !== on.gate))) done.delete(what); // it changed under the look: the next one like it
        if (on.screen === 'rest') { // how far behind they are comes and goes by the clock, switch or no switch
          const by = await p.evaluate(`(() => { const t = document.getElementById('left'), w = document.getElementById('progress'), was = w.textContent, y = (s) => { w.textContent = s; return t.getBoundingClientRect().y; }, d = y('') - y('12 min behind'); w.textContent = was; return d; })()`);
          if (Math.abs(by) > SAME) bad.push(`${size}, ${what}: "12 min behind" moves the time by ${by} px`);
        }
        for (const [to, v] of [['off', off], ['on again', again]]) { if (v.screen !== on.screen) continue; if (v.blocked.length) bad.push(`${size}, ${what}, ${to}: something lies over ${v.blocked.join(', ')}`); const own = on.held !== v.held || on.gate !== v.gate; // the rest came to wait, or its wait ended, between two looks: another screen, by the clock and not by the switch
          const m = own ? [] : moved(on, v);
          if (own) turns.push(`${size}, ${what}, ${to}: "${on.clock}", then "${v.clock}", ${moved(on, v).join(', ') || 'nothing moved'}`); else if (on.screen === 'rest') compared.add(`${what}, ${to}`);
          if (m.length) bad.push(`${size}, ${what}, ${to}: ${m.slice(0, 7).join(', ')} (clock "${on.clock}", then "${v.clock}")`); if (v.page > on.page + 1 && v.screen !== 'end') bad.push(`${size}, ${what}, ${to}: the page scrolls by ${v.page} px`); }
      };
      const at = () => p.evaluate(`({ ...document.getElementById('live').dataset, over: !document.getElementById('summary').hidden, ask: !document.getElementById('ask-box').hidden, reps: Number(document.querySelector('#target .st-n')?.textContent ?? 0), n: document.querySelectorAll('#track [data-state="done"], #track .done').length, how: !document.getElementById('ask').hidden || /\\?/.test(document.getElementById('foot').textContent) })`);
      for (let i = 0; i < 900; i += 1) {
        const v = await at();
        if (v.over) { await run(3000); if (mobile) done.add('the end'); else await flip('the end'); break; } // on a phone the switch has become "Nothing", which ends the talk and gives its room back
        if (v.screen === 'ready' || v.ask) { if (!v.ask) await flip('before the first set'); await say(v.ask ? 'no' : 'ready'); await run(1500); } else if (v.screen === 'set') {
          await flip(`a set, ${['finished', 'own', ''].includes(v.count) ? v.count || 'no count' : v.reps ? 'counting' : 'about to begin'}`);
          if (v.count === '' || v.reps) if (!done.has('a set, shown how')) { await say('show me'); await run(1500); await flip('a set, shown how'); await say('show me'); await run(800); continue; }
          if (['finished', 'own', ''].includes(v.count) || v.reps >= 15) { await say('done'); await run(1500); } else await run(2000);
        } else if (v.screen === 'rest') {
          const left = await p.evaluate(`(() => { const [m, s] = document.getElementById('clock').textContent.split(':').map(Number); return m * 60 + s; })()`); // no number: a word stands there
          if (v.held !== 'true' && left > HOLD_SEC && left <= HOLD_SEC + 6 && !done.has(TURN)) {
            for (let k = 0; k < 80 && await p.evaluate(`document.getElementById('clock').textContent !== ${JSON.stringify(clock(HOLD_SEC + 1))}`); k += 1) await run(100);
            await flip(TURN);
            if (!turns.some((t) => t.startsWith(`${size}, ${TURN}`))) done.delete(TURN); // this rest didn't stop to wait: the next one
            continue;
          }
          await flip(`a rest${v.held === 'true' ? (v.wait === 'true' ? ', waiting' : ', held by talk') : v.how ? ', a question' : ''}`);
          if (v.held === 'true' && v.wait === 'true' && !done.has('a long wait')) { done.add('a long wait'); await waits(); continue; }
          const near = !done.has(TURN) && v.wait === 'true' && v.held !== 'true' && left > HOLD_SEC; // it will come to wait, and nobody has looked at that yet: neither a look nor a long step may run past it
          for (const [id, what] of [['options', 'its options open'], ['set-was', 'putting the last set right']]) {
            if (done.has(what) || (near && left < HOLD_SEC + 16) || await p.evaluate(`(() => { const e = document.getElementById('${id}'); return e.hidden || e.disabled; })()`)) continue;
            await p.evaluate(`document.getElementById('${id}').click()`); await run(600); await flip(what); await p.evaluate(`document.getElementById('options').click()`); await run(600);
          }
          if (v.held === 'true' || (i % 3 === 2 && (v.wait !== 'true' || (done.has('a long wait') && done.has(TURN))))) { await say('ready'); // a rest that will wait isn't hurried until one has: the check met that only by luck of its timing
            await run(1500); } else await run(near ? Math.max(500, Math.min(5000, (left - HOLD_SEC - 5) * 1000)) : 5000);
        } else { if (!done.has('after the last set')) { await flip('after the last set'); await say('two left'); } await run(5000); }
      }
      if (!done.has(TURN)) bad.push(`${size}: the switch was never pressed as a rest came to wait`);
      for (const what of ['a rest', 'a rest, waiting']) for (const to of ['off', 'on again']) if (!compared.has(`${what}, ${to}`)) bad.push(`${size}, ${what}, ${to}: never seen before and after in the same state`);
      if (!done.has('a long wait')) bad.push(`${size}: no rest waited for them, so nothing of that was seen`);
      if (!done.has('the end')) bad.push(`${size}: the workout never ended: ${JSON.stringify(await at())} ${await p.evaluate('JSON.stringify(rehearsal.says.slice(-4))')}`);
      // paused by voice, and the microphone turned off: it stands still, and the way on is a button
      await fresh(p, base);
      await p.evaluate(`document.getElementById('start').click()`); await run(12000);
      for (let i = 0; i < 12 && (await at()).screen !== 'set'; i += 1) { await say((await at()).ask ? 'no' : 'ready'); await run(2500); }
      await run(12000); await say('pause'); await run(3000);
      if (await p.evaluate(`document.getElementById('still').hidden`)) { await say('pause'); await run(3000); } // it can fall between two sessions of the microphone (world.ts): anyone would say it once more
      await p.evaluate(`document.getElementById('buddy-mic').click()`);
      for (const [when, ms] of [['at once', 1500], ['a minute later', 60000]]) {
        await run(ms);
        const v = await p.evaluate(`(() => { const e = document.getElementById('still-go'), r = e.getBoundingClientRect(); return { screen: document.getElementById('live').dataset.screen, still: !document.getElementById('still').hidden, press: e.contains(document.elementFromPoint((r.x + r.right) / 2, (r.y + r.bottom) / 2)) ? e.textContent : '' }; })()`);
        await shot(`${size} paused, off, ${when}`);
        if (v.screen !== 'set' || !v.still || !/^Carry on/.test(v.press)) bad.push(`${size}, "pause", then the microphone off, ${when}: ${JSON.stringify(v)}`);
      }
      await p.evaluate(`document.getElementById('still-go').click()`); await run(1000);
      if (await p.evaluate(`!document.getElementById('still').hidden`)) bad.push(`${size}, "pause", then the microphone off: Carry on did nothing`);
      // gone for good, in a set and in the rest after it
      await fresh(p, base);
      await p.evaluate(`document.getElementById('start').click()`); await run(12000);
      for (let i = 0; i < 12 && (await at()).screen !== 'set'; i += 1) { await say((await at()).ask ? 'no' : 'ready'); await run(2500); }
      await run(12000);
      const well = await p.evaluate(PLACES);
      await p.evaluate(`rehearsal.ear.die()`); await run(1500);
      const gone = await p.evaluate(PLACES); await shot(`${size} a set gone`);
      const m = moved(well, gone); if (m.length) bad.push(`${size}, a set, the microphone gone ("${gone.says}"): ${m.slice(0, 7).join(', ')}`);
      // how to get it back stood on the strip of sets until Dec 28; put there again, this has to say so
      const onStrip = `(() => { const r = document.createRange(); r.selectNodeContents(document.getElementById('buddy-state')); const a = r.getBoundingClientRect(); return [...document.querySelectorAll('#track .st-mark')].filter((e) => { const b = e.getBoundingClientRect(); return getComputedStyle(e).visibility !== 'hidden' && b.width && Math.min(a.right, b.right) > Math.max(a.left, b.left) && Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top); }).length; })()`;
      const on = await p.evaluate(onStrip); if (on) bad.push(`${size}, a set: how to get the microphone back lies over ${on} marks of the strip`);
      if (size === 'laptop' && !await p.evaluate(`(() => { const t = document.getElementById('track'); t.style.visibility = 'visible'; const m = t.querySelector('.st-mark').getBoundingClientRect(), w = document.createRange(); w.selectNodeContents(document.getElementById('buddy-state')); const r = w.getBoundingClientRect(); t.style.transform = 'translate(' + (r.x + 4 - m.x) + 'px,' + (r.y + 4 - m.y) + 'px)'; const n = ${onStrip}; t.style.visibility = t.style.transform = ''; return n; })()`)) bad.push('the strip put back under those words, and this check says nothing');
    }
    if (bad.length) throw new Error(`${flips} flips. ${bad.join('\n')}`);
    return { flips, turns }; // where the clock's own word came or went between two looks, for whoever wonders how often
  },
});
export const liftMicScenarios = [onOffGone('on a phone', SIZES.filter((s) => s[3])), onOffGone('on a laptop and a TV', SIZES.filter((s) => !s[3]))];

/** "You want to stop now and send your notes": from a set and from a rest, by tap, to the report on the clipboard. Eric, Dec 26: he thought he had to skip to the end. */
export const liftStopScenario = {
  name: 'stop a workout now and copy the report, from a set and from a rest',
  async run(p, base) {
    const must = (ok, why) => { if (!ok) throw new Error(why); };
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `${worldSource({})};Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t) => { window.copied = t; } } });` });
    const run = (ms) => p.evaluate(`rehearsal.run(${ms})`), say = (t) => p.evaluate(`rehearsal.ear.say(${JSON.stringify(t)})`);
    const shot = async (n) => { if (process.env.SHOTS) writeFileSync(`${process.env.SHOTS}/stop-${n}.png`, Buffer.from((await p.shot({ format: 'png' })).data, 'base64')); };
    /** Pressed where it stands, if nothing lies over it and it is in the window. */
    const press = async (q) => {
      const at = await p.evaluate(`(() => { const e = document.querySelector(${JSON.stringify(q)}); if (!e?.getClientRects().length) return null; const b = e.getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2; return e.contains(document.elementFromPoint(x, y)) ? { x, y } : null; })()`);
      must(at, `${q} can't be pressed`);
      await p.evaluate(`document.querySelector(${JSON.stringify(q)}).click()`); await run(700);
    };
    const on = () => p.evaluate(`document.getElementById('live').dataset.screen`);
    for (const [size, width, height, mobile, from] of [['laptop', 1512, 860, false, 'set'], ['laptop', 1512, 860, false, 'rest'], ['phone', 412, 844, true, 'rest'], ['phone', 412, 844, true, 'set']]) {
      await p.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
      await p.send('Emulation.setTouchEmulationEnabled', { enabled: mobile });
      await fresh(p, base);
      await p.evaluate(`document.getElementById('start').click()`); await run(12000);
      const what = `${size}-${from}`;
      for (let k = 0; k < 2; k += 1) { // one set done, so there is something to keep
        for (let i = 0; i < 14 && await on() !== 'set'; i += 1) { await say(!await p.evaluate(`!document.getElementById('ask-box').hidden`) ? 'ready' : await on() === 'rest' ? 'yes' : 'no'); await run(3000); } // what hurts: nothing; did you get them all: yes
        if (k) break;
        await run(15000); await say('done'); await run(4000);
        if (from === 'rest') break;
      }
      await say('the clock is too small'); await run(4000);
      await run(from === 'set' ? 12000 : 3000);
      must(await on() === from, `${what}: it is a ${await on()}`);
      await shot(`${what}-1`);
      if (await p.evaluate(`document.getElementById('ways').getClientRects().length > 0`)) await press('#ways'); // a rest on a phone held upright: both ways out are behind it (lift-phone-rest.css)
      await press('#finish'); await shot(`${what}-2`);
      const words = await p.evaluate(`document.getElementById('sure-go').textContent`);
      must(/kept$/.test(words), `${what}: ending says "${words}"`);
      await press('#sure-go'); await run(2500); await shot(`${what}-3`);
      await press('#sum-copy'); await shot(`${what}-4`);
      must(await p.evaluate(`/clock is too small/.test(window.copied ?? '')`), `${what}: what was said isn't in what was copied`);
    }
    return { ways: 4 };
  },
};

/** A try-out on a phone, ended in its first set: the page says it counted for nothing, in the window, not only the coach. */
export const liftNothingScenario = {
  name: 'a try-out on a phone says that nothing counted',
  async run(p, base) {
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: worldSource({}) });
    await p.send('Emulation.setDeviceMetricsOverride', { width: 412, height: 844, deviceScaleFactor: 1, mobile: true });
    await fresh(p, base);
    const tap = async (id, ms) => { await p.evaluate(`document.getElementById('${id}').click()`); await p.evaluate(`rehearsal.run(${ms})`); };
    await tap('start', 12000);
    await p.evaluate(`rehearsal.ear.say('no')`); await p.evaluate('rehearsal.run(6000)');
    await p.evaluate(`rehearsal.ear.say('ready')`); await p.evaluate('rehearsal.run(6000)');
    await tap('finish', 700); await tap('sure-go', 2500);
    if (process.env.SHOTS) writeFileSync(`${process.env.SHOTS}/nothing-counted.png`, Buffer.from((await p.shot({ format: 'png' })).data, 'base64'));
    const line = await p.evaluate(`(() => { const e = document.getElementById('sum-line'), b = e.getBoundingClientRect(); return e.getClientRects().length && b.top >= 0 && b.bottom < innerHeight ? e.textContent : 'nothing in sight'; })()`);
    if (line !== NOTHING_COUNTED) throw new Error(`it ends on: ${line}`);
  },
};
