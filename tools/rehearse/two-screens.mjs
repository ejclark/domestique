#!/usr/bin/env node
/**
 * One whole workout as he will live it: the phone (or the laptop alone) with the warm-up and the gentle moves on, the coach's voice and his own, and a second
 * screen of his that follows by itself (ADR 0128), both on one clock turned by hand. Everything that goes wrong in a gym can be planted at a set. It judges little:
 * walk.txt is the workout as it was lived, second by second; result.json has the waits, the words over words, the times the two screens said different things, and the sets.
 *
 *   node tools/look/ask.mts run tools/rehearse/two-screens.mts --out "{out}" --as whole,skipped,rough     (needs a browser)
 *   ... --as <names of SCENES>, each changed by --scene '{"weeks":0}'     --url <the live site>: the pages as they are out there, the home online still a made-up one on this machine     --shots: a picture of both at each new screen
 *
 * PRETEND: the lifter, the ear, the voice, the home online and the clock. Fails when a workout didn't end, or was saved with other sets than were done.
 */
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Cdp, findChrome, launch, serve } from '../e2e/run.mjs';
import { MAC_LAPTOP, PIXEL_6, PAGE_HEIGHT } from '../e2e/devices.mjs';
import { before } from '../e2e/home.mjs';
import { serveHome } from '../home/stand-in.mjs';
import { madeUpRow } from '../../test/strength/made-up-lifter.js';
import { DEFAULT_KIT } from '../../src/strength/library.js';
import { worldSource } from './world.js';

const DAY = 86400000, KEY = 'domestique:strength:v2';
/** at: "<sets done>:<where>" or a moment before the first set; do: what happens there, once. */
export const SCENES = {
  whole: { weeks: 5, warm: 'go' },
  skipped: { weeks: 5, warm: 'skip', kit: { pullbar: true } },
  next: { weeks: 0, warm: 'go' }, // the third day of his plan, whichever that is
  alone: { weeks: 5, warm: 'go', laptop: true },
  rough: { weeks: 5, warm: 'go', at: { warm: 'reload', '1:rest': 'five pounds heavier', '2:set': 'reload', '4:set': 'short', '5:rest': 'silent', '7:rest': 'reload', '8:rest': 'second', '9:rest': 'offline', '11:set': 'short', '13:rest': 'talk' } },
  silent: { weeks: 5, warm: 'go', deaf: 'silent', sets: 3 }, // the microphone is open and hears nothing, from the first second
  blocked: { weeks: 5, warm: 'go', deaf: 'blocked', sets: 3 },
  mute: { weeks: 5, warm: 'go', mute: true, sets: 2 }, // the phone's voice says nothing
  dies: { weeks: 5, warm: 'go', at: { '2:set': 'dead' }, sets: 6 }, // it has heard him, and hears nothing from then on; on the laptop he lifts with: { "laptop": true }
  resting: { weeks: 5, warm: 'go', at: { '1:rest': 'dead' }, sets: 6 },
  comesBack: { weeks: 5, warm: 'go', at: { '2:set': 'dead', '4:rest': 'back' }, sets: 9 },
  light: { weeks: 5, warm: 'go', lifts: { 'db-bench': { weight: 45, reps: 9, guess: false, last: 'light' } }, at: { '0:rest': 'stay at 40' } }, // last time was a light day: back at 45, and they want 40 from now on (after the first real set it would be about the row, which comes then)
  hushed: { weeks: 5, warm: 'go', at: { '2:set': 'long', '4:set': 'long' }, sets: 6 }, // nothing wrong: he takes two minutes over a set and says nothing
};

/** What is saved before he starts. weeks 0: a plan begun this week, its two upper days done on the last two evenings. */
function savedOf(now, { weeks, kit, lifts = {} }) {
  const easy = (it) => ({ weight: it.weight, reps: it.reps }), days = ['u4a', 'l4a', 'u4b', 'l4b'], rows = [];
  if (weeks) for (let k = weeks * 4; k > 0; k -= 1) rows.push(madeUpRow(days[(weeks * 4 - k) % 4], now - Math.ceil(k * 1.75) * DAY - 3600000, easy));
  else rows.push(madeUpRow('u4a', now - 2 * DAY, easy), madeUpRow('u4b', now - DAY, easy));
  const said = rows.toReversed().map((r) => ({ ...r, lifts: r.items.map((it) => ({ ex: it.ex, name: it.ex, done: it.sets, planned: it.sets, sets: `${it.sets} × ${it.low}` })) }));
  return { [KEY]: { days: 4, planAt: rows[0].at - 11 * 3600000, startAt: rows[0].at - 11 * 3600000, buddy: true, watch: false, gearSeen: true, superset: true, usual: { at: 1, weights: {} }, lifts, sessions: said, ...(kit && { kit: { ...DEFAULT_KIT, ...kit } }), ...(weeks && { ease: false }) } };
}

/** Page code: what he can see and hear now. */
const NOW = `(() => { const r = window.rehearsal, $ = (id) => document.getElementById(id), up = (id) => Boolean($(id)?.checkVisibility({ visibilityProperty: true, opacityProperty: true })), t = (id) => (up(id) ? $(id).innerText.replace(/\\s+/g, ' ').trim() : ''), l = $('live').dataset, on = !$('live').hidden;
  return { now: r.now(), screen: on ? l.screen : $('summary') && !$('summary').hidden ? 'summary' : 'first', held: on && l.held === 'true', count: l.count ?? '', going: on && l.screen === 'warm' && l.going === 'true', move: l.move === 'true' && l.screen === 'rest', taken: l.taken ?? '',
    name: t('exercise'), label: t('label'), target: t('target'), plates: t('plates'), clock: t('clock'), next: document.querySelector('.st-next-name')?.checkVisibility() ? document.querySelector('.st-next-name').innerText : '', say: t('set-say') || t('foot'), ask: t('ask-box'), usual: up('usual'), still: up('still'), follow: t('follow-say'), sets: t('sets-done'),
    bar: t('buddy-bar'), mic: $('buddy-mic')?.getAttribute('aria-label') ?? '', done: up('done') ? $('done').innerText.replace(/\\s+/g, ' ') : '', skip: up('skip') ? $('skip').innerText : '', main: on ? [...document.querySelectorAll('#live button')].filter((b) => b.checkVisibility({ visibilityProperty: true, opacityProperty: true })).map((b) => b.innerText.replace(/\\s+/g, ' ').trim() || b.getAttribute('aria-label')).join(' / ') : '',
    speaking: speechSynthesis.speaking, says: r.says.map((s) => ({ at: s.at, end: s.end, text: s.text, cut: s.cut })), lost: r.ear.lost.length, errors: r.errors.length }; })()`;
/** Page code: the newest saved workout, and how many there are. Read without the app's own files, which the live site has under other names. */
const KEPT = `new Promise((ok, no) => { const q = indexedDB.open('domestique-lifts', 1); q.onerror = () => no(q.error); q.onupgradeneeded = () => q.result.createObjectStore('lifts', { keyPath: 'id' }); q.onsuccess = () => { const db = q.result; if (!db.objectStoreNames.contains('lifts')) return ok({ n: 0, sets: [] }); const g = db.transaction('lifts').objectStore('lifts').getAll(); g.onsuccess = () => { const all = g.result.sort((a, b) => a.id - b.id), last = all.at(-1); db.close(); ok({ n: all.length, name: last?.name, warm: last?.warmUp ?? null, sets: (last?.log ?? []).filter((x) => x.kind === 'work').map((x) => [x.ex, x.reps, x.weight, 'left ' + x.rir].join(' ')) }); }; }; })`;
const clean = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
/** A clock in seconds, or the word that stands in its place. */
const clockOf = (t) => { const m = /^(\d+):\s*(\d\d)$/.exec(t); return m ? Number(m[1]) * 60 + Number(m[2]) : t; };
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

/** One workout from sign-in to saved. */
async function live(name, scene, { base, cdp, out, shots }) {
  const real = Date.now, now = real();
  const h = await serveHome(new URL(base).origin);
  const main = scene.laptop ? { ...MAC_LAPTOP, metrics: { ...MAC_LAPTOP.metrics, deviceScaleFactor: 1 } } : { ...PIXEL_6, metrics: { ...PIXEL_6.metrics, height: PAGE_HEIGHT, deviceScaleFactor: 1 } };
  const a = await cdp.page(main, { warmUp: true }), b = scene.laptop ? null : await cdp.page({ ...MAC_LAPTOP, metrics: { ...MAC_LAPTOP.metrics, deviceScaleFactor: 1 } }, { warmUp: true }); // each a browser of its own
  if (b) await a.send('Emulation.setUserAgentOverride', { userAgent: PIXEL_6.userAgent, platform: PIXEL_6.platform, userAgentMetadata: { platform: 'Android', platformVersion: '14', architecture: '', model: 'Pixel 6', mobile: true } }); // the page asks Chrome whether it is a phone, not only its name
  const saved = savedOf(now, scene), log = [], began = real();
  for (const p of [a, b].filter(Boolean)) {
    const seed = p === a ? Object.entries(saved).map(([k, v]) => `if (!localStorage.getItem('${k}')) localStorage.setItem('${k}', ${JSON.stringify(JSON.stringify(v))});`).join('') : '';
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `${before({ home: h.url, google: 'trial-client' }, h.card('rider@example.com'))} if (location.protocol.startsWith('http')) { ${seed} window.addEventListener('beforeunload', (e) => e.stopImmediatePropagation(), true); } ${worldSource({ home: h.url, meter: true, ...(p === a && scene.deaf === 'blocked' && { mic: 'blocked' }) })};` });
  }
  const lifting = async (p, q = '') => { await p.go(`${base}strength.html${q}`); await p.waitFor(`document.documentElement.dataset.ready === 'strength' && window.rehearsal`, 'the lifting page', 60000); };
  for (const p of [a, b].filter(Boolean)) {
    await lifting(p);
    await wait(1500);
    await p.go(`${base}devices.html`);
    await p.waitFor(`document.getElementById('google')`, 'the sign-in button');
    await p.tap('#google');
    await p.waitFor(`/^(Copied|Signed|Up to)/.test(document.querySelector('.dv-now')?.textContent ?? '')`, 'the sign-in', 30000);
    await lifting(p, scene.weeks ? '?look=u4a' : '');
  }
  const t0 = await a.evaluate('rehearsal.now()'), at = (ms) => (ms - t0) / 1000, stamp = (s) => `${String(Math.floor(s / 60)).padStart(3)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const note = (what, text, ms ) => { log.push([at(ms ?? s?.now ?? t0), what, text]); };
  /** The home's clock is the phone's: the pages' own time runs ahead of this machine's. */
  let ahead = 0, s = null, l = null, down = false;
  const homeNow = () => real() + ahead;
  let pics = 0;
  /** What it shows is fetched in real time, so that is waited for; and the second screen is a second behind. */
  const picture = async (why, late = 2) => { if (!shots) return; pics += 1; await run(late); await wait(600); await tick(250); for (const [who, p] of [['a', a], ['b', b]]) if (p) { await wait(900); writeFileSync(join(out, `${name}-${String(pics).padStart(2, '0')}-${why.replace(/[^a-z0-9]+/gi, '-').slice(0, 40)}-${who}.jpg`), Buffer.from((await p.shot({ format: 'jpeg', quality: 70 })).data, 'base64')); } };
  let saidTo = 0, lastKey = '', lastSecond = '';
  const apart        = {}, over = [], differs = [], waits = [], rests = [], moves = [], done = [], bars = new Set();
  /** Half a second goes by, on both. */
  const tick = async (ms = 500) => {
    ahead = (s?.now ?? t0) - real();
    const go = (p) => p.evaluate(`(rehearsal.held = true, rehearsal.run(${ms}).then(() => ${NOW}))`);
    [s, l] = await Promise.all([go(a), b ? go(b) : null]);
    ahead = s.now - real();
    for (; saidTo < s.says.length; saidTo += 1) { const x = s.says[saidTo]; if (x.end === null && !x.cut) break; note(x.cut ? 'COACH (cut off)' : 'COACH', x.text, x.at); }
    const key = [s.screen + (s.held ? ' waits for him' : '') + (s.move ? ' gentle move' : '') + (s.going ? ' runs' : ''), s.name, s.label.replace(/\d+:\d\d/g, 't'), s.target, s.next, s.ask, s.count].join(' | ');
    if (key !== lastKey) { lastKey = key; note('SEES', `${key}${s.clock ? ` | clock ${s.clock}` : ''}`); }
    if (s.bar && !bars.has(s.bar) && bars.size < 60) { bars.add(s.bar); note('BY THE MIC', `${s.bar} (${s.mic})`); }
    if (l) {
      const pair = { screen: [s.screen, l.screen], name: [clean(s.name).split(' ').at(-1), clean(l.name).split(' ').at(-1)], target: [s.screen === 'set' ? clean(s.target) : '', l.screen === 'set' ? clean(l.target) : ''], clock: [clockOf(s.clock), clockOf(l.clock)], move: [s.move, l.move], warm: [s.going, l.going] };
      const bad = s.screen === 'summary' || s.screen === 'first' || s.ask.includes('hurting') ? [] : Object.entries(pair).filter(([, [x, y]]) => (typeof x === 'number' && typeof y === 'number' ? Math.abs(x - y) > 2 : x !== y));
      for (const k of Object.keys(pair)) {
        const now2 = bad.find(([f]) => f === k);
        if (!now2) { if (apart[k]?.sec > 2) differs.push(apart[k]); delete apart[k]; } else { apart[k] ??= { at: stamp(at(s.now)), what: k, phone: now2[1][0], second: now2[1][1], sec: 0 }; apart[k].sec += ms / 1000; }
      }
      const sk = [l.screen, l.name, l.follow, l.held, l.move].join(' | ');
      if (sk !== lastSecond) { lastSecond = sk; note('SECOND', `${sk}${l.clock ? ` | clock ${l.clock}` : ''}`); }
    }
    return s;
  };
  const run = async (sec) => { for (let i = 0; i < sec * 2; i += 1) await tick(); };
  let deaf = scene.deaf === 'silent';
  /** He says it, once the coach is through (a person waits for that), unless over: true. */
  const say = async (text, { anyway = false }                       = {}) => {
    for (let i = 0; i < 60 && s.speaking && !anyway; i += 1) await tick(250);
    const from = s.now, lost = s.lost;
    if (deaf) note('HE SAYS (the mic hears nothing)', text); else { note('HE SAYS', text); await a.evaluate(`rehearsal.ear.say(${JSON.stringify(text)})`); }
    await tick(text.split(' ').length * 330 + 200);
    const cut = s.says.find((x) => x.at > from && x.at < s.now - 100);
    if (cut) over.push({ at: stamp(at(cut.at)), coach: cut.text, he: text });
    await tick(300);
    if (s.lost > lost) note('LOST', `the mic was between two sessions: ${text}`);
    return s.lost === lost && !deaf;
  };
  /** The first of these that is on the screen. */
  const press = async (list) => { const sel = `#${await a.evaluate(`[...document.querySelectorAll(${JSON.stringify(list)})].find((e) => e.checkVisibility({ visibilityProperty: true }))?.id ?? ''`)}`; if (sel === '#') { const n = await a.evaluate(`(() => { const e = [...document.querySelectorAll(${JSON.stringify(list)})].find((x) => x.checkVisibility()); e?.click(); return e?.innerText ?? ''; })()`); note(n ? 'HE TAPS' : 'STUCK', n ? `"${n}"` : `nothing to press of ${list}`); return void await tick(); } note('HE TAPS', `${sel} "${await a.evaluate(`document.querySelector(${JSON.stringify(sel)})?.innerText.replace(/\\s+/g, ' ') ?? 'nothing there'`)}"`); await a.tap(sel); await tick(); };
  const reload = async (p, who) => { note('PLANTED', `${who} loads its page again`); await p.evaluate('sessionStorage.setItem("rehearsal:clock", String(rehearsal.now()))'); await p.go(`${base}apps.html`); await wait(400); await lifting(p); if (p === a) { saidTo = 0; await p.evaluate('rehearsal.held = true'); } await tick(); await tick(); };

  const did = new Set(), due = (k) => (scene.at?.[k] && !did.has(k) ? (did.add(k), scene.at[k]) : null);
  const trouble = async (what) => {
    if (!what) return;
    if (what === 'reload') { await reload(a, 'the phone'); if (s.screen === 'first') { note('SEES', `the first screen: ${await a.evaluate(`document.getElementById('pick').innerText.replace(/\\s+/g, ' ').slice(0, 300)`)}`); const go = await a.evaluate(`[...document.querySelectorAll('main button')].filter((e) => e.checkVisibility()).find((e) => /^carry on/i.test(e.innerText))?.id ?? 'start'`); await press(`#${go}`); } }
    else if (what === 'second') await reload(b ?? a, 'the second screen');
    else if (what === 'silent') { note('PLANTED', 'the mic hears nothing for 50 s'); deaf = true; const was = s.now; troubleOver = () => { if (s.now - was > 50000) { deaf = false; troubleOver = null; note('PLANTED', 'the mic hears again'); } }; }
    else if (what === 'offline') { note('PLANTED', 'the second screen has no signal for 40 s'); down = true; const was = s.now; await b?.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }); offlineOver = async () => { if (s.now - was > 40000) { offlineOver = null; down = false; await b?.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }); note('PLANTED', 'the second screen has signal again'); } }; }
    else if (what === 'dead' || what === 'back') { deaf = what === 'dead'; note('PLANTED', deaf ? 'the mic dies' : 'the mic works again'); await a.evaluate(`rehearsal.ear.level = ${deaf ? 0 : 0.01}`); }
    else if (what === 'long') { note('PLANTED', 'two quiet minutes in one set'); await run(120); }
    else if (what === 'talk') { note('PLANTED', 'he talks about something else for a while'); for (const t of ['my shoulder feels fine today by the way', 'I was thinking we should paint this room some time', 'anyway']) await say(t); }
    else await say(what);
  };
  let troubleOver = null, offlineOver = null;

  Date.now = homeNow; // the made-up home lives in this process
  try {
    if (scene.mute) await a.evaluate('speechSynthesis.speak = () => {}, 0');
    await tick();
    note('SEES', `the first screen: ${await a.evaluate(`document.getElementById('pick').innerText.replace(/\\s+/g, ' ').slice(0, 500)`)}`);
    if (l) note('SECOND', `the first screen: ${await b.evaluate(`document.getElementById('pick').innerText.replace(/\\s+/g, ' ').slice(0, 300)`)}`);
    await picture('first');
    await press('#start');
    let key = '', since = s.now, m        = {}, sets = 0, cur = null;
    const end = s.now + 100 * 60000;
    while (s.now < end) {
      await tick();
      troubleOver?.(); await offlineOver?.();
      if (s.screen === 'summary') break;
      if (scene.sets && sets >= scene.sets && s.screen === 'rest') { note('STOPS HERE', 'enough seen'); break; }
      const k = [s.screen, done.length, ...(s.screen === 'rest' ? [] : [s.name]), /hurting|warm-up first/i.exec(s.ask + s.name)?.[0]].join('|');
      if (cur && s.screen !== 'set') { // the set is behind him
        if (!cur.said) note('MOVED ON', 'the set ended and he had not said so');
        if (!cur.warmUp) sets += 1;
        done.push({ at: stamp(at(s.now)), name: cur.name, reps: cur.short ?? cur.reps, ...(cur.warmUp && { warmUp: true }), again: cur.again ?? 0 });
        cur = null;
      }
      if (k !== key) {
        if (m.from) waits.push({ at: stamp(at(m.from)), said: m.word, sec: Math.round((s.now - m.from) / 100) / 10, times: m.n });
        if (key.startsWith('rest|')) rests.push({ at: stamp(at(since)), after: sets, sec: Math.round((s.now - since) / 1000), ...(m.heldAt && { stood: Math.round((s.now - m.heldAt) / 1000) }) });
        key = k; since = s.now; m = {};
        if (done.length < 4 || s.screen === 'warm') await picture(`${stamp(at(s.now)).trim().replace(':', 'm')}-${s.screen}-${s.name}`);
      }
      const t = (s.now - since) / 1000, once = (id) => (m[id] ? false : (m[id] = true));
      if (s.usual) { await press('#usual-light'); continue; }
      if (s.still) { if (t > 15 && !s.speaking && once(`go${Math.floor(t / 15)}`)) await say('carry on'); continue; }
      const answers = async (word, id) => { // said, and once more if nothing comes of it; then by hand, as anybody would
        if (s.speaking || (m.at && s.now - m.at < 7000)) return;
        m.at = s.now; m.n = (m.n ?? 0) + 1; m.word = word;
        if (m.n <= 2) { await say(word); m.from ??= s.now; return; }
        note('STUCK', `"${word}" twice and nothing; he looks at the screen: ${s.main}; ${s.bar}`);
        if (s.screen === 'rest') { await a.evaluate(`document.getElementById('live').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))`); await tick(250); } // its buttons come with a touch
        await press(id);
      };
      if (/hurting/i.test(s.ask)) { if (t > 1) await answers('no', '#ask-box button'); continue; }
      if (s.screen === 'warm' && !s.going) { if (t > 1) await answers(scene.warm, scene.warm === 'go' ? '#ask-box button' : '#ask-box button:nth-of-type(2)'); continue; }
      if (s.screen === 'warm') { if (t > 20) await trouble(due('warm')); continue; }
      if (s.screen === 'ready') { if (t > 5 && !m.shot) { m.shot = true; await picture('ready', 0); } if (t > 12) await answers('ready', '#done, #skip'); continue; }
      if (s.screen === 'set') {
        cur ??= { name: s.name, warmUp: /warm-?up/i.test(s.label), reps: Number(/(\d+)\+? reps/.exec(s.target)?.[1] ?? 10), sides: /right arm|first side|each/i.test(s.target) && !/each hand/i.test(s.target) ? 2 : 1, from: s.now };
        const half = cur.sides === 2 && !/left arm|other side/i.test(s.target); // the first of its two sides
        const on = (s.now - cur.from) / 1000;
        if (!cur.warmUp && on > 9 && !cur.planted) { cur.planted = true; const w = due(`${sets}:set`); if (w === 'short') cur.cut = true; else if (w) { await trouble(w); cur.from = s.now; continue; } } // a page loaded again counts the set from its start
        if (cur.cut && !cur.said && on > cur.reps * 2.5) { cur.short = Math.max(1, cur.reps - 4); await say(`done, I only got ${cur.short}`); cur.said = s.now; }
        else if (!cur.said && ((s.count === 'finished' && !half) || on > (cur.reps * 4.3 + 22) * cur.sides)) { await say('done'); cur.said = s.now; }
        else if (cur.said && s.now - cur.said > 8000) { cur.again = (cur.again ?? 0) + 1; cur.said = s.now; if (cur.again > 2) await press('#done'); else await say('done'); }
        continue;
      }
      if (s.screen === 'rest' || s.screen === 'checkin') {
        if (s.move && !m.move) { m.move = true; moves.push({ at: stamp(at(s.now)), after: sets, clock: s.clock, words: s.say }); await picture(`move-${sets}`); }
        if (t > 8) { const w = due(`${sets}:rest`); if (w) { await trouble(w); continue; } }
        const asked = s.says.findLast((x) => /how many|get them all/i.test(x.text) && x.end && s.now - x.end < 9000 && x.at > since - 1000);
        if (asked && !s.speaking && !m.left) { m.left = true; await say(/get them all/i.test(asked.text) ? 'yes' : 'two left'); continue; }
        if (s.held && t > 4) { m.heldAt ??= s.now; if (s.now - m.heldAt > 4000 && !m.shot) { m.shot = true; if (done.length < 12) await picture(`waits-${done.length}`, 0); } if (s.now - m.heldAt > 6000) await answers('ready', '#skip, #done'); }
      }
    }
    await run(30);
    await picture('end');
    note('SEES', `the end: ${await a.evaluate(`document.getElementById('summary').innerText.replace(/\\s+/g, ' ').slice(0, 600)`)}`);
    await run(60);
    const kept = await a.evaluate(KEPT), there = b ? await b.evaluate(KEPT) : null;
    for (const x of Object.values(apart)) differs.push(x);
    if (scene.lifts) console.log(`${name}: kept ${await a.evaluate(`JSON.stringify(Object.fromEntries(${JSON.stringify(Object.keys(scene.lifts))}.map((ex) => [ex, JSON.parse(localStorage.getItem('${KEY}')).lifts[ex]])))`)}`);
    const reached = s.screen === 'summary', real2 = done.filter((x) => !x.warmUp);
    const result = { over: reached, minutes: Math.round(at(s.now) / 60), asked: scene, setsDone: real2.length, setsSaved: kept.sets.length, repsDone: real2.map((x) => x.reps).join(','), saved: kept, second: there && { n: there.n, same: JSON.stringify(there.sets) === JSON.stringify(kept.sets), stillThere: l.screen, row: h.db.prepare('SELECT count(*) AS n FROM live').get().n }, moves, differs, over_each_other: over, again: done.filter((x) => x.again), waits, rests, errors: [...a.errors, ...(b?.errors ?? [])], took: Math.round((real() - began) / 1000) };
    writeFileSync(join(out, `${name}.json`), `${JSON.stringify(result, null, 1)}\n`);
    console.log(`${name}: ${reached ? 'to the end' : scene.sets ? 'as far as asked' : 'NOT TO THE END'}, ${result.minutes} min, ${real2.length} sets done, ${kept.sets.length} saved, ${moves.length} gentle moves, ${differs.length} times the two screens differed, ${over.length} times the coach spoke over him, ${result.errors.length} errors (${result.took} s)`);
    return scene.sets ? true : reached && real2.length === kept.sets.length && (!there || result.second.same);
  } catch (e) {
    console.log(`${name}: BROKE at ${stamp(at(s?.now ?? t0))}: ${e.stack}`);
    return false;
  } finally {
    Date.now = real;
    log.sort((x, y) => x[0] - y[0]);
    writeFileSync(join(out, `${name}-walk.txt`), `${log.map(([sec, what, text]) => `${stamp(sec)}  ${what.padEnd(12)} ${text}`).join('\n')}\n`);
    h.close(); await a.close(); await b?.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const w = process.argv.slice(2), opt = (f, d ) => (w.includes(f) ? w[w.indexOf(f) + 1] : d), out = resolve(opt('--out', 'two-screens'));
  mkdirSync(out, { recursive: true });
  // the live page may ask a server on this machine: only this throwaway Chrome is told so
  const chrome = join(mkdtempSync(join(tmpdir(), 'two-screens-')), 'chrome');
  writeFileSync(chrome, `#!/bin/bash\nexec "${findChrome()}" --disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests "$@"\n`, { mode: 0o755 });
  const site = opt('--url') ? null : await serve(opt('--root') ? resolve(opt('--root')) : undefined), base = opt('--url', site?.url);
  if (opt('--url')) console.log(`live: ${await (await fetch(`${base}version.json`)).text()}`);
  let ok = true;
  for (const name of opt('--as', Object.keys(SCENES).join(',')).split(',')) { // one at a time: each has this process's clock
    const browser = await launch(chrome), cdp = await Cdp.open(browser.ws);
    ok = (await live(name, { ...SCENES[name], ...JSON.parse(opt('--scene', '{}')) }, { base, cdp, out, shots: w.includes('--shots') })) && ok;
    await browser.stop();
  }
  site?.close();
  process.exit(ok ? 0 : 1);
}
