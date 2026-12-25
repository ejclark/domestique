/**
 * Bare: one thing on the screen, standing on one line.
 *
 * Above the floor line stands the ONE thing the lifter needs now. The line itself says how far along it is (reps, rest,
 * poses). Below the line is what they may press, and it stays quiet. `moment(view)` picks the thing; everything else in
 * this file only puts it on screen. The light behind the line tells the state from across the room: raspberry = lift now,
 * lime = you're finished, amber = the coach waits for you, no light = set up or rest. The figure moves only while the lifter should.
 *
 * Three layers: EVERY lift = this file; a FAMILY of lifts = FAMILY below; ONE lift = content.js alone.
 */
import { start, figure, clock } from '../core.js';
import { STEPS, LIFT } from '../content.js';
import { gear } from './gear.js';

const LEARN = 3.8; // seconds a pose is held in the walk before the first set of a new lift
const WAY_IN = 7; // a pose that is no place in the rep is a way in (onto the bench): that takes longer
const SHOW = 4; // seconds a pose stays when the lifter asks "show me"
const ASK = [2, 16]; // the reps-in-the-tank question comes and goes by itself, seconds into the rest
const FRESH = 13; // seconds an answer is the one thing before it steps back
const MENU = 7; // seconds the tucked-away buttons stay out

/** What is true for a family: how much room the number may take beside its figure, and how far in from the edge the figure stands. */
const FAMILY = { standing: { num: 'wide', inset: 9 }, bench: { num: 'snug', inset: 3.6 } };

const was = {}; // what is on screen now, part by part
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const btn = (what, text, { n, look = 'quiet' } = {}) => `<button class="b ${look}" data-do="${what}"${n == null ? '' : ` data-n="${n}"`}>${text}</button>`;
const p = (cls, text) => (text ? `<p class="${cls}">${esc(text)}</p>` : '');
const quote = (q) => `“${q[0].toUpperCase()}${q.slice(1)}”`;
const plural = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
const poundsOf = (s) => (s.weight ? `${s.weight} lb` : 'no weight');

let openedAt = null; // when the tucked-away buttons came out
let showAt = null; // when "show me" was asked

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
    widths.set(t, [l, x.getBoundingClientRect().width - 5.5 * -1 - (end.width - end.actualBoundingBoxRight) - l].map((n) => n.toFixed(1)));
    x.remove();
  }
  const [l, w] = widths.get(t);
  return `<div class="num ${tone}"><svg role="img" aria-label="${t}" viewBox="${l} -70 ${w} 70" style="--w:${w}"><text>${t}</text></svg>${after ? `<i>${after}</i>` : ''}</div>`;
}

/** What the next set is, against the one before: 'again' | 'weight' | 'lift'. */
const kindOf = (v) => (!v.sameLift ? 'lift' : v.needsReady ? 'weight' : 'again');
/** The one reminder for this set while teaching fades: new lifters get the lift's cues in turn, then one, then none. */
const reminder = (v) => (v.stage === 'new' ? v.cues[(v.ahead.set - 1) % v.cues.length] : v.stage === 'getting' ? v.lift.first : '');
const saidReady = (v) => (v.mic && v.voice && !v.choice ? 'or say “coach, ready”' : '');

/** What was really lifted, lift by lift: "Squat 13, 13, 13". */
function doneOf(log) {
  const by = new Map();
  for (const { i, reps } of log) by.set(STEPS[i].ex, [...(by.get(STEPS[i].ex) ?? []), reps]);
  return [...by].map(([ex, reps]) => `${LIFT[ex].name} ${reps.join(', ')}`).join('. ');
}

/** Where to draw a pose: at the start of a rep the card's own arrow says "go down", which isn't what the pose asks. */
const placeOf = (still) => (still.hold?.t === 0 ? 0 : still.at);

/** A pose and its one guideline. */
const pose = (v, k, extra) => ({ words: p('cue', v.stills[k].say), stands: { ex: v.figure.ex, at: placeOf(v.stills[k]) }, ...extra });

/**
 * The one thing for this moment.
 * words: the text that stands on the line; stands: the figure or the dumbbells; floor: what the line measures; act: what may be pressed.
 */
function moment(v, w) {
  const { phase } = v;
  const num = (n, tone, after = '') => big(n, `${tone} ${FAMILY[v.lift.family]?.num ?? 'snug'}`, after);
  const still = { ex: v.figure.ex, at: 0 };

  if (phase === 'end') {
    const mins = Math.max(1, Math.round(v.elapsed / 60));
    return { id: 'end', light: 'go', kick: `Finished at ${v.wall}`, words: `${p('lane', doneOf(w.log))}${big(v.setsDone, 'go wide', `${v.setsDone === v.setsTotal ? 'sets, all of them' : `of ${v.setsTotal} sets`}<br>in ${mins} min`)}`, floor: { of: v.setsTotal, done: v.setsDone, tone: 'go' }, act: '' };
  }

  if (phase === 'count') return { id: 'count', light: 'lift', kick: v.ahead.of > 1 ? `Set ${v.ahead.set} of ${v.ahead.of}` : v.ahead.kind === 'warmup' ? 'Warm-up' : 'One set', words: num(v.countIn, 'act'), stands: still, floor: { of: v.target, done: 0, tone: 'lift' }, act: '' };
  if (phase === 'set') {
    const body = { ex: v.figure.ex, at: v.figure.t };
    const count = v.repsDone ? num(v.repsDone, '', v.repsDone === v.target - 1 ? '<em>last<br>one</em>' : `of ${v.target}`) : num('Go', 'go'); // reps done, so the target shows only once it is reached
    return { id: 'set', light: 'lift', words: count, stands: body, floor: { of: v.target, done: v.repsDone, tone: 'lift' }, act: btn('done', 'Set done') };
  }
  if (phase === 'finished') return { id: 'finished', light: 'go', words: num(v.target, 'go', `of ${v.target}`), stands: { ...still, back: true }, floor: { of: v.target, done: v.target, tone: 'go' }, act: btn('done', 'Set done', { look: 'go' }) };

  if (phase === 'learn') {
    const k = v.learnAt;
    return pose(v, k, { id: `learn${k}`, light: 'calm', glide: k && v.inPhase < 0.6 ? glide(v, k) : null, kick: 'Do this with me', floor: { of: v.stills.length, done: k, part: v.inPhase / w.learn, tone: 'plan' }, act: btn('next', 'Next') });
  }

  // From here on the lifter is setting up or resting.
  const rest = phase === 'rest';
  const over = v.waiting;
  const kick = rest ? (over ? 'Rest is over' : `Rest <b>${clock(v.restLeft)}</b>`) : 'Set up';
  const base = { light: over ? 'act' : 'calm', kick, floor: rest ? { of: 1, done: 0, part: over ? 1 : v.restLeft / v.restSec, tone: over ? 'act' : 'plan' } : { of: v.setsTotal, done: 0, tone: 'plan' } };
  const kind = rest ? kindOf(v) : 'lift';
  const ready = btn('ready', "I'm ready", { look: 'go' }) + (kind === 'lift' && !v.showing && !v.choice ? btn('show', 'Show me') : '') + (v.stage === 'new' ? `<small>${saidReady(v)}</small>` : '');
  const gearLeft = kind !== 'again' && !v.readyNoted ? v.gear : '';
  const act = gearLeft || !rest ? ready : v.readyNoted ? '' : btn('ready', 'Start now');

  if (v.showing) {
    showAt ??= v.elapsed;
    const k = Math.floor((v.elapsed - showAt) / SHOW);
    if (k < v.stills.length) return pose(v, k, { ...base, id: `show${k}`, words: p('cue', v.stills[k].say) + p('gear', rest ? gearLeft : ''), act });
  } else showAt = null;

  if (v.asked) return { ...base, id: 'asked', words: p('talk q', quote(v.asked)), act };
  const answer = v.answer?.a ?? '';
  const last = rest && !gearLeft && v.restLeft <= 10;
  if (answer && !last && v.elapsed * 1000 - v.answer.at < (gearLeft ? FRESH * 1000 : Infinity)) return { ...base, id: 'answer', words: p('q', quote(v.answer.q)) + p('talk', answer) + p('gear', gearLeft), act };

  if (rest && v.askLeft && !v.readyNoted && v.inPhase >= ASK[0] && v.inPhase < ASK[1]) {
    return { ...base, id: 'left', words: `${p('ask', 'How many more could you have done?')}<div class="pick">${[0, 1, 2, 3, 4].map((n) => btn('left', n === 4 ? '4<i>+</i>' : n, { n, look: 'pick1' })).join('')}</div>`, act: v.mic && v.voice && v.stage === 'new' ? '<small>or say “coach, two”</small>' : '' };
  }

  if (kind === 'lift' && (!rest || gearLeft)) {
    const how = answer || (v.stage === 'new' ? v.lift.hold : v.stage === 'getting' ? v.lift.first : '');
    const reps = `${plural(v.ahead.reps, 'rep')}${v.ahead.kind === 'warmup' ? ' to warm up' : ''}`;
    return { ...base, id: 'lift', words: `<h1>${esc(v.lift.name)}</h1>${p(v.ahead.weight ? 'gear' : 'gear none', v.ahead.weight ? v.gear : `${reps}, ${poundsOf(v.ahead)}`)}${v.ahead.weight ? p('how', `${reps}. ${how}`) : p('how', how)}`, stands: still, act };
  }
  if (kind === 'weight' && gearLeft) {
    return { ...base, id: 'weight', words: `${big(v.ahead.weight, 'act weigh', `lb each<br>was ${v.step.weight}`)}${p('gear', v.gear)}${p('how', answer || `Same lift, ${plural(v.ahead.reps, 'rep')}`)}`, stands: { gear: v.ahead.pair, weight: v.ahead.weight }, act };
  }

  // The home of a rest: the time left, and one lane of words over it.
  const after = v.next.ex === v.step.ex ? (v.needsReady ? `${v.lift.name}, ${poundsOf(v.next)}, ${plural(v.next.reps, 'rep')}` : `Same again, ${plural(v.next.reps, 'rep')}`) : `${v.lift.name}, ${plural(v.next.reps, 'rep')}`;
  const lane = answer ? p('lane', answer) : last ? p('lane', after) : p('lane', after) + p('how', reminder(v));
  return { ...base, id: 'time', kick: v.readyNoted ? 'Got it. You start in' : 'Rest', words: `${lane}${big(last ? v.restLeft : clock(v.restLeft), 'wide')}`, act };
}

/** Between two poses the body moves there instead of jumping, when both are places in the rep. */
function glide(v, k) {
  const [a, b] = [v.stills[k - 1].hold, v.stills[k].hold];
  if (!a || !b) return null;
  return a.t + (b.t - a.t) * (0.5 - Math.cos((Math.PI * v.inPhase) / 0.6) / 2);
}

// ---------------------------------------------------------------- putting it on screen, each part only when it changed

const changed = (part, key) => (was[part] === key ? false : ((was[part] = key), true));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const move = (el, frames, ms) => { if (el && !calm) el.animate(frames, { duration: ms, easing: 'cubic-bezier(.2,.8,.2,1)' }); };

/** The smallest frame that holds a lift in every place it can be, so the figure stands as big as the room allows. */
const frames = {};
function frameOf(ex, stills) {
  if (frames[ex]) return frames[ex];
  const probe = document.createElement('div');
  probe.style.cssText = 'position:absolute;visibility:hidden;width:200px';
  document.body.append(probe);
  let [l, t, r, b] = [200, 200, 0, 0];
  for (const at of [0, 0.25, 0.5, 0.75, 1, ...stills.map((s) => s.at)]) {
    probe.innerHTML = figure(ex, at, { floor: false });
    for (const el of probe.querySelectorAll('svg > *')) {
      if (/--bg/.test(el.getAttribute('stroke') + el.getAttribute('fill'))) continue; // the dark edge round a limb is no part of the body
      const x = el.getBBox(); const w = el.tagName === 'circle' ? 0 : (parseFloat(el.getAttribute('stroke-width')) || 0) / 2;
      l = Math.min(l, x.x - w); t = Math.min(t, x.y - w); r = Math.max(r, x.x + x.width + w); b = Math.max(b, x.y + x.height + w);
    }
  }
  probe.remove();
  return (frames[ex] = { x: l - 1, y: t - 1, w: r - l + 2, h: b - t + 1 });
}

function paintStands(v, m) {
  const s = m.stands;
  const key = !s ? '' : s.gear ? `g${s.gear}${s.weight}` : `${s.ex}${m.glide ?? s.at}`;
  $('stands').classList.toggle('back', Boolean(s?.back));
  if (!changed('stands', key)) return;
  if (!s) { $('stands').innerHTML = ''; return; }
  if (s.gear) { $('stands').innerHTML = gear(s.gear, s.weight); $('stands').style.cssText = '--w:150;--h:82;--in:3.6'; return; }
  const f = frameOf(s.ex, v.stills);
  $('stands').style.cssText = `--w:${f.w};--h:${f.h};--in:${FAMILY[v.lift.family]?.inset ?? 3.6}`;
  $('stands').innerHTML = figure(s.ex, m.glide ?? s.at, { floor: false }).replace(/viewBox="[^"]*"/, `viewBox="${f.x} ${f.y} ${f.w} ${f.h}"`);
}

function paintFloor({ of, done, part = 0, tone }) {
  if (changed('floor', `${of} ${tone}`)) { $('floor').dataset.tone = tone; $('floor').innerHTML = '<i><u></u></i>'.repeat(of); was.fill = ''; }
  const fill = `${done} ${part.toFixed(3)}`;
  if (changed('fill', fill)) [...$('floor').children].forEach((x, k) => { x.firstChild.style.transform = `scaleX(${k < done ? 1 : k === done ? Math.min(1, part).toFixed(3) : 0})`; });
}

const MIC = {
  on: '<svg viewBox="0 0 32 32"><rect x="11.5" y="4" width="9" height="15" rx="4.5" fill="currentColor"/><path d="M7 15a9 9 0 0 0 18 0M16 24v4" /><path d="M3.5 9v6M28.5 9v6"/></svg>',
  off: '<svg viewBox="0 0 32 32"><rect x="11.5" y="4" width="9" height="15" rx="4.5"/><path d="M7 15a9 9 0 0 0 18 0M16 24v4"/><path class="cut" d="M5 4l22 24"/><path d="M5 4l22 24"/></svg>',
};

function draw(v, w) {
  const m = moment(v, w);
  if (v.showing && showAt != null && v.elapsed - showAt >= SHOW * v.stills.length) { w.showing = false; showAt = null; } // shown once, then it goes by itself
  if (openedAt != null && (v.elapsed - openedAt > MENU || v.phase === 'end')) openedAt = null;

  if (changed('light', m.light)) $('room').dataset.light = m.light;
  if (changed('has', `${v.phase} ${Boolean(m.stands)}`)) { $('room').dataset.phase = v.phase; $('room').classList.toggle('alone', !m.stands); }
  const words = `${m.kick ? `<p class="kick">${m.kick}</p>` : ''}${m.words}`;
  if (changed('words', words)) $('words').innerHTML = words;
  if (changed('id', m.id)) { move($('words'), [{ opacity: 0.35, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], 200); if (!/^(count|set|finished)$/.test(m.id)) move($('stands'), [{ opacity: 0.35 }, { opacity: 1 }], 200); }
  if (changed('beat', `${v.countIn}|${v.repsDone}|${m.id}`) && /^(count|set|finished)$/.test(m.id)) move($('words').querySelector('.num svg'), [{ transform: 'scale(1.07)' }, { transform: 'none' }], 220);
  paintStands(v, m);
  paintFloor(m.floor);

  if (changed('act', m.act)) $('act').innerHTML = m.act;
  const lifting = v.phase === 'set' || v.phase === 'count' || v.phase === 'finished';
  const ends = v.phase === 'end' ? '' : openedAt != null
    ? `${lifting ? '' : btn('show', 'Show me')}${btn('end', 'End workout', { look: 'small' })}`
    : v.choice ? `<p>${v.behindMin} min behind. Ends ${v.finishWall}</p>${btn('shorter', 'Shorter rests')}${btn('keep', 'Keep going')}` : `<p>Ends ${v.finishWall}</p>`;
  if (changed('ends', ends)) { $('ends').innerHTML = ends; $('ends').classList.toggle('choice', v.choice && openedAt == null); }
  const tools = v.phase === 'end' ? '' : `<button class="icon" data-open="${lifting ? 'end' : 'show end'}" aria-expanded="${openedAt != null}" aria-label="More">${openedAt != null ? '<svg viewBox="0 0 32 32"><path d="M8 8l16 16M24 8L8 24"/></svg>' : '<svg viewBox="0 0 32 32"><g fill="currentColor" stroke="none"><circle cx="7" cy="16" r="2.4"/><circle cx="16" cy="16" r="2.4"/><circle cx="25" cy="16" r="2.4"/></g></svg>'}</button><button class="icon mic" data-do="mic" data-on="${v.mic}" aria-pressed="${v.mic}" aria-label="Microphone ${v.mic ? 'on' : 'off'}">${v.mic ? MIC.on : MIC.off}</button>`;
  if (changed('tools', tools)) $('tools').innerHTML = tools;

  // What comes next is said when it comes on screen, not on a timer of its own.
  if (v.phase === 'rest' && /^(time|lift|weight)$/.test(m.id) && v.inPhase >= ASK[0] && changed('told', v.i)) {
    const kind = kindOf(v);
    if (kind === 'lift') { w.say(`Next, ${v.lift.name.toLowerCase()}.`); w.say(v.gear); } else if (kind === 'weight') w.say(v.gear); else w.say('Same again.');
  }
}

/** The coach: says what the screen just changed to, and in a set only numbers. */
function events(e, w) {
  const v = w.view();
  const say = {
    open: () => { w.say(`${v.lift.name}. ${v.gear}`); w.say('Say, coach, ready.'); },
    learn: () => { w.learn = v.stills[e.k].hold ? LEARN : WAY_IN; w.say(`${e.k ? '' : 'Do this with me. '}${v.stills[e.k].say}.`, { cut: true }); },
    count: () => w.say(String(e.n), { cut: true }),
    go: () => w.say('Go.', { cut: true }),
    rep: () => w.say(e.n === e.of - 1 ? `${e.n}. Last one.` : String(e.n), { cut: true }),
    finished: () => w.say('That’s the set.'),
    'still-there': () => w.say('Say, coach, done, to start your rest.'),
    rest: () => { w.say('Rest.', { cut: true }); if (v.askLeft) w.say('How many more could you have done?'); },
    'left-logged': () => w.say(`${e.n}.`, { cut: true }),
    ten: () => { if (!w.saying) w.say(v.needsReady && !v.readyNoted ? 'Ten seconds of rest left.' : 'Ten seconds.'); },
    waiting: () => w.say('Rest is over. Say, coach, ready.'),
    'ready-early': () => w.say(`Good. ${v.restLeft} seconds, then we start.`, { cut: true }),
    behind: () => w.say(`${e.min} minutes behind. Shorter rests, or keep going?`),
    answer: () => w.say(e.a, { cut: true }),
    settled: () => w.say(`${e.how === 'shorter' ? 'Shorter rests' : 'Same rests'}. You end at ${v.finishWall}.`, { cut: true }),
    show: () => { if (e.on) w.say(v.stills[0].say, { cut: true }); },
    end: () => w.say(`${v.setsDone === v.setsTotal ? 'That was the last set' : 'Stopped'}. ${plural(v.setsDone, 'set')} done.`, { cut: true }),
  }[e.type];
  say?.();
}

document.addEventListener('click', (e) => {
  if (e.target.closest('[data-open]')) openedAt = openedAt == null ? window.contest.view().elapsed : null;
  else if (e.target.closest('[data-do]')) openedAt = null;
  else return;
  window.contest.w.draw();
});

start({ draw, events, learn: LEARN });
