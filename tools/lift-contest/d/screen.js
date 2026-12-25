/**
 * The coach-led screen. One line runs across it: the ground the figure stands on, and the coach's voice.
 * Above the line is the lift. Below it on the left, what the coach said; on the right, what you can answer.
 * Behind the figure a sun: it rises through the rest (up = go) and is up while you lift; its rim counts the reps.
 * The words and their times are script.js. This file draws, and knows no lift by name.
 */
import { start, figure, clock, repAt } from '../core.js';
import { LIFT } from '../content.js';
import { Coach, lane, replies, hint, change, asking } from './script.js';
import { gearPicture, weightMark, ring, linePath, micIcon, fit } from './marks.js';

const LEARN_SEC = 4; // a still in the guided walk: the line is said in two, and there are two to do it in
const $ = (id) => document.getElementById(id);
const el = Object.fromEntries(['top', 'stage', 'sun', 'ring', 'pic', 'said', 'scene', 'line', 'lane', 'replies'].map((k) => [k, $(k)]));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
/** Put markup in only when it changed. */
const put = (node, html) => { if (node._html === html) return false; node._html = html; node.innerHTML = html; return true; };
const attr = (node, k, v) => { if (node.dataset[k] !== String(v)) node.dataset[k] = v; };
/** The body without the empty air under its feet, so it stands on our line. */
const body = (ex, at) => figure(ex, at, { floor: false }).replace(/viewBox="[^"]+"/, 'viewBox="0 20 200 162" preserveAspectRatio="xMidYMax meet"');

const coach = new Coach();
let openEnd = null; // "End workout" asks once more: which moment it was opened in

/** Where the figure is: core's place; walked between the stills in the lesson; a slow rep over and over on "show me". */
function pose(v) {
  if (v.showing) { const r = repAt(v.ahead.ex, v.inPhase, true); return r.t; }
  if (v.phase !== 'learn') return v.figure.t;
  const at = (k) => v.stills[k]?.hold?.t ?? null;
  const to = at(v.learnAt); const from = at(v.learnAt - 1);
  if (to == null) return v.figure.t;
  if (from == null) return to;
  const k = Math.min(1, v.inPhase / 1.3);
  return from + (to - from) * (0.5 - Math.cos(Math.PI * k) / 2);
}

/** Which picture the stage holds: the lift's stills in a row, the dumbbells to change, one figure, or the finished day. */
function sceneOf(v) {
  if (v.phase === 'end') return 'end';
  if (v.showing) return 'one';
  const c = change(v);
  if (c === 'lift' && v.stage === 'new') return 'stills';
  if (c === 'weight' && !v.readyNoted) return 'gear';
  return 'one';
}

const restClock = (v) => (v.phase !== 'rest' ? '' : v.inPhase > v.restSec + 1 && v.needsReady ? `<b class="time over">+${clock(v.inPhase - v.restSec)}</b>` : `<b class="time">${clock(v.restLeft)}</b>`);
/** How much of it: the reps and sets to come, and the weight. */
const dose = (v) => `<p class="many">${v.ahead.of > 1 ? `${v.ahead.of} sets of ${v.target}` : `${v.target} reps`}</p>${weightMark(v.ahead)}`;
const title = (v) => `<h1>${v.lift.name}</h1>`;

function drawTop(v) {
  const groups = [];
  v.w.steps.forEach((s, k) => { const g = groups.at(-1); if (g?.ex === s.ex) g.at.push(k); else groups.push({ ex: s.ex, at: [k] }); });
  const here = v.phase === 'rest' ? v.i + 1 : v.i;
  const set = v.phase === 'set';
  const path = groups.map((g) => {
    const on = g.at.includes(here) && v.phase !== 'end';
    return `<span class="lift${on ? ' on' : ''}">${set && !on ? '' : `<em>${LIFT[g.ex].name}</em>`}${g.at.map((k) => `<i class="${k < v.setsDone ? 'did' : k === here ? (set || v.phase === 'finished' || v.phase === 'count' ? 'now' : 'next') : ''}${v.w.steps[k].kind === 'warmup' ? ' light' : ''}"></i>`).join('')}</span>`;
  }).join('');
  const stop = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2.5"/></svg>';
  const end = v.phase === 'end' ? '' : openEnd === v.phase + v.i
    ? '<button class="quiet sure" data-do="end">End now</button><button class="quiet" data-open="stay">Stay</button>'
    : `<button class="quiet" data-open="end" aria-label="End workout">${stop}${set ? '' : 'End workout'}</button>`;
  put(el.top, `<nav aria-label="Sets">${path}</nav><div class="ends"><span${v.behindMin >= 2 && !v.settled ? ' class="late"' : ''}>${v.phase === 'end' ? `Ended ${v.wall}` : `Ends ${v.finishWall}`}</span>${end}</div>`);
}

/** The left of the stage: what was just said, big. A number in the set, the time in a rest. */
function drawSaid(v, scene) {
  let html = '';
  if (scene === 'end') html = '';
  else if (scene === 'stills') html = `${title(v)}<div class="dose">${dose(v)}</div>${restClock(v)}`;
  else if (v.phase === 'setup') html = `${title(v)}<div class="dose">${dose(v)}</div>`;
  else if (v.phase === 'learn') html = `${title(v)}<p class="many">Slowly, with me</p>`;
  else if (v.phase === 'count') html = `<b class="count in">${v.countIn}</b>`;
  else if (v.phase === 'set' || v.phase === 'finished') {
    const full = v.repsDone >= v.target;
    html = `<b class="count${full ? ' full' : ''}${v.repsDone ? '' : ' go'}">${v.repsDone || 'Go'}</b><p class="of"><span>of ${v.target}</span>${weightMark(v.step)}</p>`;
  } else if (v.phase === 'rest') html = `${change(v) === 'lift' ? `${title(v)}<div class="dose">${dose(v)}</div>` : ''}${restClock(v)}`;
  put(el.said, html);
}

function drawScene(v, scene) {
  if (scene === 'stills') { if (put(el.scene, v.stills.map((s) => `<figure><figcaption>${s.say}</figcaption>${body(v.ahead.ex, s.at)}</figure>`).join(''))) fit(el.scene.querySelectorAll('.fig')); return; }
  if (scene === 'gear') return put(el.scene, gearPicture(v.step, v.ahead));
  if (scene === 'end') {
    const did = {};
    v.w.log.forEach(({ i, reps }) => { const s = v.w.steps[i]; const last = (did[s.ex] ??= []).at(-1); if (last?.weight === s.weight) last.reps.push(reps); else did[s.ex].push({ weight: s.weight, reps: [reps] }); });
    if (put(el.scene, `<b class="total">${clock(v.elapsed)}</b>${Object.entries(did).map(([ex, runs]) => `<figure>${body(ex, 'bottom')}<figcaption><strong>${LIFT[ex].name}</strong>${runs.map((r) => `<span>${r.weight ? `${r.weight} lb \u00d7 ` : ''}${r.reps.join(', ')}</span>`).join('')}</figcaption></figure>`).join('')}`)) fit(el.scene.querySelectorAll('.fig'));
    return;
  }
  return put(el.scene, '');
}

/** The sun: it drops behind the ground as a rest starts, and is all the way up when the rest is over. */
function sunUp(v) {
  if (v.phase !== 'rest') return v.phase === 'setup' ? 0 : 1;
  return Math.min(1, Math.max(v.inPhase / v.restSec, 1 - (v.inPhase / 0.8) ** 2));
}
function drawSun(v) {
  const up = sunUp(v).toFixed(3);
  if (el.sun._up !== up) { el.sun._up = up; el.sun.style.setProperty('--up', up); }
  const n = v.phase === 'learn' ? v.stills.length : v.phase === 'rest' || v.phase === 'setup' ? 0 : v.target;
  const lit = v.phase === 'learn' ? v.learnAt + 1 : v.repsDone;
  if (put(el.ring, n ? ring(n) : '')) el.ring._lit = null;
  if (el.ring._lit !== lit) { el.ring._lit = lit; [...el.ring.children].forEach((p, k) => p.classList.toggle('lit', k < lit)); }
}

function drawPic(v, scene) {
  const k = scene === 'one' ? `${v.ahead.ex}|${typeof pose(v) === 'number' ? Math.round(pose(v) * 250) / 250 : pose(v)}` : '';
  if (el.pic._k === k) return;
  el.pic._k = k;
  el.pic.innerHTML = k ? body(v.ahead.ex, pose(v)) : '';
}

function drawBand(v) {
  const l = lane(v, coach.shownAt);
  put(el.lane, `${l.q ? `<p class="q">\u201c${esc(l.q)}\u201d</p>` : ''}${l.main ? `<p class="main">${esc(l.main)}</p>` : ''}${l.sub ? `<p class="sub">${esc(l.sub)}</p>` : ''}`);
  attr(el.lane, 'size', l.big || (l.q && !l.main) ? 'big' : l.sub?.length > 50 ? 'long' : l.main.length > 66 ? 'long' : l.main.length < 32 && !l.q ? 'short' : 'mid');
  attr(el.lane, 'tone', l.tone ?? (l.quiet ? 'quiet' : 'plain'));
  const name = (r) => (v.mic ? `${r.bare ? '' : '<small>coach,</small> '}${r.label}` : (r.plain ?? r.label[0].toUpperCase() + r.label.slice(1))) + (r.note ? ` <small>${r.note}</small>` : '');
  const ask = asking(v) && v.phase === 'rest';
  const h = hint(v);
  put(el.replies, `${v.phase === 'end' ? '' : `<button class="mic" data-do="mic" aria-pressed="${v.mic}" aria-label="${v.mic ? 'Microphone on' : 'Microphone off'}">${micIcon(v.mic)}</button>`}<div class="can${ask ? ' tank' : ''}">${ask && v.mic ? '<small class="call">coach,</small>' : ''}${replies(v).map((r) => `<button data-do="${r.do}"${r.n == null ? '' : ` data-n="${r.n}"`} class="${r.lead ? 'lead' : ''}${r.bare ? ' num' : ''}">${name(r)}</button>`).join('')}</div>${h ? `<p class="hint">\u201ccoach, ${esc(h)}\u201d</p>` : ''}`);
}

/** The line, redrawn each frame only while someone is talking. */
let box = { w: 0, h: 0 };
const measure = () => { const b = el.line.getBoundingClientRect(); box = { w: b.width, h: b.height }; el.line._k = null; };
addEventListener('resize', measure);
function drawLine(v, w) {
  const saying = coach.now(w.ms);
  const asked = v.asked ? w.ms - w.asked.at : null;
  const k = saying || asked != null ? w.ms : 'still';
  if (el.line._k === k) return;
  el.line._k = k;
  const d = linePath(box.w, box.h, { ms: w.ms, saying, asked });
  for (const p of el.line.children) p.setAttribute('d', d);
  attr(el.line, 'state', saying ? 'says' : asked != null ? 'hears' : 'quiet');
}

/** When it would end with shorter rests: asked of the workout itself, then put back. */
const ifShorter = (w) => { w.quick = true; const at = w.finishMs(); w.quick = false; return at; };

function draw(view, w) {
  coach.tick(view, w);
  const v = { ...view, w, finishShort: view.choice ? ifShorter(w) : null };
  const scene = sceneOf(v);
  attr(document.body, 'phase', v.phase); attr(document.body, 'scene', scene); attr(document.body, 'demo', v.showing);
  drawTop(v); drawSaid(v, scene); drawScene(v, scene); drawSun(v); drawPic(v, scene); drawBand(v); drawLine(v, w);
}

document.addEventListener('click', (e) => {
  const o = e.target.closest('[data-open]');
  const v = w.view();
  openEnd = o?.dataset.open === 'end' ? v.phase + v.i : null;
  if (o) draw(v, w);
});
measure();
const w = start({ draw, learn: LEARN_SEC, events: (e, wk) => coach.hear(e, wk) });
