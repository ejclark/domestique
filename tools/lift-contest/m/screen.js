/**
 * One thing on the screen, standing on one line.
 *
 * Above the floor stands the ONE enormous thing the lifter needs now: a name, a number, a clock, a weight. Beside it the
 * figure, and behind the figure a sun. Room and sun share one colour, and it is the state: teal = rest or set up,
 * amber = act now, raspberry = lift, lime = finished. The sun climbs through a rest and is up when it is time to go; in a
 * set a ring of reps stands round it. `moment(view)` picks the thing; the rest of this file only puts it on screen.
 *
 * Three layers: EVERY lift = this file; a FAMILY of lifts = FAMILY in content.js; ONE lift = content.js alone.
 */
import { start, clock, repAt } from '../core.js';
import { LIFT, FAMILY } from '../content.js';
import { bodyAt, frameOf, marksOf, placeOf, ring, tally } from './body.js';
import { swap } from './gear.js';
import { events, tellNext } from './coach.js';
import { plural, many, pounds, kindOf, lastOf, setOf, timeOf, timePm, ifShorter } from './words.js';

const SHOW = 4; // seconds a still stays when the lifter asks "show me"
const ASK = 12; // the reps-in-the-tank question goes by itself after this long
const FRESH = 13; // seconds an answer is the one thing before the gear comes back
const MENU = 7; // seconds the tucked-away buttons stay out

const was = {}; // what is on screen now, part by part
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const btn = (what, text, { n, look = 'quiet' } = {}) => `<button class="b ${look}" data-do="${what}"${n == null ? '' : ` data-n="${n}"`}>${text}</button>`;
const p = (cls, text, more = '') => (text ? `<p class="${cls}">${esc(text)}${more ? `<b>${esc(more)}</b>` : ''}</p>` : '');
const quote = (q) => `“${q[0].toUpperCase()}${q.slice(1)}”`;

let openedAt = null; // when the tucked-away buttons came out
let showAt = null; // when "show me" was asked
let askAgain = -1; // the set whose reps-left question was opened again
const used = new Set(); // what the lifter has said or tapped: how to say it is shown until then

/**
 * A number that stands exactly on the line, as the figure does. Drawn, because a line of text keeps room under its feet.
 * Its width is measured once, and again when the typeface arrives.
 */
const widths = new Map();
const pen = document.createElement('canvas').getContext('2d');
document.fonts?.addEventListener?.('loadingdone', () => { widths.clear(); delete was.words; });
function big(text, tone, after = '') {
  const t = String(text);
  if (!widths.has(t)) {
    const x = document.createElement('span');
    x.className = 'ruler'; x.textContent = t; document.body.append(x);
    pen.font = '700 100px "Space Grotesk", ui-sans-serif, system-ui, sans-serif';
    const l = -pen.measureText(t[0]).actualBoundingBoxLeft; // from its first ink to its last, so every number starts on the margin
    const end = pen.measureText(t.at(-1));
    widths.set(t, [l, x.getBoundingClientRect().width + 5.5 - (end.width - end.actualBoundingBoxRight) - l].map((n) => n.toFixed(1)));
    x.remove();
  }
  const [l, w] = widths.get(t);
  return `<div class="num ${tone}"><svg role="img" aria-label="${t}" viewBox="${l} -70 ${w} 70" style="--w:${w}"><text>${t}</text></svg>${after ? `<i>${after}</i>` : ''}</div>`;
}

/** The one reminder for this set while teaching fades: new lifters get the lift's cues in turn, then one, then none. */
const reminder = (v) => (v.stage === 'new' ? v.cues[(v.ahead.set - 1) % v.cues.length] : v.stage === 'getting' ? v.lift.first : '');
/** The marks that stay on the body while a lift is new: one for each of its cues that has one. */
const allMarks = (v) => marksOf(...v.cues);
/** Seconds before the next set when the lifter should be getting up: core's own "ten". */
const soonAt = (v) => (v.needsReady ? 10 : FAMILY[v.lift.family].getIn + 7);
/** How to say a button, until the lifter has done it once. */
const sayIt = (v, ...whats) => (v.mic && v.voice && v.stage !== 'seasoned' && whats.length ? `<small>say ${whats.map((x) => `“coach, ${x}”`).join(' or ')}</small>` : '');

/**
 * The one thing for this moment.
 * words: the text and the number; stands: what stands beside it (a figure, or the dumbbells); sun: how far it is up, or null; act: what may be pressed.
 */
function moment(v, w) {
  const { phase } = v;
  const still = { at: 0 };
  const taught = w.slow(v.step) && phase !== 'rest';

  if (phase === 'end') {
    const mins = Math.max(1, Math.round(v.elapsed / 60));
    const rows = w.steps.map((s, i) => { const did = w.log.find((x) => x.i === i)?.reps ?? 0; return `<li${s.set === 1 && w.steps[i - 1]?.ex !== s.ex ? ' class="first"' : ''}><b>${w.steps[i - 1]?.ex !== s.ex ? LIFT[s.ex].name : ''}</b>${tally(did, s.reps, i + 1)}<i>${s.weight ? pounds(s) : ''}</i></li>`; }).join('');
    return { id: 'end', light: 'go', alone: true, words: `<div class="sum"><p class="kick">Finished at ${timePm(v, w.endedAt)}</p>${big(v.setsDone, 'go', `${v.setsDone === v.setsTotal ? 'sets' : `of ${v.setsTotal} sets`}<br>in ${mins} min`)}</div><ol class="wall" style="--reps:${Math.max(...w.steps.map((s) => s.reps))}">${rows}</ol>`, act: '' };
  }

  if (phase === 'count') {
    const wayIn = v.countIn > 3 ? v.stills.find((s) => !s.hold) : null; // the still that is no place in the rep shows how to get there
    const lead = v.countIn > 3 ? FAMILY[v.lift.family].pickUp : '';
    return { id: `count${lead ? 'in' : ''}`, light: 'act', sun: 1, words: `<p class="set-up">Get set</p>${p('up', lead)}${big(v.countIn, `act${lead ? ' mid' : ''}`)}`, stands: wayIn ? { at: wayIn.at } : still, act: '' };
  }
  if (phase === 'set') {
    const of = v.repsDone === v.target - 1 ? '<em>last<br>one</em>' : `of ${v.target}`;
    const plan = p('kick', setOf(v.step), v.step.weight ? pounds(v.step) : '');
    return { id: 'set', light: 'lift', sun: 1, ring: v.stage !== 'seasoned', words: `${plan}${v.repsDone ? big(v.repsDone, '', of) : big('Go', 'go')}`, stands: { at: v.figure.t, marks: taught ? allMarks(v) : null, lit: v.atStill >= 0 ? marksOf(v.stills[v.atStill].say) : null }, act: btn('done', 'Set done') };
  }
  if (phase === 'finished') return { id: 'finished', light: 'go', sun: 1, ring: v.stage !== 'seasoned', words: p('kick', setOf(v.step), v.step.weight ? pounds(v.step) : '') + big(v.target, 'go', `of ${v.target}`), stands: { ...still, back: true }, act: btn('done', 'Set done', { look: 'go' }) + (used.has('done') && v.inPhase < 20 ? '' : sayIt(v, 'done')) };

  // From here on the lifter is setting up or resting.
  const rest = phase === 'rest';
  const over = v.waiting;
  const kind = rest ? kindOf(v) : 'lift';
  const gearLeft = kind !== 'again' && !v.readyNoted ? v.gear : '';
  const fetch = Boolean(gearLeft && v.ahead.weight);
  const soon = rest && !gearLeft && v.restLeft <= soonAt(v);
  const time = !rest ? '' : `<p class="clk${over || soon ? ' act' : ''}">${over ? 'Ready?' : `${clock(v.restLeft)}<small>rest</small>`}</p>`;
  const show = v.showing ? '' : btn('show', 'Show me');
  const start = gearLeft || !rest ? btn('ready', "I'm ready", { look: 'go' }) : v.readyNoted ? '' : btn('ready', 'Start now');
  const hints = v.choice ? [] : !used.has('ready') || over ? ['ready'] : !used.has('show') && v.stage === 'new' && v.i === 0 ? ['show me'] : []; // one at a time
  const tank = rest && v.askLeft && !v.readyNoted && !soon;
  const act = start + show + (tank ? '<button class="b quiet" data-open="left">Reps left?</button>' : '') + (start && hints.length && !tank ? sayIt(v, ...hints) : '');
  const base = { light: over || fetch || soon ? 'act' : 'calm', sun: rest ? Math.min(1, v.inPhase / (v.restSec - (v.needsReady ? 0 : FAMILY[v.lift.family].getIn))) : 0, act };
  const answer = v.answer?.a ?? '';

  if (v.showing) {
    showAt ??= v.elapsed;
    const k = Math.floor((v.elapsed - showAt) / SHOW);
    if (k < v.stills.length) return { ...base, id: `show${k}`, show: k, words: `${time}<p class="step">${k + 1}<small> of ${v.stills.length}</small></p>${p('cue', v.stills[k].say)}${p('gear', rest ? gearLeft : '')}`, stands: { at: placeOf(v.stills[k]), marks: marksOf(v.stills[k].say) } };
  } else showAt = null;

  if (v.asked) return { ...base, id: 'asked', words: `${time}${p('talk q', quote(v.asked))}`, stands: { ...still, dim: true } };
  if (answer && !soon && v.elapsed * 1000 - v.answer.at < (gearLeft ? FRESH * 1000 : Infinity)) {
    const [, first, more] = /^(.*?[.!?])\s*(.*)$/.exec(answer);
    const pose = v.answer.pose;
    return { ...base, id: 'answer', words: `${time}${p('q', quote(v.answer.q))}${p(first.length > 44 ? 'cue long' : 'cue', first)}${p('how', more)}${p('gear', gearLeft)}`, stands: pose == null ? { ...still, dim: true } : { at: pose, marks: allMarks(v) } };
  }

  if (tank && (v.inPhase < ASK || askAgain === v.i)) {
    const done = LIFT[v.step.ex].name;
    return { ...base, id: 'left', light: 'calm', alone: true, words: `${time}${p('ask', `How many more ${many(done)} could you have done?`)}<div class="pick">${[0, 1, 2, 3, 4].map((n) => btn('left', n === 4 ? '4<i>+</i>' : n, { n, look: 'pick1' })).join('')}</div>`, act: used.has('left') ? '' : sayIt(v, 'two') };
  }

  const many1 = `${plural(v.ahead.reps, 'rep')}${v.ahead.kind === 'warmup' ? ' to warm up' : ''}`;
  if (kind === 'lift' && (!rest || gearLeft)) {
    const gear = v.ahead.weight ? p('gear', v.gear) : p('gear none', `${many1}, ${pounds(v.ahead)}`);
    const how = answer || (v.stage === 'new' ? v.lift.hold : v.stage === 'getting' ? v.lift.first : '');
    const name = `<h1>${esc(v.lift.name)}</h1>`;
    if (v.stage !== 'new') return { ...base, id: 'lift', words: `${time}${name}${gear}${v.ahead.weight ? p('how', many1) : ''}${p('how', how)}`, stands: still };
    const f = frameOf(v.ahead.ex, v.stills);
    const said = v.stills.findIndex((s) => v.saying === `${s.say}.`); // the still the coach is naming right now
    return { ...base, id: 'strip', alone: true, lit: said, words: `<div class="head${rest ? ' timed' : ''}">${time}<div>${name}</div><div>${gear}${p('how', `${v.ahead.weight ? `${many1}. ` : ''}${how}`)}</div></div><ol class="strip" style="--w:${f.w};--h:${f.h}">${v.stills.map((s, k) => `<li><p><b>${k + 1}</b>${esc(s.say)}</p>${bodyAt(v.ahead.ex, placeOf(s), f, marksOf(s.say))}</li>`).join('')}</ol>` };
  }
  if (kind === 'weight' && gearLeft) {
    return { ...base, id: 'weight', words: `${time}${big(v.ahead.weight, 'act weigh', 'lb<br>each')}${p('gear', v.gear)}${p('how', answer || `Same lift, ${many1}`)}`, stands: { swap: [v.step, v.ahead] }, sun: 0 };
  }

  // The home of a rest: the time left stands on the line, the next set over it.
  const lead = !soon ? (kind === 'again' ? 'Same again' : v.lift.name) : v.needsReady || !FAMILY[v.lift.family].pickUp ? 'Get set' : FAMILY[v.lift.family].pickUp;
  const no = kind !== 'lift' && v.stage === 'new' && v.step.new ? 'No stops this time.' : '';
  const kick = v.readyNoted ? 'You start at zero' : lastOf(v) ? 'Last set' : setOf(v.ahead);
  return { ...base, id: soon ? 'soon' : 'time', words: `${p('kick', kick)}${p(lead.length > 20 ? 'same long' : 'same', lead)}${p('dose', `${many1}${v.ahead.weight ? ` · ${pounds(v.ahead)}` : ''}`)}${soon ? '' : p('how', no || reminder(v))}${big(clock(v.restLeft), soon ? 'act' : '')}`, stands: { ...still, dim: !soon } };
}

// ---------------------------------------------------------------- putting it on screen, each part only when it changed

const changed = (part, key) => (was[part] === key ? false : ((was[part] = key), true));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const move = (el, frames, ms) => { if (el && !calm) el.animate(frames, { duration: ms, easing: 'cubic-bezier(.2,.8,.2,1)' }); };

function paintStands(v, m) {
  const s = m.stands;
  $('body').className = s?.dim ? 'dim' : s?.back ? 'back' : '';
  $('body').dataset.lit = s?.lit ? Object.keys(s.lit).join(' ') : '';
  if (!changed('stands', !s ? '' : s.swap ? `swap${v.i}` : `${v.figure.ex}${s.at}${JSON.stringify(s.marks ?? '')}`)) return;
  if (!s) { $('body').innerHTML = ''; return; }
  if (s.swap) { $('body').innerHTML = swap(...s.swap); return; }
  const f = frameOf(v.figure.ex, v.stills);
  $('body').style.cssText = `--w:${f.w};--h:${f.h}`;
  $('body').innerHTML = bodyAt(v.figure.ex, s.at, f, s.marks);
}

function paintSun(v, m) {
  const up = (m.sun ?? 0).toFixed(3);
  if (changed('sun', up)) $('sun').style.setProperty('--up', up);
  if (changed('ring', m.ring ? v.target : 0)) { $('ring').innerHTML = m.ring ? ring(v.target) : ''; was.arc = ''; }
  if (!m.ring) return;
  const done = v.phase === 'set' ? v.repsDone + (v.inPhase / m.repSec - Math.floor(v.inPhase / m.repSec + 1e-9)) : v.target; // the piece under way fills as the figure moves
  if (changed('arc', done.toFixed(2))) $('ring').querySelectorAll('.lit').forEach((x, k) => { x.style.strokeDashoffset = 1 - Math.min(1, Math.max(0, done - k)); x.classList.toggle('on', done - k > 0.01); });
}

const MIC = {
  on: '<svg viewBox="0 0 32 32"><rect x="11.5" y="4" width="9" height="15" rx="4.5" fill="currentColor"/><path d="M7 15a9 9 0 0 0 18 0M16 24v4" /><path d="M3.5 9v6M28.5 9v6"/></svg>',
  off: '<svg viewBox="0 0 32 32"><rect x="11.5" y="4" width="9" height="15" rx="4.5"/><path d="M7 15a9 9 0 0 0 18 0M16 24v4"/><path class="cut" d="M5 4l22 24"/><path d="M5 4l22 24"/></svg>',
};
const MORE = { open: '<svg viewBox="0 0 32 32"><path d="M8 8l16 16M24 8L8 24"/></svg>', shut: '<svg viewBox="0 0 32 32"><g fill="currentColor" stroke="none"><circle cx="7" cy="16" r="2.4"/><circle cx="16" cy="16" r="2.4"/><circle cx="25" cy="16" r="2.4"/></g></svg>' };

function draw(v, w) {
  const m = moment(v, w);
  if (m.ring && v.phase === 'set') m.repSec = repAt(v.step.ex, 0, w.slow()).len;
  if (v.showing && showAt != null && v.elapsed - showAt >= SHOW * v.stills.length) { w.showing = false; showAt = null; } // shown once, then it goes by itself
  if (openedAt != null && (v.elapsed - openedAt > MENU || v.phase === 'end')) openedAt = null;

  const room = $('room');
  if (changed('light', m.light)) room.dataset.light = m.light;
  if (changed('has', `${v.phase} ${m.id} ${Boolean(m.alone)}`)) { room.dataset.phase = v.phase; room.dataset.id = m.id.replace(/\d+$/, ''); room.classList.toggle('alone', Boolean(m.alone)); }
  if (changed('words', m.words)) { $('words').innerHTML = m.words; was.lit = ''; }
  if (changed('id', m.id)) {
    move($('words'), [{ opacity: 0.35, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], 200);
    if (!/^(set|finished|count)/.test(m.id)) move($('body'), [{ opacity: 0.35 }, { opacity: 1 }], 200);
  }
  if (m.id === 'strip' && changed('lit', m.lit)) { const li = document.querySelectorAll('.strip li'); li.forEach((x, k) => x.classList.toggle('now', k === m.lit)); li[0].parentNode.classList.toggle('told', m.lit >= 0); }
  if (changed('beat', `${v.countIn}|${v.repsDone}|${v.phase}`) && /^(count|set|finished)$/.test(v.phase)) move($('words').querySelector('.num svg'), [{ transform: 'scale(1.07)' }, { transform: 'none' }], 220);
  paintStands(v, m);
  paintSun(v, m);

  if (changed('act', m.act)) $('act').innerHTML = m.act;
  const lifting = v.phase === 'set' || v.phase === 'count' || v.phase === 'finished';
  const ends = v.phase === 'end' ? '' : openedAt != null
    ? btn('end', 'End workout', { look: 'small' })
    : v.choice ? `<p>${v.behindMin} min behind</p>${btn('shorter', `Shorter rests <i>${timeOf(v, ifShorter(w))}</i>`)}${btn('keep', `Keep going <i>${v.finishWall}</i>`)}` : `<p>Done by ${timePm(v, v.finishAt)}</p>`;
  if (changed('ends', ends)) { $('ends').innerHTML = ends; room.classList.toggle('choice', v.choice && openedAt == null); }
  const tools = v.phase === 'end' ? '' : `<button class="icon" data-open="end" aria-expanded="${openedAt != null}" aria-label="More">${openedAt != null ? MORE.open : MORE.shut}</button><button class="icon mic" data-do="mic" data-on="${v.mic}" aria-pressed="${v.mic}" aria-label="Microphone ${v.mic ? 'on' : 'off'}">${v.mic ? MIC.on : MIC.off}</button>`;
  if (changed('tools', tools)) $('tools').innerHTML = tools;

  // What comes next is said when it comes on screen, not on a timer of its own.
  if (v.phase === 'rest' && /^(time|strip|lift|weight)$/.test(m.id) && v.inPhase >= 1.5 && changed('told', v.i)) tellNext(v, w);
  if (m.show != null ? changed('shown', m.show) : changed('shown', null)) if (m.show != null) w.say(`${v.stills[m.show].say}.`, { cut: true });
}

document.addEventListener('click', (e) => {
  const o = e.target.closest('[data-open]');
  if (o?.dataset.open === 'left') { const { i } = window.contest.w; askAgain = askAgain === i ? -1 : i; }
  else if (o) openedAt = openedAt == null ? window.contest.view().elapsed : null;
  else if (e.target.closest('[data-do]')) openedAt = null;
  else return;
  window.contest.w.draw();
});

const w = start({ draw, events });
const press = w.do.bind(w);
w.do = (what, arg) => { used.add(what); press(what, arg); };
