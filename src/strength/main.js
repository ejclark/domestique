/**
 * The strength page. Thin DOM over the pure modules: the program screen
 * (render.programView: today first, the first lift as a big picture card
 * and Start, the week and plan settings behind two rows), the live
 * loop (session.js on the real clock, words.js for what is said), the
 * summary (summary.js), saved with store.js. Voice and chimes reuse the
 * ride coach's speaker (voice.js), buzzes reuse haptics.js, the screen
 * stays awake with wake.js. Lifts show as picture cards and the set screen
 * loops the lift's rep (technique-ui.js); "Your gear" names the kit's parts (gear-ui.js).
 * With the gym buddy on (buddy-ui.js, ADR 0038) it does all the talking and listening; the taps always work.
 */
import { createSpeaker, unlockAudio, chime, PRIORITY } from '../voice.js';
import { buzz } from '../haptics.js';
import { holdWakeLock, releaseWakeLock } from '../wake.js';
import { EFFORTS, EXERCISES, KIT_PIECES, RIR, nextWeight, prevWeight } from './library.js';
import { buildSteps, checksGuess } from './planner.js';
import { dayFromQuery } from './program.js';
import { DID, dayAt } from './week-plan.js';
import { Session } from './session.js';
import { speechFor, finishLine, targetParts, fixedLine, startText, minLeft, clockAt, paceWord, offerSay, liftChange } from './words.js';
import { RepCount, LEAD, getInSec, figureSide } from './count.js';
import { countSay, sayAfter, DONE_SEC } from './out-of-sight.js';
import { putDown, putsDown } from './put-down.js';
import { Pace, planSec } from './pace.js';
import { benchChange } from './bench-set.js';
import { filmFor, filmOf, countdown, repShown } from './film.js';
import { Lessons } from './lesson/live.js';
import { speechMs } from '../director.js';
import { prepare as prepare3d } from './in3d.js';
import { handsFree, canSay, LIST_MS } from './hands-free.js';
import { teachLevel, atOwnPace, weightOf, stepsNow, stepsOf, stepLit, cueFor, stillsOf, figureNow } from './teach.js';
import { moveFor } from './technique.js';
import { holdLine } from './hold-line.js';
import { summarize, sessionLifts, plannedLifts } from './summary.js';
import { nextForWorkout, liftUpdates } from './progression.js';
import { nextLoads } from './next-load.js';
import { historyOf } from './limits.js';
import { Limits } from './limits-live.js';
import { HurtAsk, soreNow } from './hurt-ask.js';
import { askBox, questionOf, typedWeight } from './ask-ui.js';
import { liftName, FIND_LINE } from './buddy-words.js';
import { StrengthStore } from './store.js';
import { keepLift, liftDetail, takeIn } from './lift-rows.js';
import { dayLabel } from '../format.js';
import { DemoDriver, DEMO_WORKOUT, DEMO_KIT } from './demo.js';
import { createBuddyVoice } from './buddy-voice.js';
import { setupBuddy, pickLine, waitLine, heldWord } from './buddy-ui.js';
import { setupWatch, START_LINE, START_NOTE, STOP_LINE } from './watch-ui.js';
import { pendingFrom } from './watch-save.js';
import { programView, liveView, summaryView } from './render.js';
import { STRENGTH_SOURCES, STRENGTH_CUES } from './sources.js';
import { asksUsual, asksAgain, setupUsual } from './usual-ui.js';
import { effortOf, goEasy } from './build-up.js';
import { drawStill, wireStill } from './still-ui.js';
import { liftCard, openSheet, closeSheet, showDemo, wireTechnique, figureClock, standsStill } from './technique-ui.js';
import { wireGear } from './gear-ui.js';
import { wireBody } from './body-ui.js';
import { wireFinish } from './finish/page.js';
import { LESS_LINE } from './finish/hard.js';
import { wireProgress } from './progress-ui.js';
import { keepOpen, loadOpen, dropOpen, reopen, openLines, briefly, wasHere, isHere } from './open-lift.js';
import { drawName, drawGrip, drawTarget, drawTrack, drawTank, drawRest, drawNext, drawLoads, drawCount, drawSteps, drawCanSay, drawOffer, countCell, countLabel, dotted, factCells } from './live-ui.js';
import { setCheckHtml } from '../part-adapt.js'; // the logged set against its range, as the parts gauge (docs/parts.md)
import { load as loadPicks } from '../part-picks.js';
import { CATALOG } from '../part-catalog.js';
import { setupUpdateNote } from '../update-note.js';
import { phone, records } from '../saved.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids.filter((k) => k != null));
  return n;
};
const store = new StrengthStore(phone);
const liftRows = records('lift');
const speaker = createSpeaker({ onHealth: (h) => voiceNote(h) });

let run = null; // { session, workout, kit, demo, driver, timer, dayId, limits, hurt }
let vm = null;
const voice = createBuddyVoice({ onHealth: (h) => voiceNote(h) });
const buddy = setupBuddy({ storage: phone, voice, wanted: () => store.data.buddy });

const watch = setupWatch({ storage: phone, store, hosts: [$('watch-sum'), $('watch-pick')], onSaved: (r) => { drawPick(); if (r?.lift) keepLift(store, liftRows, r.lift); } });


const body = wireBody({ store, onStart: (workout) => begin(false, workout) });

const progress = wireProgress({ store, rows: liftRows, storage: phone, canOpen: () => !run });

const usual = setupUsual({ store, onChange: () => drawPick() });

const finish = wireFinish({ storage: phone, rows: liftRows, store, hosts: { climb: $('sum-climb'), hard: $('hard'), next: $('sum-next') } });
const view = () => programView({ ...store.data, twoHard: finish.two(), kit: store.kit, lifts: store.lifts, sessions: store.sessions, now: Date.now() });

/** A row of radio-style buttons. */
function seg(host, items, onPick) {
  host.replaceChildren(...items.map((it) => {
    const b = el('button', { type: 'button', textContent: it.label });
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(it.on));
    b.addEventListener('click', () => onPick(it.value));
    return b;
  }));
}

/** How much of this lift is still taught (teach.js). */
const teach = (ex) => teachLevel(ex, store.sessions, Date.now(), { weight: run && !run.demo ? weightOf(run.session.steps, ex) : null, hid: store.data.known?.[ex] });
/** One short reminder as a set begins: off, so a set is just the lift (Eric was asked, Dec 25). It would be the lift's one guideline for this set. */
const REMIND = false;
/** What the screen and the coach still say about how a lift is done; null for a lift with nothing written. @returns {string[]|null} */
const sayFor = (step) => {
  const say = cueFor(step, teach(step.ex));
  return say === null ? null : [REMIND && say].filter(Boolean);
};

/* ---------- program ---------- */

/** The day the start screen was drawn for: a page left open overnight looks again when it is picked up. */
let drawnOn = 0;
const newDay = () => { if (!run && !($('pick').hidden && $('progress-sheet').hidden) && drawnOn !== dayAt(Date.now())) { drawPick(); progress.refresh(); } };

/** A workout as its sets, the lifts they know at their own pace. */
const stepsFor = (workout, kit) => atOwnPace(buildSteps(workout, { superset: store.data.superset, kit }), store.sessions, Date.now());

/** When it would be over, starting now: the number a morning is planned on. */
function drawDoneBy() {
  if (run || $('pick').hidden || !vm) return;
  const steps = stepsFor(vm.workout, store.kit);
  $('done-by').textContent = `Start now, done by ${clockAt(Date.now() + planSec(steps) * 1000)}.`;
}
setInterval(drawDoneBy, 20000)?.unref?.();

function drawPick() {
  drawnOn = dayAt(Date.now());
  vm = view();
  drawOpen();
  dotted($('today-title'), vm.today.header);
  $('today-meta').textContent = vm.today.meta;
  $('today-none').textContent = vm.today.none;
  $('start').classList.toggle('st-early', Boolean(vm.today.none));
  $('dropped').textContent = vm.today.dropped;
  $('week-sub').textContent = vm.weekSub;
  $('settings-sub').textContent = vm.settingsSub;
  $('kit-line').textContent = vm.kitLine;
  seg($('days'), vm.daysOptions.map((d) => ({ label: d.label, on: d.on, value: d.n })), (n) => { store.setPrefs({ days: n }); drawPick(); });
  seg($('phase'), vm.phases.map((p) => ({ label: p.name, on: p.on, value: p.id })), (id) => { store.setPrefs({ phase: id }); drawPick(); });
  $('phase-line').textContent = vm.phaseLine;
  $('week-line').textContent = vm.weekLine;
  $('easy-row').hidden = !vm.easy.offer;
  $('easy-title').textContent = `${vm.easy.title} ›`;
  $('easy-sub').textContent = vm.easy.sub;
  $('bonus-row').hidden = !vm.bonus.offer;
  $('bonus-title').textContent = `${vm.bonus.title} ›`;
  $('bonus-sub').textContent = vm.bonus.sub;
  drawWeekStrip();
  drawNote();
  prepare3d(vm.workout.items.map((it) => it.ex)); // the 3D lifter, when he is switched on: ready before the workout, or not at all
  $('week').replaceChildren(...[...vm.week, ...[vm.easy, vm.bonus].map((x) => ({ ...x.tile, id: x.id, on: x.on }))].map((d) => {
    const b = el('button', { type: 'button' },
      el('span', { className: 'st-when', textContent: d.when }),
      el('span', { className: 'st-name', textContent: d.name }),
      el('span', { className: 'st-blurb', textContent: d.done ? 'done ✓' : d.today ? 'next up' : d.focus }));
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(d.on));
    if (d.done) b.classList.add('st-is-done');
    b.addEventListener('click', () => { store.setPrefs({ pick: d.id }); drawPick(); });
    return b;
  }));
  $('suggest').textContent = vm.suggest;
  $('gear-row').hidden = !vm.gear.first;
  $('gear-row-title').textContent = `${vm.gear.row} ›`;
  $('gear-row-sub').textContent = vm.gear.sub;
  $('gear-later').textContent = vm.gear.later;
  $('lead-group').textContent = vm.today.lead.label;
  $('lead').replaceChildren(liftCard(vm.today.lead.lift, { lead: true }));
  $('plan').replaceChildren(...vm.today.groups.map((g) => el('li', {},
    el('div', { className: 'st-group', textContent: `${g.label} · ${g.rest}` }),
    ...g.lifts.map((l) => liftCard(l)))));
  labeled($('guess'), vm.guess);
  $('guess').hidden = !vm.guess;
  labeled($('effort'), vm.effort);
  labeled($('load'), vm.load);
  $('guide').open = !store.sessions.length;
  $('short').checked = vm.short;
  $('short-line').textContent = vm.shortLine;
  $('superset').checked = vm.superset;
  $('superset-line').textContent = vm.supersetLine;
  $('ease-row').hidden = vm.ease === null;
  $('ease').checked = Boolean(vm.ease);
  $('ease-line').textContent = vm.easeLine;
  $('build-up').textContent = vm.buildUp;
  $('less').hidden = !vm.less;
  $('less-line').textContent = vm.less?.line ?? '';
  $('less-keep').textContent = vm.less?.button ?? '';
  $('start').textContent = vm.start;
  $('mark').textContent = vm.markDone;
  $('rules').replaceChildren(...[...vm.rules, vm.ceiling].map((r) => el('li', { textContent: r })));
  $('weekly').textContent = vm.weekly;
  const last = store.sessions[0];
  $('last').textContent = last ? `Last: ${last.name}, ${dayLabel(last.at)}${last.coached === false ? ' (marked done)' : `, ${last.setsDone} sets in ${last.minutes} min`}.` : '';
  $('count').checked = store.data.count !== false;
  drawDoneBy();
  body.draw();
  progress.draw();
  drawBuddyRow();
  drawEdit();
  drawKit();
}

/** The week at a glance: seven cells, today outlined, a missed day struck through and where it went (week-plan.js). */
function drawWeekStrip() {
  $('strip').hidden = !vm.strip.length;
  $('strip').replaceChildren(...vm.strip.map((c) => {
    const n = el('span', { className: 'st-day' }, el('b', { textContent: c.state === 'done' ? `${c.day} ✓` : c.day }), el('span', { textContent: c.half || '·' }));
    n.dataset.state = c.state;
    if (c.today) n.dataset.today = 'true';
    return n;
  }));
  $('strip').setAttribute('aria-label', vm.strip.map((c) => `${c.day}${c.today ? ', today' : ''}: ${{ open: 'nothing planned', done: `${c.name} done`, missed: `${c.name} missed`, plan: c.name }[c.state]}`).join(', '));
}

/** The one note a week can carry: the plan changed (and the way back), a day was missed (what got in the way?), or the answer to that. */
function drawNote() {
  const { note } = vm;
  $('week-note').hidden = !note;
  if (!note) return;
  $('note-title').textContent = note.title;
  $('note-sub').textContent = note.sub;
  $('note-options').replaceChildren(...note.options.map(([id, label]) => {
    const b = el('button', { type: 'button', textContent: label });
    b.addEventListener('click', () => {
      if (id === DID[0]) markDone(note.id, note.at + 12 * 3600000);
      else if (note.kind === 'miss') store.addMiss(note.day, id);
      else if (id === 'back') store.setPrefs({ days: store.data.was });
      else store.keepPlan();
      drawPick();
      $('week-note').focus?.({ preventScroll: true }); // the button tapped is gone
    });
    return b;
  }));
}

const SURE_DROP = 'Tap again to delete';

/** A workout the page closed on, alone on the start screen: Resume, Done or New workout (ADR 0052). */
function drawOpen() {
  const open = loadOpen(phone);
  $('open-lift').hidden = !open;
  $('pick').dataset.open = String(Boolean(open));
  $('open-drop').textContent = 'New workout';
  if (!open) return;
  const l = openLines(open, Date.now());
  $('open-title').textContent = l.title;
  $('open-sub').textContent = l.sub;
  $('open-done').hidden = !l.sets;
  $('open-keeps').textContent = `${store.data.buddy && buddy.ears ? 'Press Resume and the microphone listens again. ' : ''}${l.keeps}`;
}

function wireOpen() {
  $('open-go').addEventListener('click', () => {
    const open = loadOpen(phone);
    if (open) begin(false, null, open);
  });
  $('open-done').addEventListener('click', () => {
    const open = loadOpen(phone);
    if (!open) return;
    unlockAudio();
    const session = reopen(open, open.savedAt);
    session.finish(open.savedAt); // it ended when they left it, not now
    run = { demo: false, session, workout: open.workout, kit: store.kit, dayId: open.dayId, watch: open.watch };
    $('pick').hidden = true;
    end();
  });
  $('open-drop').addEventListener('click', () => {
    if ($('open-drop').textContent !== SURE_DROP) return void ($('open-drop').textContent = SURE_DROP); // there is no undo
    dropOpen(phone);
    drawPick();
  });
}

/** The page loaded again in the middle of a lift: on with it, the microphone listening, where Chrome already allows that. If not, Resume waits. */
async function goOn() {
  const open = loadOpen(phone);
  if (!open || !store.data.buddy || !buddy.ears || !wasHere(open, Date.now())) return;
  const mic = await Promise.resolve(globalThis.navigator?.permissions?.query({ name: 'microphone' })).catch(() => null);
  if (mic?.state === 'granted' && !run && !$('open-lift').hidden && !$('pick').hidden) begin(false, null, loadOpen(phone));
}

/** The gym buddy under Start: on or off, and what is missing. */
function drawBuddyRow() {
  const l = pickLine({ on: store.data.buddy, key: buddy.key(), ears: buddy.ears });
  $('buddy-title').textContent = l.title;
  $('buddy-sub').textContent = l.sub;
  $('buddy-row').dataset.tone = l.tone;
  $('buddy-row').disabled = !buddy.ears;
  $('listen').checked = store.data.buddy;
  $('watch').checked = watch.on();
}

/** "How heavy: ..." with its label bold, so the line scans. */
function labeled(node, text) {
  const i = text.indexOf(': ');
  node.replaceChildren(...(i > 0 ? [el('b', { textContent: text.slice(0, i + 1) }), text.slice(i + 1)] : [text]));
}

/** A compact row that opens its panel in place (This week, Plan settings). */
function wireRow(rowId, panelId) {
  $(rowId).addEventListener('click', () => {
    const open = $(panelId).hidden;
    $(panelId).hidden = !open;
    $(rowId).setAttribute('aria-expanded', String(open));
  });
}

function drawEdit() {
  const w = vm.workout;
  const rows = w.items.map((it) => {
    const ex = EXERCISES[it.ex];
    const num = (field, label, attrs = {}) => {
      const input = el('input', { type: 'number', inputMode: 'decimal', value: it[field], min: 0, ...attrs });
      input.addEventListener('change', () => {
        const v = Number(input.value);
        if (!Number.isFinite(v)) return;
        const keepIt = (n) => { store.setLifts({ [it.ex]: { [field]: n, ...(field === 'weight' ? { guess: false } : {}) } }); drawPick(); };
        if (field === 'weight') typedWeight(row, { ex: it.ex, lb: v, was: it, history: historyOf(store.sessions, Date.now()), kit: store.kit, keep: keepIt });
        else keepIt(v);
      });
      return el('label', {}, label, input);
    };
    const row = el('div', { className: 'st-edit-row' });
    row.append(...[el('div', { className: 'st-ename' }, el('span', { textContent: ex.name })),
      num('reps', 'Target reps', { min: 1 }),
      ex.load === 'body' ? null : num('weight', ex.load === 'band' ? 'Band (1 light, 2 heavy, 3 both)' : 'Weight (lb)', { step: 0.5 })].filter(Boolean));
    return row;
  });
  const reset = el('button', { type: 'button', className: 'st-ghost', textContent: 'Back to the starting guesses for this day' });
  reset.addEventListener('click', () => { store.resetLifts(w.items.map((it) => it.ex)); drawPick(); });
  $('edit-body').replaceChildren(el('p', { className: 'st-sub', textContent: 'A lift keeps its numbers on every day it appears. The coach moves them on after each session.' }), ...rows, el('div', { className: 'st-edit-row' }, reset));
}

function drawKit() {
  $('kit-boxes').replaceChildren(...KIT_PIECES.map(([k, label]) => {
    const input = el('input', { type: 'checkbox', checked: Boolean(store.kit[k]) });
    input.addEventListener('change', () => { store.setKit({ [k]: input.checked }); drawPick(); });
    return el('label', {}, input, ` ${label}`);
  }));
  for (const input of document.querySelectorAll('[data-kit]')) input.value = store.kit[input.dataset.kit];
}

/** Done without the coach: the day on screen, or one from the week at its own time. */
function markDone(dayId = vm.today.id, at = Date.now()) {
  const w = dayId === vm.today.id ? vm.workout : programView({ ...store.data, kit: store.kit, lifts: store.lifts, sessions: store.sessions, now: Date.now(), pick: dayId, pickAt: Date.now() }).workout;
  const lift = { dayId, name: w.name, at, coached: false, setsDone: 0, minutes: 0, lifts: plannedLifts(w) };
  const detail = liftDetail(w, store.lifts);
  store.addSession(lift, {}, detail);
  keepLift(store, liftRows, { ...lift, ...detail });
  drawPick();
}

function wirePick() {
  for (const x of ['easy', 'bonus']) $(`${x}-row`).addEventListener('click', () => { store.setPrefs({ pick: vm[x].id }); drawPick(); });
  wireRow('week-row', 'week-panel');
  wireRow('settings-row', 'settings-panel');
  $('ease').addEventListener('change', (e) => { store.setPrefs({ ease: e.target.checked }); drawPick(); });
  $('superset').addEventListener('change', (e) => { store.setPrefs({ superset: e.target.checked }); drawPick(); });
  $('short').addEventListener('change', (e) => { store.setPrefs({ short: e.target.checked }); drawPick(); });
  for (const input of document.querySelectorAll('[data-kit]')) {
    input.addEventListener('change', () => {
      const v = Number(input.value);
      if (!(v > 0)) return drawKit();
      store.setKit({ [input.dataset.kit]: v });
      drawPick();
    });
  }
  $('listen').addEventListener('change', (e) => { store.setPrefs({ buddy: e.target.checked }); drawBuddyRow(); });
  $('count').addEventListener('change', (e) => { store.setPrefs({ count: e.target.checked }); });
  $('watch').addEventListener('change', (e) => { store.setPrefs({ watch: e.target.checked }); });
  $('buddy-row').addEventListener('click', () => { store.setPrefs({ buddy: !store.data.buddy }); drawBuddyRow(); });
  $('start').addEventListener('click', () => (store.data.buddy && buddy.ears ? begin(false) : usual.first(vm.workout, () => { vm = view(); begin(false); })));
  $('mark').addEventListener('click', () => markDone());
  $('show').addEventListener('click', () => begin(true));
  $('why-list').replaceChildren(...Object.entries(STRENGTH_SOURCES).map(([id, s]) => {
    const used = Object.entries(STRENGTH_CUES).filter(([, v]) => v === id).map(([c]) => c.replace(/-/g, ' ')).join(', ');
    return el('li', {}, el('b', { textContent: used }), ': ', s.note, ' ', el('a', { href: s.url, textContent: 'Source', target: '_blank', rel: 'noopener' }));
  }));
}

/* ---------- live ---------- */

/** A tap this soon after the screen changed was meant for the last screen (a sweaty double tap): the rest's buttons sit where Done was. */
const SETTLE_MS = 600;
let shown = { key: '', at: 0 };
const settled = () => Date.now() - shown.at >= SETTLE_MS;

function play(events) {
  countFor(events);
  for (const ev of events) {
    const out = speechFor(ev);
    if (!out) continue;
    if (counting()) { // one 3, 2, 1 a set, and one start: the count's
      if (ev.type === 'tick') continue;
      if (['go', 'set-start'].includes(ev.type)) Object.assign(out, { chime: 'heads', buzz: 'heads', say: out.say?.replace(/^Go\. /, '') });
    }
    if (out.chime) chime(out.chime);
    if (out.buzz) buzz(out.buzz);
    if (out.say && !run?.buddy) speaker.say(out.say, PRIORITY[out.p] ?? PRIORITY.info);
    if (out.say && run) run.saying = Date.now() + speechMs(out.say);
  }
  if (run?.buddy) buddy.events(events);
  run?.lessons?.events(events);
  keep();
  if (events.some((ev) => ev.type === 'finished')) end();
}

/* ---------- the count (count.js) and the pace (pace.js) ---------- */

const getIn = (step) => (counting() ? getInSec(step.ex) : 0);
/** What the workout's own clock asks the count, in a fresh workout and in one the page closed on. */
const clocks = (session) => Object.assign(session, { getIn, countOf: () => run?.count?.sofar(Date.now()) ?? null, reached: (less) => run?.count?.reached(Date.now(), less) ?? null });
const counting = () => Boolean(run && !run.demo && store.data.count !== false);

/** A set begins: its count too, with time to get in. The last press or word decides nothing here: every set starts the same way. */
function countFor(events) {
  for (const ev of events) {
    if (['go', 'set-start', 'back'].includes(ev.type)) run.count = counting() ? new RepCount(ev.step, { now: Date.now(), slow: run.slow ?? 1 }) : null;
    if (ev.type === 'rest-start') run.sat = run.count && run.counted?.c === run.count && run.counted.v.state === 'finished' ? putDown(ev.step.ex, (Date.now() - run.countedAt) / 1000)?.down ?? 0 : 0; // how far they had sat up
    if (ev.type === 'undone') { run.count?.off(); }
    if (ev.type === 'still' && ev.asked) run.count?.hold(Date.now());
    if (ev.type === 'on') run.count?.goOn(Date.now());
    setBy();
  }
}

/** How the set under way is done, for the set's own record: with the figure's count, or at their own pace. The two are never compared. */
function setBy() {
  run.session.by = run.demo ? null : run.count && !run.count.isOff && !run.count.own ? 'count' : 'own';
}

/** Ticks for the 3, 2, 1 and the first rep, and room for the coach to finish its line. The count itself is silent. */
function countTick(now) {
  const c = run.count;
  if (run.session.phase !== 'set') return void (run.looked = null);
  if (document.body.dataset.sheet || run.look) { // reading how it is done: nobody is lifting, so the set stands still
    const by = now - (run.looked ?? now);
    run.looked = now;
    c?.slip(by);
    run.session.slip(by);
    return;
  }
  if (run.looked != null) {
    run.looked = null;
    c?.back(now, getInSec(run.session.step.ex)); // time to get into place again
  }
  if (!c) return;
  if (run.buddy && voice.active()) c.wait(now);
  const v = c.view(now);
  const seen = run.counted?.c === c ? run.counted.v : null;
  const word = countSay(v, seen, run.session.step.ex);
  const then = sayAfter(v, seen, run.session.step);
  if (v.state === 'finished' && run.counted?.v.state !== 'finished') run.countedAt = now;
  if (v.state === 'finished' && run.counted?.c === c && now - run.countedAt > DONE_SEC * 1000) buddy.countedOut();
  run.counted = { c, v };
  if (word) buddy.beat(word);
  if (then.length && run.buddy) buddy.after(then);
  else if (then.length) speaker.say(then.join(' '), PRIORITY.step);
  const beat = v.state === 'lead' ? v.left : v.state;
  if (beat === run.beat) return;
  const was = run.beat;
  run.beat = beat;
  if (v.state === 'lead') chime('tick');
  if (v.state === 'follow' && was === 1) { chime('lift'); buzz('work'); }
}

/** Start the count (over), turn it off, move it, slow it: by tap or by voice. @returns {boolean} */
function countDo(what, n = 0) {
  if (!run || run.demo || run.session.phase !== 'set') return false;
  const now = Date.now();
  if (what === 'off') {
    run.count?.off();
    store.setPrefs({ count: false });
  } else if (what === 'again') {
    if (store.data.count === false) store.setPrefs({ count: true });
    run.count ??= new RepCount(run.session.step, { now });
    run.count.again(now, LEAD);
    const { ex } = run.session.step; // they want this lift counted: the rest of its sets too
    run.session.steps = run.session.steps.map((s) => (s.ex === ex && s.own ? { ...s, own: false } : s));
  } else if (!run.count) return false;
  else if (what === 'at') return run.count.at(n, now) && (draw(), true);
  else if (what === 'pace') {
    run.count.pace(n, now);
    run.slow = run.count.slow;
  }
  setBy();
  draw();
  return true;
}

/** The finish time, looked at again. A time nobody was there (session.js, gone) moves it on whole: it is not being slow. */
function paceTick(now) {
  const { pace, session } = run;
  const gone = session.awayMs - (run.away ?? session.awayMs);
  run.away = session.awayMs;
  if (gone) {
    pace.promise += gone;
    if (pace.at) pace.at.since += gone;
  }
  if (!session.view(now).still) pace.tick(session, now);
}

/** They chose a way to get time back, or to leave it. */
function paceDo(id) {
  if (!run?.pace?.up) return false;
  run.pace.choose(run.session, id, Date.now());
  keep();
  draw();
  return true;
}

/** What was taught of a lift today, kept with the workout: how much, what was sent away and how, what was asked for (teach.js FADE is judged by it). */
const taughtOf = (ex) => ((run.session.taught ??= {})[ex] ??= { level: teach(ex).level });
const teaching = () => !$('steps').hidden;

/**
 * Teaching by a word or a tap. 'known' and 'gotit' and 'skip' send it away until tomorrow: the last two only when some is on the
 * screen, since they mean other things too. 'show' brings the lift's stills back, or puts them away. @returns {boolean} it did something
 */
function teachDo(what) {
  const step = run && !run.demo && liftNow(run.session.view(Date.now()));
  if (!step) return false;
  if (what === 'options' && run.free) return Boolean(listAt = listAt ? 0 : Date.now()) || true;
  if (what === 'options' || what === 'fixset') return restOpen(what);
  if (what !== 'show') {
    if (what !== 'known' && !teaching()) return false;
    taughtOf(step.ex).hid = what;
    store.setPrefs({ known: { ...store.data.known, [step.ex]: Date.now() } });
    run.look = null;
  } else {
    if (!stillsOf(step.ex)) return false;
    const { [step.ex]: _, ...known } = store.data.known ?? {};
    store.setPrefs({ known });
    if (run.lessons.again(run.film)) return true; // it is playing: from the top
    run.look = run.look === step.ex ? null : step.ex;
    if (run.look) taughtOf(step.ex).asked = (taughtOf(step.ex).asked ?? 0) + 1;
    run.film = null; // from its beginning, each time it is asked for
  }
  draw();
  return true;
}

/** The workout as it stands, written down so a page that closes here loses nothing. Made-up ones aren't kept. */
const keep = () => run && !run.demo && keepOpen(phone, { ...run, pace: run.pace?.keep(), paused: run.buddy ? buddy.paused() : null, calm: Boolean(run.buddy && buddy.view()?.calm), gate: Boolean(run.buddy && buddy.view()?.gate), answer: (run.buddy && buddy.view()?.answer) || '' }, Date.now());

/** The coach's check before the first set (buddy-commands.js checked): the workout is laid out again around the answer. */
function checkFor(session) {
  let easy = false;
  const again = () => {
    vm = view();
    if (session.phase !== 'ready' || run?.session !== session) return;
    const day = run.hurt ? run.hurt.fit(vm.workout) : vm.workout; // what hurts still counts
    run.workout = easy ? goEasy(day) : day;
    run.limits.plan(run.workout);
    session.steps = stepsFor(run.workout, run.kit);
    draw();
  };
  return {
    asks: asksUsual(vm.workout, store.data.usual) || asksAgain(vm.workout, store.data.usual, store.sessions, Date.now()),
    onUsual: (weights) => { store.setUsual({ ...store.data.usual?.weights, ...weights }); again(); },
    onEasy: () => { easy = true; again(); },
    less: vm.less && !finish.two()?.full ? LESS_LINE : '',
    onFull: () => { finish.full(); again(); },
    onEffort: (closer) => {
      const was = effortOf(store.data) ?? RIR.compound;
      const to = EFFORTS[EFFORTS.findIndex(([low]) => low === was[0]) + closer];
      if (!to) return null;
      store.setPrefs({ effort: to });
      session.steps = session.steps.map((s, k) => (k > session.i && s.kind === 'work' && !s.light ? { ...s, rir: to, assume: true } : s));
      again();
      return to;
    },
  };
}

/**
 * picked: one area's lifts from the body map, in place of the day's; it is not a program day, so "next up" stays put.
 * open: a workout the page closed on, to carry on with (open-lift.js).
 */
function begin(demo, picked = null, open = null) {
  unlockAudio();
  const now = Date.now();
  if (demo) {
    const driver = new DemoDriver(now);
    run = { demo: true, driver, session: driver.session, workout: DEMO_WORKOUT, kit: DEMO_KIT };
    speaker.retry('A one-minute made-up workout. Watch and listen; nothing is saved.');
  } else if (open) {
    const session = reopen(open, now);
    clocks(session);
    run = { demo: false, session, workout: open.workout, kit: store.kit, dayId: open.dayId, watch: open.watch, pace: Pace.back(open.pace, session, now, { brief: Boolean(briefly(open, now)) }) };
    run.limits = limitsFor(session, open.workout, soreNow(phone, now));
    run.lessons = lessonsFor(session, now);
    run.buddy = buddy.start({ session, name: open.workout.name, kit: run.kit, limits: run.limits, play: (evs) => { play(evs); draw(); }, onStart: () => {}, again: { paused: open.paused ?? null, calm: open.calm, brief: briefly(open, now) }, ...hooks });
    run.limits.ears = Boolean(run.buddy);
    if (run.buddy) voice.unlock(`${open.workout.name}, where you left it.`);
    else speaker.retry(`${open.workout.name}, where you left it.`);
  } else {
    const kit = store.kit;
    const steps = (w) => stepsFor(w, kit);
    const hurt = new HurtAsk({ storage: phone, workout: picked ?? vm.workout, kit, sessions: store.sessions, misses: store.data.misses, now, onDay: (w) => run?.hurt === hurt && fitDay(w, steps(w)), onClose: (o) => run?.hurt === hurt && hurtOver(o) });
    const workout = hurt.workout; // an answer from a moment ago already counts
    const session = new Session(steps(workout));
    run = { demo: false, hurt, limits: limitsFor(session, workout, hurt.sore), session, workout, kit, dayId: picked ? null : vm.today.id, watch: watch.on() && !workout.straight && !(picked && store.data.watched) }; // reps still on their way from the day's workout are not replaced by an extra lift
    run.lessons = lessonsFor(session, now);
    run.pace = new Pace(session.steps, now);
    clocks(session);
    const go = () => run?.session === session && session.phase === 'ready' && !hurt.open && (play(session.start(Date.now())), draw());
    run.go = go;
    run.buddy = buddy.start({ session, name: workout.name, kit, play: (evs) => { play(evs); draw(); }, onStart: go, preflight: run.watch ? START_LINE : '', limits: run.limits, hurt, check: picked ? null : checkFor(session), ...hooks });
    run.limits.ears = Boolean(run.buddy);
    if (run.buddy) voice.unlock(`${workout.name}.`); // inside the tap, so Chrome lets it speak
    else {
      speaker.retry(`${workout.name}. ${hurt.open ? hurt.view().title : run.watch ? START_LINE : 'Here we go.'}`);
      if (!hurt.open) startAlone(go);
    }
  }
  prepare3d(run.session.steps.map((x) => x.ex));
  isHere(!demo);
  $('pick').hidden = true;
  $('summary').hidden = true;
  $('live').hidden = false;
  $('demo-tag').hidden = !demo;
  globalThis.scrollTo?.(0, 0); // Start was tapped from further down the page
  holdWakeLock(() => Boolean(run), () => {});
  run.timer = setInterval(loop, 250);
  draw();
}

/** What is a lot today, for this workout; two easy sets taken at the end go into the workout too, so they are saved with it. */
const limitsFor = (session, workout, sore) => new Limits({ session, workout, kit: store.kit, history: historyOf(store.sessions, Date.now()), sore, onAdd: (item) => { if (run) run.workout = { ...run.workout, items: [...run.workout.items, item] }; } });

/** The longest a lesson waits for them to put a set right. */
const FIX_MS = 30000;
/** Teaching each new lift in the rest before it, and one question after it (lesson/, ADR 0089). */
const lessonsFor = (session, at) => new Lessons({ session, sessions: store.sessions, storage: phone, kit: store.kit, at, still: standsStill(), asking: () => { const v = session.view(Date.now()); return canFix(v) && checksGuess(v.step) && v.asking.rir == null; }, fixing: () => run?.open === session.i && Date.now() - run.openAt < FIX_MS && session.view(Date.now()).asking?.rir == null, drop: (ex) => play(session.skipLift(ex, Date.now())), voice: {
  say: (line, own) => (run.buddy ? buddy.teach(line, own) : speaker.say(line, PRIORITY.choice)),
  last: (line) => (run.buddy ? buddy.teach(line, true, true) : speaker.say(line, PRIORITY.choice)),
  ask: (q) => { run.hurt = q; if (run.buddy) buddy.asks(q); else speaker.say(q.line(), PRIORITY.choice); },
  free: () => (run.buddy ? buddy.free() : Date.now() >= (run.saying ?? 0)),
} });
/** With no microphone the first set begins by itself, unless its lift has a lesson: then it waits for a tap. */
const startAlone = (go) => { if (!run.lessons.waits(run.session.step.ex, teach(run.session.step.ex).hidden)) setTimeout(go, 1800); };

/** Something hurts: the day changes before its first set (hurt.js). */
function fitDay(workout, steps) {
  run.workout = workout;
  run.session.replan(steps);
  run.limits.plan(workout);
  run.limits.sore = run.hurt.sore;
}

/** The question about what hurts is answered. off: nothing left to do today; go: they said they are ready in the same breath. */
function hurtOver({ go, off }) {
  if (off) {
    clearInterval(run.timer);
    run = null;
    releaseWakeLock();
    buddy.stop();
    $('live').hidden = true;
    $('pick').hidden = false;
    return drawPick();
  }
  if (run.buddy) return buddy.hurtDone(go);
  speaker.say(run.watch ? START_LINE : 'Here we go.', PRIORITY.step);
  startAlone(run.go);
}

/** A line out loud, by whichever voice runs this workout. */
const sayLine = (line) => { if (line) run.buddy ? buddy.say(line) : speaker.say(line, PRIORITY.choice); };

const drawAsk = askBox($('ask-box'), {
  onPick(id) {
    if (!run) return;
    buzz('tap');
    if (run.hurt?.open) {
      const line = run.hurt.tap(id);
      if (!line || !run) return void draw();
      if (run.buddy) buddy.ownWords(line);
      else speaker.say(line, PRIORITY.choice);
    } else if (id === 'unsure') buddy.unsure();
    else {
      sayLine(run.limits.take(id));
      keep();
    }
    draw();
  },
  onWipe() { run?.hurt?.wipe(); draw(); },
});

/** What the coach can do to the page, and what it asks of it. */
const hooks = {
  count: countDo, pace: paceDo, teach: teachDo, counting,
  /** What to say about how a lift is done. While it is set up its lesson is on the screen, so only how to hold it (null). */
  guide: (step, setUp) => (setUp ? null : sayFor(step)),
};

figureClock.onLost = (ms) => run?.count?.slip(ms); // the number waits where the figure waited
function loop() {
  if (!run) return;
  run.limits?.tick();
  const now = Date.now();
  if (run.lessons?.tick(!run.limits.open && !(run.buddy && buddy.view()?.asks))) draw();
  figureClock.check(now); // a stall is taken out before the count is read
  const evs = run.demo ? run.driver.tick(now) : run.session.tick(now);
  if (evs.some((ev) => ev.type === 'go' && !ev.inRest)) flashGo(now); // where the rest runs on into the count, nothing comes between the two
  play(evs);
  if (run && !run.demo) {
    if (run.session.phase === 'ready') run.pace.hold(run.session.steps, now);
    else paceTick(now);
    countTick(now);
  }
  if (run && now - (run.keptAt ?? 0) > 2000) { // what isn't an event: a rep count or a weight changed
    run.keptAt = now;
    keep();
  }
  draw();
}

/** The clock ran out by itself: GO over the whole screen, since nobody is standing at it. A tap, or two and a half seconds, and it is gone. */
const GO_MS = 2500;
let goAt = 0;
/** Anything but a phone held upright (strength-wide.css): the next lift already moves on the left while the clock runs. */
const wide = () => Boolean(globalThis.matchMedia?.('(orientation: landscape), (min-width: 600px)').matches);
function flashGo(now) {
  goAt = now;
  const { step } = run.session;
  $('go-word').textContent = !counting() ? 'Go' : step.kind === 'warmup' ? 'Warm-up' : `Set ${step.set}`; // the count says when to go
  $('go').dataset.count = String(counting());
  $('go-lift').textContent = `${liftName(step)} · ${step.reps} ${step.side ? 'each side' : 'reps'}`;
  $('go').hidden = false;
}
const goOff = () => { $('go').hidden = true; };

/** Silence means the set went to plan (ADR 0077): in a rest the question is up only for a weight that is still a guess, or when they open it. */
const askUp = (v, b) => v.phase !== 'rest' || (!b?.waiting && canFix(v) && (run.open === run.session.i || checksGuess(v.step)));
/** Is there a set just done to put right: more reps, fewer, harder than it should have been? */
const canFix = (v) => v.phase === 'rest' && Boolean(v.asking) && v.asking.ex === v.step.ex;

/** The film moves on by so many seconds: it stands still first for what would leave its last rep unfinished at the end of the rest. */
function filmOn(sec) {
  const { line } = run.film;
  const held = Math.min(line?.wait ?? 0, sec);
  if (held) line.wait -= held;
  run.film.t = run.lessons.move(run.film, sec - held);
}

/** The lift this rest walks away from: over for today, in a rest where things can move. */
const leaving = (v) => (v.phase === 'rest' && !standsStill() && !run.session.steps.slice(run.session.i + 1).some((s) => s.ex === v.step.ex) ? v.step.ex : null);

/**
 * The figure while they are not lifting: the lift that is coming (film.js), from standing the first time, or the one they asked
 * for. One film a rest, kept in run.film with how far it has played, so a question over it pauses it and nothing starts again.
 */
function filmNow(lift, before, v, now) {
  const { level, hidden } = teach(lift.ex);
  const key = `${run.look ? 'look' : v.phase + run.session.i}|${lift.ex}`;
  if (run.film?.key !== key) {
    const room = v.phase === 'rest' ? v.toGoSec : Infinity;
    const from = before ? leaving(v) : null;
    const down = v.phase === 'rest' ? run.sat ?? 0 : 0; // sitting up after a press (put-down.js): it goes on from there
    run.film = { key, t: 0, hidden, film: run.lessons.film({ ex: lift.ex, look: Boolean(run.look), before: Boolean(before), hidden, room, from, down }) ?? (run.look ? filmOf(lift.ex, { teach: 'all' }) : filmFor(lift.ex, { level: before ? level : 3, hidden, room, from, down })) };
  }
  const { film, t } = run.film;
  if (standsStill()) run.film.t = run.lessons.move(run.film, Math.max(0, now - (run.film.now ?? now)) / 1000); // no frame moves it on: the steps still light one by one
  run.film.now = now;
  if (run.lessons.need(run.film)) run.session.hold(now, run.lessons.need(run.film)); // no set begins over a lesson
  if (hidden && !run.film.hidden) Object.assign(run.film, { hidden, film: film.without(t) }); // sent away: it finishes the move it is in
  if (v.phase === 'rest' && film && !run.film.line && t >= film.sec) run.film.line = countdown(film, lift.reps, v.toGoSec);
  if (run.look && film && t >= film.sec) teachDo('show'); // played through: back to where they were
  return run.film?.film ?? null;
}

function draw() {
  if (!$('go').hidden && Date.now() - goAt >= GO_MS) goOff();
  if (!run) return;
  const v = run.session.view(Date.now());
  const question = questionOf(run, run.buddy && buddy.view().checking);
  drawHands(v, question);
  drawAsk(question);
  drawLiftCtl(v, question);
  drawStill(run.demo ? null : v);
  const key = `${v.phase}${run.session.i}`;
  if (key !== shown.key) shown = { key, at: Date.now() };
  $('live').dataset.screen = v.phase;
  $('live').dataset.felt = String(Boolean(question && run.hurt?.open && run.hurt.inRest)); // where they felt it: in the figure's place where that is beside the clock (strength-lesson.css)
  if (v.phase === 'ready' && question) {
    for (const id of ['label', 'rir', 'note', 'answered', 'progress', 'left']) $(id).textContent = '';
    drawTarget($('target'), $('plates'), null);
    drawGrip($('grip'), v.step, []);
    drawSteps($('steps'), []);
    drawCount(null, false);
    $('live').dataset.lesson = 'false';
    $('stage').hidden = true;
    drawName($('exercise'), '');
    for (const id of ['tank', 'rest', 'ask', 'rest-ctl', 'done', 'load-pick']) $(id).hidden = true;
    showDemo(null);
    return;
  }
  const now = Date.now();
  const c = v.phase === 'set' && run.count ? run.count.view(now) : null;
  const lift = run.demo ? null : liftNow(v);
  const setUp = v.phase === 'ready' && !run.demo && (run.buddy || run.lessons.waits(v.step.ex, teach(v.step.ex).hidden)); // the first lift waits for them
  const before = lift && ((v.phase === 'ready' && setUp) || (v.phase === 'rest' && v.step.ex !== lift.ex && lift.set === 1)); // a lift is coming that isn't the one just done
  if (run.look && run.look !== lift?.ex) run.look = null;
  const film = lift && (v.phase !== 'set' || run.look) ? filmNow(lift, before, v, now) : null;
  const lesson = Boolean(film && run.film.t < film.sec);
  $('live').dataset.count = c?.state ?? '';
  $('live').dataset.lesson = String(lesson);
  const over = Boolean(film?.over?.(run.film.t)); // the lift just done is still on the screen: say that it is done, then what is next
  $('live').dataset.over = String(over);
  $('live').dataset.walks = String(Boolean(film?.over)); // no fade: they walk over
  $('live').dataset.same = String(v.phase === 'rest' && v.step.ex === v.next?.ex);
  const one = lesson && run.lessons.has(lift.ex) ? run.lessons.line(run.film, { ex: lift.ex, before: Boolean(before), hidden: !run.look && teach(lift.ex).hidden }) : null; // a lesson is one line at a time, then the three steps to read
  const steps = lesson && run.lessons.has(lift.ex) ? [one?.text].filter(Boolean) : run.look ? stepsOf(lift.ex) : before ? stepsNow(lift.ex, teach(lift.ex)) : [];
  $('steps').dataset.tone = one?.tone ?? '';
  if (steps.length) taughtOf(lift.ex)[lesson ? 'lesson' : 'steps'] = true;
  drawSteps($('steps'), steps, film && lesson && !one ? stepLit(lift.ex, film.step(run.film.t)) : -1);
  const counted = v.phase === 'rest' && !run.look && !lesson && v.toGoSec > 0 && !standsStill() && run.film?.line ? repShown(film, run.film.line, lift.reps, run.film.t) : 0;
  $('shown').textContent = counted ? `${counted}/${lift.reps}` : '';
  $('shown').hidden = !counted;
  $('live').dataset.wait = String(Boolean(run.buddy && buddy.view()?.gate));
  if (v.phase !== 'rest') $('live').dataset.held = 'false';
  drawCount(c, v.phase === 'set' && !run.demo && !run.look);
  $('done').textContent = v.phase === 'ready' ? "I'm ready" : 'Set done';
  const figure = (id) => { // the figure, doing what the count says
    $('stage').hidden = !id;
    const move = id && moveFor(id);
    $('live').dataset.side = String(figureSide(c)); // the other arm is the same picture the other way round
    $('live').dataset.down = String(c?.state === 'finished' && putsDown(id)); // the way down is worth seeing, and its words
    if (id && film) {
      const was = v.step; // the lift this rest walks away from
      showDemo(`${id}|${run.film.key}`, (_, by) => { filmOn(by / 1000); const { film: f, t } = run.film; return { t, get svg() { return f.svg(t); }, solid: f.over?.(t) ? { ex: was.ex, lb: was.weight, k: 0, back: false } : t >= f.sec ? { sec: t - f.sec } : { k: f.at(t), back: f.at(t + 0.05) < f.at(t) } }; }, { lb: lift.weight });
    } else showDemo(id, move && v.phase === 'set' && run.count && !run.count.isOff ? (at) => {
      const now = run?.count?.view(at);
      const out = now?.state === 'finished' && run.counted?.v.state === 'finished' ? putDown(id, (at - run.countedAt) / 1000) : null;
      if (out) return out;
      return now ? { ...figureNow(move, now), t: (now.reps ?? 0) * run.count.rep } : { at: 0, ring: [] };
    } : null, { lb: v.step.weight, mirrored: figureSide(c) === 2 });
  };
  if (setUp) {
    // set up first, however long it takes: the first lift, its load and its picture, then "ready" or a tap
    $('left').textContent = `Done by ${clockAt(run.pace.shown)}`;
    $('progress').textContent = '';
    $('label').textContent = !run.buddy ? '' : buddy.deaf() ? 'Press I’m ready' : `Say “${buddy.word('ready')}”`;
    drawName($('exercise'), v.step.name);
    drawTarget($('target'), $('plates'), v.step, store.kit, null, benchChange(run.session.steps, run.session.i));
    drawGrip($('grip'), v.step, [holdLine(v.step.ex)]);
    drawTrack($('track'), run.session);
    for (const id of ['rir', 'answered']) $(id).textContent = '';
    $('note').textContent = run.watch ? START_NOTE : '';
    for (const id of ['tank', 'rest', 'ask', 'rest-ctl']) $(id).hidden = true;
    $('done').hidden = false;
    figure(v.step.ex);
    return;
  }
  if (v.phase === 'ready') {
    for (const id of ['label', 'rir', 'note', 'answered']) $(id).textContent = '';
    drawTarget($('target'), $('plates'), null);
    drawTrack($('track'), run.session);
    drawName($('exercise'), run.demo ? 'Starting the made-up workout…' : 'Get ready…');
    for (const id of ['tank', 'rest', 'ask', 'rest-ctl', 'done']) $(id).hidden = true;
    for (const id of ['progress', 'left']) $(id).textContent = '';
    return;
  }
  if (v.phase === 'done') return;
  const vm = liveView(v);
  if (finishAt && Date.now() - finishAt >= FINISH_MS) {
    finishAt = 0;
    $('finish').textContent = END_WORD;
  }
  if (run.demo || v.phase === 'checkin') {
    $('left').textContent = vm.left;
    $('progress').textContent = vm.progress;
    $('sets-done').textContent = '';
  } else {
    const b = run.buddy ? buddy.view() : null;
    const { doneAt, behindMin } = run.pace.view(run.session, now);
    $('left').textContent = `Done by ${clockAt(doneAt)}`;
    const pace = b?.paused || b?.calm || v.phase !== 'rest' ? '' : paceWord(behindMin);
    $('progress').textContent = (lesson || b?.waiting) && !pace.endsWith('behind') ? '' : pace;
    $('sets-done').textContent = vm.progress; // the marks beside it show it
    $('live').dataset.late = String(!(b?.paused || b?.calm) && paceWord(behindMin).endsWith('behind'));
  }
  $('live').dataset.soon = String(Boolean(vm.soon) && !(run.buddy && buddy.view()?.gate));
  $('live').dataset.long = String(Boolean(vm.long));
  const isSet = vm.screen === 'set';
  $('label').textContent = isSet && !run.demo ? countLabel(c, v.step, c?.state === 'finished' ? (now - (run.countedAt ?? now)) / 1000 : 0) : vm.label ?? '';
  drawName($('exercise'), isSet ? vm.exercise : '');
  drawTarget($('target'), $('plates'), isSet ? v.step : null, run.kit, countCell(c, v.step));
  drawGrip($('grip'), isSet ? v.step : null, isSet ? sayFor(v.step) : null);
  drawTrack($('track'), run.session);
  drawTank($('tank'), isSet ? v.step : null);
  $('rir').textContent = isSet ? vm.rir : '';
  $('note').textContent = isSet ? vm.long || vm.note : '';
  $('done').hidden = !isSet;
  const b = run.buddy ? buddy.view() : null;
  const ask = askUp(v, b) && !question && !run.lessons?.on(run.film) ? vm.ask : null;
  const ahead = vm.screen === 'rest' && (!ask || wide() || lesson || run.free); // a lift to set up is in the picture from the first second
  figure(isSet ? v.step.ex : ahead ? v.next.ex : null); // the weight is the big number beside it
  $('rest').hidden = vm.screen !== 'rest';
  $('rest-ctl').hidden = Boolean(run.demo && isSet); // a set shows only its Options (strength.css)
  if (vm.screen === 'rest') {
    const held = b ? heldWord(b) : '';
    $('clock').textContent = held || vm.clock;
    $('live').dataset.held = String(Boolean(held));
    $('clock').classList.toggle('st-soon', v.toGoSec <= 10);
    if (held) $('label').textContent = ''; // the word in the clock's place says it
    drawRest($('rest-line'), v);
    $('why-rest').textContent = ask ? '' : vm.why;
    drawNext($('next'), v.next, { from: v.step, over, bench: benchChange(run.session.steps, run.session.i + 1), kit: run.kit, say: v.step.ex === v.next.ex ? sayFor(v.next) : null });
    $('wait').textContent = b ? waitLine(b) : '';
    $('wait').hidden = !$('wait').textContent;
    const said = b?.nudge && b.gate ? '' : b?.answer ?? ''; // how to say ready is up already
    $('talk').hidden = !said;
    $('talk-said').textContent = said;
    $('talk-heard').textContent = said && b.asked ? `“${b.asked}”` : '';
    const waiting = Boolean(b?.gate && b.waiting); // two states only: resting, or waiting for them
    $('skip').textContent = waiting ? "I'm ready" : 'Skip rest';
    $('skip').classList.toggle('st-go', waiting);
  }
  $('set-was').hidden = run.demo || Boolean(ask) || Boolean(question) || Boolean(b?.waiting) || !canFix(v);
  $('ask').hidden = !ask || Boolean(question); // one question at a time
  if (ask) {
    $('question').textContent = b?.counting ? FIND_LINE : ask.question;
    $('hint').textContent = b?.counting ? '' : ask.hint;
    $('rir-row').hidden = Boolean(b?.counting); // the coach asks for reps done: no second question beside it
    $('logged').textContent = ask.logged;
    const { load } = targetParts(v.asking);
    $('log-reps').textContent = String(v.asking.reps);
    $('fix-weight').hidden = load.word === 'bodyweight'; // nothing to make lighter or heavier
    $('log-weight').textContent = load.word ?? load.n;
    $('log-weight').classList.toggle('st-long', Boolean(load.word)); // "medium band"
    $('log-unit').textContent = load.word ? '' : 'lb';
    if ($('set-check')) $('set-check').innerHTML = setCheckHtml(v, loadPicks(phone, CATALOG));
    if (!$('rir-row').childElementCount) {
      $('rir-row').replaceChildren(...ask.options.map((o, n) => {
        const b = el('button', { type: 'button', textContent: o, ariaLabel: `${o} reps left` });
        b.addEventListener('click', () => answer(n));
        return b;
      }));
    }
  }
  const loads = run.demo || v.phase !== 'rest' || v.asking || question ? [] : nextLoads(run.session, lastSet(), run.kit);
  const bv = run.buddy ? buddy.view() : null;
  const offer = run.demo || question ? null : run.pace.offer(run.session, now, { paused: Boolean(bv?.paused || bv?.calm) });
  if (offer) {
    drawOffer($('load-pick'), offer, (id) => { if (settled()) { buzz('tap'); paceDo(id); } });
    if (run.offered !== offer.id) {
      run.offered = offer.id;
      if (run.buddy) buddy.tell(offerSay(offer));
      else speaker.say(`About ${offer.behindMin} minutes behind. The ways to get it back are on the screen.`, PRIORITY.step);
    }
  } else drawLoads($('load-pick'), loads.length ? liftName(lastSet()) : '', loads, pickLoad, Boolean(loads.length) && v.next?.ex !== lastSet().ex);
  $('answered').textContent = loads.length || offer || question ? '' : vm.answered ?? '';
}

/** The last working set, as logged. */
const lastSet = () => run.session.log.findLast((r) => r.kind === 'work') ?? null;

function pickLoad(weight) {
  if (!run || run.session.phase !== 'rest') return;
  buzz('tap');
  sayLine(run.limits.pick(lastSet(), weight));
  keep();
  draw();
}

/* ---------- the lift on screen: its pictures, and out of it ---------- */

/** The lift the two buttons are about: the one resting for, else the one on. */
const liftNow = (v) => (v.phase === 'rest' ? v.next : v.step);
/** The second tap on Skip this lift has to come within this. */
const HOW = 'How to do it';
const SKIP = 'Skip this lift';
const SKIP_SURE = 'Tap again to skip';
let dropAt = 0;
let dropEx = null;
/** The rest whose options are open: what is seldom wanted, one tap away (or a word). */
let optionsAt = null;

function drawLiftCtl(v, question) {
  const show = !run.demo && !question && ['set', 'rest', 'ready'].includes(v.phase) && Boolean(liftNow(v)) && (v.phase !== 'ready' || Boolean(run.buddy)) && !(v.phase === 'rest' && v.asking && run.open === run.session.i); // one question at a time: they are back once it is answered
  $('lift-ctl').hidden = !show;
  if (dropAt && (Date.now() - dropAt >= FINISH_MS || liftNow(v)?.ex !== dropEx)) dropAt = 0;
  $('drop').textContent = dropAt ? SKIP_SURE : SKIP;
  const ex = liftNow(v)?.ex;
  $('how').textContent = $('live').dataset.lesson === 'true' && stillsOf(ex) ? 'Tell me more' : HOW;
  $('undo').textContent = run.session.dropped ? 'Undo skip' : 'Back to set';
  $('undo').hidden = v.phase !== 'rest';
  if (optionsAt !== `${v.phase}${run.session.i}`) optionsAt = null; // folded again with the next set or rest
  const open = v.phase === 'ready' || optionsAt !== null || Boolean(run.session.dropped);
  $('live').dataset.options = String(open);
  $('options').textContent = open ? 'Close' : 'Options';
  $('options').setAttribute('aria-expanded', String(open));
}

/** Any touch, mouse or key: the buttons are back for a while (hands-free.js). */
let touchedAt = null;
let listAt = 0; // when "options" was said
for (const ev of ['pointerdown', 'pointermove', 'keydown']) globalThis.addEventListener?.(ev, () => { const was = touchedAt; touchedAt = Date.now(); if (run && !(was && touchedAt - was < 1000)) draw(); }, { capture: true, passive: true });

/** Buttons, or the whole screen for the lift. */
function drawHands(v, question) {
  const now = Date.now();
  const { free, buttons } = handsFree({ phase: v.phase, hears: !run.demo && buddy.hears(), touchedAt, now });
  run.free = free;
  $('live').dataset.hands = free ? 'free' : 'on';
  $('live').dataset.buttons = String(buttons);
  if (now - listAt >= LIST_MS || !free || question || run.open === run.session.i) listAt = 0; // a question to answer goes first
  drawCanSay($('can-say'), listAt ? canSay({ phase: v.phase, counting: Boolean(run.count && !run.count.isOff && !run.count.own), canFix: canFix(v) }) : [], buddy.view()?.named ? 'coach' : '');
}

/** What a rest or a set keeps folded, by tap or by voice: its options, or the set just done to put right. @returns {boolean} */
function restOpen(what) {
  const v = run?.session.view(Date.now());
  if (!['rest', 'set'].includes(v?.phase) || (what === 'fixset' && !canFix(v))) return false;
  if (what === 'fixset') Object.assign(run, { open: run.session.i, openAt: Date.now() });
  optionsAt = what === 'options' && optionsAt === null ? `${v.phase}${run.session.i}` : null;
  draw();
  return true;
}

function wireLiftCtl() {
  const how = () => {
    const step = run && !run.demo && liftNow(run.session.view(Date.now()));
    if (step) openSheet(step.ex, { start: startText(step, run.kit), live: true, fixed: fixedLine(step, run.kit) });
  };
  $('how').addEventListener('click', () => { // first the lift's own few stills, then everything
    const step = run && !run.demo && liftNow(run.session.view(Date.now()));
    if (step && stillsOf(step.ex) && $('live').dataset.lesson !== 'true') return void teachDo('show');
    how();
  });
  $('options').addEventListener('click', () => { if (run && settled()) restOpen('options'); });
  $('set-was').addEventListener('click', () => { if (run && settled()) restOpen('fixset'); });
  $('count-again').addEventListener('click', () => settled() && countDo('again'));
  $('count-off').addEventListener('click', () => settled() && countDo('off'));
  $('drop').addEventListener('click', () => {
    if (!run || run.demo || !settled()) return;
    if (!dropAt) {
      dropAt = Date.now();
      dropEx = liftNow(run.session.view(dropAt))?.ex ?? null;
      return void draw();
    }
    dropAt = 0;
    const next = run.session.phase === 'rest' && run.session.next;
    if (run.buddy && next) buddy.skipLift(next.ex);
    else play(run.session.dropLift(Date.now()));
    if (run) draw();
  });
}

function answer(n) {
  if (!run || run.demo) return;
  buzz('tap');
  const { session } = run;
  const row = session.log[session.pending] ?? null;
  play(session.rir(n, Date.now()));
  sayLine(run?.limits.follow(row));
  draw();
}

/** The second tap on Finish has to come within this. */
const FINISH_MS = 4000;
const SURE = 'Tap again to end';
const END_WORD = 'End workout';
let finishAt = 0;

function wireLive() {
  $('go').addEventListener('click', goOff);
  const onStill = (act) => () => { if (run?.session.view(Date.now()).still) { play(act(run.session, Date.now())); draw(); } };
  wireStill({ carryOn: onStill((s, now) => s.carryOn(now)), done: onStill((s, now) => s.done(now)), finish: onStill((s, now) => s.finish(now)) });
  $('done').addEventListener('click', () => {
    if (!run || run.demo || !settled()) return;
    if (run.session.phase === 'ready') return run.go();
    play(run.session.done(Date.now()));
    draw();
  });
  $('more').addEventListener('click', () => { if (run && !run.demo && settled()) { play(run.session.addRest(30, Date.now())); draw(); } });
  $('undo').addEventListener('click', () => { if (run && !run.demo && settled()) { play(run.session.undo(Date.now())); draw(); } });
  $('skip').addEventListener('click', () => { if (run && !run.demo && settled()) { if ($('live').dataset.wait !== 'true') teachDo('skip'); if (!run.buddy || !buddy.setUp()) play(run.session.skipRest(Date.now(), Boolean(run.buddy && buddy.view()?.gate))); draw(); } });
  $('finish').addEventListener('click', () => {
    if (!run) return;
    if (!run.demo && !(Date.now() - finishAt < FINISH_MS)) { // it ends the workout for good, so it takes two taps
      finishAt = Date.now();
      return void ($('finish').textContent = SURE);
    }
    finishAt = 0;
    $('finish').textContent = END_WORD;
    play(run.session.finish(Date.now()));
  });
  for (const b of document.querySelectorAll('[data-adj]')) {
    b.addEventListener('click', () => {
      if (!run || run.demo) return;
      const row = run.session.view(Date.now()).asking;
      if (!row) return;
      const field = b.dataset.adj;
      const ex = EXERCISES[row.ex];
      if (field === 'reps') run.session.adjust({ reps: row.reps + Number(b.dataset.by) });
      else run.session.adjust({ weight: Number(b.dataset.by) > 0 ? nextWeight(ex, run.kit, row.weight) ?? row.weight : prevWeight(ex, run.kit, row.weight) });
      draw();
    });
  }
  $('less-keep').addEventListener('click', () => { finish.full(!finish.two()?.full); vm = view(); drawPick(); });
  const back = () => { finish.hide(); buddy.stop(); $('summary').hidden = true; $('pick').hidden = false; drawPick(); };
  $('again').addEventListener('click', back);
  $('sum-progress').addEventListener('click', () => { back(); progress.open(); });
}

function end() {
  if (!run) return;
  if (document.body.dataset.sheet) closeSheet();
  goOff();
  $('stage').hidden = true;
  const { session, workout, kit, demo, dayId, watch: counted } = run;
  clearInterval(run.timer);
  releaseWakeLock();
  const sum = summarize(workout, session.log, kit, { startedAt: session.startedAt ?? Date.now(), endedAt: session.endedAt ?? Date.now(), setsPlanned: session.view(0).setsTotal, awayMs: session.awayMs });
  let kept = true, saved = null, row = null;
  if (!demo && sum.setsDone > 0) {
    const before = { ...store.lifts };
    const lift = { dayId, name: sum.name, at: sum.at, coached: true, minutes: sum.minutes, setsDone: sum.setsDone, setsPlanned: sum.setsPlanned, reps: sum.reps, upCount: sum.upCount, lifts: sessionLifts(sum) };
    const next = liftUpdates(workout, nextForWorkout(workout, session.log, kit));
    const detail = { ...liftDetail(workout, Object.fromEntries(Object.entries({ ...before, ...next }).map(([ex, v]) => [ex, { ...before[ex], ...v }])), session), setsPlanned: sum.setsPlanned };
    kept = store.addSession(lift, next, detail);
    if (counted && kept) watch.ended(pendingFrom({ session, workout, sum, before, after: store.lifts }));
    row = { ...lift, ...detail };
    saved = keepLift(store, liftRows, row); // also when the value had no room: the rows have room of their own
  }
  isHere(false);
  if (!demo && kept) dropOpen(phone); // only now: it reads back, or there was nothing in it. On a full phone it stays open, to finish again
  const bye = [counted && sum.setsDone > 0 ? STOP_LINE : '', finishLine(sum)].filter(Boolean).join(' '); // the watch is still recording: that first
  const rates = !demo && kept && sum.setsDone > 0;
  if (run.buddy) buddy.finished(bye, rates ? { rate: finish.rate, full: finish.full } : null); // it stays on a little: how hard it was, and what should change next time
  else speaker.say(bye, PRIORITY.step);
  buddy.drawReport();
  run = null;
  drawStill(null);
  finishAt = 0;
  $('finish').textContent = END_WORD;
  const vm = summaryView(sum, { demo, kept });
  $('sum-title').textContent = vm.title;
  factCells($('sum-facts'), vm.facts);
  $('sum-up').textContent = vm.up;
  $('sum-lifts').replaceChildren(...vm.lifts.map((l) => el('li', {}, el('b', { textContent: l.name }), ` · ${l.sets}${l.rir ? ` (${l.rir})` : ''}`, el('div', { className: /^Up/.test(l.next) ? 'st-up' : 'st-next', textContent: l.next }))));
  $('sum-saved').textContent = vm.saved;
  $('sum-why').textContent = vm.why;
  $('rir-row').replaceChildren();
  showDemo(null);
  $('live').hidden = true;
  $('sum-more').open = demo || !rates; // nothing above it, or it says why it isn't saved
  $('summary').hidden = false;
  finish.show(rates ? { at: sum.at, endedAt: session.endedAt, name: sum.name, row, saved } : null);
  updates.look(); // nothing looked during the lift
}

/* ---------- voice health ---------- */

function voiceNote(h) {
  const n = $('voice-note');
  n.hidden = h === 'ok';
  n.textContent = h === 'unsupported' ? 'This browser has no voice: watch the screen for the rest clock.' : buddy.hears() ? 'I can hear you but not talk yet. Touch anything once.' : 'The voice stopped. Tap any button to wake it.';
}

const updates = setupUpdateNote({
  isActive: () => Boolean(run), // a lift is on, or the made-up one
  isHeld: () => ['summary', 'usual', 'body', 'tech', 'gear', 'progress-sheet'].some((id) => !$(id).hidden), // reps still to save, or a card being read
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {}); // network-first, so a deploy never mixes old and new modules
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') newDay(); });
globalThis.addEventListener?.('pageshow', newDay);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && run) holdWakeLock(() => Boolean(run), () => {}); });
globalThis.addEventListener?.('beforeunload', (e) => {
  if (!run || run.demo || run.session.phase === 'ready') return;
  keep();
  e.preventDefault(); // Chrome asks before the back button leaves a workout, as it does on a ride
});
wirePick();
wireOpen();
wireLive();
wireLiftCtl();
wireTechnique();
wireGear({ onFirst: () => { store.setPrefs({ gearSeen: true }); drawPick(); } });
const linked = dayFromQuery(globalThis.location?.search, store.data.days);
if (linked) {
  store.setPrefs({ pick: linked });
  const at = new URL(location.href);
  at.searchParams.delete('day'); // used once: a reload tomorrow, or after the lift, is not asking for that day again
  globalThis.history?.replaceState(history.state, '', at);
}
drawPick();
goOn();
watch.check();
globalThis.addEventListener?.('domestique:came', () => { if (!run && $('summary').hidden) { store.edit(() => {}); drawPick(); progress.refresh(); } }); // a lift from another device (home/follow.js)
takeIn(store, liftRows).then(progress.look); // nothing on the page waits for it but the progress screen, if the address opens it
document.documentElement.dataset.ready = 'strength';
