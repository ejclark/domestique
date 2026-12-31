// A try-out, not the app. The lifter, his films and right beside wrong are the app's own parts (src/lift-loop.js). Weights and the day are made up.
import '../../../src/lift-loop.js';
const $ = (id) => document.getElementById(id), HOW = '../../../src/lifter3d/how/';
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter((k) => k != null)); return n; };
/** box: where he is over his whole rep (src/strength/rep-box.js). bench, cues, way, no: the app's own words (how-show.js). yes: what the line on the good half shows, new, from its technique sheet. fit: letters as wide as the page */
const LIFTS = [
  { id: 'incline-press', name: 'Incline press', reps: '4 × 8', lb: 15, unit: 'lb each', far: 'bottom', box: [0.049, 0, 0.977, 0.999], bench: 'Back 30, seat 10', cues: ['Shoulders back and down', 'Finish over your shoulders'], way: 'Knees kick the weights up', no: 'Elbows flaring out', yes: 'Elbows halfway out', fit: 0.166 },
  { id: 'curl', name: 'Curl', reps: '4 × 10', lb: 12.5, unit: 'lb each', far: 'top', box: [0.236, 0.08, 0.814, 0.98], cues: ['Only your forearms move', 'Stop near your shoulders'], no: 'Elbows swinging', yes: 'Elbows stay put', fit: 0.4 },
  { id: 'cs-row', name: 'Supported row', reps: '4 × 8', lb: 20, unit: 'lb each', far: 'top', box: [0.199, 0.099, 0.833, 0.937], bench: 'Back 45, seat 0', cues: ['Elbows back past your ribs', 'Chest stays on the pad'], no: 'Chest lifting', yes: 'Chest stays on the pad', fit: 0.14 },
  { id: 'lateral-raise', name: 'Lateral raise', reps: '3 × 12', lb: 5, unit: 'lb each', far: 'top', box: [0.061, 0.068, 0.951, 0.981], cues: ['Keep your shoulders down', 'Stop at shoulder height'], no: 'Lifting too high', yes: 'Stop at shoulder height', fit: 0.17 },
  { id: 'triceps', name: 'Overhead triceps', reps: '3 × 10', lb: 10, unit: 'lb', far: 'bottom', box: [0.175, 0.055, 0.775, 0.987], bench: 'Back 75, seat 10', cues: ['Stop with forearms level', 'Weight stays off your head'], way: 'Press up past your face', no: 'Low back arching', yes: 'Back stays on the pad', fit: 0.122 },
];
const LBS = [5, 7.5, 10, 12.5, 15, 20, 25, 30, 35, 40, 45, 50];
const WAYS = ['button', 'steps', 'always'];
const at = { way: 'button', i: 0, open: false, step: 0 };
const lift = () => LIFTS[at.i];
const loop = (id, view) => { const n = document.createElement('lift-loop'); for (const [k, v] of [['lift', id], ['view', view], ['lead', '']]) n.setAttribute(k, v); return n; };
const wayIn = (l) => el('div', { className: 'way' }, ...[1, 2].map((n) => el('img', { src: `${HOW}${l.id}-setup-${n}.webp`, alt: '' })));
const framed = (l, node) => { const n = el('div', { className: 'rep' }, node); n.style.cssText = l.box.map((v, k) => `--${'ltrb'[k]}:${v}`).join(';'); return n; };
const him = (l) => { const n = framed(l, loop(l.id, 'rep')); n.addEventListener('click', (e) => { e.stopPropagation(); e.preventDefault(); toggle(); }, true); return n; };
const pair = (l) => el('div', { className: 'pair' }, loop(l.id, 'pair'));
const says = (n, ...words) => { n.setAttribute('aria-label', words.filter(Boolean).join('. ')); return n; };

const stepsOf = (l) => [
  l.way && { name: 'Get in', pic: `${l.id}-setup-2`, see: () => wayIn(l), say: () => [l.way, el('small', { textContent: l.bench ?? '' })] },
  { name: 'Right and wrong', pic: `${l.id}-mistake`, see: () => { const n = loop(l.id, 'pair'); return n; }, say: () => [el('span', { textContent: l.no })] },
  { name: 'The lift', pic: `${l.id}-${l.far}`, see: () => loop(l.id, 'angles'), say: () => l.cues.map((c) => el('b', { textContent: c, style: 'font:inherit' })) },
].filter(Boolean);

const STAGE = {
  button: (l) => (at.open ? says(el('div', { className: 'all' }, el('div', { className: 'get' }, l.way ? wayIn(l) : null, el('p', {}, l.bench ? el('b', { textContent: l.bench }) : null, l.way ?? null, ...(l.way ? l.cues.slice(0, 1) : l.cues).map((c) => el('span', { textContent: c })))), pair(l)), `The mistake: ${l.no}`) : him(l)),
  steps: (l) => { if (!at.open) return him(l); const s = stepsOf(l)[at.step], n = el('div', { className: 'step' }, el('div', { className: 'see' }, s.see()), el('p', {}, ...s.say())); swipe(n); return n; },
  always: (l) => { const n = el('div', { className: 'always' }, loop(l.id, 'pair'), l.way ? el('div', { className: 'getin' }, wayIn(l), el('span', { textContent: 'Get in' })) : null, el('p', { textContent: l.yes }), el('p', { textContent: l.no, className: 'no' })); n.dataset.way = String(Boolean(l.way)); return says(n, `The mistake: ${l.no}`, l.way); },
};

function draw(stage = true) {
  const l = lift(), stepping = at.way === 'steps' && at.open; $('app').dataset.way = at.way;
  for (const b of $('which').children) b.setAttribute('aria-current', String(b.dataset.way === at.way));
  $('name').textContent = l.name; $('name').style.setProperty('--fit', l.fit);
  $('reps').textContent = at.way === 'always' && l.bench ? `${l.reps} · ${l.bench}` : l.reps;
  $('back').textContent = stepping ? '‹ Back' : '‹ All lifts';
  $('ctl').hidden = false; $('ctl').style.display = stepping ? 'none' : '';
  $('how').textContent = at.open ? 'Close' : 'How to'; $('how').setAttribute('aria-expanded', String(at.open));
  $('lb').textContent = l.lb; $('unit').textContent = l.unit;
  $('pick').replaceChildren(...LBS.map((w) => el('option', { value: w, textContent: `${w} lb`, selected: w === l.lb })));
  $('less').disabled = l.lb === LBS[0]; $('more').disabled = l.lb === LBS.at(-1);
  $('row').dataset.steps = String(stepping);
  $('row').replaceChildren(...(stepping ? stepsOf(l).map((s, k) => tile(s.name, k === at.step, () => { at.step = k; draw(); }, `${HOW}${s.pic}.webp`))
    : LIFTS.map((o, k) => tile(k === at.i ? '' : `${o.lb} lb`, k === at.i, () => { at.i = k; at.step = 0; if (at.way === 'steps') at.open = false; draw(); }, `${HOW}${o.id}-${o.far}.webp`, `${o.name}, ${o.lb} lb`, o))));
  if (stage) { const n = STAGE[at.way](l); n.classList.add('in'); $('stage').replaceChildren(n); }
  const name = [at.way, l.id, at.open && (stepping ? at.step + 1 : 'open')].filter(Boolean).join('-');
  history.replaceState(null, '', `#${name}`);
}
function tile(words, on, tap, src, label = words, l = null) {
  const img = el('img', { src, alt: '', className: 'thumb' }), b = el('button', { type: 'button' }, el('span', { className: 'pic' }, l ? framed(l, img) : img), el('b', { textContent: words }));
  if (l) img.className = ''; b.setAttribute('aria-current', String(on)); b.setAttribute('aria-label', label); b.addEventListener('click', tap); return b;
}
function toggle(on = !at.open) { if (at.way === 'always') return; at.open = on; at.step = 0; draw(); }
/** A finger that goes sideways over a step brings the next. */
function swipe(n) {
  let from = null; n.style.touchAction = 'pan-y';
  n.addEventListener('pointerdown', (e) => { from = [e.clientX, e.clientY]; });
  n.addEventListener('pointerup', (e) => { if (!from) return; const x = e.clientX - from[0], y = e.clientY - from[1]; from = null; if (Math.abs(x) < 32 || Math.abs(x) < Math.abs(y)) return; const to = at.step + (x < 0 ? 1 : -1); if (to < 0 || to >= stepsOf(lift()).length) return; at.step = to; draw(); });
}
let gone = 0;
const note = (say) => { $('note').textContent = say; $('note').dataset.on = 'true'; clearTimeout(gone); gone = setTimeout(() => { $('note').dataset.on = 'false'; }, 1800); };
const weigh = (w) => { lift().lb = w; draw(false); };

for (const b of $('which').children) b.addEventListener('click', () => { Object.assign(at, { way: b.dataset.way, open: false, step: 0 }); draw(); });
$('how').addEventListener('click', () => toggle());
$('back').addEventListener('click', () => (at.way === 'steps' && at.open ? toggle(false) : note('All lifts stays as it is today.')));
for (const id of ['plan', 'start', 'mic']) $(id).addEventListener('click', () => note('Only for looks here.'));
$('less').addEventListener('click', () => weigh(LBS[LBS.indexOf(lift().lb) - 1])); $('more').addEventListener('click', () => weigh(LBS[LBS.indexOf(lift().lb) + 1]));
$('pick').addEventListener('change', (e) => weigh(Number(e.target.value)));
function read() { // #steps-incline-press-2
  const [, way, id, on] = /^#(button|steps|always)(?:-([a-z-]+?))?(?:-(open|\d))?$/.exec(location.hash) ?? []; if (!way) return;
  Object.assign(at, { way, i: Math.max(0, LIFTS.findIndex((l) => l.id === id)), open: Boolean(on) && way !== 'always', step: Number(on) ? Number(on) - 1 : 0 });
}
addEventListener('hashchange', () => { read(); draw(); });
read(); draw();
