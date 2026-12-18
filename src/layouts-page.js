/**
 * The layouts page (layouts.html): the plain candidates side by side with
 * their geometry checks, and the meaning test, where a rider taps each
 * number and scale on every layout and the page keeps score.
 *
 *   ?show=<id>   one layout alone, with fresh values (for screenshots)
 *
 * The layouts and the scoring are pure (layouts.js); this file only draws
 * them and listens for taps.
 */

import { LAYOUTS, METRICS, mappingChecks, sampleRide, questions, scoreMeaning, arcPath } from './layouts.js';

const KEY = 'ride-coach:meaning-test';
const $ = (id) => document.getElementById(id);
const GALLERY_RIDE = { ftp: 200, maxHr: 190, power: 203, hr: 151, rpm: 88, target: [190, 210] };

/** Invisible tap targets over a layout's values, labels and graphics. */
function hits(spec) {
  const pad = 8;
  const parts = spec.graphics.map((g) => (g.kind === 'arc'
    ? `<path class="hit" data-m="${g.m}" data-role="graphic" d="${arcPath(g.cx, g.cy, g.r, g.a0, g.a1)}" stroke="transparent" stroke-width="${g.sw + 24}" fill="none" pointer-events="stroke"/>`
    : `<rect class="hit" data-m="${g.m}" data-role="graphic" x="${g.x}" y="${g.y - pad}" width="${g.w}" height="${g.h + 2 * pad}" fill="transparent"/>`));
  for (const [role, list] of [['label', spec.labels], ['value', spec.values]]) {
    for (const b of list) parts.push(`<rect class="hit" data-m="${b.m}" data-role="${role}" x="${(b.x - pad).toFixed(1)}" y="${(b.y - pad).toFixed(1)}" width="${(b.w + 2 * pad).toFixed(1)}" height="${(b.h + 2 * pad).toFixed(1)}" fill="transparent"/>`);
  }
  return parts.join('');
}

/** A layout's SVG with tap targets laid over it. */
function drawn(layout, ride, tappable = false) {
  const { svg, spec } = layout.draw(ride);
  return { html: tappable ? svg.replace('</svg>', `${hits(spec)}</svg>`) : svg, spec };
}

/** One line per metric: what the checks found. */
function checkHtml(spec) {
  return mappingChecks(spec).map((c) => {
    const ok = c.named && c.owned && c.size;
    return `<li data-ok="${ok}"><b>${METRICS[c.m]}</b> ${ok ? 'pass' : `fail: ${c.why}`}</li>`;
  }).join('');
}

function gallery() {
  $('gallery').innerHTML = LAYOUTS.map((l) => {
    const { html, spec } = drawn(l, GALLERY_RIDE);
    return `<article class="card" id="card-${l.id}"><h2>${l.name}</h2><p>${l.note}</p><div class="art">${html}</div><ul class="checks">${checkHtml(spec)}</ul></article>`;
  }).join('');
}

function showOne(id) {
  const l = LAYOUTS.find((x) => x.id === id);
  if (!l) return false;
  document.body.dataset.mode = 'one';
  $('one').innerHTML = `<div class="art">${drawn(l, sampleRide()).html}</div>`;
  return true;
}

/** The meaning test: every layout once, in a shuffled order, five taps each. */
function meaningTest() {
  const order = [...LAYOUTS].sort(() => Math.random() - 0.5);
  const answers = [];
  let li = -1;
  let qs = [];
  let qi = 0;
  let asked = 0;
  let current = null;
  document.body.dataset.mode = 'test';

  const nextLayout = () => {
    li++;
    if (li >= order.length) return finish();
    const ride = sampleRide();
    const { html, spec } = drawn(order[li], ride, true);
    current = order[li];
    qs = questions(spec);
    qi = 0;
    $('stage').innerHTML = html;
    ask();
  };
  const ask = () => {
    $('ask').textContent = qs[qi].ask;
    $('progress').textContent = `Layout ${li + 1} of ${order.length} · question ${qi + 1} of ${qs.length}`;
    asked = performance.now();
  };
  $('stage').onclick = (e) => {
    if (!current) return;
    const hit = e.target.closest?.('[data-m]');
    const q = qs[qi];
    const tapRole = hit?.dataset.role === 'label' ? 'value' : hit?.dataset.role ?? null;
    answers.push({ layout: current.id, m: q.m, role: q.role, tapM: hit?.dataset.m ?? null, tapRole, ms: Math.round(performance.now() - asked) });
    qi++;
    if (qi < qs.length) ask();
    else nextLayout();
  };
  const finish = () => {
    current = null;
    const scores = scoreMeaning(answers);
    const runs = JSON.parse(localStorage.getItem(KEY) || '[]');
    runs.push({ at: new Date().toISOString(), scores });
    localStorage.setItem(KEY, JSON.stringify(runs.slice(-20)));
    document.body.dataset.mode = 'results';
    $('results').innerHTML = resultsHtml(scores);
  };
  nextLayout();
}

function resultsHtml(scores) {
  const rows = LAYOUTS.filter((l) => scores[l.id]).map((l) => {
    const s = scores[l.id];
    return `<tr><td>${l.name}</td><td>${s.right} of ${s.asked}</td><td>${s.mixups}</td><td>${s.medianS} s</td></tr>`;
  }).join('');
  const text = LAYOUTS.filter((l) => scores[l.id]).map((l) => `${l.name}: ${scores[l.id].right}/${scores[l.id].asked} right, ${scores[l.id].mixups} mix-ups, ${scores[l.id].medianS} s`).join('\n');
  return `<h2>Your results</h2><table><thead><tr><th>Layout</th><th>Right</th><th>Mix-ups</th><th>Typical time</th></tr></thead><tbody>${rows}</tbody></table>
  <p>A mix-up is tapping another metric's number or scale. Copy these into the chat so they count.</p>
  <textarea id="copy" readonly rows="5">${text}</textarea>
  <div class="row"><button id="again">Run it again</button><button id="back">See all layouts</button></div>`;
}

document.addEventListener('click', (e) => {
  const id = e.target?.id;
  if (id === 'start' || id === 'again') meaningTest();
  if (id === 'back') { document.body.dataset.mode = 'gallery'; window.scrollTo(0, 0); }
});

const show = new URLSearchParams(location.search).get('show');
if (!show || !showOne(show)) gallery();
