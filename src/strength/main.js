/**
 * Coach between sets: the page. Thin DOM over the pure modules: the picker
 * (render.pickView), the live loop (session.js on the real clock, words.js
 * for what is said), the summary (summary.js), saved with store.js.
 * Voice and chimes reuse the ride coach's speaker (voice.js), buzzes reuse
 * haptics.js, the screen stays awake with wake.js.
 */
import { createSpeaker, unlockAudio, chime, PRIORITY } from '../voice.js';
import { buzz } from '../haptics.js';
import { holdWakeLock, releaseWakeLock } from '../wake.js';
import { TEMPLATES, EXERCISES, fitKit, available, stepFor } from './library.js';
import { buildSteps } from './planner.js';
import { Session } from './session.js';
import { speechFor, finishLine } from './words.js';
import { summarize } from './summary.js';
import { nextForWorkout, applyNext } from './progression.js';
import { StrengthStore } from './store.js';
import { DemoDriver, DEMO_WORKOUT, DEMO_KIT } from './demo.js';
import { parseHeard } from './heard.js';
import { pickView, liveView, summaryView } from './render.js';
import { STRENGTH_SOURCES, STRENGTH_CUES } from './sources.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids.filter((k) => k != null));
  return n;
};
const store = new StrengthStore(localStorage);
const speaker = createSpeaker({ onHealth: (h) => voiceNote(h) });

let run = null; // { session, workout, kit, demo, driver, timer }
let recog = null;

const current = () => fitKit(store.workout(store.data.pick), store.kit);

/* ---------- picker ---------- */

function drawPick() {
  const workouts = Object.keys(TEMPLATES).map((id) => fitKit(store.workout(id), store.kit));
  const vm = pickView({ workouts, pick: store.data.pick, superset: store.data.superset, kit: store.kit });
  $('cards').replaceChildren(...vm.cards.map((c) => {
    const b = el('button', { type: 'button' }, el('span', { className: 'name', textContent: c.name }), el('span', { className: 'meta', textContent: `about ${c.minutes} min · ${c.sets} sets` }), el('span', { className: 'blurb', textContent: c.blurb }));
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(c.on));
    b.addEventListener('click', () => { store.setPrefs({ pick: c.id }); drawPick(); });
    return b;
  }));
  $('superset').checked = vm.superset;
  $('superset-line').textContent = vm.supersetLine;
  $('lifts').replaceChildren(...vm.lifts.map((l) => el('li', {}, el('b', { textContent: l.name }), ` · ${l.line}`, l.note ? el('div', { className: 'note', textContent: l.note }) : null)));
  $('start').textContent = vm.start;
  $('show').textContent = vm.show;
  const last = store.sessions[0];
  $('last').textContent = last ? `Last: ${last.name}, ${new Date(last.at).toLocaleDateString()}, ${last.setsDone} sets in ${last.minutes} min.` : '';
  drawEdit();
  drawKit();
}

function drawEdit() {
  const w = current();
  const rows = w.items.map((it, k) => {
    const ex = EXERCISES[it.ex];
    const num = (field, label, attrs = {}) => {
      const input = el('input', { type: 'number', inputMode: 'numeric', value: it[field], min: 0, ...attrs });
      input.addEventListener('change', () => {
        const v = Number(input.value);
        if (!Number.isFinite(v)) return;
        const items = w.items.map((x, j) => (j === k ? { ...x, [field]: v, ...(field === 'weight' ? { guess: false } : {}) } : x));
        store.setWorkout({ ...w, items });
        drawPick();
      });
      return el('label', {}, label, input);
    };
    const remove = el('button', { type: 'button', className: 'ghost', textContent: 'Remove' });
    remove.addEventListener('click', () => { store.setWorkout({ ...w, items: w.items.filter((_, j) => j !== k) }); drawPick(); });
    return el('div', { className: 'edit-row' },
      el('div', { className: 'ename' }, el('span', { textContent: `${k + 1}. ${ex.name}` }), remove),
      num('sets', 'Sets', { min: 1, max: 8 }), num('reps', 'Target reps', { min: 1 }),
      num('low', 'Range from', { min: 1 }), num('high', 'to', { min: 1 }),
      ex.load === 'body' ? null : num('weight', 'Weight (lb)', { step: stepFor(ex, store.kit) || 1 }));
  });
  const add = el('select', { ariaLabel: 'Add a lift' }, el('option', { value: '', textContent: 'Add a lift…' }), ...available(store.kit).map((ex) => el('option', { value: ex.id, textContent: ex.name })));
  add.addEventListener('change', () => {
    if (!add.value) return;
    const ex = EXERCISES[add.value];
    store.setWorkout({ ...w, items: [...w.items, { ex: ex.id, sets: 3, low: 8, high: 12, reps: 10, weight: ex.load === 'body' ? 0 : ex.load === 'bar' ? 45 : 20, guess: true }] });
    drawPick();
  });
  const reset = el('button', { type: 'button', className: 'ghost', textContent: 'Back to the template' });
  reset.addEventListener('click', () => { store.resetWorkout(w.id); drawPick(); });
  $('edit-body').replaceChildren(el('p', { className: 'sub', textContent: 'With supersets on, lifts pair up in order: 1 with 2, 3 with 4. Push with pull keeps reps up.' }), ...rows, el('div', { className: 'edit-row' }, add, reset));
}

function drawKit() {
  for (const input of document.querySelectorAll('[data-kit]')) {
    const k = input.dataset.kit;
    if (input.type === 'checkbox') input.checked = Boolean(store.kit[k]);
    else input.value = store.kit[k];
  }
}

function wirePick() {
  $('superset').addEventListener('change', (e) => { store.setPrefs({ superset: e.target.checked }); drawPick(); });
  for (const input of document.querySelectorAll('[data-kit]')) {
    input.addEventListener('change', () => {
      const v = input.type === 'checkbox' ? input.checked : Number(input.value);
      if (input.type !== 'checkbox' && !(v > 0)) return drawKit();
      store.setKit({ [input.dataset.kit]: v });
      drawPick();
    });
  }
  $('listen').checked = store.data.listen === true;
  $('listen').addEventListener('change', (e) => { store.data.listen = e.target.checked; store.save(); });
  $('start').addEventListener('click', () => begin(false));
  $('show').addEventListener('click', () => begin(true));
  $('why-list').replaceChildren(...Object.entries(STRENGTH_SOURCES).map(([id, s]) => {
    const used = Object.entries(STRENGTH_CUES).filter(([, v]) => v === id).map(([c]) => c.replace(/-/g, ' ')).join(', ');
    return el('li', {}, el('b', { textContent: used }), ': ', s.note, ' ', el('a', { href: s.url, textContent: 'Source', target: '_blank', rel: 'noopener' }));
  }));
}

/* ---------- live ---------- */

function play(events) {
  for (const ev of events) {
    const out = speechFor(ev);
    if (!out) continue;
    if (out.chime) chime(out.chime);
    if (out.buzz) buzz(out.buzz);
    if (out.say) speaker.say(out.say, PRIORITY[out.p] ?? PRIORITY.info);
    if (ev.type === 'finished') end();
  }
}

function begin(demo) {
  unlockAudio();
  const now = Date.now();
  if (demo) {
    const driver = new DemoDriver(now);
    run = { demo: true, driver, session: driver.session, workout: DEMO_WORKOUT, kit: DEMO_KIT };
    speaker.retry('A one-minute made-up workout. Watch and listen; nothing is saved.');
  } else {
    const workout = current();
    const kit = store.kit;
    const session = new Session(buildSteps(workout, { superset: store.data.superset, kit }));
    run = { demo: false, session, workout, kit };
    speaker.retry(`${workout.name}. Here we go.`);
    setTimeout(() => run?.session === session && (play(session.start(Date.now())), draw()), 1800);
  }
  $('pick').hidden = true;
  $('summary').hidden = true;
  $('live').hidden = false;
  $('demo-tag').hidden = !demo;
  holdWakeLock(() => Boolean(run), () => {});
  if (!demo && store.data.listen) listen();
  run.timer = setInterval(loop, 250);
  draw();
}

function loop() {
  if (!run) return;
  const now = Date.now();
  play(run.demo ? run.driver.tick(now) : run.session.tick(now));
  draw();
}

function draw() {
  if (!run) return;
  const v = run.session.view(Date.now());
  if (v.phase === 'ready') {
    for (const id of ['label', 'target', 'rir', 'note', 'answered']) $(id).textContent = '';
    $('exercise').textContent = run.demo ? 'Starting the made-up workout…' : 'Get ready…';
    for (const id of ['rest', 'ask', 'rest-ctl', 'done']) $(id).hidden = true;
    $('progress').textContent = '';
    return;
  }
  if (v.phase === 'done') return;
  const vm = liveView(v);
  $('progress').textContent = vm.progress;
  $('label').textContent = vm.label ?? '';
  const isSet = vm.screen === 'set';
  $('exercise').textContent = isSet ? vm.exercise : '';
  $('target').textContent = isSet ? vm.target : '';
  $('rir').textContent = isSet ? vm.rir : '';
  $('note').textContent = isSet ? vm.note : '';
  $('done').hidden = !isSet;
  $('rest').hidden = vm.screen !== 'rest';
  $('rest-ctl').hidden = vm.screen !== 'rest';
  if (vm.screen === 'rest') {
    $('clock').textContent = vm.clock;
    $('clock').classList.toggle('soon', v.restLeftSec <= 10);
    $('next').textContent = vm.next;
  }
  $('ask').hidden = !vm.ask;
  if (vm.ask) {
    $('question').textContent = vm.ask.question;
    $('hint').textContent = vm.ask.hint;
    $('logged').textContent = vm.ask.logged;
    if (!$('rir-row').childElementCount) {
      $('rir-row').replaceChildren(...vm.ask.options.map((o, n) => {
        const b = el('button', { type: 'button', textContent: o, ariaLabel: `${o} reps left` });
        b.addEventListener('click', () => answer(n));
        return b;
      }));
    }
  }
  $('answered').textContent = vm.answered ?? '';
}

function answer(n) {
  if (!run || run.demo) return;
  buzz('tap');
  play(run.session.rir(n, Date.now()));
  draw();
}

function wireLive() {
  $('done').addEventListener('click', () => {
    if (!run || run.demo) return;
    play(run.session.done(Date.now()));
    draw();
  });
  $('more').addEventListener('click', () => { if (run && !run.demo) { play(run.session.addRest(30, Date.now())); draw(); } });
  $('skip').addEventListener('click', () => { if (run && !run.demo) { play(run.session.skipRest()); draw(); } });
  $('finish').addEventListener('click', () => { if (run) play(run.session.finish(Date.now())); });
  for (const b of document.querySelectorAll('[data-adj]')) {
    b.addEventListener('click', () => {
      if (!run || run.demo) return;
      const row = run.session.view(Date.now()).asking;
      if (!row) return;
      const field = b.dataset.adj;
      const by = Number(b.dataset.by) * (field === 'weight' ? stepFor(EXERCISES[row.ex], run.kit) || 0 : 1);
      run.session.adjust({ [field]: row[field] + by });
      draw();
    });
  }
  $('again').addEventListener('click', () => { $('summary').hidden = true; $('pick').hidden = false; drawPick(); });
}

function end() {
  if (!run) return;
  const { session, workout, kit, demo } = run;
  clearInterval(run.timer);
  stopListening();
  releaseWakeLock();
  const sum = summarize(workout, session.log, kit, { startedAt: session.startedAt ?? Date.now(), endedAt: session.endedAt ?? Date.now(), setsPlanned: session.view(0).setsTotal });
  if (!demo && sum.setsDone > 0) {
    store.addSession({ name: sum.name, at: sum.at, minutes: sum.minutes, setsDone: sum.setsDone, reps: sum.reps, upCount: sum.upCount, lifts: sum.lifts.map(({ name, sets, nextText }) => ({ name, sets, nextText })) });
    store.setWorkout(applyNext(workout, nextForWorkout(workout, session.log, kit)));
  }
  speaker.say(finishLine(sum), PRIORITY.step);
  run = null;
  const vm = summaryView(sum, { demo });
  $('sum-title').textContent = vm.title;
  $('sum-facts').textContent = vm.facts.join(' · ');
  $('sum-up').textContent = vm.up;
  $('sum-lifts').replaceChildren(...vm.lifts.map((l) => el('li', {}, el('b', { textContent: l.name }), ` · ${l.sets}${l.rir ? ` (${l.rir})` : ''}`, el('div', { className: /^Up/.test(l.next) ? 'up' : 'next', textContent: l.next }))));
  $('sum-saved').textContent = vm.saved;
  $('sum-why').textContent = vm.why;
  $('rir-row').replaceChildren();
  $('live').hidden = true;
  $('summary').hidden = false;
}

/* ---------- voice health and hands-free ---------- */

function voiceNote(h) {
  const n = $('voice-note');
  n.hidden = h === 'ok';
  n.textContent = h === 'unsupported' ? 'This browser has no voice: watch the screen for the rest clock.' : 'The voice stopped. Tap any button to wake it.';
}

function listen() {
  const Rec = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
  if (!Rec) return;
  recog = new Rec();
  recog.continuous = true;
  recog.interimResults = false;
  recog.onresult = (e) => {
    const said = e.results[e.results.length - 1][0].transcript;
    const act = parseHeard(said);
    if (!act || !run || run.demo) return;
    const now = Date.now();
    if (act.type === 'done') play(run.session.done(now));
    else if (act.type === 'rir') play(run.session.rir(act.n, now));
    else if (act.type === 'skip') play(run.session.skipRest());
    else if (act.type === 'more') play(run.session.addRest(30, now));
    draw();
  };
  recog.onend = () => { if (recog && run) try { recog.start(); } catch { /* already running */ } };
  try { recog.start(); } catch { recog = null; }
}

function stopListening() {
  const r = recog;
  recog = null;
  try { r?.stop(); } catch { /* not running */ }
}

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {}); // network-first, so a deploy never mixes old and new modules
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && run) holdWakeLock(() => Boolean(run), () => {}); });
wirePick();
wireLive();
drawPick();
document.documentElement.dataset.ready = 'strength';
