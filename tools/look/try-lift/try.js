// A try-out, not the app. The lifter, his films and right beside wrong are the app's own parts (src/lift-loop.js). Weights and the day are made up.
import '../../../src/lift-loop.js';
import { HOW as FILMS } from '../../../src/lifter3d/how/index.js';
import { technique } from './loop.js';
const $ = (id) => document.getElementById(id), HOW = '../../../src/lifter3d/how/';
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter((k) => k != null)); return n; };
/** box: where he is over his whole rep (src/strength/rep-box.js). bench, cues, way, no: the app's own words (how-show.js). yes: what the line on the good half shows, new, from its technique sheet. fit: letters as wide as the page */
const LIFTS = [
  { id: 'incline-press', name: 'Incline press', reps: '4 × 8', lb: 15, unit: 'lb each', far: 'bottom', box: [0.049, 0, 0.977, 0.999], bench: 'Back 30, seat 10', cues: ['Shoulders back and down', 'Finish over your shoulders'], solo: ['Finish over your shoulders', 'Shoulders back and down'], way: 'Knees kick the weights up', no: 'Elbows flaring out', yes: 'Elbows halfway out', fit: 0.166 },
  { id: 'curl', name: 'Curl', reps: '4 × 10', lb: 12.5, unit: 'lb each', far: 'top', box: [0.236, 0.08, 0.814, 0.98], cues: ['Only your forearms move', 'Stop near your shoulders'], solo: ['Stop near your shoulders'], no: 'Elbows swinging', yes: 'Elbows stay put', fit: 0.4 },
  { id: 'cs-row', name: 'Supported row', reps: '4 × 8', lb: 20, unit: 'lb each', far: 'top', box: [0.199, 0.099, 0.833, 0.937], bench: 'Back 45, seat 0', cues: ['Elbows back past your ribs', 'Chest stays on the pad'], solo: ['Elbows back past your ribs'], no: 'Chest lifting', yes: 'Chest stays on the pad', fit: 0.14 },
  { id: 'lateral-raise', name: 'Lateral raise', reps: '3 × 12', lb: 5, unit: 'lb each', far: 'top', box: [0.061, 0.068, 0.951, 0.981], cues: ['Keep your shoulders down', 'Stop at shoulder height'], solo: ['Keep your shoulders down'], no: 'Lifting too high', yes: 'Stop at shoulder height', fit: 0.17 },
  { id: 'triceps', name: 'Overhead triceps', reps: '3 × 10', lb: 10, unit: 'lb', far: 'bottom', box: [0.175, 0.055, 0.775, 0.987], bench: 'Back 75, seat 10', cues: ['Stop with forearms level', 'Weight stays off your head'], solo: ['Stop with forearms level', 'Weight stays off your head'], way: 'Press up past your face', no: 'Low back arching', yes: 'Back stays on the pad', fit: 0.122 },
];
const LBS = [5, 7.5, 10, 12.5, 15, 20, 25, 30, 35, 40, 45, 50];
/** The structures with three levels: the workout, one lift, how deep to look at it. switch: two words, one lit. tabs and tap were tried against it and lost (README). */
const LEVELS = { loop: ['lift'], after: ['lift'], every: ['lift'],  switch: ['lift', 'how'], tap: ['lift', 'how'], tabs: ['lift', 'getin', 'right'] };
const DAY = { word: 'Incline', name: 'Incline and curls', fit: 0.24 };
const at = { way: 'loop', i: 0, open: false, step: 0, all: false, deep: 'lift' };
const levels = () => at.way in LEVELS, looks = (l) => LEVELS[at.way].filter((v) => v !== 'getin' || l.way);
const lift = () => LIFTS[at.i];
const loop = (id, view) => { const n = document.createElement('lift-loop'); for (const [k, v] of [['lift', id], ['view', view], ['lead', '']]) n.setAttribute(k, v); return n; };
const wayIn = (l) => el('div', { className: 'way' }, ...[1, 2].map((n) => el('img', { src: `${HOW}${l.id}-setup-${n}.webp`, alt: '' })));
const framed = (l, node) => { const n = el('div', { className: 'rep' }, node); n.style.cssText = l.box.map((v, k) => `--${'ltrb'[k]}:${v}`).join(';'); return n; };
const him = (l) => { const n = framed(l, loop(l.id, 'rep')); n.addEventListener('click', (e) => { e.stopPropagation(); e.preventDefault(); if (performance.now() - swiped > 400) toggle(); }, true); return n; };
const pair = (l) => el('div', { className: 'pair' }, loop(l.id, 'pair'));
const says = (n, ...words) => { n.setAttribute('aria-label', words.filter(Boolean).join('. ')); return n; };

const stepsOf = (l) => [
  l.way && { name: 'Get in', pic: `${l.id}-setup-2`, see: () => wayIn(l), say: () => [l.way, el('small', { textContent: l.bench ?? '' })] },
  { name: 'Right and wrong', pic: `${l.id}-mistake`, see: () => { const n = loop(l.id, 'pair'); return n; }, say: () => [el('span', { textContent: l.no })] },
  { name: 'The lift', pic: `${l.id}-${l.far}`, see: () => loop(l.id, 'angles'), say: () => l.cues.map((c) => el('b', { textContent: c, style: 'font:inherit' })) },
].filter(Boolean);

/** His lesson, in his own place. How the bench is set stands under the title already, so it isn't said again. */
const lesson = (l) => says(el('div', { className: 'all' }, el('div', { className: 'get' }, l.way ? wayIn(l) : null, el('p', {}, ...[l.way, ...(l.way ? l.cues.slice(0, 1) : l.cues)].filter(Boolean).map((c) => el('span', { textContent: c })))), pair(l)), `The mistake: ${l.no}`);

/** 'New': he shows it all, one part after another, with one short line for each under him. */
function shown(l, o = {}) {
  const line = el('p', { className: 'line' }), one = (kind, text) => el('span', { className: kind, textContent: text }); let turn = 0; // one line a part, a new cue each time round
  const say = (part) => { line.replaceChildren(...(part === 'pair' ? (o.after ? [one('no', l.no)] : [one('yes', l.yes), one('no', l.no)]) : part === 'calm' || (o.after && part === 'rep' && !turn) ? [one('yes', l.yes)] : [one('', part === 'in' ? l.way : l.solo[turn % l.solo.length])])); if (part === 'rep') turn += 1; line.dataset.of = line.childElementCount; };
  const he = technique(l, { box: FILMS[l.id].pair.box, say, still: matchMedia('(prefers-reduced-motion: reduce)').matches, ...o }), n = el('div', { className: 'shown' }, he, line);
  he.addEventListener('click', () => { if (performance.now() - swiped > 400) he.hold(); }); n.stop = he.stop; n.next = he.next; return says(n, l.way, ...l.cues, `The mistake: ${l.no}`);
}

const STAGE = {
  button: (l) => (at.open ? says(el('div', { className: 'all' }, el('div', { className: 'get' }, l.way ? wayIn(l) : null, el('p', {}, l.bench ? el('b', { textContent: l.bench }) : null, l.way ?? null, ...(l.way ? l.cues.slice(0, 1) : l.cues).map((c) => el('span', { textContent: c })))), pair(l)), `The mistake: ${l.no}`) : him(l)),
  steps: (l) => { if (!at.open) return him(l); const s = stepsOf(l)[at.step], n = el('div', { className: 'step' }, el('div', { className: 'see' }, s.see()), el('p', {}, ...s.say())); swipe(n); return n; },
  loop: (l) => shown(l, { times: 2 }), after: (l) => shown(l, { after: true, times: 2 }), every: (l) => shown(l),
  switch: (l) => (at.deep === 'how' ? lesson(l) : him(l)),
  tap: (l) => (at.deep === 'how' ? lesson(l) : him(l)),
  tabs: (l) => { if (at.deep === 'lift') return him(l); const n = el('div', { className: 'step' }, el('div', { className: 'see' }, at.deep === 'getin' ? wayIn(l) : loop(l.id, 'pair')), el('p', {}, at.deep === 'getin' ? l.way : l.cues[0])); return n; },
  always: (l) => { const n = el('div', { className: 'always' }, loop(l.id, 'pair'), l.way ? el('div', { className: 'getin' }, wayIn(l), el('span', { textContent: 'Get in' })) : null, el('p', { textContent: l.yes }), el('p', { textContent: l.no, className: 'no' })); n.dataset.way = String(Boolean(l.way)); return says(n, `The mistake: ${l.no}`, l.way); },
};

function draw(stage = true, from = 'in') {
  const l = lift(), stepping = at.way === 'steps' && at.open, all = levels() && at.all; $('app').dataset.way = at.way; $('app').dataset.all = String(all);
  for (const b of $('which').children) b.setAttribute('aria-current', String(b.dataset.way === at.way));
  $('name').textContent = all ? DAY.word : l.name; $('name').style.setProperty('--fit', all ? DAY.fit : l.fit);
  $('reps').textContent = all ? `${LIFTS.length} lifts` : (at.way === 'always' || levels()) && l.bench ? `${l.reps} · ${l.bench}` : l.reps;
  $('back').textContent = levels() ? `‹ ${DAY.name}` : stepping ? '‹ Back' : '‹ All lifts'; $('back').style.visibility = all ? 'hidden' : '';
  if (levels()) deeper(l); if (all) grid();
  $('ctl').hidden = false; $('ctl').style.display = stepping ? 'none' : '';
  $('how').textContent = at.open ? 'Close' : 'How to'; $('how').setAttribute('aria-expanded', String(at.open));
  $('lb').textContent = l.lb; $('unit').textContent = l.unit;
  $('pick').replaceChildren(...LBS.map((w) => el('option', { value: w, textContent: `${w} lb`, selected: w === l.lb })));
  $('less').disabled = l.lb === LBS[0]; $('more').disabled = l.lb === LBS.at(-1);
  $('row').dataset.steps = String(stepping);
  $('row').replaceChildren(...(stepping ? stepsOf(l).map((s, k) => tile(s.name, k === at.step, () => { at.step = k; draw(); }, `${HOW}${s.pic}.webp`))
    : LIFTS.map((o, k) => tile(`${o.lb} lb`, k === at.i, () => { at.i = k; at.step = 0; if (at.way === 'steps') at.open = false; draw(true, levels() ? 'fade' : 'in'); }, `${HOW}${o.id}-${o.far}.webp`, `${o.name}, ${o.lb} lb`, o))));
  if (stage && !all) { $('stage').firstElementChild?.stop?.(); const n = STAGE[at.way](l); if (from) n.classList.add(from); if (levels()) swipe(n); $('stage').replaceChildren(n); }
  history.replaceState(null, '', address());
}
/** The place in the address: #switch is the workout, #switch-curl a lift, #switch-curl-how its how-to. */
function address(o = {}) { const a = { ...at, ...o }; return `#${(a.way in LEVELS ? (a.all ? [a.way] : [a.way, LIFTS[a.i].id, a.deep !== 'lift' && a.deep]) : [a.way, LIFTS[a.i].id, a.open && (a.way === 'steps' ? a.step + 1 : 'open')]).filter(Boolean).join('-')}`; }
/** How deep he looks at a lift. It is a look, not a place: Back never stops at it. It stays when another lift is picked. */
function look(deep) { const ways = looks(lift()), to = ways.indexOf(deep), was = ways.indexOf(at.deep); if (to < 0 || to === was) return; at.deep = deep; draw(true, to > was ? 'from-right' : 'from-left'); }
const WORDS = { lift: 'Lift', how: 'How to', getin: 'Get in', right: 'Right and wrong' };
function deeper(l) {
  if (!looks(l).includes(at.deep)) at.deep = 'lift';
  $('deep').replaceChildren(...looks(l).map((v) => { const b = el('button', { type: 'button', textContent: WORDS[v] }); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(v === at.deep)); b.addEventListener('click', () => look(v)); return b; }));
}
/** The workout: every lift at once, as the app has it. A tap goes into one, and Back comes out here, from the lift and from its how-to alike. */
let inside = false;
const enter = (i) => { inside = true; location.hash = address({ all: false, i, deep: 'lift' }); };
const leave = () => { inside = false; at.all = true; at.deep = 'lift'; draw(true, 'fade'); }; // in the app: places.js leave
function grid() {
  $('all').replaceChildren(...LIFTS.map((o, i) => {
    const by = (w, sign, say) => { const b = el('button', { type: 'button', textContent: sign, disabled: w === undefined }); b.setAttribute('aria-label', `${say}: ${o.name}`); b.addEventListener('click', () => { o.lb = w; draw(false); }); return b; }, k = LBS.indexOf(o.lb);
    const go = el('button', { type: 'button', className: 'go' }, framed(o, el('img', { src: `${HOW}${o.id}-${o.far}.webp`, alt: '' }))); go.setAttribute('aria-label', o.name); go.addEventListener('click', () => enter(i));
    return el('div', { className: 'one' }, go, el('b', { textContent: o.name }), el('span', { textContent: o.reps }), el('div', { className: 'lbs' }, by(LBS[k - 1], '−', 'Lighter'), el('i', { textContent: o.lb }), by(LBS[k + 1], '+', 'Heavier')));
  }));
}
function tile(words, on, tap, src, label = words, l = null) {
  const img = el('img', { src, alt: '', className: 'thumb' }), b = el('button', { type: 'button' }, el('span', { className: 'pic' }, l ? framed(l, img) : img), el('b', { textContent: words }));
  if (l) img.className = ''; b.setAttribute('aria-current', String(on)); b.setAttribute('aria-label', label); b.addEventListener('click', tap); return b;
}
function toggle(on = !at.open) { if (at.way === 'always') return; if (levels()) return look('how'); at.open = on; at.step = 0; draw(); }
/** A finger that goes sideways over a step brings the next. */
let swiped = -1e4;
function swipe(n) {
  let from = null; n.style.touchAction = 'pan-y';
  n.addEventListener('pointerdown', (e) => { from = [e.clientX, e.clientY]; });
  n.addEventListener('pointerup', (e) => { if (!from) return; const x = e.clientX - from[0], y = e.clientY - from[1]; from = null; if (Math.abs(x) < 32 || Math.abs(x) < Math.abs(y)) return; if (levels()) { const ways = looks(lift()), to = ways[ways.indexOf(at.deep) + (x < 0 ? 1 : -1)]; swiped = performance.now(); if (n.next) return x < 0 && n.next(); return to && look(to); } const to = at.step + (x < 0 ? 1 : -1); if (to < 0 || to >= stepsOf(lift()).length) return; at.step = to; draw(); });
}
let gone = 0;
const note = (say) => { $('note').textContent = say; $('note').dataset.on = 'true'; clearTimeout(gone); gone = setTimeout(() => { $('note').dataset.on = 'false'; }, 1800); };
const weigh = (w) => { lift().lb = w; draw(false); };

for (const b of $('which').children) b.addEventListener('click', () => { Object.assign(at, { way: b.dataset.way, open: false, step: 0, all: false, deep: 'lift' }); inside = false; draw(); });
$('how').addEventListener('click', () => toggle());
$('back').addEventListener('click', () => (levels() ? leave() : at.way === 'steps' && at.open ? toggle(false) : note('All lifts stays as it is today.')));
for (const id of ['plan', 'start', 'mic']) $(id).addEventListener('click', () => note('Only for looks here.'));
$('less').addEventListener('click', () => weigh(LBS[LBS.indexOf(lift().lb) - 1])); $('more').addEventListener('click', () => weigh(LBS[LBS.indexOf(lift().lb) + 1]));
$('pick').addEventListener('change', (e) => weigh(Number(e.target.value)));
function read() { // #switch, #switch-curl, #switch-curl-how, #steps-incline-press-2
  const [, way, id, on] = /^#(loop|after|every|switch|tabs|tap|button|steps|always)(?:-([a-z-]+?))?(?:-(open|how|getin|right|\d))?$/.exec(location.hash) ?? []; if (!way) return; const deep = way in LEVELS;
  Object.assign(at, { way, i: Math.max(0, LIFTS.findIndex((l) => l.id === id)), all: deep && !id, deep: deep && on ? on : 'lift', open: !deep && Boolean(on) && way !== 'always', step: Number(on) ? Number(on) - 1 : 0 });
}
addEventListener('hashchange', () => { read(); if (at.all) inside = false; draw(true, 'fade'); });
read(); draw();
