#!/usr/bin/env node
/**
 * The lifting page under strain: the same first minutes of a workout, lived again and again with one thing different each time
 * (a day with the longest names, a small window, midnight, a reload, a lift skipped, a workout ended halfway, no microphone,
 * eyes that can't tell red from green), and plain code that says what broke. A real browser, a pretend clock, no model.
 *
 *   node tools/plant/stress.mjs --out <folder> [--root <checkout>] [--only midnight,reload] [--jobs 3]     exit 1 when something broke
 * A drafted screen that isn't in the app yet: draft.mjs.
 *
 * Leaves <case>-<moment>.png and stress.json.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Cdp, findChrome, launch } from '../e2e/run.mjs';
import { MAC_LAPTOP } from '../e2e/devices.mjs';
import { worldSource } from '../rehearse/world.js';
import { dark, laptop } from './bases.mjs';
import { missing, NEEDS } from './check-screen.mjs';

const args = process.argv.slice(2);
const opt = (f, d) => (args.includes(f) ? args[args.indexOf(f) + 1] : d);
const TV = [1920, 1080];
/** Three in the afternoon on a made-up Monday; and four minutes before midnight, wherever the browser thinks it is. */
const NOON = Date.UTC(2035, 0, 1, 15);

/** What is different, and what must hold anyway. `then` runs after the first set, with the walk's own tools. */
export const CASES = [
  { id: 'plain', what: 'nothing special, on the TV' },
  ...['u4a', 'l4a', 'u4b', 'l4b', 'f3a', 'f3b', 'f3c'].map((day) => ({ id: `day-${day}`, day, what: `the names and weights of day ${day}`, until: 'rest2' })),
  { id: 'small', size: [1024, 640], what: 'a small laptop window' },
  { id: 'narrow', size: [820, 1080], what: 'half a screen, side by side with something else' },
  { id: 'wide', size: [2560, 1080], what: 'a very wide window' },
  { id: 'midnight', clock: 'midnight', what: 'the clock passes midnight in the first rest', until: 'finish' },
  { id: 'reload', what: 'the page reloads in the middle of a rest', then: async (w) => { await w.reload(); await w.shot('after-reload'); const s = await w.see(); if (!/\b1 of \d+ sets done/i.test(s.text) && !/set 2/i.test(s.text)) w.broke('the set he did is not on the screen after a reload'); if (!/say|coach|mic/i.test(s.text + s.labels)) w.broke('after a reload he has to walk to the laptop: only a button, no word to say, no microphone'); } },
  { id: 'reload-set', what: 'the page reloads in the middle of a set', atSet: async (w) => { await w.pass(12); await w.reload(); await w.shot('after-reload'); const s = await w.see(); if (!/set 1 of|resume|go on|start again|ready/i.test(s.text)) w.broke('after a reload in a set nothing says where he was'); if (/Done keeps/.test(s.text) && !s.buttons.includes('Done')) w.broke('it explains a Done button that is not there'); w.stop = true; } },
  { id: 'skip', what: 'he skips the first lift', atSet: async (w) => { const was = (await w.see()).name; await w.say('skip this lift'); await w.pass(3); await w.say('yes'); await w.pass(4); await w.shot('after-skip'); const now = await w.see(); if (now.name === was && now.screen === 'set' && !/dropping/i.test(now.heard)) w.broke(`he said skip, and ${was} is still there without a word`); w.stop = true; } },
  { id: 'quit', what: 'he ends the workout halfway', until: 'finish' },
  { id: 'cut-rest', what: 'he goes before the rest is over', then: async (w) => { for (const at of [8, 7, 6]) { await w.pass(at); const was = await w.see(); await w.say('ready'); await w.pass(3); const s = await w.see(); if (s.lost !== was.lost) continue; await w.shot('after-ready'); if (s.screen === 'rest' && s.heard === was.heard && !/get set|start in|again/i.test(s.text)) w.broke('he said ready in the rest: no answer, on the screen or out loud'); return; } } },
  { id: 'cut-rest-late', what: 'he says ready twice, near the end of the rest', then: async (w) => { await w.pass(24); await w.say('ready'); await w.pass(4); const a = await w.see(); await w.say('ready'); await w.pass(5); const s = await w.see(); await w.shot('after-two'); if (s.screen === 'rest' && !/get set|start in/i.test(s.text)) w.broke(`he said ready twice and still rests; heard "${a.heard}", then "${s.heard}"`); } },
  { id: 'mic-lost', what: 'the microphone goes while a question is open', then: async (w) => { await w.pass(14); await w.loseMic(); await w.pass(8); await w.shot('mic-gone'); const s = await w.see(); if (!/mic|hear|tap|speech/i.test(s.text + s.labels)) w.broke('the microphone is gone and no word says so'); if (!s.buttons.some((b) => /done|ready|skip|start|\d/i.test(b))) w.broke('the microphone is gone and there is no button to go on with'); } },
  { id: 'two-answers', what: 'a number that could be reps left, reps done or a weight', then: async (w) => { await w.pass(14); const was = await w.see(); await w.say('ten'); await w.pass(4); await w.shot('after-ten'); const s = await w.see();  if (!s.heard && s.text === was.text) w.broke('"ten" after a set changes nothing and nobody asks what he meant'); } },
  { id: 'music', what: 'a song with the coach\'s words in it', then: async (w) => { const was = await w.see(); for (const l of ['are you ready to go', 'one more time', 'stop right now', 'done done done']) { await w.hear(l); await w.pass(3); } await w.shot('after-music'); const s = await w.see(); if (s.screen !== was.screen) w.broke(`a song moved the workout from ${was.screen} to ${s.screen}`); } },
  { id: 'red-green', eyes: 'deuteranopia', what: 'eyes that can\'t tell red from green' },
  { id: 'gray', eyes: 'achromatopsia', what: 'no color at all' },
];

/** Page code: a few things about the screen as a person meets it, beyond NEEDS. */
const LOOK = `(() => {
  const seen = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !e.closest('.st-off');
  const live = document.getElementById('live');
  const out = { screen: live && live.checkVisibility() ? live.dataset.screen : 'page', name: document.getElementById('exercise')?.textContent.trim() ?? '', done: document.querySelectorAll('#live .st-mark[data-at=done]').length };
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); const t = [];
  for (let n = w.nextNode(); n; n = w.nextNode()) if (n.data.trim() && !/^(SCRIPT|STYLE)$/.test(n.parentElement.tagName) && seen(n.parentElement)) t.push(n.data.trim());
  out.text = t.join(' ').replace(/\\s+/g, ' ');
  out.buttons = [...document.querySelectorAll('button')].filter(seen).map((b) => (b.innerText || b.getAttribute('aria-label') || '').replace(/\\s+/g, ' ').trim());
  out.labels = [...document.querySelectorAll('[aria-label]')].filter(seen).map((e) => e.getAttribute('aria-label')).join(' ');
  out.scrolls = Math.round(100 * Math.max(document.documentElement.scrollHeight, document.body.scrollHeight) / innerHeight) / 100;
  out.inner = [...document.querySelectorAll('body *')].filter((e) => seen(e) && e.clientHeight > 40 && e.scrollHeight > e.clientHeight + 8 && /auto|scroll/.test(getComputedStyle(e).overflowY)).map((e) => e.id || e.className).slice(0, 4);
  out.dots = [...document.querySelectorAll('body *')].filter((e) => seen(e) && e.childElementCount === 0 && e.textContent.trim() && e.scrollWidth > e.clientWidth + 3 && e.clientWidth > 20 && /hidden|clip/.test(getComputedStyle(e).overflowX)).map((e) => e.textContent.trim().slice(0, 60)).slice(0, 5);
  return out;
})()`;

/** Rules about a screen's build, for any page: nothing scrolls on a TV, nothing is cut short, nothing is too small to read across a room. */
export function build(v, s, { tv }) {
  // hands free, the set keeps only the lifter and the count (the name and the weight stood on the screen before it): that is meant
  const quiet = /^(set|rest)$/.test(v.screen) && !s.buttons.some((b) => /set done|skip rest|i'm ready/i.test(b));
  const out = missing(v).filter((x) => (tv || !/readable|big/.test(x.rule)) && !(quiet && x.rule === 'needed and not there') && !/Practice: nothing/.test(x.why));
  if (v.screen !== 'page' && s.scrolls > 1.02) out.push({ rule: 'nothing scrolls', why: `the ${v.screen} screen is ${s.scrolls} windows tall` });
  for (const e of s.inner) if (v.screen !== 'page') out.push({ rule: 'nothing scrolls', why: `a part scrolls by itself: ${e}` });
  for (const t of s.dots) out.push({ rule: 'whole', why: `"${t}" doesn't fit its place` });
  const small = v.parts.filter((p) => tv && p.size < v.H * 0.022 && p.t.length > 3 && !p.in?.includes('button'));
  if (small.length && v.screen !== 'page') out.push({ rule: 'readable', why: `${small.length} lines smaller than ${Math.round(v.H * 0.022)} px, such as "${small[0].t.slice(0, 40)}" (${small[0].size})` });
  return out;
}

async function one(cdp, c, { site, out }) {
  const size = c.size ?? TV;
  const found = [], notes = [], shots = [];
  const p = await cdp.page({ ...MAC_LAPTOP, metrics: { ...MAC_LAPTOP.metrics, width: size[0], height: size[1], deviceScaleFactor: 1 } });
  await dark(p);
  if (c.eyes) await p.send('Emulation.setEmulatedVisionDeficiency', { type: c.eyes });
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `if (location.protocol.startsWith('http')) { const d = new Date(${NOON}); const at = ${c.clock === 'midnight' ? `new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 57, 30).getTime()` : NOON}; sessionStorage.setItem('rehearsal:clock', sessionStorage.getItem('rehearsal:clock') ?? String(at)); }${worldSource()}` });
  const w = {
    stop: false,
    broke: (why, rule = c.id) => found.push({ rule, why, at: 'then' }),
    note: (t) => notes.push(t),
    pass: async (sec, until = null) => { for (let i = 0; i < sec; i++) { await p.evaluate('rehearsal.held = true, rehearsal.run(1000)'); if (until && await p.evaluate(until)) return true; } return false; },
    hear: (line) => p.evaluate(`rehearsal.ear.say(${JSON.stringify(line)})`),
    say: async (line) => { await w.hear(`coach, ${line}`); await w.pass(2); },
    see: async () => { const s = await p.evaluate(LOOK); s.lost = await p.evaluate('rehearsal.ear.lost.join(" ")'); s.heard = await p.evaluate('rehearsal.says.slice(-3).map((x) => x.text).join(" / ")'); return s; },
    shot: async (name) => {
      const v = await p.evaluate(NEEDS), s = await p.evaluate(LOOK);
      const file = `${c.id}-${name}.png`;
      writeFileSync(join(out, file), Buffer.from((await p.shot({ format: 'png' })).data, 'base64'));
      shots.push(file);
      for (const b of build(v, s, { tv: size[1] >= 1000 && size[0] >= 1500 })) if (!found.some((f) => f.why === b.why)) found.push({ ...b, at: name });
      return s;
    },
    reload: async () => { await p.evaluate(`sessionStorage.setItem('rehearsal:clock', String(rehearsal.now()))`); await p.evaluate(`addEventListener('beforeunload', (e) => e.stopImmediatePropagation(), true)`); p.send('Page.navigate', { url: url() }).catch(() => {}); for (let i = 0; i < 20; i++) { await new Promise((ok) => setTimeout(ok, 100)); await p.send('Page.handleJavaScriptDialog', { accept: true }).catch(() => {}); } await p.waitFor(`document.documentElement.dataset.ready === 'strength'`, 'the page after a reload'); await w.pass(3); },
    loseMic: () => p.evaluate('rehearsal.ear.die()'),
  };
  const url = () => `${site.url}strength.html`; // the day leaves the address once it was used
  const on = `document.getElementById('live')?.dataset.screen`;
  try {
    await p.go(`${site.url}strength.html?day=${c.day ?? 'easy'}`);
    await p.waitFor(`document.documentElement.dataset.ready === 'strength'`, 'the lifting page');
    await w.pass(2);
    await w.shot('start');
    await p.tap('#start');
    let said = 0, sets = 0, rests = 0;
    for (let guard = 0; guard < 40 && !w.stop; guard++) { // one turn: see where he is, do the next plain thing
      await w.pass(3);
      const s = await w.see();
      const talk = await p.evaluate(`rehearsal.says.slice(${said}).map((x) => x.text).join(' ')`); said = await p.evaluate('rehearsal.says.length');
      if (s.screen === 'ready') {
        if (!shots.some((x) => /ready/.test(x)) && s.name) await w.shot('ready');
        await w.say(/hurting/i.test(talk + s.text) ? 'no' : /usually lift/i.test(talk + s.text) ? 'start light' : 'ready');
      } else if (s.screen === 'set') {
        sets += 1;
        await w.pass(24, `document.getElementById('live').dataset.count === 'follow'`);
        await w.shot(`set${sets}`);
        if (sets === 1 && c.atSet) { await c.atSet(w); if (w.stop) break; continue; }
        await w.pass(110, `document.getElementById('live').dataset.count === 'finished' || ${on} !== 'set'`);
        await w.say('done');
        await w.pass(3);
      } else if (s.screen === 'rest') {
        rests += 1;
        await w.shot(`rest${rests}`);
        if (rests === 1 && c.then) { await c.then(w); break; }
        if (c.until === 'finish' && rests >= 2) { await w.say("I'm done for today"); await w.pass(3); await w.shot('asks-to-end'); await w.say('yes'); await w.pass(6); const f = await w.see(); if (!/done|sets/i.test(f.text)) w.broke('he ended the workout and nothing says it is over'); if (/\bday done\b/i.test(f.text) && /\b2 of \d\d sets/.test(f.text)) w.broke(`it says "${/[\w ]{0,12}day done/i.exec(f.text)[0].trim()}" after ${/2 of \d\d sets/.exec(f.text)[0]}`); await w.shot('finish'); if (c.clock === 'midnight' && /-\d|\b(1[0-9]{3}|[3-9]\d\d) min/.test(f.text)) w.broke(`the time is wrong after midnight: ${/.{0,20}(-\d|\d{3,4} min).{0,10}/.exec(f.text)[0]}`); break; }
        if (!c.until && rests >= 1) break;
        if (c.until === 'rest2' && rests >= 2) break;
        await w.say('ready'); await w.pass(2);
        if (await p.evaluate(on) === 'rest') await w.say('ready');
        if (await p.evaluate(on) === 'rest') await w.pass(130, `${on} !== 'rest'`);
      } else if (guard > 3) { if (guard > 8) { w.broke(`stuck on ${s.screen}`); await w.shot('stuck'); break; } await w.say('no'); }
    }
    const errors = await p.evaluate('rehearsal.errors');
    for (const e of errors.slice(0, 2)) found.push({ rule: 'no errors', why: String(e.message ?? e).slice(0, 160), at: 'page' });
  } catch (e) { found.push({ rule: 'it runs', why: e.message.split('\n')[0].slice(0, 200), at: 'driver' }); }
  return { id: c.id, what: c.what, found, notes, shots };
}

async function main() {
  const out = resolve(opt('--out'));
  mkdirSync(out, { recursive: true });
  const only = opt('--only')?.split(',');
  const list = CASES.filter((c) => !only || only.includes(c.id));
  const rows = [];
  const lane = async () => {
    const site = await laptop(opt('--root') ? `${resolve(opt('--root'))}/` : undefined);
    const browser = await launch(findChrome());
    const cdp = await Cdp.open(browser.ws);
    try { for (let c = list.shift(); c; c = list.shift()) rows.push(await Promise.race([one(cdp, c, { site, out }), new Promise((ok) => setTimeout(() => ok({ id: c.id, what: c.what, found: [{ rule: 'it runs', why: `${c.id} got stuck`, at: 'driver' }], notes: [], shots: [] }), 25000))])); } finally { await browser.stop(); site.close(); }
  };
  await Promise.all(Array.from({ length: Number(opt('--jobs', 3)) }, lane));
  rows.sort((a, b) => CASES.findIndex((c) => c.id === a.id) - CASES.findIndex((c) => c.id === b.id));
  writeFileSync(join(out, 'stress.json'), JSON.stringify(rows, null, 1));
  const seen = new Set();
  for (const r of rows) {
    const own = r.found.filter((f) => !seen.has(f.why));
    own.forEach((f) => seen.add(f.why));
    console.log(`${own.length ? '✗' : '✓'} ${r.id}: ${r.what}${r.shots.length ? ` (${r.shots.length} pictures)` : ''}`);
    for (const f of own) console.log(`    ${f.at}: ${f.why}`);
    for (const n of r.notes) console.log(`    note: ${n}`);
  }
  return rows.some((r) => r.found.length);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().then((bad) => process.exit(bad ? 1 : 0), (e) => { console.error(e); process.exit(2); });
