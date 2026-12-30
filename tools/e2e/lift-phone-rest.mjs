/**
 * The rest on a phone held upright, "Lifter first" (Eric's pick, Dec 29), in a real Chrome: every lift of the library with a new weight and with the
 * same one, and 240 rests from made-up workouts that went wrong (test/fixtures/lift/messy-rests.json), drawn into the page by its own code.
 * What must hold in all of them: the weight, the time, the reps and the name stand in one place each and keep their size; nothing lies over
 * anything else or runs off the page; the four are large enough for two steps away; and the lifter keeps most of his room whatever is asked.
 *   node tools/look/ask.mjs run tools/e2e/run.mjs --only "lifter first" --shots "{out}"
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { worldSource } from '../rehearse/world.js';
import { fresh } from './lift-mic.mjs';

const RESTS = JSON.parse(readFileSync(new URL('../../test/fixtures/lift/messy-rests.json', import.meta.url))).rests;
const SIZES = [['phone', 412, 780], ['address bar gone', 412, 844], ['small phone', 360, 640]];
/** Capitals of 16 arcmin (legible.css) at 1.2 m are 5.6 mm: 50 px of these letters on his phone. A long name or weight is smaller, never under this. */
const LEAST = 33;

/** Page code: draws each rest and measures it, all in one go, so the page's own clock never draws in between. */
const WALK = (rests, base) => `(async () => {
  const ui = await import('${base}src/strength/live-ui.js'), { EXERCISES, weightsFor, DEFAULT_KIT: kit } = await import('${base}src/strength/library.js'), { benchFor } = await import('${base}src/strength/bench-set.js'), { TROUBLE } = await import('${base}src/strength/buddy-ui.js');
  const $ = (id) => document.getElementById(id), live = $('live'), bad = [], tops = {}, W = innerWidth; let picks = 0, turn = 0;
  const step = (ex, weight, reps, set = 2, of = 3, warm = 0) => ({ kind: warm ? 'warmup' : 'work', ex, name: EXERCISES[ex].name, load: EXERCISES[ex].load, side: EXERCISES[ex].side, weight, reps, set, of, restSec: 90 });
  const far = (ex) => weightsFor(EXERCISES[ex], kit).toSorted((a, b) => String(b).length - String(a).length || b - a)[0] ?? 0;
  const lifts = Object.keys(EXERCISES), list = [];
  lifts.forEach((ex, i) => { const was = lifts[(i + 7) % lifts.length]; list.push([ex, far(ex), 12, 1, 3, 0, was, far(was), 10, 84, 0, '', 1], [ex, far(ex), 12, 2, 3, 0, ex, far(ex), 10, 84, 0, '', 1]); });
  list.push(...${JSON.stringify(rests)});
  const kept = [...live.attributes].filter((a) => a.name.startsWith('data-')).map((a) => [a.name, a.value]);
  const seen = (e) => e && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[hidden]');
  const ink = (e) => { const s = getComputedStyle(e), r = e.getBoundingClientRect(), pad = Math.max(0, (r.height - parseFloat(s.fontSize)) / 2) * (e.matches('.st-load-say, .st-next-name') ? 1 : 0); return { x: r.x, r: r.right, y: r.y + pad, b: r.bottom - pad }; };
  for (const [ex, w, reps, set, of, warm, pEx, pW, pReps, left, gate, ask, mic] of list) {
    const from = step(pEx, pW, pReps), next = step(ex, w, reps, set, of, warm), newLift = ex !== pEx, bench = newLift ? benchFor(ex) : null;
    live.dataset.screen = 'rest'; live.dataset.buttons = String(!mic); live.dataset.fix = live.dataset.into = live.dataset.soon = 'false'; live.dataset.held = String(Boolean(gate));
    $('left').textContent = 'Done by 12:24'; $('progress').textContent = '12 min behind';
    ui.drawClock($('clock'), gate ? (mic ? 'Say “ready”' : 'Tap “ready”') : Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0'), false); $('label').textContent = gate ? 'Stay standing' : 'Rest';
    ui.drawNext($('next'), next, { from, kit, bench: bench ? { ...bench, say: bench.back ? 'Back to ' + bench.back + '. Seat to ' + bench.seat + '.' : 'Bench flat.' } : null, last: 'last time ' + (w ? w + ' lb × 9' : '9 reps'), hold: newLift ? ui.setupLines(from, next, false) : [] });
    ui.drawKept($('set-was'), ask ? null : { ex: pEx, name: from.name, load: from.load, weight: pW, reps: pReps }, { hears: Boolean(mic), next: ex });
    const box = $('ask-box'); box.hidden = !ask; box.dataset.kind = 'coach';
    if (ask) box.innerHTML = '<p class="st-ask-line">Last set: ' + (ask === 'all' ? 'did you get all ' + pReps + '?' : 'how many more could you have done?') + '</p><p class="st-ask-say">Say “yes” or “I got eight”</p><div class="st-ask-ways" data-n="' + (ask === 'all' ? 2 : 5) + '">' + (ask === 'all' ? ['Yes, all ' + pReps, 'No, fewer'] : [0, 1, 2, 3, '4+']).map((x) => '<button type="button">' + x + '</button>').join('') + '</div>';
    const all = weightsFor(EXERCISES[pEx], kit), pick = !ask && !mic && all.length > 1; // buttons up and nothing asked: the weight can be changed (drawLoads), also of a lift that comes after the other of its pair
    ui.drawLoads($('load-pick'), from.name, pick ? { id: pEx, weight: pW, reps: pReps, unit: from.load === 'each' ? 'lb each' : 'lb', weights: all, set: () => {}, up: () => {}, down: () => {} } : null, newLift); if (pick) picks += 1;
    const quiet = turn % 5 === 0, demo = turn % 7 === 0; stuck = turn % 3 === 0; turn += 1; const ear = $('buddy-bar'); ear.hidden = false; ear.dataset.state = stuck ? 'trouble' : 'listening'; ear.dataset.told = 'false'; $('buddy-state').textContent = stuck ? Object.values(TROUBLE)[turn % 5] : ''; $('buddy-words').textContent = ''; $('voice-note').hidden = !quiet; $('voice-note').textContent = 'The voice stopped. Tap any button to wake it.'; $('demo-tag').hidden = !demo;
    $('steps').hidden = true; $('works').hidden = true; $('can-say').hidden = true; $('stage').hidden = false;
    ui.drawFoot($('foot'), ask || pick ? { say: '', hint: '' } : newLift ? { say: 'Weights to your chest, then knees up, sit up', hint: '' } : { say: '', hint: 'Say “ready” to go now, or “options”' });
    const what = ex + ' ' + w + (newLift ? ' after ' + pEx : ' again') + (ask ? ', a question up' : '') + (gate ? ', waiting' : '') + (mic ? '' : ', no microphone') + (quiet ? ', the voice stopped' : '') + (stuck ? ', the microphone blocked' : '') + (demo ? ', made up' : '');
    const q = (s) => live.querySelector(s), parts = { name: q('.st-next-name'), weight: q('.st-load-say'), time: $('clock'), reps: q('.st-next-target > .st-cell:first-child .st-n'), 'under the time': $('label'), 'the last set': $('set-was'), 'last time': q('.st-last'), 'the line': q('#foot > b, #foot > span'), question: ask ? box : null, 'the weight to set': pick ? q('.st-lbs') : null, 'whose weight': pick && newLift ? q('.st-load-pick > .st-q') : null, bench: q('.st-bench-say'), hold: q('.st-hold'), set: q('.st-next-set'), done: $('left'), 'how early': $('progress'), 'the voice stopped': $('voice-note'), 'made-up': $('demo-tag'), 'the microphone warning': stuck ? $('buddy-state') : null };
    if (stuck && !seen($('buddy-state'))) bad.push(what + ': the microphone warning is not on the screen');
    const at = Object.entries(parts).filter(([, e]) => seen(e)).map(([k, e]) => [k, ink(e), parseFloat(getComputedStyle(e).fontSize)]);
    for (const k of ['name', 'weight', 'time', 'reps']) { const p = at.find(([n]) => n === k); if (!p) { bad.push(what + ': no ' + k); continue; }
      const mid = Math.round((p[1].y + p[1].b) / 2); if (!(k === 'time' && gate)) { tops[k] ??= mid; if (Math.abs(tops[k] - mid) > 1.5) bad.push(what + ': ' + k + ' stands ' + (mid - tops[k]) + ' px off its place'); }
      if (p[2] < ${LEAST} * Math.min(1, W / 412)) bad.push(what + ': ' + k + ' is only ' + p[2].toFixed(0) + ' px'); }
    for (const [k, r] of at) if (r.x < -0.5 || r.r > W + 0.5) bad.push(what + ': ' + k + ' runs off the page');
    at.forEach(([a, p], i) => at.slice(i + 1).forEach(([b, q]) => { const x = Math.min(p.r, q.r) - Math.max(p.x, q.x), y = Math.min(p.b, q.b) - Math.max(p.y, q.y); if (x > 1.5 && y > 1.5) bad.push(what + ': ' + a + ' lies over ' + b); }));
    if (pick) for (const b of live.querySelectorAll('.st-lbs button, .st-lbs select')) { const r = b.getBoundingClientRect(); if (r.width < 44 || r.height < 44 || !b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))) bad.push(what + ': ' + (b.ariaLabel || b.tagName) + " can't be pressed"); }
    const him = $('stage').getBoundingClientRect(), page = live.getBoundingClientRect().height; if (!parts.bench && !parts.hold) { const feet = Math.round(him.bottom); tops.feet ??= feet; if (Math.abs(tops.feet - feet) > 1.5) bad.push(what + ': the lifter stands ' + (feet - tops.feet) + ' px off his place'); } tops.him = Math.min(tops.him ?? 1, him.height / page);
  }
  for (const [k, v] of kept) live.setAttribute(k, v);
  ui.drawLoads($('load-pick'), '', null); return { bad, n: list.length, him: tops.him, picks };
})()`;

/** Page code: a second of the workout with the microphone blocked, by taps alone: where it is, whether the warning can be read, and what it lies over. */
const LOOK = `(() => { const $ = (id) => document.getElementById(id), live = $('live'), up = (e) => e && !e.closest('[hidden]') && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden', w = $('buddy-state'), r = w.getBoundingClientRect(), over = [];
  if (live.hidden) return { screen: 'none' };
  if (up(w) && w.textContent) for (const e of live.querySelectorAll('#clock, #label, .st-next-name, .st-load-say, .st-next-target .st-n, .st-next-target .st-u, #target .st-n, #set-say, button, .st-ask-line')) { if (!up(e) || !e.textContent.trim()) continue; const q = e.getBoundingClientRect(), pad = e.matches('.st-next-name') ? 4 : 0; if (Math.min(r.right, q.right) - Math.max(r.x, q.x) > 1.5 && Math.min(r.bottom, q.bottom - pad) - Math.max(r.y, q.y + pad) > 1.5) over.push(e.id || e.className || e.textContent); }
  return { screen: live.dataset.screen, says: up(w) ? w.textContent : '', over, sign: $('buddy-mic').dataset.state }; })()`;
/** Page code: the tap that takes the workout on. */
const TAP = `(() => { const can = (e) => e && !e.closest('[hidden]') && !e.disabled && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden'; const b = [...document.querySelectorAll('#ask-box:not([hidden]) .st-ask-ways button')].filter(can).pop() ?? ['done', 'skip'].map((id) => document.getElementById(id)).find(can) ?? [...document.querySelectorAll('#live button')].filter(can).find((e) => /ready|start|begin/i.test(e.textContent)); b?.click(); return b?.textContent ?? ''; })()`;

/** The microphone blocked from the start: the warning is there to read once, lies over nothing, and no later rest has it. */
async function blocked(p, base, size, width, shot) {
  const bad = [], run = (ms) => p.evaluate(`rehearsal.run(${ms})`); let sec = 0, rests = 0, was = '', late = 0;
  await fresh(p, base); p.doing = `${size}, the microphone blocked`;
  await p.evaluate(`rehearsal.ear.die()`);
  await p.evaluate(`document.getElementById('start').click()`);
  for (let i = 0; i < 400 && rests < 4; i += 1) {
    await run(1000);
    const v = await p.evaluate(LOOK);
    if (v.screen === 'rest' && was !== 'rest') rests += 1;
    if (['set', 'rest'].includes(v.screen)) { if (v.says) { sec += 1; if (sec === 3 || (sec === 1 && v.screen === 'rest')) await shot(`phone-blocked-${width}-${v.screen}`); if (rests > 2) late += 1; } if (v.sign !== 'lost') bad.push(`${size}, the microphone blocked: its button says "${v.sign}"`); }
    for (const o of v.over ?? []) bad.push(`${size}, the microphone blocked, in a ${v.screen}: the warning lies over ${o}`);
    was = v.screen; if (i % 6 === 5) await p.evaluate(TAP);
  }
  // lost in the middle of a rest instead: there it has the line under the lift's name
  const mid = await p.evaluate(`(() => { rehearsal.held = true; document.getElementById('buddy-bar').dataset.told = 'false'; return ${LOOK}; })()`);
  if (mid.screen === 'rest' && !mid.says) bad.push(`${size}, the microphone lost in a rest: nothing says so`);
  for (const o of mid.over ?? []) bad.push(`${size}, the microphone lost in a rest: the warning lies over ${o}`);
  await shot(`phone-blocked-${width}-in-a-rest`); await p.evaluate(`rehearsal.held = false`);
  if (rests < 4) bad.push(`${size}, the microphone blocked: only ${rests} rests by tap`);
  if (sec < 7 || sec > 11) bad.push(`${size}, the microphone blocked: said for ${sec} s in a workout`);
  if (late) bad.push(`${size}, the microphone blocked: said again in a later rest`);
  return { bad, sec, rests };
}

export const liftPhoneRestScenario = {
  name: "a phone's rest, lifter first: every lift and 240 messy rests keep their places",
  async run(p, base) {
    const bad = [], him = []; let n = 0, picks = 0;
    // the first screen's film has no part in a rest, and in a headless Chrome a page left while it plays held up the next opening for ever
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `${worldSource({})};{ const d = customElements.define.bind(customElements); customElements.define = (n, ...a) => (n === 'lift-loop' ? undefined : d(n, ...a)); }` });
    for (const [size, width, height] of SIZES) {
      await p.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true });
      await p.send('Emulation.setTouchEmulationEnabled', { enabled: true });
      await fresh(p, base);
      p.doing = 'Start'; await p.evaluate(`document.getElementById('start').click()`);
      const run = (ms) => p.evaluate(`rehearsal.run(${ms})`), say = (w) => p.evaluate(`rehearsal.ear.say(${JSON.stringify(w)})`), on = () => p.evaluate(`document.getElementById('live').dataset.screen`), asked = () => p.evaluate(`!document.getElementById('ask-box').hidden`);
      p.doing = 'the first 12 s'; await run(12000); p.doing = 'on the way to a rest';
      for (let i = 0; i < 14 && await on() !== 'set'; i += 1) { await say(await asked() ? 'no' : 'ready'); await run(3000); } // what hurts: nothing
      for (let i = 0; i < 3 && await on() === 'set'; i += 1) { await run(15000); await say('done'); await run(4000); }
      if (await on() !== 'rest' || !await p.evaluate(`Boolean(document.querySelector('.st-lift #live:not([hidden]) .st-load-say')?.getClientRects().length)`)) throw new Error(`${size}: no rest to look at, it is a ${await on()}`);
      p.doing = 'the walk of rests'; const got = await p.evaluate(WALK(RESTS, base));
      n += got.n; picks += got.picks; him.push(`${size} ${Math.round(100 * got.him)}%`);
      if (got.him < (height < 700 ? 0.2 : 0.33)) bad.push(`${size}: the lifter is left ${Math.round(100 * got.him)}% of the height`);
      bad.push(...got.bad.map((b) => `${size}: ${b}`));
      if (process.env.SHOTS) writeFileSync(`${process.env.SHOTS}/phone-rest-${width}x${height}.png`, Buffer.from((await p.shot({ format: 'png' })).data, 'base64'));
      // the way out: one button, both behind it, and put away again
      const ways = await p.evaluate(`(() => { const live = document.getElementById('live'), was = live.dataset.screen; live.dataset.screen = 'rest'; const up = () => ['leave', 'finish'].map((id) => { const r = document.getElementById(id).getBoundingClientRect(); return r.width >= 44 && r.height >= 44; }); const shut = up(); document.getElementById('ways').click(); const open = up(); document.getElementById('ways').click(); const again = up(); live.dataset.screen = was; return { shut, open, again }; })()`);
      if (ways.shut.some(Boolean) || !ways.open.every(Boolean) || ways.again.some(Boolean)) bad.push(`${size}: the way out: ${JSON.stringify(ways)}`);
    }
    const mic = [];
    for (const [size, width, height] of [SIZES[0], SIZES[2]]) {
      await p.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true });
      const b = await blocked(p, base, size, width, async (name) => { if (process.env.SHOTS) writeFileSync(`${process.env.SHOTS}/${name}.png`, Buffer.from((await p.shot({ format: 'png' })).data, 'base64')); });
      mic.push(`${size} ${b.sec} s in ${b.rests} rests`); bad.push(...new Set(b.bad));
    }
    if (process.env.SHOTS) writeFileSync(`${process.env.SHOTS}/phone-rest.json`, JSON.stringify({ n, him, bad }, null, 1));
    if (!picks) bad.push('no rest had the weight to set');
    if (bad.length) throw new Error(`${bad.length} of ${n}: ${bad.slice(0, 12).join('; ')}`);
    return { rests: n, picks, him, blocked: mic };
  },
};
