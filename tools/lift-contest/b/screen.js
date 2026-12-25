/**
 * Puts one moment of the workout on the page, only from view(). Each area is written again only when its own key changes;
 * the figure and the stroke under way are the two things that move every frame.
 */
import { figure, clock } from '../core.js';
import { LIFT } from '../content.js';
import { look } from './look.js';
import { strokeOf, knots, brush, row } from './ink.js';

const $ = (id) => document.getElementById(id);
const app = $('app');
const put = (id, html) => { const e = $(id); if (e.dataset.k !== html) { e.dataset.k = html; e.innerHTML = html; } };
const flag = (name, value) => { const s = String(value); if (app.dataset[name] !== s) app.dataset[name] = s; };
const btn = (what, text, cls = '', n) => `<button data-do="${what}"${n == null ? '' : ` data-n="${n}"`} class="${cls}">${text}</button>`;

let resized = 0;
let openEnd = '';
new ResizeObserver(() => { resized += 1; }).observe(document.body);
document.addEventListener('click', (e) => { const o = e.target.closest('[data-open]'); openEnd = o ? app.dataset.moment : ''; });

/* ---- small drawings ---- */
const MIC = (on) => `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>${on ? '' : '<path class="gap" d="M3.5 3.5l17 17"/><path d="M3.5 3.5l17 17"/>'}</svg>`;
/** A dumbbell the lifter can match to the one on the floor: fixed heads are plain blocks, a dial pair has plates and a dial. */
const BELL = {
  fixed: '<path d="M38 24h44"/><path class="f" d="M20 12h18v24H20zM82 12h18v24H82z"/>',
  dials: '<path d="M44 24h32"/><path class="f" d="M34 4h10v40H34zM22 7h9v34h-9zM10 11h9v26h-9zM76 4h10v40H76zM89 7h9v34h-9zM101 11h9v26h-9z"/><circle cx="60" cy="24" r="0"/><path d="M5 17v14M115 17v14"/>',
};
const bell = (pair) => `<svg class="bell" viewBox="0 0 120 48" aria-hidden="true">${BELL[pair] ?? BELL.fixed}</svg>`;

/** The lift's own sign, its stroke: broken where a new lift stops, whole once a set has been done. */
const sign = (ex, broken) => `<svg class="sign" viewBox="0 0 100 60" aria-hidden="true"><path d="${brush(strokeOf(ex, broken), { x: 6, y: 9, w: 88, h: 42 }, 15, { seed: 4 })}"/></svg>`;

/* ---- what this moment is ---- */
function moment(v) {
  const fresh = v.stage === 'new' && v.ahead.new && (v.phase === 'setup' || v.phase === 'rest');
  const asking = v.askLeft && v.phase === 'rest' && v.inPhase < 20 && v.restLeft > 10;
  const kind = v.phase !== 'rest' ? (v.phase === 'setup' ? 'first' : '') : !v.sameLift ? 'lift' : v.needsReady ? 'weight' : 'again';
  return { kind, asking: v.askLeft && v.restLeft > 10 && (v.sameLift || v.inPhase < 20), fresh, stills: (v.phase === 'setup' || v.phase === 'rest') && (v.showing || fresh) && !(fresh && asking) };
}
const KIND = { first: 'First lift', lift: 'New lift', weight: 'New weight', again: 'Same again' };
const facts = (s) => `${s.kind === 'warmup' ? 'Warm-up' : `Set ${s.set} of ${s.of}`} · ${s.reps} reps`;

function title(v, m) {
  if (!m.kind) return '';
  const s = v.ahead;
  const was = v.phase === 'rest' && v.sameLift && v.step.weight ? `<s>${v.step.weight} →</s>` : '';
  const load = m.kind === 'again' ? '' : s.weight
    ? `<div class="load">${bell(s.pair)}<b>${was}${s.weight}</b><span>lb<br>each</span></div>`
    : '<div class="load none"><b>No weight</b></div>';
  const [small, big] = m.kind === 'first' || m.kind === 'lift' ? [KIND[m.kind], v.lift.name] : [v.lift.name, KIND[m.kind]]; // the news is the big word
  return `<p class="kind">${sign(s.ex, v.stage === 'new' && s.new)}${small}</p><h1>${big}</h1>${m.kind === 'again' ? '' : `<p class="facts">${facts(s)}</p>`}${load}`;
}

/* ---- the one lane for words: a main line, and a quiet one under it ---- */
function words(v, m) {
  const line = (a, b = '', cls = '') => `<p class="${cls}${a.length > 100 ? ' long' : ''}">${a}</p>${b ? `<small>${b}</small>` : ''}`;
  const { phase, lift } = v;
  if (phase === 'learn') return line(v.stills[v.learnAt].say, 'Move with the figure', 'cue');
  if (phase === 'set') return line(cueAhead(v), '', 'cue');
  if (phase === 'finished') return v.stage === 'seasoned' ? '' : v.mic ? line('Say “coach, done”', '', 'soft') : '';
  if (phase !== 'setup' && phase !== 'rest') return '';
  const gear = phase === 'rest' ? v.gear : '';
  const teach = v.stage === 'new' ? (v.sameLift && v.next.set === 2 && !gear ? lift.first : v.sameLift && !gear ? '' : lift.hold) : v.stage === 'getting' && !gear ? lift.first : '';
  const next = phase === 'setup' ? (v.stage === 'new' ? lift.hold : teach) : gear || `Next: set ${v.next.set} of ${v.next.of}, ${v.next.reps} reps`;
  if (v.asked) return line(`“${v.asked[0].toUpperCase()}${v.asked.slice(1)}”`, gear || next, 'soft');
  if (v.answer) return line(v.answer.a, gear || next);
  if (v.showing && m.fresh) return line(lift.more, gear || '');
  return next && line(next, phase === 'setup' ? '' : teach, gear ? 'gear' : '');
}

/** In the first set of a new lift: the cue for the next stop, on the first rep; one cue on the second; then the words are gone. */
function cueAhead(v) {
  const teach = look(v.step.ex).wordReps;
  if (v.stage !== 'new' || !v.step.new || v.repsDone > teach) return '';
  const s = v.inPhase - v.repsDone * strokeOf(v.step.ex, true).len;
  const K = knots(v.step.ex, v.stills);
  const k = K.findIndex((x) => x && s < x.to + 0.5);
  const say = v.stills[k]?.say;
  if (!say || !v.cues.includes(say) || (v.repsDone === teach && say !== v.lift.first)) return '';
  return say;
}

function keys(v, m) {
  const rest = v.phase === 'rest';
  if (v.phase === 'learn') return btn('next', 'Next', 'plain');
  if (v.phase === 'set') return btn('done', 'Set done', 'plain');
  if (v.phase === 'finished') return btn('done', 'Set done', 'go');
  if (v.phase !== 'setup' && !rest) return '';
  const show = m.fresh && v.phase === 'setup' ? '' : btn('show', m.fresh ? (v.showing ? 'Less' : 'More') : v.showing ? 'Hide' : 'Show me', 'plain');
  if (!rest) return show + btn('ready', 'I’m ready', 'go');
  if (!v.needsReady) return show + btn('ready', 'Start now', 'plain');
  return show + (v.readyNoted ? '<span class="noted"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13l5 5L20 6"/></svg>Ready</span>' : btn('ready', 'I’m ready', 'go'));
}

function num(v, m) {
  if (v.phase === 'count') return `<b class="lime">${v.countIn}</b>`;
  if (v.phase === 'set' && !v.repsDone) return `<b class="lime word">Go</b>`;
  if (v.phase === 'set') return `<b>${v.repsDone}</b>${v.stage === 'seasoned' ? '' : `<i>of ${v.target}</i>`}`;
  if (v.phase === 'finished') return `<b class="lime">${v.repsDone}</b>`;
  if (v.phase !== 'rest') return '';
  if (v.waiting) return '<b class="word ask">Ready?</b>';
  return `<b class="time${v.restLeft <= 10 ? ' ask' : ''}">${clock(v.restLeft)}</b><em>${v.readyNoted ? 'then go' : 'rest'}</em>`;
}

/* ---- the strokes ---- */
const box = (el) => { const r = el.getBoundingClientRect(); return { w: r.width, h: r.height }; };
const path = (d, cls) => (d ? `<path class="${cls}" d="${d}"/>` : '');
let tally = null;

/** The set as a row of strokes under the floor: the plan first, then ink over it, a stroke a rep. */
function band(v, m) {
  if (m.stills) return put('band', '');
  if (v.phase === 'learn') return put('band', `<ol class="steps">${v.stills.map((_, k) => `<li class="${k < v.learnAt ? 'had' : k === v.learnAt ? 'now' : ''}"></li>`).join('')}</ol>`);
  if (m.asking) return put('band', `<p class="left"><span>How many more could you have done?</span><span class="ns">${[0, 1, 2, 3, 4].map((n) => btn('left', n === 4 ? '4+' : n, 'plain n', n)).join('')}</span></p>`);
  if (v.phase === 'end') return put('band', '');
  const s = v.ahead;
  const key = `${s.ex}${s.set}${s.kind}${resized}`;
  if (tally?.key !== key || !$('band').querySelector('.tally')) {
    const b = box($('band'));
    const r = row(s.ex, { n: s.reps, ...b, seed: s.set });
    tally = { key, r, reps: s.reps };
    put('band', `<svg class="tally" viewBox="0 0 ${b.w} ${b.h}" data-set="${key}">${path(r.some(0, s.reps), 'plan')}<path class="ink" id="inked"/><path class="ink" id="inking"/></svg><i id="cut"></i>`);
  }
  const done = $('inked');
  if (done.dataset.n !== String(v.repsDone)) { done.dataset.n = v.repsDone; done.setAttribute('d', tally.r.some(0, v.repsDone)); }
  let d = '';
  if (v.phase === 'set') {
    d = tally.r.now(v.repsDone, inRep(v).t2);
  }
  if ($('inking').getAttribute('d') !== d) $('inking').setAttribute('d', d);
}

/** Seconds into the rep under way (s), and the same moment on the whole, quick stroke (t2). */
function inRep(v) {
  const slow = v.stage === 'new' && v.step.new;
  const real = strokeOf(v.step.ex, slow);
  const s = v.inPhase - v.repsDone * real.len;
  return { s, t2: (s / real.last) * strokeOf(v.step.ex, false).last };
}

/** Where the walk-through stands on the stroke: it goes on from the last stance at the rep's own speed, stops at this one, and after the last one finishes the rep. */
function learning(v) {
  const K = knots(v.ahead.ex, v.stills);
  const k = K[v.learnAt];
  if (!k) return null;
  const before = K.slice(0, v.learnAt).filter(Boolean).at(-1);
  const { pts, last } = strokeOf(v.ahead.ex, true);
  let s = Math.min(k.from, (before?.to ?? 0) + v.inPhase);
  const tail = last - k.to;
  if (v.learnAt === K.length - 1) s = Math.max(s, Math.min(last, k.to + v.inPhase - (look(v.ahead.ex).stance - tail - 0.3)));
  const p = pts.reduce((a, b) => (Math.abs(b.s - s) < Math.abs(a.s - s) ? b : a));
  return { s, t: p.t, K };
}

/** The big stroke behind the figure: this rep, as it is being made. The page is measured once a lift, not once a frame. */
let big = null;
function wash(v, learnt) {
  const el = $('wash');
  const live = ['learn', 'count', 'set', 'finished'].includes(v.phase);
  if (!live) { if (big) { el.innerHTML = ''; big = null; } return; }
  const taught = v.stage === 'new' && v.ahead.new;
  const { ex } = v.ahead;
  const whole = v.phase === 'finished'; // the last rep closes the gaps: the lift is one stroke from here on
  const key = `${ex}${taught}${whole}${resized}`;
  if (big?.key !== key) {
    const b = box(el);
    if (!b.w) return;
    const fat = Math.min(b.h * 0.13, b.w * 0.1);
    const at = { x: b.w * 0.04, y: fat * 0.6 + b.h * 0.1, w: b.w * 0.92, h: b.h * 0.8 - fat * 0.7 };
    const st = strokeOf(ex, taught && !whole);
    big = { key, draw: (upTo) => brush(st, at, fat, { seed: 4, upTo, dry: true }) };
    el.setAttribute('viewBox', `0 0 ${b.w} ${b.h}`);
    const dots = taught && !whole ? knots(ex, v.stills).map((k, i) => (k ? `<circle data-i="${i}" cx="${at.x + k.x * at.w}" cy="${at.y + k.y * at.h}" r="${fat * 0.3}"/>` : '')).join('') : '';
    el.innerHTML = `${v.stage === 'seasoned' ? '' : path(big.draw(Infinity), 'under')}<path class="over"/>${dots}`;
    big.over = el.querySelector('.over');
    big.dots = [...el.querySelectorAll('circle')];
  }
  const upTo = v.phase === 'set' ? inRep(v).s : whole ? Infinity : learnt ? learnt.s : -1;
  const to = Math.round(Math.min(upTo, 99) * 20);
  if (big.to !== to) { big.to = to; big.over.setAttribute('d', upTo < 0 ? '' : big.draw(upTo)); }
  for (const c of big.dots) {
    const cls = v.atStill === Number(c.dataset.i) && v.phase !== 'count' ? 'here' : '';
    if (c.getAttribute('class') !== cls) c.setAttribute('class', cls);
  }
}

/** The page of ink the workout leaves behind: a row a set, struck through when every rep was done. */
function scroll(v, w) {
  const key = `${resized}${v.phase}`;
  const el = $('scroll');
  if (el.dataset.key === key) return;
  el.dataset.key = key;
  const mins = Math.max(1, Math.floor(v.elapsed / 60));
  el.innerHTML = `<div class="sum"><h1>${w.log.length === w.steps.length ? 'Finished' : 'Ended'}</h1><p>${mins} ${mins === 1 ? 'minute' : 'minutes'}</p><p>at ${v.wall}</p></div><div class="rows">${w.steps.map((s, i) => `<div class="r${i && w.steps[i - 1].ex !== s.ex ? ' gap' : ''}"><span class="n">${s.new ? LIFT[s.ex].name : ''}</span><span class="t" data-i="${i}"></span><span class="w">${s.weight ? `${s.weight} lb` : ''}</span></div>`).join('')}</div>`;
  for (const t of el.querySelectorAll('.t')) {
    const i = Number(t.dataset.i); const s = w.steps[i];
    const b = box(t);
    const did = w.log.find((x) => x.i === i)?.reps ?? 0;
    const r = row(s.ex, { n: s.reps, w: b.w, h: b.h, seed: s.set });
    t.innerHTML = `<svg viewBox="0 0 ${b.w} ${b.h}">${path(r.some(did, s.reps), 'plan')}${path(r.some(0, did), 'ink')}</svg>${did >= s.reps ? '<i class="cut"></i>' : ''}`;
    t.setAttribute('aria-label', `${did} of ${s.reps} reps`);
  }
}

export function draw(v, w) {
  const m = moment(v);
  flag('phase', v.phase); flag('moment', `${v.phase}${v.i}`); flag('stage', v.stage); flag('kind', m.kind);
  flag('stills', m.stills); flag('noted', v.readyNoted); flag('choice', v.choice); flag('count', v.countIn ?? '');
  flag('taught', v.stage === 'new' && v.ahead.new); flag('late', v.waiting || (v.phase === 'rest' && v.restLeft <= 10));

  const lifting = ['learn', 'count', 'set', 'finished'].includes(v.phase);
  put('where', lifting ? `<b>${v.lift.name}</b>${v.phase === 'learn' || v.stage === 'seasoned' ? '' : v.step.of === 1 ? '<span>Warm-up</span>' : `<span class="sets" role="img" aria-label="Set ${v.step.set} of ${v.step.of}">${Array.from({ length: v.step.of }, (_, k) => `<i class="${k + 1 < v.step.set ? 'had' : k + 1 === v.step.set ? 'now' : ''}"></i>`).join('')}</span>`}` : '');
  put('ends', v.phase === 'end' || lifting ? '' : v.choice
    ? `<span class="late">${v.behindMin} min late, ends ${v.finishWall}</span>${btn('shorter', 'Shorter rests', 'plain two')}${btn('keep', 'Keep going', 'plain two')}`
    : `<span>Ends ${v.finishWall}</span>`);
  put('tools', v.phase === 'end' ? '' : `${openEnd === app.dataset.moment ? btn('end', 'End now', 'small stop') : '<button data-open="end" class="small">End workout</button>'}<button data-do="mic" class="mic" aria-pressed="${v.mic}" aria-label="Microphone ${v.mic ? 'on' : 'off'}">${MIC(v.mic)}</button>`);
  put('title', title(v, m));
  put('num', num(v, m));
  put('words', words(v, m));
  put('keys', keys(v, m));
  put('stills', m.stills ? v.stills.map((s, k) => `<figure>${figure(v.ahead.ex, s.at, { floor: false })}<figcaption><b>${k + 1}</b>${s.say}</figcaption></figure>`).join('') : '');

  const learnt = v.phase === 'learn' ? learning(v) : null;
  const at = learnt ? learnt.t : v.figure.t;
  const solo = v.phase !== 'end' && !m.stills;
  const pose = solo ? `${v.figure.ex}|${typeof at === 'number' ? at.toFixed(3) : at}` : '';
  const body = $('body');
  if (body.dataset.k !== pose) { body.dataset.k = pose; body.innerHTML = solo ? figure(v.figure.ex, at, { floor: false }) : ''; }
  const { size, still } = look(v.ahead.ex);
  if (app.dataset.size !== String(size)) { app.dataset.size = size; app.style.setProperty('--size', size); app.style.setProperty('--still', still); }
  if (solo) wash(v, learnt);
  band(v, m);
  const back = v.phase === 'rest' ? (v.readyNoted || !v.waiting ? 1 - v.restLeft / v.restSec : 1).toFixed(3) : '';
  if (app.dataset.back !== back) { app.dataset.back = back; app.style.setProperty('--back', back || 0); }
  const cut = $('cut');
  if (cut) cut.style.setProperty('--x', v.phase === 'finished' ? Math.min(1, 0.25 + v.inPhase / 0.5).toFixed(3) : '0');
  if (v.phase === 'end') scroll(v, w); else if ($('scroll').innerHTML) { $('scroll').innerHTML = ''; $('scroll').dataset.key = ''; }
}
