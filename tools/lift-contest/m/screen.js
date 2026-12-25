/**
 * One thing on the screen, standing on one line.
 *
 * Above the floor stands the ONE enormous thing the lifter needs now: a name, a number, a clock, a weight. Beside it the
 * figure, and behind the figure a sun. Room and sun share one colour, and it is the state: teal = rest or set up,
 * amber = act now, raspberry = lift, lime = finished. The sun climbs through a rest and is up when it is time to go; in a
 * set it is nearly out, so the lifter is the bright thing, and the muscles light as the weight goes down. `moment(view)` picks the thing; the rest of this file only puts it on screen.
 *
 * Three layers: EVERY lift = this file; a FAMILY of lifts = FAMILY in content.js; ONE lift = content.js alone.
 */
import { start, clock } from '../core.js';
import { LIFT, FAMILY } from '../content.js';
import { bodyAt, frameOf, marksOf, placeOf, tally, wayIn } from './body.js';
import { swap } from './gear.js';
import { events, tellNext, stillLine } from './coach.js';
import { plural, many, pounds, kindOf, lastOf, setOf, timeOf, timePm, offer, doneBy, quicker, QUICKER } from './words.js';

const SHOW = 4; // seconds a still stays when the lifter asks "show me"
const TURN = 5; // seconds a still leads a new lift's set-up before the next one does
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
let lesson = { of: -1, k: 0, since: 0 }; // a new lift's set-up: the still that leads, and since when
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
const UP = 7; // seconds of getting up before the count-in of a lift you lie down for
/** Seconds before the next set when the lifter should be getting up: core's own "ten". */
const soonAt = (v) => (v.needsReady ? 10 : FAMILY[v.lift.family].getIn + UP);
/** How to say a button, until the lifter has done it once. */
const sayIt = (v, ...whats) => (v.mic && v.voice && v.stage !== 'seasoned' && whats.length ? `<small>say ${whats.map((x) => `“coach, ${x}”`).join(' or ')}</small>` : '');

/**
 * Which still leads a new lift's set-up: the one the coach is naming; then each in turn, for as long as the lifter takes.
 * While the coach is still on the way to the stills, the first one waits for its words.
 */
function leading(v, w) {
  if (lesson.of !== w.steps.indexOf(v.ahead)) lesson = { of: w.steps.indexOf(v.ahead), k: 0, since: v.elapsed };
  const lines = v.stills.map(stillLine);
  const said = lines.indexOf(v.saying);
  if (said >= 0) Object.assign(lesson, { k: said, since: v.elapsed });
  else if (w.queue.some((t) => lines.includes(t))) lesson.since = v.elapsed;
  else if (v.elapsed - lesson.since >= TURN) Object.assign(lesson, { k: (lesson.k + 1) % lines.length, since: v.elapsed });
  return lesson.k;
}
/** The lifter picks a still, by a tap or "coach, next": it leads and is said, and what the coach still had to say about anything else stays. */
function turnTo(k, w) {
  const { stills } = w.view();
  const rest = w.queue.filter((t) => !stills.some((s) => stillLine(s) === t));
  Object.assign(lesson, { k, since: w.view().elapsed });
  w.say(stillLine(stills[k]), { cut: true });
  if (w.voice) w.queue.push(...rest);
}

/**
 * Getting into place, for as long as the words say how: the move's own pictures of it, shared out over the time left to the 3, 2, 1.
 * from: the seconds before the first rep when the words came up.
 */
function gettingIn(v, left, from) {
  const cards = wayIn(v.ahead.ex);
  if (!cards.length) return { at: 0 };
  return { at: cards[Math.min(cards.length - 1, Math.max(0, Math.floor(((from - left) / (from - 3)) * cards.length)))] };
}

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
    const rows = w.steps.map((s, i) => { const did = w.log.find((x) => x.i === i)?.reps ?? 0; return `<li${s.set === 1 && w.steps[i - 1]?.ex !== s.ex ? ' class="first"' : ''}><b>${w.steps[i - 1]?.ex !== s.ex ? LIFT[s.ex].name : ''}</b>${tally(did, s.reps, i + 1)}<i>${s.weight ? `<em>${did}</em> × ${pounds(s)}` : `<em>${did}</em> ${did === 1 ? 'rep' : 'reps'}`}</i></li>`; }).join('');
    return { id: 'end', light: 'go', alone: true, words: `<div class="sum"><p class="kick">Finished at ${timePm(v, w.endedAt)}</p>${big(v.setsDone, 'go', `${v.setsDone === v.setsTotal ? 'sets' : `of ${v.setsTotal} sets`}<br>in ${mins} min`)}</div><ol class="wall" style="--reps:${Math.max(...w.steps.map((s) => s.reps))}">${rows}</ol>`, act: '' };
  }

  if (phase === 'count') {
    const { getIn } = FAMILY[v.lift.family];
    const lead = v.countIn > 3 ? FAMILY[v.lift.family].pickUp : '';
    return { id: `count${lead ? 'in' : ''}`, light: 'act', sun: 1, words: `<p class="set-up">Get set</p>${p('up', lead)}${big(v.countIn, `act${lead ? ' mid' : ''}`)}`, stands: lead ? gettingIn(v, getIn - v.inPhase, getIn + (w.toldUp ? UP : 0)) : still, act: '' };
  }
  if (phase === 'set') {
    const of = v.repsDone === v.target - 1 ? '<em>one<br>more</em>' : `of ${v.target}`;
    const plan = p('kick', setOf(v.step), v.step.weight ? pounds(v.step) : '');
    return { id: 'set', light: 'lift', sun: 1, words: `${plan}${v.repsDone ? big(v.repsDone, '', of) : big('Go', 'go')}`, stands: { at: v.figure.t, marks: taught ? allMarks(v) : null, lit: v.atStill >= 0 ? marksOf(v.stills[v.atStill].say) : null }, act: btn('done', 'Set done') };
  }
  if (phase === 'finished') return { id: 'finished', light: 'go', sun: 1, words: p('kick', setOf(v.step), v.step.weight ? pounds(v.step) : '') + big(v.target, 'go', `of ${v.target}`), stands: { ...still, back: true }, act: btn('done', 'Set done', { look: 'go' }) + (used.has('done') && v.inPhase < 20 ? '' : sayIt(v, 'done')) };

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
  const base = { left: over || !rest ? 1 : 1 - Math.min(1, v.inPhase / v.restSec), light: over || fetch || soon ? 'act' : 'calm', sun: rest ? Math.min(1, v.inPhase / (v.restSec - (v.needsReady ? 0 : FAMILY[v.lift.family].getIn))) : 0, act };
  const answer = v.answer?.a ?? '';

  const teaching = kind === 'lift' && (!rest || gearLeft) && v.stage === 'new'; // its set-up shows every still already
  if (v.showing && !teaching) {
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
    if (v.stage !== 'new') return { ...base, id: 'lift', words: `${time}<h1>${esc(v.lift.name)}</h1>${gear}${v.ahead.weight ? p('how', many1) : ''}${p('how', how)}`, stands: still };
    // One still leads, big on the line with its words; the others stand small beside it, a tap away.
    const k = leading(v, w);
    const f = frameOf(v.ahead.ex, v.stills);
    const top = rest ? `<div class="top">${time}<h2>${esc(v.lift.name)}</h2></div>` : `<h1>${esc(v.lift.name)}</h1>`;
    const said = `${v.ahead.weight ? p('gear', v.gear) : ''}${p('dose', `${many1}, ${v.ahead.weight ? `${pounds(v.ahead)} each` : pounds(v.ahead)}`)}${p('how', how)}`;
    const others = v.stills.map((s, n) => (n === k ? '' : `<button data-still="${n}" aria-label="${n + 1}. ${esc(s.say)}"><b>${n + 1}</b>${bodyAt(v.ahead.ex, placeOf(s), f, marksOf(s.say))}</button>`)).join('');
    return { ...base, id: 'lesson', sun: 0, words: `${top}${said}<div class="others" style="--w:${f.w};--h:${f.h}">${others}</div>`, stands: { at: placeOf(v.stills[k]), marks: marksOf(v.stills[k].say), cap: `<p><b>${k + 1}</b>${esc(v.stills[k].say)}</p>` } };
  }
  if (kind === 'weight' && gearLeft) {
    return { ...base, id: 'weight', words: `${time}${big(v.ahead.weight, 'act weigh', 'lb<br>each')}${p('gear', v.gear)}${p('how', answer || `Same lift, ${many1}`)}`, stands: { swap: [v.step, v.ahead] }, sun: 0 };
  }

  // The home of a rest: the time left stands on the line, the next set over it.
  const lead = !soon ? (quicker(v, w) ? QUICKER : kind === 'again' ? 'Same again' : v.lift.name) : v.needsReady || !FAMILY[v.lift.family].pickUp ? 'Get set' : FAMILY[v.lift.family].pickUp;
  const kick = v.readyNoted ? 'You start at zero' : lastOf(v) ? 'Last set' : setOf(v.ahead);
  return { ...base, id: soon ? 'soon' : 'time', words: `${p('kick', kick)}${p(lead.length > 20 ? 'same long' : 'same', lead)}${p('dose', `${many1}${v.ahead.weight ? ` · ${pounds(v.ahead)}` : ''}`)}${soon ? '' : p('how', reminder(v))}${big(clock(v.restLeft), soon ? 'act' : '')}`, stands: soon && lead === FAMILY[v.lift.family].pickUp ? gettingIn(v, v.restLeft, soonAt(v)) : { ...still, dim: !soon } };
}

// ---------------------------------------------------------------- putting it on screen, each part only when it changed

const changed = (part, key) => (was[part] === key ? false : ((was[part] = key), true));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const move = (el, frames, ms) => { if (el && !calm) el.animate(frames, { duration: ms, easing: 'cubic-bezier(.2,.8,.2,1)' }); };

function paintStands(v, m) {
  const s = m.stands;
  if (changed('cap', s?.cap ?? '')) $('cap').innerHTML = s?.cap ?? '';
  $('body').className = s?.dim ? 'dim' : s?.back ? 'back' : '';
  if (changed('work', v.phase === 'set' ? v.figure.t.toFixed(2) : '')) $('body').style.setProperty('--work', v.phase === 'set' ? v.figure.t : 1); // the muscles light as they load
  $('body').dataset.lit = s?.lit ? Object.keys(s.lit).join(' ') : '';
  if (!changed('stands', !s ? '' : s.swap ? `swap${v.i}` : `${v.figure.ex}${s.at}${JSON.stringify(s.marks ?? '')}`)) return;
  if (!s) { $('body').innerHTML = ''; return; }
  if (s.swap) { $('body').innerHTML = swap(...s.swap); return; }
  const f = frameOf(v.figure.ex, v.stills);
  $('body').style.setProperty('--w', f.w); $('body').style.setProperty('--h', f.h);
  $('body').innerHTML = bodyAt(v.figure.ex, s.at, f, s.marks);
}

function paintSun(v, m) {
  const up = (m.sun ?? 0).toFixed(3);
  if (changed('sun', up)) $('sun').style.setProperty('--up', up);
}

const MIC = {
  on: '<svg viewBox="0 0 32 32"><rect x="11.5" y="4" width="9" height="15" rx="4.5" fill="currentColor"/><path d="M7 15a9 9 0 0 0 18 0M16 24v4" /><path d="M3.5 9v6M28.5 9v6"/></svg>',
  off: '<svg viewBox="0 0 32 32"><rect x="11.5" y="4" width="9" height="15" rx="4.5"/><path d="M7 15a9 9 0 0 0 18 0M16 24v4"/><path class="cut" d="M5 4l22 24"/><path d="M5 4l22 24"/></svg>',
};
const MORE = { open: '<svg viewBox="0 0 32 32"><path d="M8 8l16 16M24 8L8 24"/></svg>', shut: '<svg viewBox="0 0 32 32"><g fill="currentColor" stroke="none"><circle cx="7" cy="16" r="2.4"/><circle cx="16" cy="16" r="2.4"/><circle cx="25" cy="16" r="2.4"/></g></svg>' };

function draw(v, w) {
  const m = moment(v, w);
  if (v.showing && showAt != null && v.elapsed - showAt >= SHOW * v.stills.length) { w.showing = false; showAt = null; } // shown once, then it goes by itself
  if (openedAt != null && (v.elapsed - openedAt > MENU || v.phase === 'end')) openedAt = null;

  const room = $('room');
  if (changed('light', m.light)) room.dataset.light = m.light;
  if (changed('has', `${v.phase} ${m.id} ${Boolean(m.alone)}`)) { room.dataset.phase = v.phase; room.dataset.id = m.id.replace(/\d+$/, ''); room.classList.toggle('alone', Boolean(m.alone)); }
  if (changed('words', m.words)) $('words').innerHTML = m.words;
  if (changed('id', m.id)) {
    move($('words'), [{ opacity: 0.35, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], 200);
    if (!/^(set|finished|count)/.test(m.id)) move($('body'), [{ opacity: 0.35 }, { opacity: 1 }], 200);
  }
  if (changed('beat', `${v.countIn}|${v.repsDone}|${v.phase}`) && /^(count|set|finished)$/.test(v.phase)) move($('words').querySelector('.num svg'), [{ transform: 'scale(1.07)' }, { transform: 'none' }], 220);
  paintStands(v, m);
  paintSun(v, m);
  const left = (m.left ?? 1).toFixed(4); // the line drains with the rest; at any other time it is only the floor
  if (changed('floor', left)) $('floor').firstChild.style.transform = `scaleX(${left})`;

  if (changed('act', m.act)) $('act').innerHTML = m.act;
  const lifting = v.phase === 'set' || v.phase === 'count' || v.phase === 'finished';
  const ends = v.phase === 'end' ? '' : openedAt != null
    ? btn('end', 'End workout', { look: 'small' })
    : v.choice ? `<p>${offer(w).min} min behind</p>${btn('shorter', `Shorter rests <i>${timeOf(v, offer(w).shorter)}</i>`)}${btn('keep', `Keep going <i>${timeOf(v, offer(w).keep)}</i>`)}` : `<p>Done by ${timePm(v, doneBy(w))}</p>`;
  if (changed('ends', ends)) { $('ends').innerHTML = ends; room.classList.toggle('choice', v.choice && openedAt == null); }
  const tools = v.phase === 'end' ? '' : `<button class="icon" data-open="end" aria-expanded="${openedAt != null}" aria-label="More">${openedAt != null ? MORE.open : MORE.shut}</button><button class="icon mic" data-do="mic" data-on="${v.mic}" aria-pressed="${v.mic}" aria-label="Microphone ${v.mic ? 'on' : 'off'}">${v.mic ? MIC.on : MIC.off}</button>`;
  if (changed('tools', tools)) $('tools').innerHTML = tools;

  // What comes next is said when it comes on screen, not on a timer of its own.
  if (v.phase === 'rest' && /^(time|lesson|lift|weight)$/.test(m.id) && v.inPhase >= 1.5 && changed('told', v.i)) tellNext(v, w);
  if (m.show != null ? changed('shown', m.show) : changed('shown', null)) if (m.show != null) w.say(`${v.stills[m.show].say}.`, { cut: true });
}

document.addEventListener('click', (e) => {
  const o = e.target.closest('[data-open]');
  const other = e.target.closest('[data-still]');
  if (other) turnTo(Number(other.dataset.still), window.contest.w);
  else if (o?.dataset.open === 'left') { const { i } = window.contest.w; askAgain = askAgain === i ? -1 : i; }
  else if (o) openedAt = openedAt == null ? window.contest.view().elapsed : null;
  else if (e.target.closest('[data-do]')) openedAt = null;
  else return;
  window.contest.w.draw();
});

const w = start({ draw, events });
const press = w.do.bind(w);
w.do = (what, arg) => {
  used.add(what);
  if (was.id !== 'lesson' || !/^(show|next)$/.test(what)) { press(what, arg); return; }
  turnTo(what === 'next' ? (lesson.k + 1) % w.view().stills.length : 0, w); // "show me" goes through them again from the first
  if (what === 'show' && w.voice) w.queue.unshift(...w.view().stills.slice(1).map(stillLine));
  w.draw();
};
