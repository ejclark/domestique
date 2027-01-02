/**
 * The strength page. Thin DOM over the pure modules: the program screen
 * (render.programView: the week, the day and Start beside every lift of it, lift-day.css;
 * all workouts and plan settings are screens of their own, week-ui.ts and settings-ui.ts), the live
 * loop (session.ts on the real clock, words.ts for what is said), the
 * summary (summary.ts), saved with store.ts. Voice and chimes reuse the
 * ride coach's speaker (voice.ts), buzzes reuse haptics.ts, the screen
 * stays awake with wake.ts. Lifts show as picture cards and the set screen
 * loops the lift's rep (technique-ui.ts); "Your gear" names the kit's parts (gear-ui.ts).
 * With the gym buddy on (buddy-ui.ts, ADR 0038) it does all the talking and listening; the taps always work.
 */
import { enterPicks } from '../kit/pick/pick.ts';
import { keepNumbers, numberNode } from '../kit/number/number.ts';
import { tickNode } from '../kit/switch/switch.ts';
import { createSpeaker, unlockAudio, chime, PRIORITY } from '../voice.ts';
import { buzz } from '../haptics.ts';
import { holdWakeLock, releaseWakeLock } from '../wake.ts';
import { EFFORTS, EXERCISES, RIR, fitKit, nextWeight, prevWeight } from './library.ts';
import { buildSteps, checksGuess } from './planner.ts';
import { DAYS, dayFromQuery, isIn, nameNow, withNumbers } from './program.ts';
import { DID, keepsDays, longDay, nextUp, todayWord } from './week-plan.ts';
import { liftDay, noonOf } from '../day.ts';
import { Session } from './session.ts';
import { speechFor, finishLine, targetParts, fixedLine, clockAt, paceWord, offerSay, turned, LOCK_LINE } from './words.ts';
import { RepCount, LEAD, getInSec, figureSide, paceOf, WAIT_SEC, repSec } from './count.ts';
import { countSay, sayAfter, DONE_SEC } from './out-of-sight.ts';
import { waysOut, drawEnds, goWay, WAYS } from './ends.ts';
import type { Way } from './ends.ts';
import { putDown, putsDown, handsFull, downMs, downSolid, DOWN_SAY, DOWN_MS, STUCK_SAY, outLine } from './put-down.ts';
import { Pace, ownPace, planSec } from './pace.ts';
import { benchChange } from './bench-set.ts';
import { filmFor, filmOf, countdown, repShown } from './film.ts';
import { dress, prepare as prepare3d, has as in3d, lightNow, spotNow, goesRound, turnView, dragView, zoomView, viewNow, canTurn, showBeside, turnBeside } from './in3d.ts';
import { Lessons } from './lesson/live.ts';
import { lessonNow, type Film, type Lesson } from './lesson-now.ts';
import { speechMs } from '../director.ts';
import { film3d } from './lesson3d.ts';
import { filmRounds } from './rounds-film.ts';
import { AVOID_AT, partFilm, partsOf } from './part-film.ts';
import { MORE_SEC } from './rest-flow.ts';
import { pairOver, pairReady } from './pair-over.ts';
import { underOf } from './teaching/under.ts';
import { restWire } from './rest-wire.ts';
import { mark } from '../marks.ts';
import { wirePeek } from './peek-ui.ts';
import { drawsNow, wireLook, LOOK_REPS } from './look-round.ts';
import { Asker } from './ask-lift.ts';
import { setCueOf, cueNow } from './set-cues.ts';
import { setRing } from './set-ring.ts';
import { handsFree, canSay, LIST_MS } from './hands-free.ts';
import { teachLevel, atOwnPace, weightOf, stepsNow, farStep, cueFor, stillsOf, figureNow } from './teach.ts';
import { moveFor } from './technique.ts';
import { WARM, WarmUp, setWarm, warmDue, warmOn } from './warm-up.ts';
import { drawWarm, moveFigure } from './gentle-ui.ts';
import { MOVE_WORDS, moveNow, moveUnder, movesFor, skipMove, tickMove } from './between.ts';
import { holdLine } from './hold-line.ts';
import { summarize, sessionLifts, plannedLifts } from './summary.ts';
import { heldToday, lastDone, nextForWorkout, liftUpdates } from './progression.ts';
import { comingAim, keepTheirs, loadAim, nameAgain } from './next-load.ts';
import { againstLast, lastFor, lastLine, toBeat } from './last-time.ts';
import { historyOf } from './limits.ts';
import { Limits } from './limits-live.ts';
import { HurtAsk, soreNow, fitLift } from './hurt-ask.ts';
import { askBox, questionOf, typedWeight, usualLine } from './ask-ui.ts';
import { liftName, shortName, FIND_LINE, IN_ALL_LINE, QUICK_LINE } from './buddy-words.ts';
import { SHORTS, likely } from './short-set.ts';
import { StrengthStore, staysAsWritten } from './store.ts';
import { isStarter, whosePlan } from './whose-plan.ts';
import { copyNow, hasSets, isPhone } from '../home/follow.ts';
import { asker as askHome, signedIn } from '../home/sync.ts';
import { WHERE } from '../home/where.ts';
import { wayTo } from '../home/return.ts';
import { LiveIn, LiveOut, SILENT_MS, standsAs } from './second-screen.ts';
import { keepLift, liftDetail, takeIn } from './lift-rows.ts';
import { leaveOut } from './leave-out.ts';
import { WORDS, finishLeaving, setNotCounted } from './not-counted.ts';
import { dayLabel } from '../format.ts';
import { DemoDriver, DEMO_WORKOUT, DEMO_KIT } from './demo.ts';
import { createBuddyVoice } from './buddy-voice.ts';
import { setupBuddy, pickLine, waitLine, heldWord, heldOver } from './buddy-ui.ts';
import { setupWatch, START_LINE, START_NOTE, STOP_LINE } from './watch-ui.ts';
import { pendingFrom, saveHurt, saveSet, type Pending } from './watch-save.ts';
import { dayList, programView, liveView, summaryView, SOON_SEC } from './render.ts';
import { dayLook, mountDays } from './start-ui.ts';
import { bigName, type Row } from './start-week.ts';
import { STRENGTH_SOURCES, STRENGTH_CUES } from './sources.ts';
import { asksUsual, asksAgain, setupUsual } from './usual-ui.ts';
import { drawWeek, wireSheet } from './week-ui.ts';
import { wireSettings } from './settings-ui.ts';
import { dayPlan, effortOf, goEasy, numbersOf } from './build-up.ts';
import { backupOf, swapAgain, swapDay, swapItem, swapSteps } from './swap.ts';
import { askSure, drawMarks, drawStill, drawWhere, dropWords, endWords, keptWord, sureAbout, sureOff, sureSpoken, way, wireStill } from './still-ui.ts';
import { drawSummary } from './summary-ui.ts';
import { tileWeight } from './tile-weight.ts';
import { liftCard, openSheet, sheetOf, sheetOff, showDemo, wireTechnique, figureClock, standsStill } from './technique-ui.ts';
import { wireGear } from './gear-ui.ts';
import { effectOf } from './gear-change.ts';
import { wireWays } from './rest-ways.ts';
import { wireBody } from './body-ui.ts';
import { wireFinish } from './finish/page.ts';
import { openEnd, closeEnd } from './finish/scene-end.ts';
import { unspoken } from './finish/sets.ts';
import { goodbye, resultLine } from './finish/line.ts';
import { nextWorkout } from './finish/view.ts';
import { framed, standsTall, upright } from './frame.ts';
import { wireProgress } from './progress-ui.ts';
import { keepOpen, loadOpen, dropOpen, reopen, openLines, goingLines, briefly, backLine, wasHere, isHere } from './open-lift.ts';
import { backTo, tried } from './step-back.ts';
import { wirePosition } from './position-ui.ts';
import { fill, carriedOn, frontLine, mountFront, moveName } from './front.ts';
import { go, here, leave, look, onPlace, placeFor, placeOf, stateHere } from './places.ts';
import { oneTab } from './one-tab.ts';
import { closesAt, goOn as goOnSteps, leadsToday, restOf, rootOf, stillOpen, wholeRows } from './visits.ts';
import { closeWords, drawLeft, leftWords, menuOf, openWord, restWords, wholeDay } from './visits-ui.ts';
import { keepDone, loadDone, dropDone } from './done-again.ts';
import { restFoot, drawFoot, drawLate, drawClock, drawKept, didText, setupLines, drawName, drawGrip, drawTarget, drawTrack, drawTank, drawRest, drawNext, drawLoads, drawCount, toGo, drawSteps, drawWorks, drawCanSay, stripWord, moreThanLast, aboutToCount, drawOffer, drawLabel, countCell, countWords, captionFor, gettingIn, isWaiting, drawUnder } from './live-ui.ts';
import { setCheckHtml } from './set-check.ts'; // the logged set against its range, as the parts gauge (docs/parts.md)
import { savedPicks } from '../part-picks.ts';
import { setupUpdateNote } from '../update-note.ts';
import { phone, records } from '../saved.ts';
import { K } from '../saved-keys.ts';
import { box } from '../kit/open/open.ts';
import { actionNode } from '../kit/press/button.ts';
import { say as tell } from '../kit/say/said.ts';
import { workerHere } from '../worker-here.ts';

/** Questions about how a lift is done, from the app's own notes: about the lift that is coming, or the one just done. */
const asker = new Asker();
const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids.filter((k) => k != null));
  return n;
};
const store = new StrengthStore(phone);
const liftRows = records('lift');
let tookIn: Promise<unknown> = Promise.resolve(); // every saved lift has its row (at the end of this file)
const speaker = createSpeaker({ onHealth: (h) => voiceNote(h) });

let run = null; // { session, workout, kit, demo, driver, timer, dayId, limits, hurt }
let vm = null;
const voice = createBuddyVoice({ onHealth: (h) => voiceNote(h) });
const buddy = setupBuddy({ storage: phone, voice, wanted: () => store.data.buddy });

const watch = setupWatch({ storage: phone, store, hosts: [$('watch-sum'), $('watch-pick')], onSaved: (r) => {
  drawPick();
  if (!r?.lift) return;
  keepLift(store, liftRows, r.lift);
  const d = loadDone();
  if (d?.ending?.at !== r.lift.at) return;
  Object.assign(d.ending, { log: r.log, after: r.after }); // the page that shows this workout goes on from the watch's numbers, or the next set put right on it would bring the old ones back
  watchTook(r);
} });
/** The workout on the finish page has other numbers now (showDone). */
let watchTook: (r: ReturnType<typeof saveSet>) => void = () => {};


const canOpen = () => !run;
onPlace(showPlace); // before the screens under it, which show and hide themselves
const body = wireBody({ store, canOpen, onStart: (workout) => begin(false, workout) });

const progress = wireProgress({ store, rows: liftRows, storage: phone, canOpen, notCounted: async (id, on) => {
  const done = await setNotCounted({ storage: phone, rows: liftRows, store, log: buddy.log }, id, on);
  drawPick();
  readGoes();
  watch.draw();
  buddy.drawReport();
  return done;
} });

const usual = setupUsual({ store, canOpen, onChange: () => drawPick() });
dress(store.data.top);
const settings = wireSettings({ store, onChange: () => drawPick(), warm: () => warmOn(phone) });
wireSheet({ id: 'settings-panel', hash: '#settings', from: ['settings-row'], canOpen, onChange: () => { settings.opened(); drawPick(); } });
const weekSheet = wireSheet({ id: 'week-panel', hash: '#week', from: ['week-row'], canOpen, onChange: () => drawPick() });

const finish = wireFinish({ storage: phone, rows: liftRows, store, hosts: { climb: $('sum-climb'), menu: $('sum-menu'), open: $('sum-open'), hard: $('hard'), next: $('sum-next'), not: $('sum-not'), notSaid: $('sum-not-said') }, log: buddy.log, onNot: (on) => {
  $('summary').dataset.not = String(on);
  $('sum-more').hidden = on; // next time's weights, lift by lift
  const d = loadDone();
  if (d && Boolean(d.not) !== on) keepDone(Object.assign(d, { not: on }));
  readGoes();
  watch.draw();
  buddy.drawReport();
} });
/** The day the screen is about, when it isn't today, and the workout taken into today by hand: this page's alone, never saved and never another device's, and gone with a reload, with Undo, with a workout and with time. */
const HERE: {at: number|null, id: string|null, pulled: string|null, did: number} = { at: null, id: null, pulled: null, did: 0 };
let looked = HERE;
/** The workout whose lifts were just taken back here (carry.ts): the line can turn it round again. */
let tookBack: number|null = null;
const viewWith = (more) => programView({ ...store.data, kit: store.kit, own: store.data.kit, away: store.away(), lifts: store.lifts, sessions: store.sessions, now: Date.now(), tookBack, ...more });
const view = () => viewWith({ pick: looked.id ?? looked.pulled, pulled: looked.pulled });
/** One of the seven days, pressed. */
const showDay = (at) => { const row = vm.rows.find((d) => d.at === at); if (!row) return; looked = row.today ? { ...looked, at: null, id: null } : { ...looked, at, id: row.id }; if (placeOf(here()).name === 'lift') go('', { replace: true }); drawPick(); };
/** A workout taken into today, or today as the plan has it. */
/** How often it was done today. */
const didToday = (id) => store.sessions.filter((s) => s.dayId === id && liftDay(s.at) === liftDay(Date.now())).length;
const pullIn = (id) => { looked = id ? { ...HERE, pulled: id, did: didToday(id) } : HERE; drawPick(); globalThis.scrollTo?.(0, 0); };
/** A workout by its name: on its own day if the week shows one, else for today. */
const lookAt = (id) => { const all = viewWith({}).rows, row = stillLeft()?.dayId === id ? null : all.find((d) => d.id === id && d.state === 'plan') ?? all.find((d) => d.id === id && !d.today); if (!row) return pullIn(id); looked = HERE; drawPick(); showDay(row.at); };
/** What is looked at or taken in may be gone meanwhile: done on another device, not in the week any more with other days a week, or begun and not finished: then Start goes on with it, never with the whole of it once more. So the screen is about today, or title and Start would name two workouts. */
const stands = () => (!looked.at || vm.rows.some((d) => d.at === looked.at && d.id === looked.id)) && (!looked.pulled || (didToday(looked.pulled) === looked.did && stillLeft()?.dayId !== looked.pulled && isIn(looked.pulled, store.data.days)));
/** The day on the screen. */
const dayOn = () => vm.rows.find((d) => d.at === looked.at) ?? vm.rows.find((d) => d.today);

/** How much of this lift is still taught (teach.ts). */
const teach = (ex) => teachLevel(ex, store.sessions, Date.now(), { weight: run && !run.demo ? weightOf(run.session.steps, ex) : null, hid: store.data.known?.[ex] });
/** One short reminder as a set begins: off, so a set is just the lift (Eric was asked, Dec 25). It would be the lift's one guideline for this set. */
const REMIND = false;
/** What the screen and the coach still say about how a lift is done; null for a lift with nothing written. */
const sayFor = (step): string[]|null => {
  const say = cueFor(step, teach(step.ex));
  return say === null ? null : REMIND && say ? [say] : [];
};

/* ---------- a workout in two or three goes (visits.ts) ---------- */

/** The first screen waits this long at most for the sets of the last workouts, ms (our own number). */
const WAIT_MS = 1500;
/** And for their own plan from their account; then it says that it is still on its way. */
const PLAN_MS = 4000;
let drawDone: (...a: any[]) => any = () => {}; // the finish page's own (showDone)
let goes = []; // the saved workouts with their sets, newest known; what is left is worked out from them
/** They said later: it is a row until the page is opened again, or picked up after a while. It starts nothing, and what is left stays as it was. */
let later = false;
/** What is left of another day's workout was asked for, by its row: it may stand first then. */
let leftAsked = false;
/** The workouts with their sets, read again. Where a browser keeps no rows, the last three wait in the page's value. */
const readGoes = (): Promise<void> => tookIn.then(() => liftRows?.all()).catch(() => []).then((rows) => {
  const waiting = (store.data.forRows ?? []).map((r) => ({ ...store.data.sessions.find((s) => s.at === r.at), ...r }));
  goes = [...(rows ?? []), ...waiting.filter((w) => !rows?.some((r) => r.at === w.at))];
  if (!run && !$('pick').hidden) drawPick();
  if (!run && !$('summary').hidden) drawDone();
});
/** Today's workouts so far, the oldest first. */
const goneToday = (now = Date.now()) => goes.filter((r) => !r.discarded && liftDay(r.at) === liftDay(now)).toSorted((a, b) => a.at - b.at);
/** The last workout while it is open, now: also when all that is left of it moved to the next one. */
function openNow(now = Date.now(), rows = goes) {
  const s = { ...store.data, kit: store.kit, own: store.data.kit, away: store.away(), lifts: store.lifts, sessions: store.sessions, planAt: store.data.planAt ?? store.data.startAt, now };
  const up = keepsDays(s.days) ? nextUp(s) : null;
  return stillOpen(rows, { now, letGo: store.data.letGo, next: up && { ...up, items: dayPlan(up.id, { ...s, now: up.at > now ? noonOf(up.at) : now }).items } });
}
/** What is still to do of it, or null. */
function stillLeft(now?, rows?) {
  const open = openNow(now, rows);
  return open?.left.length ? open : null;
}
/** Minutes for what is left, at their own pace. */
const leftMinutes = (open) => Math.max(1, Math.round(planSec(stepsFor(restOf(open), store.kit), ownPace(store.sessions)) / 60));
function drawLeftOver() {
  const now = Date.now(), open = loadOpen(phone) || run ? null : stillLeft(now), up = Boolean(open && !later && (leftAsked || leads(open)));
  drawLeft(open, up, open && leftWords(open, { now, minutes: leftMinutes(open) }), store.kit);
  if (up) $('pick').dataset.open = 'true';
  return open;
}
const leads = (open) => Boolean(open) && !looked.at && !looked.pulled && leadsToday(open, vm.seven[0].id, Date.now());
/** Does Start go on with what is left? Once they said later, unless they picked another workout. */
const startsLeft = (open) => Boolean(open && later && leads(open));
/** The big button and what it starts, in words: a workout stopped half way was one line above a Start that meant another. */
function drawStart(open: Loose|null) {
  const [word, name] = open ? leftWords(open, { now: Date.now(), minutes: 0 }).start : ['Start', ` ${vm.today.name}`];
  $('start').replaceChildren(word, el('span', { textContent: name }));
  $('start').classList.toggle('st-goes-on', Boolean(open));
}
const startDay = () => (store.data.buddy && buddy.ears ? begin(false) : usual.first(vm.workout, () => { vm = view(); begin(false); }));
const startIt = () => { const open = stillLeft(); if (startsLeft(open)) begin(false, restOf(open), null, open); else startDay(); };
function wireLeft() {
  $('left-go').addEventListener('click', () => { const open = stillLeft(); if (open) begin(false, restOf(open), null, open); else drawPick(); });
  $('left-later').addEventListener('click', () => { later = true; leftAsked = false; drawPick(); globalThis.scrollTo?.(0, 0); });
  $('left-end').addEventListener('click', () => { const open = stillLeft(); if (open) askSure(closeWords(), { onGo: () => { store.setPrefs({ letGo: open.at }); drawPick(); } }); else drawPick(); });
}

/* ---------- program ---------- */

/** The day the start screen was drawn for: a page left open overnight looks again when it is picked up. */
let drawnOn = 0;
const newDay = () => {
  if ((later || looked !== HERE || leftAsked) && !run && awaySince && Date.now() - awaySince > READY_MS) { later = leftAsked = false; looked = HERE; drawPick(); } // picked up again after a while is opened again
  awaySince = 0;
  if (!run && !($('pick').hidden && $('progress-sheet').hidden) && drawnOn !== liftDay(Date.now())) { looked = HERE; drawPick(); progress.refresh(); }
};
let awaySince = 0;

/** A workout as its sets, the lifts they know at their own pace. */
const stepsFor = (workout, kit) => atOwnPace(buildSteps(workout, { superset: store.data.superset, kit }), store.sessions, Date.now());

/** What is left of the last workout stood on the page, and its day is over: it goes by itself. */
setInterval(() => { if (!run && vm && !$('pick').hidden && $('pick').dataset.left === 'true' && !stillLeft()) drawPick(); }, 20000)?.unref?.();

/** The start screen with what is saved now: a lift from another device may have come while a workout or its finish was on the screen. */
function drawAgain() {
  store.edit(() => {}, { again: false });
  drawPick();
  readGoes();
  progress.refresh();
}

/** The day on the screen: its name, what it can do, and the lifts. Title, week and Start are one answer (dayOn), so they can't name two workouts. @param open what is left of the last one */
function drawToday(open: Loose|null) {
  const on = startsLeft(open) ? restOf(open) : null, takes = later && open && !looked.pulled && leadsToday(open, vm.seven[0].id, Date.now()) ? restOf(open) : null;
  if (takes && takes.id !== vm.seven[0].id) { const { seven, rows } = viewWith({ left: takes.id }); vm = { ...vm, seven, rows }; } // it takes today, and the plan's moves on
  if (!stands()) { looked = HERE; return drawPick(); }
  const row = dayOn(), cell = row, look = dayLook(row, { pulled: Boolean(looked.pulled), left: Boolean(on) }), minutes = on ? leftMinutes(open) : vm.today.minutes;
  const name = on?.name ?? row.name, when = row.today ? todayWord(Date.now()) : longDay(cell.at), lifts = ['start', 'other'].includes(look.kind);
  $('today-title').textContent = [when, name, row.state === 'done' && !on ? 'done' : lifts && `about ${minutes} min${on ? ' left' : ''}`].filter(Boolean).join(' · ');
  $('pick').dataset.left = String(Boolean(open));
  $('start').hidden = look.kind !== 'start';
  drawStart(on ? open : null);
  days.draw({ rows: vm.rows, row, look, minutes, pulled: Boolean(looked.pulled), extras: vm.extras });
  $('week-sub').textContent = on ? `${vm.weekSub.split(' · ')[0]} · ${on.name} today, then ${vm.workout.name}` : vm.weekSub;
  drawFront({ on, open, row, minutes, name: bigName(name)[0], whose: when.split(',')[0], lifts });
}

function drawPick() {
  drawnOn = liftDay(Date.now());
  vm = view();
  drawOpen();
  drawToday(drawLeftOver());
  $('dropped').textContent = vm.today.dropped;
  $('today-gear').textContent = `For ${vm.today.name}: ${vm.today.gear.replace(/^Get/, 'get')}`;
  settings.draw(vm);
  drawNote();
  asker.prepare(vm.workout.items.map((it) => it.ex));
  prepare3d(vm.workout.items.map((it) => it.ex)); // the 3D lifter, when he is switched on: ready before the workout, or not at all
  drawWeek(vm.weekScreen, (id) => { lookAt(id); weekSheet.close({ up: true }); });
  $('show').textContent = vm.show;
  labeled($('guess'), vm.guess);
  $('guess').hidden = !vm.guess;
  labeled($('effort'), vm.effort);
  labeled($('load'), vm.load);
  $('guide').open = !store.sessions.length;
  $('build-up').textContent = vm.buildUp;
  $('mark').textContent = vm.markDone;
  $('rules').replaceChildren(...[...vm.rules, vm.ceiling].map((r) => el('li', { textContent: r })));
  $('weekly').textContent = vm.weekly;
  const last = store.sessions[0];
  $('last').textContent = last ? `Last: ${nameNow(last)}, ${dayLabel(liftDay(last.at))}${last.coached === false ? ' (marked done)' : `, ${last.setsDone} sets in ${last.minutes} min${last.spent ? ` (${last.spent.planned} planned)` : ''}`}.` : '';
  body.draw();
  drawBuddyRow();
  drawEdit();
}

/** The day's lifts, or what is left of a workout begun: the pictures are the page, and Start goes on with these. */
let shownLifts = [];
/** What is left of a workout begun, as it was last drawn. */
let drawnLeft: Parameters<typeof restOf>[0]|null = null;
const days = mountDays({ day: showDay, pull: pullIn });
/** Where the quiet line leads. */
const LINE = {
  left: () => { looked = HERE; leftAsked = true; later = false; drawPick(); globalThis.scrollTo?.(0, 0); },
  easy: () => pullIn(vm.easy.id),
  note: () => noteBox.open(),
  carry: () => { const { at, on } = vm.carry; tookBack = on ? at : null; store.edit((d) => staysAsWritten(d, at, on)); drawPick(); },
  mic: () => { go('#settings'); $('listen').scrollIntoView?.({ block: 'center' }); },
  usual: () => go('#usual'),
  in: () => globalThis.location?.assign(wayTo(location.href)),
};
const front = mountFront({ lifts: () => shownLifts, line: (to) => LINE[to]() });
const setsIn = (w) => w.items.reduce((n, it) => n + it.sets, 0);
/** What the one quiet line has to say: about today. What is left of a workout that isn't the one on the screen has its name: another one begun in its place would end it (visits.ts), so it is named before. */
const lineNow = (open, row) => (open && !looked.pulled && row.id !== open.dayId ? { say: `${bigName(restOf(open).name)[0]}: ${setsIn(restOf(open))} sets left`, to: 'left' as const } : looked.pulled ? null : !row.today ? carriedOn(vm, row) : frontLine({ ...vm, carry: carriedOn(vm, row) }, { whose: whoseNow(), setsLeft: open ? setsIn(restOf(open)) : 0, mic: pickLine({ on: store.data.buddy, key: buddy.key(), ears: buddy.ears }), ears: buddy.ears, out: store.data.buddy && Boolean(buddy.words.shut()) }));
/** @param o on: what is left, when Start goes on with it; lifts: the day has any to show */
function drawFront({ on, open, row, minutes, name, whose, lifts }: {on: ReturnType<typeof restOf>|null, open: Parameters<typeof restOf>[0]|null, row: Row, minutes: number, name: string, whose: string, lifts: boolean}) {
  const groups = !lifts ? [] : on ? dayList(on, { kit: store.kit, superset: store.data.superset && !on.straight, steps: stepsFor(on, store.kit) }) : vm.today.groups;
  drawnLeft = open;
  shownLifts = groups.flatMap((g) => g.lifts);
  $('plan').dataset.pairs = String(groups.some((g) => g.lifts.length > 1)); $('plan').dataset.n = String(groups.length);
  fill($('plan'), groups.map((g) => ({ off: el('span', { className: 'st-off', textContent: `${g.label} · ${g.rest}` }), // what is done together stands in one frame; a screen reader hears it with each
    lifts: g.lifts.map((l) => liftCard(l, store.kit, { day: shownLifts, aim: on ? null : aimOf(l.id), grows: moveName(l.id), onTap: front.tap })) })));
  front.draw({ name, whose, minutes, line: lineNow(open, row) });
}

/** How the last round with their account ended (home/follow.ts), null before the first on this page. */
let roundDid = null;
/** The first screen isn't shown while it could still turn into another one: his plan is on its way, or it isn't known yet what is left of the last workout. Each on its own. */
const holds = new Set();
const waitFor = (why) => (on) => { if (on) holds.add(why); else holds.delete(why); $('pick').dataset.wait = String(holds.size > 0); };
const waits = { plan: waitFor('plan'), left: waitFor('left') };
const whoseNow = () => whosePlan({ starter: isStarter(store.data), copies: hasSets(), me: phone.getItem(K.homeOff) ? null : signedIn(phone), did: roundDid, guesses: Boolean(vm?.today.hint) && !vm.note && !loadOpen(phone) });

/** The one question a week can carry: the plan changed (and the way back), a day was missed (what got in the way?), or the answer to that. The quiet line says that there is one, and opens it. */
const noteBox = box($('week-note') as unknown as HTMLDialogElement, { beside: true, back: () => $('start') });
function drawNote() {
  const { note } = vm;
  if (!note) return noteBox.close('programmatic');
  $('note-title').textContent = note.title || note.sub;
  $('note-sub').textContent = note.title ? note.sub : '';
  $('note-options').replaceChildren(...note.options.map(([id, label]) => {
    return actionNode(label, { does: id === 'back' ? 'undo' : 'save', type: 'button' }, () => {
      if (id === DID[0]) markDone(note.id, note.at + 12 * 3600000);
      else if (note.kind === 'miss') store.addMiss(note.day, id);
      else if (id === 'back') store.setPrefs({ days: store.data.was });
      else store.keepPlan();
      drawPick();
    });
  }));
}

/** A workout the page closed on, alone on the start screen: carry on, end it, or delete it (ADR 0052). */
function drawOpen() {
  const going = Boolean(run); // left for the first screen, and still on
  $('pick').dataset.going = String(going);
  if (going) return drawGoing();
  const open = loadOpen(phone);
  $('open-lift').hidden = !open;
  $('pick').dataset.open = String(Boolean(open));
  if (!open) return;
  const l = openLines(open, Date.now());
  $('open-title').textContent = l.title;
  $('open-sub').textContent = l.sub;
  drawMarks($('open-marks'), open.session);
  drawWhere($('open-pic'), $('open-where'), l.on, store.kit);
  const more = Boolean(l.on) && Date.now() < closesAt(open.partOf ?? open.savedAt); // with every set in, or its day over, the way on is to end it. Its day is the one they last lifted on: begun at ten to six and paused at six, it was over by breakfast (Jan 1)
  way($('open-go'), more ? ['Carry on', store.data.buddy && buddy.ears ? 'The microphone listens again' : ''] : null);
  way($('open-done'), l.sets ? ['End workout', keptWord(l.sets)] : null);
  $('open-done').className = more ? '' : 'st-primary';
  way($('open-not'), l.sets && liftRows ? [WORDS.tap, ''] : null);
  way($('open-drop'), ['Delete it', l.sets ? `Your ${l.sets === 1 ? 'set is' : `${l.sets} sets are`} lost` : '']);
}

/** The workout under way, seen from the first screen: how far it is, the rest as it runs out, and the way back in. */
let goingAt = '';
function drawGoing() {
  const v = run.session.view(Date.now());
  const l = goingLines(run, v);
  $('open-sub').textContent = l.sub;
  const at = `${v.phase}${run.session.i}|${run.session.log.length}`;
  if (goingAt === at && !$('open-lift').hidden && $('open-title').textContent === l.title) return; // the clock is all that moved
  goingAt = at;
  $('open-lift').hidden = false;
  $('pick').dataset.open = 'true';
  $('open-title').textContent = l.title;
  drawMarks($('open-marks'), run.session);
  drawWhere($('open-pic'), $('open-where'), l.on, run.kit);
  way($('open-go'), ['Back to the workout', '']);
  way($('open-done'), ['End workout', keptWord(l.sets)]);
  $('open-done').className = '';
  way($('open-not'), null);
  way($('open-drop'), null);
}

function wireOpen() {
  $('open-go').addEventListener('click', () => {
    if (run) return go('#workout');
    const open = loadOpen(phone);
    if (open) begin(false, null, open);
  });
  const endOpen = (not = false) => {
    const open = loadOpen(phone);
    if (!open) return;
    unlockAudio();
    tab.take(); // still on in another tab: it is saved once, here
    const session = reopen(open, open.savedAt);
    session.finish(open.savedAt); // it ended when they left it, not now
    run = { demo: false, session, workout: open.workout, kit: store.kit, dayId: open.dayId, watch: open.watch, swapped: open.swapped ?? {}, partOf: open.partOf ?? null };
    $('pick').hidden = true;
    end({ not });
    liveOut?.ended(open.session.startedAt);
  };
  $('open-done').addEventListener('click', () => (run ? $('finish').click() : endOpen())); // still on: it asks first, as in the workout
  $('open-not').addEventListener('click', () => { if (!run) endOpen(true); });
  $('open-drop').addEventListener('click', () => {
    const open = loadOpen(phone);
    askSure(dropWords(open ? openLines(open, Date.now()).sets : 0), { loses: true, onGo: () => {
      tab.take();
      dropOpen(phone);
      liveOut?.ended(open?.session.startedAt);
      if (open?.session.startedAt && liftRows) leaveOut(phone, liftRows, open.session.startedAt).catch(() => {}); // finished on a full phone, it has a row by now: deleted is deleted
      drawPick();
    } }); // there is no undo
  });
}

/** Does the address, as the page opens, name a workout, or a lift's pictures over one? */
const inWorkout = () => { const { name } = placeOf(here()); return name === 'workout' || (name === 'how' && Boolean(loadOpen(phone))); };
/** Getting ready, a refresh starts over from the same screen, if it was no longer ago than this. */
const READY_MS = 30 * 60000;
/**
 * The page loaded again in the middle of a lift: on with it, the microphone listening, where Chrome already allows that. If not, or with
 * the lift on in another tab, Carry on waits on the first screen. With no coach to listen, only an address that says #workout goes on.
 */
async function goOn() {
  const now = Date.now();
  const { name } = placeOf(here());
  const inIt = inWorkout();
  const open = loadOpen(phone);
  const { readyAt } = stateHere() ?? {}; // the day's own workout, before its first set
  const again = open ? wasHere(open, now) : name === 'workout' && now - readyAt < READY_MS && (globalThis.performance?.getEntriesByType?.('navigation') as PerformanceNavigationTiming[]|undefined)?.[0]?.type === 'reload';
  const hears = store.data.buddy && buddy.ears;
  if (again && (hears || inIt) && !run) {
    const mic = hears ? await Promise.resolve(globalThis.navigator?.permissions?.query({ name: 'microphone' })).catch(() => null) : null;
    const may = hears ? mic?.state === 'granted' || (inIt && mic?.state === 'denied') : true; // denied: it was taps all along
    if (may && !(await tab.elsewhere()) && !run && !$('pick').hidden && placeOf(here()).name === name) return begin(false, null, loadOpen(phone));
  }
  if (inIt && !run && placeOf(here()).name === name) go('', { replace: true });
}

/* ---------- places (places.ts): what the address shows ---------- */

/** One page counts a lift: where another tab carries it on, this one lets go, with every set written down. */
const tab = oneTab({ on: () => Boolean(run && !run.demo && !run.follows), letGo: () => { stopRun(); go('', { replace: true }); drawPick(); } });

/** A workout off the page with nothing said or saved: the made-up one, one with no set begun, one another tab has taken. */
function stopRun() {
  if (!run) return;
  clearInterval(run.timer);
  speaker.hush();
  run = null;
  looked = HERE;
  releaseWakeLock();
  isHere(false);
  buddy.stop();
  drawStill(null);
  pairOver($('pair-over'), null);
  goOff();
  showDemo(null);
  $('live').hidden = true;
}

const runIs = () => (!run ? null : run.demo ? 'demo' : run.session.phase === 'ready' ? 'ready' : 'on');

/** The place in the address, shown. The week, the settings and the others like them show themselves (week-ui.ts wireSheet). */
function showPlace() {
  const at = placeOf(here());
  if (run?.follows) stopFollow(true); // they went somewhere on this screen
  const name = placeFor(at.name, { run: runIs(), done: Boolean(loadDone()) });
  if (name !== at.name || (name === 'start' && here())) return go(name === 'start' ? '' : `#${name}`, { replace: true }); // looks again
  sureOff(); // it was asked on the screen they left
  if (name !== 'how') {
    if (run && !['workout', 'demo'].includes(name) && runIs() !== 'on') { stopRun(); drawPick(); }
    if (name !== 'done' && !$('summary').hidden) sumOff();
  }
  if (name === 'how') return showHow(at.lift);
  if (name === 'workout') return toLive();
  if (name === 'demo') return run ? toLive() : begin(true);
  if (name === 'done') return $('summary').hidden ? showDone(loadDone()) : undefined;
  if (['start', 'lift'].includes(name)) toStart();
}

/** The first screen. A workout goes on behind it: a rest runs out, a set stands still. */
function toStart() {
  if (!$('live').hidden && run) isHere(false); // left on purpose: a refresh here doesn't jump back in
  $('live').hidden = true;
  const first = !vm || $('pick').hidden;
  $('pick').hidden = false;
  if (run) drawStill(null);
  drawOpen();
  if (vm && first) drawToday(drawLeftOver()); // it isn't kept while another screen covers it: the day may be another one by now
}

/** The workout, as it stands now. */
function toLive() {
  $('pick').hidden = true;
  if (!$('live').hidden) return;
  $('live').hidden = false;
  isHere(!run.demo);
  shown.at = Date.now(); // the tap that came back isn't a tap on what stands here
  draw();
}

/** A lift's pictures, from its address: a link, a refresh, or Forward. */
function showHow(ex) {
  if (sheetOf() === ex) return;
  if (!$('summary').hidden) sumOff();
  if (run && !run.demo && !$('live').hidden) { // in a workout the walk-through shows it, on the workout's own screen (ADR 0107)
    go('#workout', { replace: true });
    return void teachDo('show');
  }
  if (run) stopRun();
  openSheet(ex);
}

/** The gym buddy under Start: on or off, and what is missing. */
function drawBuddyRow() {
  const l = pickLine({ on: store.data.buddy, key: buddy.key(), ears: buddy.ears });
  $('buddy-title').textContent = l.title;
  $('buddy-sub').textContent = l.sub;
  $('buddy-row').dataset.tone = l.tone;
  $('buddy-row').disabled = !buddy.ears;
  $('front-why').hidden = l.tone !== 'warn' && buddy.ears; $('front-why').textContent = l.sub;
  $('listen').checked = store.data.buddy;
  $('sends').checked = buddy.words.on();
  $('sends').disabled = buddy.words.stopped();
  $('watch').checked = watch.on();
  front.say(lineNow(drawnLeft, dayOn()));
}

/** "How heavy: ..." with its label bold, so the line scans. */
function labeled(node, text) {
  const i = text.indexOf(': ');
  node.replaceChildren(...(i > 0 ? [el('b', { textContent: text.slice(0, i + 1) }), text.slice(i + 1)] : [text]));
}

/** @param ex a lift of the day on the screen */
const aimOf = (ex: string) => aims.of(vm.workout.items.find((it) => it.ex === ex), { kit: store.kit, history: () => historyOf(store.sessions, Date.now()) });
/** The weight on a lift's own tile (tile-weight.ts). Drawn anew after each step, so the button under the finger or the keys is found again. */
const aims = tileWeight({ save: (ex, _lb, kept) => { store.setLifts({ [ex]: kept }); drawAims(); }, draw: () => drawAims() });
function drawAims() {
  const at = document.activeElement?.dataset?.aim;
  drawPick();
  if (at) [...document.querySelectorAll(`[data-aim="${at}"]`)].find((n) => n.offsetParent)?.focus({ preventScroll: true });
}

function drawEdit() {
  const w = vm.workout;
  const rows = w.items.map((it) => {
    const ex = EXERCISES[it.ex];
    const num = (field: string, label: string, attrs: {min: number, max: number, step?: number}) => {
      const line = numberNode([label], { inputmode: 'decimal', value: it[field], ...attrs }), input = line.control;
      input.addEventListener('change', () => {
        const v = Number(input.value);
        if (!Number.isFinite(v)) return;
        const keepIt = (n) => { store.setLifts({ [it.ex]: { [field]: n, ...(field === 'weight' ? { guess: false, own: true } : {}) } }); drawPick(); };
        if (field === 'weight') typedWeight(row, { ex: it.ex, lb: v, was: it, history: historyOf(store.sessions, Date.now()), kit: store.kit, keep: keepIt });
        else keepIt(v);
      });
      return line;
    };
    const row = el('div', { className: 'st-edit-row' });
    row.append(...[el('div', { className: 'st-ename' }, el('span', { textContent: ex.name })),
      num('reps', 'Target reps', { min: 1, max: 100 }),
      ex.load === 'body' ? null : num('weight', ...((ex.load === 'band' ? ['Band (1 light, 2 heavy, 3 both)', { min: 1, max: 3 }] : ['Weight (lb)', { min: 0, max: 600, step: 0.5 }]) as [string, {min: number, max: number}]))].filter(Boolean));
    return row;
  });
  const reset = actionNode('Back to the starting guesses for this day', { does: 'delete', type: 'button', class: 'st-ghost' }, () => { store.resetLifts(w.items.map((it) => it.ex)); drawPick(); });
  $('edit-body').replaceChildren(el('p', { className: 'st-sub', textContent: 'A lift keeps its numbers on every day it appears. The coach moves them on after each session.' }), ...rows, el('div', { className: 'st-edit-row' }, reset));
}

/** Done without the coach: the day on screen, or one from the week at its own time. */
function markDone(dayId = vm.today.id, at = Date.now()) {
  const w = dayId === vm.today.id ? vm.workout : viewWith({ pick: dayId }).workout;
  const lift = { dayId, name: w.name, at, coached: false, setsDone: 0, minutes: 0, lifts: plannedLifts(w) };
  const detail = liftDetail(w, store.lifts);
  store.addSession(lift, {}, detail);
  looked = HERE;
  keepLift(store, liftRows, { ...lift, ...detail });
  goes = [{ ...lift, ...detail }, ...goes];
  drawPick();
}

function wirePick() {
  $('note-close').addEventListener('click', () => noteBox.close('button'));
  $('ease').addEventListener('change', (e) => { store.setPrefs({ ease: e.target.checked }); drawPick(); });
  $('superset').addEventListener('change', (e) => { store.setPrefs({ superset: e.target.checked }); drawPick(); });
  $('short').addEventListener('change', (e) => { store.setPrefs({ short: e.target.checked }); drawPick(); });
  enterPicks(document);
  keepNumbers();
  $('listen').addEventListener('change', (e) => { store.setPrefs({ buddy: e.target.checked }); drawBuddyRow(); });
  $('sends').addEventListener('change', (e) => { buddy.words.set(e.target.checked); drawBuddyRow(); });
  $('count').addEventListener('change', (e) => { store.setPrefs({ count: e.target.checked }); });
  $('watch').addEventListener('change', (e) => { store.setPrefs({ watch: e.target.checked }); });
  $('warm').addEventListener('change', (e) => setWarm(phone, e.target.checked));
  $('buddy-row').addEventListener('click', () => { store.setPrefs({ buddy: !store.data.buddy }); drawBuddyRow(); });
  $('start').addEventListener('click', startIt);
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
    if (run?.down && ['rest-start', 'ask-last'].includes(ev.type)) out.say = `${DOWN_SAY} ${out.say}`;
    if (out.say && !run?.buddy) speaker.say(out.say, PRIORITY[out.p] ?? PRIORITY.info);
    if (out.say && run) run.saying = Date.now() + speechMs(out.say);
  }
  if (run?.buddy) buddy.events(events);
  run?.lessons?.events(events);
  keep();
  if (events.some((ev) => ev.type === 'finished')) end();
}

/* ---------- the count (count.ts) and the pace (pace.ts) ---------- */

const getIn = (step) => (!counting() ? 0 : run.session.phase === 'set' && run.session.leadIn != null && step.ex === run.session.step?.ex ? run.session.leadIn : getInSec(step.ex));
/** What a step back puts back beside the sets: a lift they swapped (step-back.ts). */
const pageOf = (session) => ({
  keep: () => (run?.session === session ? { swapped: run.swapped, workout: run.workout } : null),
  put: (was) => { if (was && run?.session === session && was.workout !== run.workout) { Object.assign(run, was); run.limits.plan(run.workout); } },
});
/** What the workout's own clock asks the count, in a fresh workout and in one the page closed on. */
const clocks = (session) => Object.assign(session, { page: pageOf(session), getIn, countOf: () => run?.count?.sofar(Date.now()) ?? null, reached: (less) => run?.count?.reached(Date.now(), less) ?? null });
const counting = () => Boolean(run && !run.demo && store.data.count !== false);

/** A set begins: its count too, with time to get in. The last press or word decides nothing here: every set starts the same way. */
function countFor(events) {
  for (const ev of events) {
    if (['rest-back', 'ready-back'].includes(ev.type)) run.count = null;
    if (['go', 'set-start', 'back'].includes(ev.type)) run.count = counting() ? new RepCount(ev.step, { now: Date.now(), lead: getIn(ev.step), slow: run.slow ?? 1 }) : null;
    if (ev.type === 'rest-start') run.sat = run.count && run.counted?.c === run.count && run.counted.v.state === 'finished' ? putDown(ev.step.ex, (Date.now() - run.countedAt) / 1000)?.down ?? 0 : 0; // how far they had sat up
    if (['rest-start', 'ask-last'].includes(ev.type)) { // stopped before the count was through: nothing has said yet how the weights over them come down
      const seen = run.count && run.counted?.c === run.count ? run.counted.v : null;
      run.down = handsFull(ev.step.ex, seen) && !run.demo ? { ex: ev.step.ex, at: Date.now() } : null;
      if (run.down) run.sat = putDown(ev.step.ex, downMs(ev.step.ex) / 1000)?.down ?? 0; // the rest goes on from sitting
    } else if (['go', 'set-start', 'back', 'undone', 'rest-back', 'ready-back'].includes(ev.type)) run.down = null;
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
  if (run.look || $('live').hidden) { // reading how it is done, or on the first screen: nobody is lifting, so the set stands still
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
  if (run.buddy && buddy.holdsCount(now)) c.wait(now);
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

/** Start the count (over), turn it off, move it, slow it: by tap or by voice. */
function countDo(what, n = 0): boolean|string|Way[] {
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
  else if (what === 'ways') return waysNow(now);
  else if (WAYS.includes(what) && !goWay(what, run, buddy, now)) return false;
  else if (what === 'go') { if (!run.count.go(now)) return true; }
  else if (['wait', 'more'].includes(what)) { // more time where there is some to give, else slower reps
    const { state, side } = run.count.view(now);
    if (['off', 'own', 'finished'].includes(state)) return false;
    if (state === 'follow') return countDo('pace', 1.2), 'slower';
    if (what === 'wait' && side === 1 && !run.count.from) return 'back'; // nothing is lifted yet: back to the rest, and it waits there (buddy.ts stand)
    run.count.later(WAIT_SEC);
    draw();
    return 'held';
  }
  else if (what === 'at') return run.count.at(n, now) && (draw(), true);
  else if (what === 'pace') {
    run.count.pace(n, now);
    run.slow = run.count.slow;
  }
  setBy();
  draw();
  return true;
}

/** The ways out of the set that stand on the screen now (ends.ts). */
function waysNow(now = Date.now()) {
  if (!run || run.demo || run.look || run.session.phase !== 'set' || optionsAt !== null || run.limits?.open) return []; // a question has the same place, and goes first
  const { step } = run.session, { rep, getIn: first } = paceOf(step);
  return waysOut(run.count?.view(now) ?? null, step, now - (run.session.setAt ?? now) > (first + step.reps * (step.side ? 2 : 1) * rep) * 1000);
}

/** The one line of words in a set: the ways out of it once its reps are done, and what goes with them. @returns those ways */
function drawWords(c, lifting: boolean, caption: string): Way[] {
  const ways = lifting ? waysNow() : [];
  drawEnds($('ends'), ways, Boolean(run.follows) || buddy.hears(), takeWay);
  $('live').dataset.ends = ways.join(' '); // the button at the foot goes while it stands up here (strength-set.css)
  $('set-say').textContent = stripWord(c) ? '' : caption; // the seconds have that line, and what is said stands beside them
  return ways;
}

/** One of them, by tap. "Done" is the button at the foot, in the place where it is read. */
function takeWay(way: Way) {
  if (!run || run.demo || run.follows || !settled()) return;
  if (way === 'done') $('done').click();
  else countDo(way);
}

/** "Wait" by tap: the same as said (buddy.ts stand). With no coach it stands paused, and "Carry on" goes on. */
function waitDo() {
  if (!run || run.demo) return;
  if (run.buddy && run.session.phase === 'rest' && buddy.view()?.waiting) buddy.more(); // it stands already: the same button gives an amount
  else if (!run.buddy || !buddy.stand()) play(run.session.pause(Date.now()));
  keep();
  draw();
}

/** The finish time, looked at again. A time nobody was there (session.ts, gone) moves it on whole: it is not being slow. */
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

/** What was taught of a lift today, kept with the workout: how much, what was sent away and how, what was asked for (teach.ts FADE is judged by it). */
const taughtOf = (ex) => ((run.session.taught ??= {})[ex] ??= { level: teach(ex).level });
const teaching = () => !$('steps').hidden;

/**
 * Teaching by a word or a tap. 'known' and 'gotit' and 'skip' send it away until tomorrow: the last two only when some is on the
 * screen, since they mean other things too. 'show' brings the lift's lesson back, or puts it away; 'step1' to 'step3', 'avoid' and 'that' go to a line of its list (partGo). @returns it did something
 */
function teachDo(what): boolean {
  const step = run && !run.demo && liftNow(run.session.view(Date.now()));
  if (!step) return false;
  if (what === 'words') return Boolean(listAt = listAt ? 0 : Date.now()) || true;
  if (what === 'options' && run.free) return Boolean(listAt = listAt ? 0 : Date.now()) || true;
  if (['options', 'fixset', 'fixed'].includes(what)) return restOpen(what);
  if (['show', 'that'].includes(what) && run.session.phase === 'set' && !run.look && !$('live').hidden && in3d(step.ex) && canTurn()) { // in a set it comes beside him, and the set goes on (peek-ui.ts)
    taughtOf(step.ex).asked = (taughtOf(step.ex).asked ?? 0) + 1;
    return peek.open(step.ex, `set${run.session.i}`);
  }
  if (PART_OF[what] !== undefined) return partGo(PART_OF[what]);
  if (what === 'view:back' && !peek.up() && !viewNow() && showing()) return putAway();
  if (what.startsWith('view:')) return lookFrom(what.slice(5));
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
    if (!run.lessons.has(step.ex) || in3d(step.ex)) if (partGo(0)) return true; // in a rest: the walk-through from its first step
    run.look = run.look === step.ex ? null : step.ex;
    if (run.look) taughtOf(step.ex).asked = (taughtOf(step.ex).asked ?? 0) + 1;
    run.film = null; // from its beginning, each time it is asked for
  }
  draw();
  return true;
}

/** The workout as it stands, written down so a page that closes here loses nothing. Made-up ones aren't kept. */
const keep = () => run && !run.demo && !run.follows && keepOpen(phone, { ...run, pace: run.pace?.keep(), gate: Boolean(run.buddy && buddy.view()?.gate), still: run.buddy ? buddy.view()?.still ?? null : null, answer: (run.buddy && buddy.view()?.answer) || '' }, Date.now());

/** The coach's check before the first set (buddy-commands.ts checked): the workout is laid out again around the answer. */
function checkFor(session) {
  let easy = false;
  const again = () => {
    vm = view();
    if (session.phase !== 'ready' || run?.session !== session) return;
    const day = run.hurt ? run.hurt.fit(vm.workout) : vm.workout; // what hurts still counts
    const back = swapAgain(day, run.swapped, swapWith(run.kit)); // and so does a lift they swapped
    run.swapped = back.swapped;
    run.workout = easy ? goEasy(back.workout) : back.workout;
    run.limits.plan(run.workout);
    const was = session.steps;
    session.steps = stepsFor(run.workout, run.kit);
    keepTheirs(session, was, run.kit);
    draw();
  };
  return {
    again,
    asks: asksUsual(vm.workout, store.data.usual) || asksAgain(vm.workout, store.data.usual, store.sessions, Date.now()),
    onUsual: (weights, named = {}) => { nameAgain(session, Object.keys(named)); const said = { ...run?.picks, ...weights }; store.setUsual({ ...store.data.usual?.weights, ...said }, Date.now(), said); again(); },
    picking: () => Object.keys(run?.picks ?? {}).length > 0,
    onEasy: () => { easy = true; again(); },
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
 * open: a workout the page closed on, to carry on with (open-lift.ts).
 * rest: what is left of the last one (visits.ts), whose lifts `picked` then has: another go at that day.
 */
function begin(demo, picked = null, open = null, rest = null) {
  if (run?.follows) stopFollow(true);
  if (!demo) aims.forget();
  if (run || (!demo && !open && loadOpen(phone))) { // never a second one: the one under way, or left open in another tab, is shown instead
    if (!run) drawPick();
    return go(run ? '#workout' : '', { replace: true });
  }
  unlockAudio();
  if (!demo) tab.take();
  dropDone();
  later = leftAsked = false;
  const now = Date.now();
  if (demo) {
    const driver = new DemoDriver(now);
    run = { demo: true, driver, session: driver.session, workout: DEMO_WORKOUT, kit: DEMO_KIT };
    speaker.retry('A one-minute made-up workout. Watch and listen; nothing is saved.');
  } else if (open) {
    const session = reopen(open, now);
    clocks(session);
    run = { demo: false, session, workout: open.workout, kit: store.kit, dayId: open.dayId, watch: open.watch, swapped: open.swapped ?? {}, partOf: open.partOf ?? null, backAt: now, pace: Pace.back(open.pace, session, now, { brief: Boolean(briefly(open, now)) }) };
    run.limits = limitsFor(session, open.workout, soreNow(phone, now));
    run.lessons = lessonsFor(session, now);
    run.buddy = buddy.start({ session, name: open.workout.name, kit: run.kit, limits: run.limits, play: (evs) => { play(evs); draw(); }, onStart: () => {}, again: { brief: briefly(open, now) }, ...hooks });
    run.limits.ears = Boolean(run.buddy);
    run.back = backLine(open, now);
    if (run.buddy) voice.unlock(run.back);
    else speaker.retry(run.back);
  } else {
    const kit = store.kit;
    const steps = (w) => goOnSteps(stepsFor(w, kit), w.items);
    let hurt: HurtAsk|null = null; // it fits the day while it is being made, when something hurt a moment ago: a const isn't there yet then, and Start did nothing
    hurt = new HurtAsk({ storage: phone, workout: picked ?? vm.workout, kit, sessions: store.sessions, misses: store.data.misses, now, onDay: (w) => run?.hurt === hurt && fitDay(w, steps(w)), onClose: (o) => run?.hurt === hurt && hurtOver(o) });
    const workout = hurt.workout; // an answer from a moment ago already counts
    const session = new Session(steps(workout));
    session.sore = hurt.sore.length > 0 || goneToday().some((r) => r.items?.length && r.items.every((it) => it.stays)); // told in an earlier go of today (progression.ts heldToday)
    run = { demo: false, hurt, limits: limitsFor(session, workout, hurt.sore), session, workout, kit, dayId: rest ? rest.dayId : picked ? null : vm.today.id, partOf: rest?.at ?? null, watch: watch.on() && !workout.straight && !(picked && store.data.watched) }; // reps still on their way from the day's workout are not replaced by an extra lift
    run.lessons = lessonsFor(session, now);
    run.pace = new Pace(session.steps, now, ownPace(store.sessions));
    clocks(session);
    run.warms = !picked && !workout.straight && warmDue(phone, now);
    if (!hurt.open) warmUp();
    const go = () => run?.session === session && session.phase === 'ready' && !run.hurt?.open && (tried(session, () => play(session.start(Date.now()))), draw());
    run.go = go;
    const check = picked ? null : checkFor(session);
    run.layAgain = check?.again;
    run.buddy = buddy.start({ session, name: workout.name, kit, play: (evs) => { play(evs); draw(); }, onStart: go, preflight: run.watch ? START_LINE : '', limits: run.limits, hurt: run.hurt, check, ...hooks });
    run.limits.ears = Boolean(run.buddy);
    if (run.buddy) voice.unlock(`${workout.name}.`); // inside the tap, so Chrome lets it speak
    else {
      speaker.retry(`${workout.name}. ${hurt.open ? hurt.view().title : run.hurt.open ? run.hurt.line() : run.watch ? START_LINE : 'Here we go.'}`);
      if (!run.hurt.open) startAlone(go);
    }
  }
  asker.prepare(run.session.steps.map((x) => x.ex));
  pairReady(run.session.steps.map((x) => x.ex));
  prepare3d([...run.session.steps.map((x) => x.ex), ...(run.warms || run.hurt?.shows ? Object.keys(WARM) : []), ...movesFor(run.session)]);
  isHere(!demo);
  readPast(run);
  $('pick').hidden = true;
  $('summary').hidden = true;
  closeEnd();
  $('live').hidden = false;
  $('demo-tag').hidden = !demo;
  if (open && run.session.phase === 'set') countFor([{ type: 'back', step: run.session.step }]); // its count starts over, with time to get in
  const from = placeOf(here()).name;
  go(demo ? '#demo' : '#workout', { replace: !['start', 'lift'].includes(from), fresh: true, state: { readyAt: !demo && !open && !picked ? now : null } });
  globalThis.scrollTo?.(0, 0); // Start was tapped from further down the page
  holdWakeLock(() => Boolean(run), () => {});
  run.timer = setInterval(loop, 250);
  draw();
}

/** The saved workouts, with every set, for what there is to beat (last-time.ts). Nothing waits for them: until they are read, and where a browser keeps none, nothing is said. */
function readPast(mine) {
  mine.past = [];
  if (!mine.demo) tookIn.then(() => liftRows?.all()).then((rows) => { mine.past = wholeRows(rows ?? []).filter((r) => !mine.partOf || r.at !== mine.partOf && r.partOf !== mine.partOf); }, () => {});
}
/** The same set, last time, or null. */
const lastOf = (step) => (run?.past?.length ? lastFor(run.past, step, { dayId: run.dayId, easy: Boolean(run.workout.easy), by: counting() && !step.own ? 'count' : 'own' }) : null);

/** What is a lot today, for this workout; two easy sets taken at the end go into the workout too, so they are saved with it. */
const limitsFor = (session, workout, sore) => new Limits({ session, workout, kit: store.kit, history: historyOf(store.sessions, Date.now()), sore, onAdd: (item) => { if (run) run.workout = { ...run.workout, items: [...run.workout.items, item] }; } });

/** The longest a lesson waits for them to put a set right. */
const FIX_MS = 30000;
/** Teaching each new lift in the rest before it, and one question after it (lesson/, ADR 0089). */
const lessonsFor = (session, at) => new Lessons({ session, sessions: store.sessions, storage: phone, kit: store.kit, at, still: standsStill(), solid: in3d, asking: () => { const v = session.view(Date.now()); return canFix(v) && checksGuess(v.step) && v.asking.rir == null; }, fixing: () => run?.open === session.i && Date.now() - run.openAt < FIX_MS && session.view(Date.now()).asking?.rir == null, drop: (ex) => play(session.skipLift(ex, Date.now())), voice: {
  say: (line, own) => (run.follows ? null : run.buddy ? buddy.teach(line, own) : speaker.say(line, PRIORITY.choice)),
  last: (line) => (run.follows ? null : run.buddy ? buddy.teach(line, true, true) : speaker.say(line, PRIORITY.choice)),
  ask: (q) => { if (run.follows) return; run.hurt = q; if (run.buddy) buddy.asks(q); else speaker.say(q.line(), PRIORITY.choice); },
  free: () => (run.buddy ? buddy.free() : Date.now() >= (run.saying ?? 0)),
} });
/** With no microphone the first set begins by itself, unless its lift has a lesson: then it waits for a tap. */
const startAlone = (go) => { if (!run.lessons.waits(run.session.step.ex, teach(run.session.step.ex).hidden)) setTimeout(go, 1800); };

/** Something hurts: the day changes before its first set (hurt.ts). */
function fitDay(workout, steps) {
  run.workout = workout;
  run.session.replan(steps);
  run.limits.plan(workout);
  run.limits.sore = run.hurt.sore;
  run.session.sore ||= run.hurt.sore.length > 0;
}

/** The question about what hurts is answered. off: nothing left to do today; go: they said they are ready in the same breath. */
function hurtOver({ go, off }: {go: boolean, off?: boolean}) {
  if (off) {
    stopRun();
    $('pick').hidden = false;
    drawAgain();
    return leave();
  }
  if (warmUp()) return run.buddy ? buddy.asks(run.hurt) : speaker.say(run.hurt.line(), PRIORITY.choice);
  onToLift(go);
}
/** The two minutes before the first lift, when they are due (warm-up.ts): in the place of the question before it, and gone when it is over. @returns it is up */
function warmUp(): boolean {
  const was = run.hurt, warm = run.warms ? new WarmUp({ kit: run.kit, sore: was.sore, storage: phone, onOver: ({ did }) => { if (run?.hurt !== warm) return; run.hurt = was; run.session.warmUp = did; onToLift(false); } }) : null;
  run.warms = false; // once
  if (warm?.open) run.hurt = warm;
  return Boolean(warm?.open);
}
function onToLift(go) {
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
    if (id.startsWith('usual')) {
      const [, ex, lb] = id.split(':'); // a weight for one lift, or the button that says they are all in
      const { [ex]: _, ...others } = run.picks ?? {};
      if (ex) { run.picks = lb ? { ...others, [ex]: Number(lb) } : others; nameAgain(run.session, [ex]); }
      else if (buddy.usual(usualLine(run.picks ?? {}))) run.picks = {};
    } else if (run.hurt?.open) {
      const line = run.hurt.tap(id);
      if (!line || !run) return void draw();
      if (run.buddy) buddy.ownWords(line);
      else speaker.say(line, PRIORITY.choice);
    } else if (id === 'coach:other') run.open = run.session.i; // the count itself, up or down
    else if (id.startsWith('coach:')) { if (buddy.tapped(id.slice(6))) keep(); }
    else if (id === 'unsure') buddy.unsure();
    else {
      sayLine(run.limits.take(id));
      keep();
    }
    draw();
  },
  onWipe() { run?.hurt?.wipe(); draw(); },
});

/* ---------- the workout open on the phone, on this screen (second-screen.ts, ADR 0128) ---------- */

let liveAs = null; // whose sign-in the two below ask with
let liveOut = null;
let liveIn = null;
let onPhone = null; // how it stands there, as last heard
let leftIt = null; // the one they put away here, to see the plan

/** Both sides, once somebody is signed in. A phone never follows; any screen with a workout of its own says how it stands. */
function openLive() {
  const me = phone.getItem(K.homeOff) || !hasSets() ? null : signedIn(phone);
  if ((me?.token ?? null) === liveAs) return;
  liveAs = me?.token ?? null;
  [liveOut, liveIn, onPhone] = [null, null, null]; // signed out, or somebody else now: nothing of the one before stays up
  if (run?.follows) stopFollow();
  drawFollow();
  if (!me) return;
  const ask = askHome(WHERE.home, me.token);
  liveOut = new LiveOut({ ask, onBegun: (at) => { try { phone.setItem(K.liftOwn, String(at)); } catch { /* a full device: it may follow itself for a moment, that is all */ } } });
  if (!isPhone()) liveIn = new LiveIn({ ask, onNews: heardLive, own: () => Number(phone.getItem(K.liftOwn)) });
}
/** How this workout stands, to whoever follows it; nothing here waits for it. */
function passOn() {
  if (run?.hurt?.open && !run.hurt.shows) return; // while they say what hurts, the screen stays as it was
  try {
    const b = run?.buddy ? buddy.view() : null;
    liveOut?.tick(run && !run.demo && !run.follows ? run : null, Date.now(), Boolean(b?.gate), b ? heldWord(b) : '');
  } catch (err) {
    console.warn('second screen', err); // never a reason for the workout to stop
  }
}
setInterval(() => {
  openLive();
  passOn();
  liveIn?.tick(document.visibilityState !== 'hidden' && (!run || run.follows));
}, 1000)?.unref?.();
for (const ev of ['pointerdown', 'pointermove', 'keydown']) globalThis.addEventListener?.(ev, () => liveIn?.touched(), { passive: true });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') liveIn?.touched(); });

/** @param snap null: it is over, or its phone is gone */
function heardLive(snap: Loose|null) {
  const over = !snap && onPhone;
  onPhone = snap;
  if (run?.follows) { if (snap) followAs(snap); else stopFollow(); }
  else if (snap && !run && leftIt !== liveIn.on && !$('pick').hidden && $('pick').dataset.wait !== 'true' && placeOf(here()).name === 'start') startFollow(snap);
  drawFollow();
  if (over) for (const s of [4, 20, 60]) setTimeout(() => { if (!run) copyNow().catch(() => {}); }, s * 1000); // what was lifted, and the weights it leaves: the phone copies them a moment after it ends
}

/** Drawn on the workout's own screens, with nothing to press: no word, no sound and nothing kept comes from here. */
function startFollow(snap) {
  const now = Date.now(), { session, count } = standsAs(snap);
  run = { demo: false, follows: true, session, workout: snap.workout, kit: store.kit, dayId: snap.dayId, partOf: null, watch: false, swapped: {}, count, gate: snap.gate, waits: snap.waits, buddy: null, pace: new Pace(session.steps, now), past: [] };
  paceOfPhone(snap);
  run.hurt = WarmUp.of(snap.warm);
  run.limits = limitsFor(session, snap.workout, {});
  run.lessons = lessonsFor(session, now);
  prepare3d([...session.steps.map((x) => x.ex), ...(run.hurt ? Object.keys(WARM) : []), ...movesFor(session)]);
  readPast(run);
  $('pick').hidden = true;
  $('live').hidden = false;
  $('live').inert = true;
  $('live').dataset.follows = 'true';
  $('demo-tag').hidden = true;
  holdWakeLock(() => Boolean(run), () => {});
  run.timer = setInterval(loop, 250);
  draw();
}
function followAs(snap) {
  const { count } = standsAs(snap, run.session);
  run.count = count && run.count?.start === count.start ? Object.assign(run.count, count) : count;
  Object.assign(run, { workout: snap.workout, gate: snap.gate, waits: snap.waits, hurt: WarmUp.of(snap.warm) });
  paceOfPhone(snap);
}
/** "Done by" as the phone has it; one from before it said so: from what is still to come here. */
function paceOfPhone(snap) {
  if (snap.pace) Object.assign(run.pace, snap.pace);
  else run.pace.tick(run.session, Date.now());
}
function followTick(now) {
  figureClock.check(now);
  const c = run.session.phase === 'set' ? run.count : null, v = c?.view(now);
  if (v?.state === 'finished' && !(run.counted?.c === c && run.counted.v.state === 'finished')) run.countedAt = now;
  if (v) run.counted = { c, v };
  drawFollow();
  draw();
}
/** Back to this screen's own plan. @param put they put it away; else it is over */
function stopFollow(put: boolean = false) {
  leftIt = put ? liveIn?.on : null;
  $('live').inert = false;
  delete $('live').dataset.follows;
  stopRun();
  $('pick').hidden = false;
  drawAgain();
  drawFollow();
}
/** What is followed and the way out of it; on the first screen the way back in. */
function drawFollow() {
  const show = Boolean(onPhone) && (Boolean(run?.follows) || (!run && !$('pick').hidden));
  $('follow').hidden = !show;
  if (!show) return;
  const silent = liveIn?.heardAt && Date.now() - liveIn.heardAt > SILENT_MS;
  const say = run?.follows ? (silent ? `Last heard from your phone at ${clockAt(liveIn.heardAt)}` : 'Following your phone') : 'Your phone has a workout open';
  tell($('follow-say'), say);
  $('follow-go').textContent = run?.follows ? 'Show the plan' : 'Follow it here';
}
$('follow-go').addEventListener('click', () => { if (run?.follows) stopFollow(true); else if (onPhone && !run) { leftIt = null; startFollow(onPhone); drawFollow(); } });

/** What a backup's first weight is worked out from. */
const swapWith = (kit) => ({ kit, ...numbersOf({ ...store.data, sessions: store.sessions }) });

/** The lift about to be set up, done as its backup today, or as itself again (swap.ts). @returns or why not */
function swapDo(): {from: string, next: Loose}|string {
  const { session, workout, kit } = run;
  const step = session.phase === 'rest' ? session.next : session.phase === 'ready' ? session.step : null;
  if (!step) return 'Say swap in the rest.';
  const { ex } = step;
  const was = run.swapped?.[ex];
  const to = was?.ex ?? backupOf(ex, kit, workout.items.map((it) => it.ex));
  if (!to) return "There's no other lift for this one today.";
  const mine = workout.items.find((it) => it.ex === ex);
  const item = fitLift(phone, was ?? swapItem(mine, to, swapWith(kit)), kit, Date.now()); // what hurts counts for this one too
  if (!item) return "The other one isn't good for what hurts today.";
  const now = Date.now();
  const steps = swapSteps(session.steps, session.phase === 'rest' ? session.i + 1 : session.i, ex, item, kit);
  session.swapLift(steps, now);
  const { [ex]: _, ...others } = run.swapped ?? {};
  run.swapped = { ...others, [to]: mine };
  run.workout = swapDay(workout, ex, item, session.log.filter((r) => r.ex === ex && r.kind === 'work').length);
  run.limits.plan(run.workout);
  keep();
  draw();
  return { from: step.name, next: session.phase === 'rest' ? session.next : session.step };
}

/** What a change of gear would do to the lifts still ahead (gear-change.ts): this workout's, or the plan's. */
function gearEffect(kit, today) {
  const s = { ...store.data, lifts: store.lifts, sessions: store.sessions, now: Date.now(), away: null };
  return today ? effectOf(s, store.kit, kit, { day: run?.dayId ?? vm.today.id }) : effectOf(s, store.data.kit, store.lasting(kit));
}

/** Their gear changed by voice, or put back (kit: null). A workout that hasn't begun is laid out again around it; in one under way, the lifts still ahead are. */
function gearDo(kit, today) {
  if (kit) store.setGear(kit, { today }); else if (!store.undoGear()) return false;
  if (!run || run.demo || run.follows) return void drawPick(), true;
  Object.assign(run.kit, store.kit); // the coach and the limits hold the same one
  if (run.session.phase === 'ready' && !run.session.log.length && run.layAgain) return run.layAgain(), true;
  if (kit) run.beforeGear = run.workout; else goBackAround();
  goAround();
  return true;
}
/** From which step on a change of gear counts, and the lifts still wholly ahead there: the one being done stays as it is. */
function aheadNow() {
  const { session } = run, ready = session.phase === 'ready', at = ready ? session.i : session.i + 1;
  return { at, ahead: new Set<string>(session.steps.slice(at).filter((s) => ready || s.ex !== session.step?.ex).map((s) => s.ex)) };
}
/** Another lift for one still ahead, or the same with another weight and its reps. */
function relay(at: number, ex: string, item: Loose) {
  const { session } = run, did = session.log.filter((r) => r.ex === ex && r.kind === 'work').length;
  session.swapLift(swapSteps(session.steps, at, ex, item, run.kit), Date.now());
  run.workout = item.ex !== ex ? swapDay(run.workout, ex, item, did) : { ...run.workout, items: run.workout.items.map((it) => (it.ex === ex ? { ...it, ...item, sets: it.sets } : it)) };
}
const otherLoad = (a: Loose, b: Loose) => a.weight !== b.weight || a.reps !== b.reps;
/** The lifts still ahead that the gear can no longer do, or not at that weight: their stand-ins, or the weight that is there (library.ts fitKit). */
function goAround() {
  const { at, ahead } = aheadNow(), items = run.workout.items;
  const fits = fitKit(run.workout, run.kit, (it) => withNumbers(it, {}, swapWith(run.kit))).items;
  for (const ex of ahead) {
    const was = items.find((it) => it.ex === ex), to = fits.find((it) => it.swappedFrom === ex && it.ex !== ex) ?? fits.find((it) => it.ex === ex && it.made);
    if (to && (to.ex !== ex || otherLoad(to, was))) relay(at, ex, to.ex === ex && store.away() ? { ...to, asIs: true, open: false } : to); // another weight for one day is no news about their number
  }
  run.limits.plan(run.workout);
  keep();
  draw();
}
/** A change of gear taken back: what it moved and is still ahead is the lift it was, at the weight it had. */
function goBackAround() {
  const { at, ahead } = aheadNow();
  for (const was of run.beforeGear?.items ?? []) {
    const now = run.workout.items.find((it) => it.ex === was.ex || it.swappedFrom === was.ex);
    if (now && ahead.has(now.ex) && (now.ex !== was.ex || otherLoad(now, was))) relay(at, now.ex, { asIs: false, open: undefined, made: undefined, ...was });
  }
  run.beforeGear = null;
}

/** The rest of a pull-up's sets as slow lowerings (session.ts lowerFrom). */
function lowersDo() {
  const { session } = run, step = session.phase === 'rest' ? session.next : session.step;
  if (step) session.lowerFrom(step.ex, { now: true });
  keep();
  draw();
}

/** What can lie over a workout, by the name it has on the page. Not the question about what hurts: that stays on the device. */
const SHEETS = ['usual', 'tech', 'position', 'gear', 'settings-panel', 'progress-sheet', 'week-panel', 'pick', 'summary'];
/** What the coach can do to the page, and what it asks of it. */
const hooks = {
  technique: { asks: (text) => asker.asks(text), answer: (text) => { const s = run?.session; return s ? asker.answer(text, [s.phase === 'rest' ? s.next?.ex : s.step?.ex, s.step?.ex].filter(Boolean))?.say ?? null : null; } },
  turned: () => peek.up() || Boolean(viewNow()) || showing(),
  count: countDo, pace: paceDo, teach: teachDo, swap: swapDo, gear: { kit: () => store.kit, effect: gearEffect, do: gearDo }, counting,
  /** "Back" with nothing to undo: out to today's page, and the workout goes on. */
  leave: () => { leave(); return true; },
  /** What to say about how a lift is done. While it is set up its lesson is on the screen, so only how to hold it (null). */
  guide: (step, setUp) => (setUp ? null : sayFor(step)), fresh: (ex) => teach(ex).level < 3,
  lastTime: lastOf,
  /** What stood on the screen when something was said, for the report. */
  screen: () => (run?.film?.shown ? 'how-to' : optionsAt !== null ? 'options' : listAt ? 'list' : SHEETS.find((id) => $(id)?.hidden === false) ?? null),
  handsUp: () => Boolean(run?.down),
};

figureClock.onLost = (ms) => run?.count?.slip(ms); // the number waits where the figure waited
function loop() {
  if (!run) return;
  if (run.follows) return followTick(Date.now());
  run.limits?.tick();
  const now = Date.now();
  // an offer can wait, where it hurt can't
  const next = run.hurt?.shows && run.hurt.tick(now); // the warm-up's next move
  if (next) run.buddy ? buddy.ownWords(next) : speaker.say(next, PRIORITY.choice);
  if (run.lessons?.tick((!run.limits.open || ['hard', 'more'].includes(run.limits.open.why)) && !(run.buddy && buddy.view()?.asks))) draw();
  figureClock.check(now); // a stall is taken out before the count is read
  const evs = run.demo ? run.driver.tick(now) : run.session.tick(now);
  if (!run.demo && run.moves !== false) evs.push(...tickMove(run.session, now, { busy: Boolean($('live').dataset.taken = run.session.phase === 'rest' ? restTaken(now) : ''), sore: run.limits.sore ?? [] })); // said on the page for the camera (tools/critic/rest.mts)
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
  passOn();
  draw();
}

/** "How many more could you have done?" has had this long to be answered before a move goes on; said in the middle of the move, the answer still counts. Our own number. */
const ANSWER_MS = 5000;
/** What else has the rest just now, by name: a question, a talk, a clip, a sheet; '' when nothing has it. Only then a gentle move begins (between.ts). */
function restTaken(now) {
  const b = run.buddy ? buddy.view() : null, film = run.film?.film;
  if (['talking', 'thinking', 'hearing'].includes(b?.state) || b?.hearing) run.talkAt = now;
  const has = {
    question: run.hurt?.open || run.limits.open || run.open === run.session.i || run.pace?.offer(run.session, now) || b?.asks,
    lesson: run.look || run.lessons?.on(run.film) || (film?.over && run.film.t < film.sec),
    sheet: optionsAt !== null || listAt || peek.up() || sureAbout() || SHEETS.some((id) => $(id)?.hidden === false),
    talk: now - (run.talkAt ?? 0) < (b?.ask ? ANSWER_MS : 500) || (!b && now < (run.saying ?? 0)),
    wait: b?.gate && b.waiting,
  };
  return Object.keys(has).find((k) => has[k]) ?? '';
}

/**
 * The clock ran out by itself and nothing counts them in: GO over the whole screen, since nobody is standing at it. A tap, or
 * two and a half seconds, and it is gone. A counted set has its own big number from the first second, and nothing covers it.
 */
const GO_MS = 2500;
let goAt = 0;
function flashGo(now) {
  const { step } = run.session;
  if ((counting() && !step.own) || $('live').hidden) return;
  goAt = now;
  $('go-word').textContent = 'Go';
  $('go-lift').textContent = `${liftName(step)} · ${step.reps} ${step.side ? 'each side' : 'reps'}`;
  $('go').hidden = false;
}
const goOff = () => { $('go').hidden = true; };

/** Silence means the set went to plan (ADR 0077): in a rest the question is up only for a weight that is still a guess, or when they open it. */
const askUp = (v, b) => v.phase !== 'rest' || (!b?.waiting && canFix(v) && (run.open === run.session.i || (!v.asking.byCount && checksGuess(v.step))));
/** Is there a set just done to put right: more reps, fewer, harder than it should have been? */
const canFix = (v) => v.phase === 'rest' && Boolean(v.asking) && v.asking.ex === v.step.ex;


/** The film moves on by so many seconds. It waits at a guideline while something else is said, and stands still first for what would leave its last rep unfinished at the end of the rest. */
function filmOn(sec) {
  if (run.film.film.rounds) return roundsOn(sec);
  if (run.film.film.parts) return void (run.film.t += sec);
  const f = run.film, { line } = f;
  if (inRep(f, sec)) return;
  const wait = Math.min(line?.wait ?? 0, sec);
  if (wait) line.wait -= wait;
  const t = f.held ? f.t : run.lessons.move(f, sec - wait);
  if (t === f.t && sec > wait && notBegun(f)) f.idle = (f.idle ?? 0) + sec;
  else Object.assign(f, { t, idle: 0 });
}

/**
 * A lesson that hasn't begun, because a question has its turn first: he does the lift meanwhile, at its own speed, and ends the rep he is in before it begins.
 * He stood still there for half a minute, and the lift was seen last (Dec 30). Once it has begun he stands still at a line as before.
 * @returns true: he is in a rep, nothing else is asked until it is over
 */
function inRep(f, sec): boolean {
  if (!f.idle) return false;
  const rep = repSec(f.key.split('|').at(-1));
  if (f.idle % rep + sec < rep) return (f.idle += sec), true;
  f.idle -= f.idle % rep;
  return false;
}
const notBegun = (f) => !f.said && f.t < f.film.sec && !f.film.over?.(f.t) && !standsStill() && (f.film.solid?.(f.t).k ?? f.film.at(f.t)) < 0.02;
/** Him doing the lift, seen from where the lesson has him. */
const idling = (f) => { const { k: _, back: __, ...seen } = f.film.solid?.(f.t) ?? {}; return { ...seen, sec: f.idle }; };

/** Seconds of the rest left before the next set comes on, to the millisecond. A clock they stopped stands still. */
const leftNow = ({ session: s } = run) => s.toGo(s.asked ? s.stillFrom : Date.now());
/**
 * The slow rounds go by what is left of the rest, so they end when it does (rounds-film.ts): more rest, and they wait for it. Before the first lift, and once they
 * are over while the clock stands and waits for a word, there is nothing to go by but their own time.
 */
function roundsOn(sec) {
  const { film, t } = run.film;
  if (film.own) return void run.lessons.move({ film, t }, (run.film.t += sec, sec)); // asked for: it goes at its own time (part-film.ts)
  const by = run.session.phase === 'rest' ? film.tOf(leftNow()) : t + sec;
  run.film.t = t >= film.sec && by >= film.sec - 1 ? t + sec : by;
  run.lessons.move({ film, t }, run.film.t - t); // seen to its end: it counts as a lesson
}
/** Does the sheet have the rest in its one layout now (lift-rest.css): the clock counts to the end in its own place, and nothing comes or goes? */
const oneLayout = () => (inOne ??= globalThis.getComputedStyle?.($('live')).getPropertyValue?.('--one-layout').trim() === '1');
let inOne = null; // asked four times a second, and each time the page would work out its styles for it: again only when the window has another shape
globalThis.addEventListener?.('resize', () => { inOne = null; });
let wire = null;
/** The light from the bar to the joint, after the figure is drawn: only where the sheet has a place for it. */
function drawWireNow(v, seen) {
  const { film, t } = run?.film ?? {}; wire ??= restWire($('wire'));
  if (!film?.rounds || !seen || $('live').dataset.wired !== 'true' || !$('pair-over').hidden) return wire.clear(); // it would point at a joint that isn't in sight
  const rest = v.phase === 'rest', left = rest ? leftNow() + run.session.leadSec : 0, all = run.session.restSec;
  const m = film.moment(t), moment = Number.isInteger(film.one) && m?.step >= 0 ? { ...m, step: 0 } : m; // one line on the page, whatever its place in the lift's steps
  wire.draw({ moment, tec: rest && $('live').dataset.held !== 'true' ? 1 - (film.part + run.session.leadSec) / all : null, now: rest ? 1 - left / all : 0, light: lightNow() });
}

/** When he last turned the lifter: in a set the light beside him comes back for a moment. */
let turnedAt = -Infinity;
/** Another side of the lifter, by a word or a button. "Back" with nothing turned is about something else. @returns {boolean} */
/** Is something up that they asked for: the options, what they can say, or how a lift is done? Then "back" is about that, not about the last set (Dec 30: it threw the set away). */
const showing = () => Boolean(run && (listAt || optionsAt !== null || run.look || run.film?.shown));
/** The last of it goes. */
function putAway(): boolean {
  if (listAt) listAt = 0;
  else if (optionsAt !== null) return restOpen('options');
  else if (run.look) return teachDo('show');
  else run.film = null; // the lift's own film again
  draw();
  return true;
}
function lookFrom(name) {
  if (peek.look(name)) return true; // the small picture is up: the word is for that one, and he stays as he is
  if (name === 'back' && !viewNow()) return false;
  if (!turnView(name === 'back' ? 'home' : name)) return false;
  turnedAt = Date.now();
  draw();
  return true;
}
/** "Show me again" in a set: the lift once more, small, beside the one they keep time with. */
const peek = wirePeek({ live: $('live'), show: showBeside, turn: turnBeside });
const byHand = (move) => (by) => { turnedAt = Date.now(); return move(by); };
const allRound = wireLook({ stage: $('stage'), fig: $('demo-fig'), turn: (name) => { if (run?.free) touchedAt = Date.now(); return lookFrom(name); }, drag: byHand(dragView), zoom: byHand(zoomView), now: viewNow, can: () => Boolean(run) && canTurn(),
  after: () => { if (run?.free) touchedAt = null; draw(); } }); // the hand was for him: the buttons it brought out go again

const PART_OF = { step1: 0, step2: 1, step3: 2, avoid: 'avoid', that: 'again' };
const parted = new Map();
/** The lines of a lift's list, and what to avoid in it (part-film.ts), worked out once with the 3D lifter and once without. */
const linesOf = (ex) => { const key = `${ex}|${in3d(ex)}`; if (!parted.has(key)) parted.set(key, partsOf(ex)); return parted.get(key); };
/**
 * To one line of the list: a tap on it, or its name. The camera and the figure go there, it plays, and the walk goes on from there; the clock never knows.
 * @param which again: the one they saw last, or the first @returns there is such a line now
 */
function partGo(which: number|'again'|'avoid'): boolean {
  const v = run && !run.demo ? run.session.view(Date.now()) : null, step = v && liftNow(v);
  if (!step || !['rest', 'ready'].includes(v.phase) || run.hurt?.open || (v.phase === 'ready' && !run.buddy && !run.film)) return false;
  const n = which === 'avoid' ? AVOID_AT : which === 'again' ? run.film?.last ?? 0 : which, { steps } = linesOf(step.ex);
  if (!(n >= 0 && (n < steps.length || n === AVOID_AT))) return false;
  run.look = null;
  turnView('home'); // the step has a view of its own
  draw(); // the film that is on, if there is none yet
  const room = v.phase === 'rest' && !(run.buddy && buddy.view()?.gate && buddy.view()?.waiting) ? leftNow() : Infinity, was = run.film;
  if (!was) return false;
  const film = partFilm(step.ex, n, { now: was.film, t: was.t, room });
  Object.assign(was, { film, t: ('begins' in film ? film.begins : null) ?? 0, line: null, held: false, last: n, shown: true, hidden: teach(step.ex).hidden });
  taughtOf(step.ex).asked = (taughtOf(step.ex).asked ?? 0) + 1;
  draw();
  return true;
}
let cueLight = null, cueLevel = 3;
/** Does this set have him in 3D? As it was when the set began, like the figure itself: a cue is shown on him, and the flat figure can't show it, so there the line stays the one the rest taught. */
let cueSet = { run: null, key: '', on: false };
function shownOn3d(ex) { const key = `${run.session.i}`; if (cueSet.run !== run || cueSet.key !== key) cueSet = { run, key, on: in3d(ex) }; return cueSet.on; }
/** A set's one cue lights up at its moment of the rep, after the figure is drawn (set-cues.ts). Anything else the screen has to say has it to itself. */
function drawCueNow(step, c) {
  const live = $('live').dataset, busy = live.cued !== 'true' || $('set-say').textContent || live.options === 'true';
  const now = busy ? null : cueNow(step, c, moveFor(step.ex).tempo, { level: cueLevel, starts: moveFor(step.ex).starts, begin: goesRound(step.ex) ? LOOK_REPS + 2 : 2 });
  (cueLight ??= setRing($('wire'))).draw(now, now && spotNow(now.cue.spot));
}

/** The lift this rest walks away from: over for today, in a rest where things can move. */
const leaving = (v) => (v.phase === 'rest' && !standsStill() && !run.session.steps.slice(run.session.i + 1).some((s) => s.ex === v.step.ex) ? v.step.ex : null);

/**
 * The figure while they are not lifting: the lift that is coming (film.ts), from standing the first time, or the one they asked
 * for. One film a rest, kept in run.film with how far it has played, so a question over it pauses it and nothing starts again.
 */
function filmNow(lift, before, v, now) {
  const { level, hidden } = teach(lift.ex);
  const key = `${run.look ? 'look' : v.phase + run.session.i}|${lift.ex}`;
  if (run.film?.key !== key) {
    const room = v.phase === 'rest' ? v.toGoSec - (run.down ? downMs(run.down.ex) / 1000 : 0) : Infinity;
    const moves = v.phase === 'rest' && !run.look && !standsStill(), left = room - (moves ? repSec(lift.ex) : 0); // one plain rep first: what is next is seen before anything about it is taught
    const from = before && !oneLayout() ? leaving(v) : null; // in the one layout what is next is there from the first second
    const down = v.phase === 'rest' ? run.sat ?? 0 : 0; // sitting up after a press (put-down.ts): it goes on from there
    // where he is drawn in 3D the camera goes round to the technique, right and wrong on one picture; any other lift has its lesson on the flat figure
    const solid = standsStill() ? null : (run.look ? null : filmRounds(lift.ex, { level, hidden, room: v.phase === 'rest' ? room : undefined, same: !before, first: lift.set === 1, cue: setCueOf(lift)?.from })) ?? film3d(lift.ex, run.look ? {} : { level, hidden, room: left, from, same: !before });
    run.film = { key, t: 0, hidden, film: solid ?? run.lessons.film({ ex: lift.ex, look: Boolean(run.look), before: Boolean(before), hidden, room: left, from, down }) ?? (run.look ? filmOf(lift.ex, { teach: 'all' }) : filmFor(lift.ex, { level: before ? level : 3, hidden, room: left, from, down })) };
    if (moves && run.film.film && !run.film.film.rounds && notBegun(run.film)) run.film.idle = 1e-3;
  }
  const { film, t } = run.film;
  if (standsStill()) run.film.t = run.lessons.move(run.film, Math.max(0, now - (run.film.now ?? now)) / 1000); // no frame moves it on: the steps still light one by one
  run.film.now = now;
  if (!run.follows && run.lessons.need(run.film)) run.session.hold(now, run.lessons.need(run.film)); // no set begins over a lesson
  if (hidden && !run.film.hidden) Object.assign(run.film, { hidden, film: film.without(t) }); // sent away: it finishes the move it is in
  if (v.phase === 'rest' && film && !film.rounds && !run.film.line && t >= film.sec) run.film.line = countdown(film, lift.reps, v.toGoSec);
  if (run.look && film && t >= film.sec) teachDo('show'); // played through: back to where they were
  return run.film?.film ?? null;
}

/** The line under the floor in a set. A lift nothing counts gets the words that end it once its reps have had their time (count.ts paceOf). */
function setCaption(c, step, now) {
  const { rep, getIn: first } = paceOf(step);
  const whose = buddy.view()?.whose;
  if (whose) return whose;
  return captionFor(c ?? { state: 'off', at: (now - (run.session.setAt ?? now)) / 1000 }, step, {
    done: buddy.hears() ? 'done' : '', setsDone: run.session.log.filter((r) => r.kind === 'work').length, plannedSec: first + step.reps * (step.side ? 2 : 1) * rep,
    overSec: run.counted?.v.state === 'finished' ? (now - run.countedAt) / 1000 : 0, asked: run.buddy && (framed() || waysNow(now).length) ? buddy.view()?.setAsk ?? '' : '',
  });
}

/** The lift's way in from standing, kept while the set runs: the figure plays it as they get in (live-ui.ts gettingIn). */
let wayFilm = null;
const wayInFilm = (ex) => (wayFilm?.ex === ex ? wayFilm : (wayFilm = filmOf(ex, { lead: true })));

/** A set while it is lifted: the count, the line under the floor, its one cue, and the button that ends it. */
function drawSetNow(v, c, now, nextLb) {
  const lifting = v.phase === 'set' && !run.demo && !run.look;
  const beat = lifting && c && c.state !== 'own' && c.state !== 'off' ? toBeat(v.step, lastOf(v.step)) : null;
  $('live').dataset.beat = String(Boolean(moreThanLast(c, beat)));
  const caption = lifting ? setCaption(c, v.step, now) : '';
  drawCount(c, lifting, { beat, say: caption, showing: Boolean(run.look) });
  const ways = drawWords(c, lifting, caption);
  drawUnder(v.phase === 'set' || v.phase === 'checkin' ? v.step : null, cueWords(v.step, lifting), toGo(c), v.phase === 'set' ? nextLb : null);
  drawSetDone(v, lifting && !ways.length);
}
/** The words under the lifter in a set: its own cue, lit at its moment (drawCueNow), or the last thing that the rest showed. */
function cueWords(step, lifting: boolean): string {
  const told = lifting ? stepsNow(step.ex, teach(step.ex)) : [];
  const own = told.length && shownOn3d(step.ex) ? setCueOf(step) : null;
  if (own) cueLevel = teach(step.ex).level;
  else cueLight?.clear();
  $('live').dataset.cued = String(Boolean(own) && framed());
  return own ? own.say : told.at(-1) ?? '';
}
/** The button that ends a set. Once its ways out stand there (ends.ts), and on a laptop and a TV, the coach's question stands with the words, and the button is only the answer. */
function drawSetDone(v, lifting: boolean) {
  const ask = lifting && run.buddy && !framed() ? buddy.view()?.setAsk ?? '' : '';
  $('done').dataset.asks = String(Boolean(ask)); // two lines on it
  $('done').textContent = v.phase === 'ready' ? "I'm ready" : ask ? `${ask}\nSet done` : 'Set done'; // asked out loud, and answered here
}

/** What he has in his hands for a set, and whether it is a moment to draw on him (look-round.ts). */
function handsNow(v): (step: Loaded) => Hands {
  const counts = run.count && !run.count.isOff && !run.count.own, c = counts ? run.count.view(Date.now()) : null;
  const draws = !run.demo && drawsNow({ phase: v.phase, reps: c && c.state !== 'finished' ? c.reps ?? 0 : null, turnedAt, now: Date.now() });
  return (step) => ({ lb: step.weight, fixed: Boolean(fixedLine(step, store.kit)), draws });
}
type Loaded = { ex: string, weight: number };
type Hands = { lb: number, fixed: boolean, draws: boolean };
/** The figure: the gentle move of this rest, the way down from a press, the film of the lift that is coming, or the set as it is counted. id null: nobody. */
function drawFigure(id: string|null, { v, c, now, film, lift, inHand }) {
  const live = $('live').dataset, rest = v.phase === 'rest', m = rest && !run.demo ? moveNow(run.session, now) : null;
  $('stage').hidden = !id && !m;
  live.side = String(figureSide(c)); // the other arm is the same picture the other way round
  live.down = String(c?.state === 'finished' && putsDown(id)); // the way down is worth seeing, and its words
  live.move = String(Boolean(m));
  if (m) { pairOver($('pair-over'), null); showDemo(...moveFigure(m, () => (run ? moveNow(run.session, Date.now()) : null))); } // the same man, in the same place
  else if (id && rest && run.down && Date.now() - run.down.at < downMs(run.down.ex)) showDemo(`${run.down.ex}|down${run.session.i}`, wayDown(run.down, inHand(v.step))); // once, and then the rest
  else if (id && film) showDemo(`${id}|${run.film.key}`, filmFigure(v, inHand(v.step)), inHand(lift));
  else showDemo(id, id && moveFor(id) && v.phase === 'set' && run.count && !run.count.isOff ? setFigure(id, v.step) : null, { ...inHand(v.step), mirrored: figureSide(c) === 2 });
}
const wayDown = ({ ex, at }: { ex: string, at: number }, hands: Hands) => (now) => ({ t: 0, solid: { ex, ...hands, ...downSolid(ex, (now - at) / 1000) } });
/** The film of a rest, moved on by the time since the last picture. v: the moment it was asked for; hands: with the lift that the rest walks away from. */
function filmFigure(v, hands: Hands) {
  const was = v.step;
  const solid = (f, t) => {
    if (f.over?.(t)) return { ex: was.ex, ...hands, k: 0, back: false };
    if (run.film.idle) return idling(run.film);
    if (f.solid) return f.solid(t);
    return t >= f.sec ? { sec: t - f.sec } : { k: f.at(t), back: f.at(t + 0.05) < f.at(t) };
  };
  return (_, by) => { filmOn(by / 1000); const { film: f, t } = run.film; return { t, after: (in3d) => drawWireNow(v, in3d || f.rounds), card: f.card?.(t) ?? null, asks: f.asks, solid: solid(f, t) }; };
}
/** A set as it is counted: getting in, each rep with the beat, and the weights down at the end as the coach says it. */
const setFigure = (id: string, step) => (at) => {
  const c = run?.count?.view(at); if (!c) return { at: 0, ring: [] };
  const out = c.state === 'finished' && run.counted?.v.state === 'finished' ? putDown(id, (at - run.countedAt) / 1000) : null;
  if (out) return { t: out.t, solid: downSolid(id, out.t) }; // once their weights are up over them
  if (isWaiting(c)) return gettingIn(wayInFilm(id), c, (run.count.first - at) / 1000);
  return { ...figureNow(moveFor(id), c), t: (c.reps ?? 0) * run.count.rep, after: () => drawCueNow(step, c) };
};

/** What this moment teaches (lesson-now.ts), from the workout as it stands, and what the next moment has to know of it. */
function lessonHere(v, { lift, film, setUp, before }: { lift: {ex: string}|null, film: Film|null, setUp: boolean, before: boolean }): Lesson {
  const ex = lift?.ex ?? null, t = run.film?.t ?? 0;
  if (run.lit?.key !== run.film?.key) run.lit = { key: run.film?.key, k: -1 };
  const l = lessonNow({
    phase: v.phase, step: v.step, ex, film, t, look: Boolean(run.look), setUp, before: Boolean(before), single: oneLayout(), held: run.lit?.k ?? -1, lastReps: lastSet()?.reps ?? Infinity,
    has: Boolean(ex && run.lessons.has(ex)), line: () => run.lessons.line(run.film, { ex, before: Boolean(before), hidden: !run.look && teach(ex).hidden }),
    lines: () => linesOf(ex), under: (n) => underOf(ex, n, store.kit), teach: () => teach(ex),
  });
  if (l.keeps !== null) run.lit.k = l.keeps;
  if (l.steps.length) taughtOf(ex)[l.on ? 'lesson' : 'steps'] = true;
  if (l.up >= 0 && l.list.length) run.film.last = l.up;
  return l;
}
/** The lesson on the page: what the sheets go by, and the mistake in his place. waits: the set waits for their word. */
function drawLesson(l: Lesson, film: Film|null, { ex, waits }: { ex?: string, waits: boolean }) {
  const live = $('live').dataset, steps = $('steps').dataset;
  live.lesson = String(l.on);
  live.over = String(l.over);
  live.walks = String(Boolean(film?.over)); // no fade: they walk over
  live.beside = String(l.beside); // what to do stands left of who shows it (strength-wide.css)
  live.idle = String(l.idle);
  steps.alone = String(l.alone);
  steps.each = String(Boolean(!waits && film && !film.parts && !run.look && !standsStill())); // while he goes through them by himself only the one he is at stands there (lift-rest.css); all of them while the set waits for their word
  steps.tone = l.one?.tone ?? '';
  pairOver($('pair-over'), l.wrong ? ex : null);
}
/** Its lines: the list beside him, or the steps one at a time. */
const drawLines = ({ list, steps, up, slow, avoid, under, part }: Lesson) => drawSteps($('steps'), list.length ? list : steps, up, list.length > 0, slow?.done ?? 0, { avoid, under, part });

/** What the screen asks now; null where nothing does, or where something else has the question's place. */
function questionNow(v, seen) {
  const early = seen?.ask?.early && !framed() && !upright(); // a phone on its side has room for him or for the question: he goes first there, till it is asked
  const rising = comingDown(Date.now()) && !oneLayout(); // they are getting up with the weights: how is what a phone's one place says first
  const asked = questionOf(run, { view: early || rising ? { ...seen, ask: null } : seen, hears: buddy.hears() });
  if (asked?.kind !== 'coach') return asked;
  const taken = run.open === run.session.i || optionsAt !== null || moveNow(run.session, Date.now()); // the stepper has its place
  return taken || (v.toGoSec <= SOON_SEC && !buddy.view().gate) ? null : asked; // or the set is about to begin
}
/** What is kept up beside the workout itself, whichever screen is on: the buttons, the question, the pause, and "End the workout?". */
function drawAround(v, question) {
  if (!run.follows && !$('follow').hidden) drawFollow(); // a workout begins here: what the phone does is no longer said over it
  drawHands(v, question);
  drawAsk(question);
  drawLiftCtl(v, question);
  if ($('live').hidden) drawOpen(); // seen from the first screen
  else drawStill(run.session, run.demo ? null : v, { kit: run.kit, say: run.buddy && buddy.hears() ? 'carry on' : '' });
  if (sureAbout() && (sureAbout() !== momentOf(v) || (sureSpoken() && !buddy.view()?.ending))) sureOff(); // the workout went on: they stayed
  if (run.buddy && !sureAbout() && buddy.view()?.ending) askEnd(v, true);
}

const empty = (...ids: string[]) => { for (const id of ids) $(id).textContent = ''; };
const away = (...ids: string[]) => { for (const id of ids) $(id).hidden = true; };
/** A question before the first set has the screen to itself. */
function drawAskedFirst(v) {
  empty('label', 'set-say', 'rir', 'note', 'answered', 'progress', 'left');
  away('stage', 'tank', 'rest', 'ask', 'rest-ctl', 'done', 'load-pick');
  drawTarget($('target'), $('plates'), null);
  drawGrip($('grip'), v.step, []);
  drawSteps($('steps'), []);
  drawCount(null, false);
  $('live').dataset.lesson = 'false';
  drawName($('exercise'), '');
  showDemo(null);
}
/** How the first lift is begun. */
function readyWord(): string {
  if (!run.buddy) return '';
  if (buddy.deaf()) return 'Press I’m ready';
  const b = buddy.view();
  return b.byTap ? 'Tap “ready”' : `${b.again ? 'Once more: say' : 'Say'} “ready”`; // again: heard over its own voice: not taken, and said so
}
/** The first lift waits for them. */
function drawSetUp(v, { question, aim, now }) {
  // set up first, however long it takes: the first lift, its load and its picture, then "ready" or a tap
  empty('progress', 'rir', 'answered');
  $('left').textContent = `Done by ${clockAt(run.pace.shown)}`;
  $('now').textContent = clockAt(now);
  $('label').textContent = readyWord();
  drawName($('exercise'), shortName(v.step));
  drawTarget($('target'), $('plates'), v.step, store.kit, null, benchChange(run.session.steps, run.session.i), aim);
  drawGrip($('grip'), v.step, [holdLine(v.step.ex), ...(turned(run.session.log, v.step, store.kit) ? [LOCK_LINE] : [])]);
  drawTrack($('track'), run.session);
  $('note').textContent = run.watch ? START_NOTE : '';
  away('tank', 'rest', 'ask', 'rest-ctl');
  $('done').hidden = false;
  const mine = aim ? null : weightNow(v, question);
  drawLoads($('load-pick'), mine ? liftName({ ex: mine.aim.id }) : '', mine?.aim ?? null);
}
/** The moment before the first set, where nothing waits. */
function drawGetReady() {
  empty('label', 'rir', 'note', 'answered', 'progress', 'left');
  away('tank', 'rest', 'ask', 'rest-ctl', 'done', 'load-pick');
  drawTarget($('target'), $('plates'), null);
  drawTrack($('track'), run.session);
  drawName($('exercise'), run.demo ? 'Starting the made-up workout…' : 'Get ready…');
}

/** The row of the clock: when they will be done, what time it is, how far they are. */
function drawClockRow(v, vm, now) {
  if (run.demo || v.phase === 'checkin') {
    $('left').textContent = vm.left;
    $('progress').textContent = vm.progress;
    return empty('now', 'sets-done');
  }
  const { doneAt, behindMin } = run.pace.view(run.session, now);
  $('left').textContent = `Done by ${clockAt(doneAt)}`;
  $('now').textContent = clockAt(now);
  const pace = v.phase !== 'rest' ? '' : paceWord(behindMin);
  drawLate($('progress'), pace.endsWith('behind') ? behindMin : 0); // early or on pace is nothing to do anything about: the clock beside it says how long is left
  $('sets-done').textContent = vm.progress; // the marks beside it show it
  $('live').dataset.late = String(paceWord(behindMin).endsWith('behind'));
}
/** The name, and how many of what: the lift that is on, the last one while its question is up (after), or the gentle move of this rest. into: the coming set's count is about to run here. */
function drawNames(v, vm, { c, now, after, into }) {
  const isSet = vm.screen === 'set', on = isSet ? v.step : null;
  if (isSet && !run.demo) drawLabel($('label'), countWords(c, v.step, c?.state === 'finished' ? (now - (run.countedAt ?? now)) / 1000 : 0), shortName(v.step));
  else $('label').textContent = vm.label ?? '';
  drawName($('exercise'), nameHere(v, vm, { after, isSet, now }));
  if (into) drawTarget($('target'), $('plates'), v.next, run.kit, countCell(into, v.next));
  else if (after) drawTarget($('target'), $('plates'), v.step, run.kit, { n: v.asking?.reps ?? v.step.reps, dim: false, of: v.step.reps, sub: '' });
  else drawTarget($('target'), $('plates'), on, run.kit, countCell(c, v.step));
  drawGrip($('grip'), on, isSet ? sayFor(v.step) : null);
  drawTrack($('track'), run.session, isWaiting(c));
  drawTank($('tank'), on);
  $('rir').textContent = isSet ? vm.rir : '';
  $('note').textContent = isSet ? vm.long || vm.note : '';
  $('done').hidden = !isSet;
}
function nameHere(v, vm, { after, isSet, now }): string {
  if (after || (isSet && framed())) return shortName(v.step); // in the frame, the rest's own name for it
  if (isSet) return vm.exercise;
  const easy = v.phase === 'rest' && !run.demo ? moveNow(run.session, now) : null; // it has the name's place while it lasts (lift-look.css)
  return easy ? MOVE_WORDS[easy.id].name : '';
}

/** The question about the set just done, or null. Unanswered, it steps aside for the guideline the figure has come to. */
function askNow(v, vm, { b, question, l, now }) {
  if (question || !askUp(v, b) || run.lessons?.on(run.film)) return null;
  return run.open === run.session.i || l.at < 0 || !l.steps[l.at] || now - shown.at < ASK_MS ? vm.ask : null;
}
type Foot = ReturnType<typeof footNow> & { tone?: string };
/** The one line at the foot of a rest: what is asked goes first, then the ways to be on time again, then what footNow finds. */
function footOf(v, { b, ask, question, offer, now, l, before, lift }): Foot {
  const { one, steps, at } = l;
  if (question) return { say: comingDown(now) ? DOWN_SAY.replace(/\.$/, '') : '', hint: '' };
  if (offer) return { say: '', hint: run.free ? 'Say “shorter rests” or “keep going”' : '' };
  const more = before && !l.on && !run.look && b?.gate && b.waiting ? [steps[farStep(lift.ex, steps)] ?? ''].filter(Boolean) : [];
  const says: Foot = footNow(v, { b, ask, said: asker.short(b?.answer ?? ''), now, list: l.beside, step: one?.text ?? (at < 0 ? '' : steps[at] ?? ''), more });
  return { ...says, tone: one && l.on && [says.say, says.aside].includes(one.text) ? one.tone : '' };
}
/** The coach's answer to what they asked. */
function drawTalk(b) {
  const said = asker.short(b?.answer ?? '');
  $('talk').hidden = !said;
  $('talk-said').textContent = said;
  $('talk-heard').textContent = said && b.asked ? `“${b.asked}”` : '';
}
/** A rest. @returns is its foot line a question? */
function drawRestNow(v, { vm, b, ask, question, offer, aim, into, now, film, l, before, lift }): boolean {
  const live = $('live').dataset, { slow, at, steps } = l, m = run.demo ? null : moveNow(run.session, now), waiting = Boolean(b?.gate && b.waiting); // two states only: resting, or waiting for them
  const held = b ? heldWord(b) : run.waits ?? ''; // on a second screen the word that stands on the phone
  live.held = String(Boolean(held));
  drawClock($('clock'), held || vm.clock, !oneLayout() && live.soon === 'true' && !held);
  $('clock').classList.toggle('st-soon', v.toGoSec <= SOON_SEC);
  if (held) $('label').textContent = heldOver(b ?? run, v.next?.ex); // the word in the clock's place says the rest
  drawRest($('next'), v); // its name comes up as the rest runs out (lift-rest.css)
  drawRest($('rest-line'), v, slow ? film.part + run.session.leadSec : 0);
  $('rest-line').dataset.lit = String(Boolean(slow && (run.film.t >= 0 || film.own)));
  $('why-rest').textContent = ask ? '' : vm.why;
  drawNext($('next'), v.next, { from: v.step, over: l.over, aim, pick: run.demo || v.next.kind !== 'work' ? null : comingAim(run.session, run.kit, pickLoad), bench: benchChange(run.session.steps, run.session.i + 1), kit: run.kit, say: v.step.ex === v.next.ex ? sayFor(v.next) : null, last: lastLine(v.next, lastOf(v.next)), hold: l.beside ? setupLines(v.step, v.next, Boolean(turned(run.session.log, v.next, store.kit))) : [] });
  $('wait').textContent = b ? waitLine(b) : '';
  $('wait').hidden = !$('wait').textContent;
  drawTalk(b);
  const says = footOf(v, { b, ask, question, offer, now, l, before, lift });
  if (l.list.length) drawLines(l);
  $('steps').dataset.wait = String(!says.list || Boolean(into)); // upright they share the foot line's place, and what presses goes first
  if (into) drawCount(into, false, { say: says.say || says.hint });
  drawFoot($('foot'), into ? { say: '', hint: '' } : says);
  if (run.film) run.film.held = at >= 0 && Boolean((says.say && says.say !== steps[at]) || says.hint || question || (ask && !run.free)); // one thing to read at a time: the guideline waits
  if (m) { drawSteps($('steps'), []); drawFoot($('foot'), moveUnder(m)); }
  $('skip').textContent = waiting ? "I'm ready" : 'Ready';
  $('more').textContent = m ? 'Skip this move' : b?.waiting ? `${MORE_SEC} s more` : 'Wait';
  $('skip').classList.toggle('st-go', waiting);
  return Boolean(says.asks);
}

/** What was kept of the set just done, with the way to put it right. loads: the lift whose weight can be changed now. */
function drawKeptNow(v, { b, ask, asks, question, offer, loads, now }) {
  const rest = v.phase === 'rest', opened = run.open === run.session.i, single = oneLayout(), last = lastSet();
  const guessed = !run.demo && Boolean(last?.byCount); // a number the coach put down itself: up until they lift again, with how to put it right
  drawWorks($('works'), rest && !question && !(guessed && b?.waiting) && v.step.ex !== v.next.ex ? v.next.ex : null);
  const chosen = loads && !offer && rest && last?.ex === loads.id ? last : null; // which weight next: beside what they just did with this one
  const still = !run.demo && rest && run.session.log.at(-1)?.unsure ? run.session.log.at(-1) : null; // nobody has said how many it was: it asks until they lift again
  const beside = single && question?.kind === 'coach' && !still; // under the clock there is room for what was kept while the coach asks about it
  const room = (!question || beside) && !opened && (single || $('live').dataset.soon !== 'true') && (!ask || (run.free && $('live').dataset.buttons === 'false'));
  const due = (guessed || !b?.waiting) && !(still && now - shown.at < ASKED_BY_MS) && Boolean(canFix(v) || chosen || still);
  drawKept($('set-was'), !run.demo && room && due ? v.asking ?? chosen ?? still : null, { hears: buddy.hears() && !asks && Boolean(canFix(v) || still), open: Boolean(canFix(v) || (still && run.buddy)), next: v.next?.ex });
}
/** The question about the set just done, with its answers. */
function drawAskNow(v, b, ask, question) {
  const opened = run.open === run.session.i;
  $('ask').hidden = !ask || Boolean(question) || (!opened && optionsAt !== null); // one question at a time, and the options have its place while they are open
  $('live').dataset.fix = String(Boolean(ask) && opened);
  if (!ask) return;
  const reps = b?.inAll ? IN_ALL_LINE : b?.counting ? FIND_LINE : b?.all && !opened ? QUICK_LINE : ''; // what the coach asks first: no second question beside it
  $('question').textContent = reps || ask.question;
  $('ask-did').textContent = v.phase === 'rest' && !opened ? didText(v.asking) : '';
  $('hint').textContent = reps ? '' : v.phase === 'rest' ? 'No answer is fine.' : ask.hint;
  $('rir-row').hidden = Boolean(reps);
  $('logged').textContent = ask.logged;
  const { load } = targetParts(v.asking);
  $('log-reps').textContent = String(v.asking.reps);
  $('fix-weight').hidden = load.word === 'bodyweight'; // nothing to make lighter or heavier
  $('log-weight').textContent = load.word ?? load.n;
  $('log-weight').classList.toggle('st-long', Boolean(load.word)); // "medium band"
  $('log-unit').textContent = load.word ? '' : 'lb';
  if ($('set-check')) $('set-check').innerHTML = setCheckHtml(v, savedPicks(phone));
  drawAnswers(ask.options);
}
/** The ways to be on time again, said once. */
function drawOffered(offer) {
  drawOffer($('load-pick'), offer, (id) => { if (settled()) { buzz('tap'); paceDo(id); } });
  if (run.offered !== offer.id) {
    run.offered = offer.id;
    if (run.buddy) buddy.tell(offerSay(offer));
    else speaker.say(`About ${offer.behindMin} minutes behind. The ways to get it back are on the screen.`, PRIORITY.step);
  }
}

/** What is going on: the lift the screen is about, whether it is set up first or comes after another one, its film, and what that teaches. */
function sceneNow(v, now) {
  const c = v.phase === 'set' && run.count ? run.count.view(now) : null;
  const lift = run.demo ? null : liftNow(v);
  const setUp = v.phase === 'ready' && !run.demo && (run.follows || run.buddy || run.lessons.waits(v.step.ex, teach(v.step.ex).hidden)); // the first lift waits for them
  const before = lift && ((v.phase === 'ready' && setUp) || (v.phase === 'rest' && v.step.ex !== lift.ex && lift.set === 1)); // a lift is coming that isn't the one just done
  if (run.look && run.look !== lift?.ex) run.look = null;
  const film = lift && (v.phase !== 'set' || run.look) ? filmNow(lift, before, v, now) : null;
  const l = lessonHere(v, { lift, film, setUp, before });
  return { now, c, lift, setUp, before, film, l };
}
/** The scene as the sheets go by it, its lesson, and which rep he shows of the coming set. waits: the set waits for their word. */
function drawScene(v, { now, c, lift, setUp, film, l }: ReturnType<typeof sceneNow>, waits: boolean) {
  const live = $('live').dataset;
  live.count = c?.state ?? '';
  live.tall = String(standsTall(lift ?? v.step)); // one box for him in the rest before a set and in the set (lift-frame.css)
  live.same = String(v.phase === 'rest' && v.step.ex === v.next?.ex);
  drawLesson(l, film, { ex: lift?.ex, waits });
  if (!l.list.length || setUp) drawLines(l); // the list waits for what the foot line has to say (footNow)
  const counted = v.phase === 'rest' && !run.look && !l.on && !moveNow(run.session, now) && v.toGoSec > SOON_SEC && !standsStill() && run.film?.line ? repShown(film, run.film.line, lift.reps, run.film.t) : 0; // the last seconds have a count of their own
  $('shown').textContent = counted ? `Rep ${counted}` : '';
  $('shown').hidden = !counted;
}

function draw() {
  if (!$('go').hidden && Date.now() - goAt >= GO_MS) goOff();
  if (!run) return void peek.off();
  const v = run.session.view(Date.now()), key = `${v.phase}${run.session.i}`;
  peek.keep(key);
  const seen = run.buddy ? buddy.view() : null, question = questionNow(v, seen);
  const aim = oneLayout() && !run.demo && !run.follows && !question?.first && ['ready', 'rest', 'set'].includes(v.phase) ? comingAim(run.session, run.kit, pickLoad) : null; // the weight and its two steps, where it is written
  drawAround(v, question);
  if (key !== shown.key) shown = { key, at: Date.now() };
  const live = $('live').dataset;
  live.screen = v.phase;
  live.felt = String(Boolean(question && ((run.hurt?.open && run.hurt.inRest) || question.kind === 'coach'))); // where they felt it, or anything the coach asks: in the figure's place where that is beside the clock (strength-lesson.css)
  if (question?.kind === 'warm') return drawWarm(run.hurt, showDemo);
  if (v.phase === 'ready' && question) return drawAskedFirst(v);
  const scene = sceneNow(v, Date.now()), { now, c, setUp, l } = scene;
  drawScene(v, scene, Boolean(seen?.gate && seen.waiting));
  const gate = Boolean(run.follows ? run.gate : run.buddy && buddy.view()?.gate);
  live.wait = String(gate);
  if (v.phase !== 'rest') live.held = 'false';
  drawSetNow(v, c, now, aim);
  const inHand = handsNow(v), figure = (id) => drawFigure(id, { v, ...scene, inHand });
  if (setUp) {
    drawSetUp(v, { question, aim, now });
    wired(l.slow, false);
    return figure(v.step.ex);
  }
  if (v.phase === 'ready') return drawGetReady();
  if (v.phase === 'done') return void wired(null, false);
  const vm = liveView(v), b = run.buddy ? buddy.view() : null, rest = vm.screen === 'rest', isSet = vm.screen === 'set';
  drawClockRow(v, vm, now);
  live.soon = String(Boolean(vm.soon) && !gate);
  live.long = String(Boolean(vm.long));
  const after = vm.screen === 'checkin' && framed(); // the last set is in, its question is up: he and the set keep their places
  const into = v.phase === 'rest' && !oneLayout() && live.soon === 'true' && counting() && !v.next.own && !question ? aboutToCount(v.next, v.restLeftSec) : null; // the last seconds run on into the count: its place is there, empty
  live.into = String(Boolean(into));
  drawNames(v, vm, { c, now, after, into });
  const ask = askNow(v, vm, { b, question, l, now }), offer = run.demo || run.follows || question ? null : run.pace.offer(run.session, now);
  if (after) { $('stage').hidden = false; showDemo(`${v.step.ex}|end`, () => stillAt(v.step.ex), inHand(v.step)); }
  else figure(isSet ? v.step.ex : rest ? v.next.ex : null); // a rest has the lift that is coming from its first second
  $('rest').hidden = !rest;
  $('rest-ctl').hidden = Boolean(run.demo && isSet); // a set shows only its Options (strength.css)
  const asks = rest && drawRestNow(v, { ...scene, vm, b, ask, question, offer, aim, into });
  const mine = aim ? null : weightNow(v, question, ask), loads = mine?.aim ?? null;
  drawKeptNow(v, { b, ask, asks, question, offer, loads, now });
  drawAskNow(v, b, ask, question);
  if (offer) drawOffered(offer);
  else drawLoads($('load-pick'), loads ? liftName({ ex: loads.id }) : '', loads, Boolean(mine?.after));
  $('answered').textContent = loads || offer || question ? '' : vm.answered ?? '';
  wired(l.slow, Boolean(question || offer) || ((live.buttons !== 'false' || run.open === run.session.i) && [$('ask'), $('load-pick')].some((n) => !n.hidden))); // while the microphone works they are asked out loud, and stand at the foot
}
/** Is the light on (rest-wire.ts)? What they are asked, and what they opened, stands in the steps' place, and the light goes with them. */
function wired(slow, asked) {
  const busy = asked || optionsAt !== null || !$('can-say').hidden;
  $('live').dataset.busy = String(busy);
  $('live').dataset.wired = String(Boolean(slow) && !busy && oneLayout());
  if ($('live').dataset.wired !== 'true') wire?.clear();
}

/** Questions the coach puts out loud about the set just done: they stand on the screen until something is said. */
const ABOUT_SET = [QUICK_LINE, FIND_LINE, IN_ALL_LINE];
/** The line at the foot of a rest (live-ui.ts restFoot), from everything that could stand there. */
/** They stopped a press halfway, and it is still being said how the weights come down. */
const comingDown = (now) => Boolean(run.down) && now - run.down.at < DOWN_MS;

function footNow(v, { b, ask, said, now, step, list, more }) {
  if (said !== run.said?.text) run.said = { text: said, at: now };
  const asked = b?.ask || oneLayout() ? '' : (b?.saidIsNewer && ABOUT_SET.find((q) => b.said.endsWith(q))) || (b?.inAll ? IN_ALL_LINE : b?.counting ? FIND_LINE : '');
  if (asked !== run.asked?.text) run.asked = { text: asked, at: now };
  if (!b?.gate) run.outAt = null;
  else if (b.said?.includes(STUCK_SAY)) run.outAt ??= now;
  const dialed = Boolean(turned(run.session.log, v.next, store.kit));
  const out = run.outAt == null ? '' : outLine(now - run.outAt, dialed ? LOCK_LINE : ''); // the way out from under the weights, for as long as they are waited for
  const voice = Boolean(run.free && $('live').dataset.buttons === 'false'); // with buttons up the question has its own
  return restFoot({
    ms: now - shown.at, voice, soon: v.toGoSec <= SOON_SEC, first: run.session.log.length <= 3, step: out ? '' : step, more: out ? [] : more, gate: Boolean(b?.gate),
    wait: b ? waitLine(b) : '', back: now - (run.backAt ?? -Infinity) < BACK_MS ? run.back : '',
    asked, askedMs: now - run.asked.at, reps: v.asking?.reps ?? lastSet()?.reps, fixing: run.open === run.session.i && Boolean(ask),
    answer: said, answerMs: now - run.said.at, question: b?.all || run.session.log.at(-1)?.unsure ? '' : ask?.question ?? '', list, setup: out ? [out] : setupLines(v.step, v.next, dialed), down: comingDown(now) ? DOWN_SAY : '',
  });
}
/** The coach's question is up this soon after a set at the latest, ms: nothing stands in for it till then and goes again. */
const ASKED_BY_MS = 700;
/** How long the question about a guessed weight has a rest to itself, ms. */
const ASK_MS = 20000;
/** How long a workout picked up again says which one it is, ms. */
const BACK_MS = 12000;

/** The last working set, as logged. */
const lastSet = () => run.session.log.findLast((r) => r.kind === 'work') ?? null;

/**
 * The weight that can be changed now (next-load.ts): the lift on the screen's, at any moment; one with no weight leaves the place to the lift just done.
 * Answered or not: only a question that is up, or a lesson, goes first. In a set it is one of the options.
 */
function weightNow(v, question, ask = null) {
  const rest = v.phase === 'rest';
  if (run.demo || run.follows || question || ask || !(rest || v.phase === 'ready' || (v.phase === 'set' && optionsAt !== null)) || (rest && v.asking && run.lessons?.on(run.film))) return null;
  const next = comingAim(run.session, run.kit, pickLoad), row = lastSet();
  const aim = next ?? (rest ? loadAim(run.session, row, run.kit, (lb) => pickLoad(row.ex, lb)) : null);
  return aim && { aim, after: !next };
}
function pickLoad(ex, weight) {
  if (!run || !['ready', 'set', 'rest'].includes(run.session.phase)) return;
  buzz('tap');
  sayLine(tried(run.session, () => run.limits.pickNext(ex, weight)));
  keep();
  draw();
}

/* ---------- the lift on screen: its pictures, and out of it ---------- */

/** The lift the two buttons are about: the one resting for, else the one on. */
const liftNow = (v) => (v.phase === 'rest' ? v.next : v.step);
/** The second tap on Skip this lift has to come within this. */
const SKIP_MS = 4000;
const HOW = 'How to do it', HOW_OFF = 'Back to the set', HOW_AGAIN = 'Show me again';
const SKIP = 'Skip this lift';
const SKIP_SURE = 'Tap again to skip';
let dropAt = 0;
let dropEx = null;
/** The rest whose options are open: what is seldom wanted, one tap away (or a word). */
let optionsAt = null;

function drawLiftCtl(v, question) {
  const show = !run.demo && !question && ['set', 'rest', 'ready'].includes(v.phase) && Boolean(liftNow(v)) && (v.phase !== 'ready' || Boolean(run.buddy)) && !(v.phase === 'rest' && v.asking && run.open === run.session.i); // one question at a time: they are back once it is answered
  $('lift-ctl').hidden = !show;
  if (dropAt && (Date.now() - dropAt >= SKIP_MS || liftNow(v)?.ex !== dropEx)) dropAt = 0;
  $('drop').textContent = dropAt ? SKIP_SURE : SKIP;
  const ex = liftNow(v)?.ex;
  $('how').textContent = run.look ? HOW_OFF : v.phase === 'set' && in3d(ex) && canTurn() ? HOW_AGAIN : HOW;
  $('live').dataset.parts = String(v.phase !== 'set' && $('steps').dataset.list === 'true' && !$('steps').hidden); // the steps are up, and each is its own button (partGo): no other to show it (strength.css)
  const back = run.demo ? '' : backTo(run.session);
  $('leave').title = back || 'Back to today';
  $('leave').setAttribute('aria-label', back || 'Back to today. The workout goes on');
  $('swap').hidden = v.phase === 'set' || !ex || !(run.swapped?.[ex] ?? backupOf(ex, run.kit, run.workout.items.map((it) => it.ex)));
  $('lowers').hidden = v.phase === 'set' || !ex || !EXERCISES[ex].climbs || !run.session.log.some((r) => r.ex === ex && r.kind === 'work') || !run.session.steps.slice(run.session.i).some((s) => s.ex === ex && s.kind === 'work' && !s.lower);
  if (optionsAt !== `${v.phase}${run.session.i}`) optionsAt = null; // folded again with the next set or rest
  const fixing = v.phase === 'rest' && run.open === run.session.i && Boolean(v.asking); // its buttons have the options' place, and the same way out
  const open = v.phase === 'ready' || fixing || optionsAt !== null || Boolean(run.session.dropped);
  $('live').dataset.options = String(open);
  $('options').textContent = fixing ? 'Done' : open ? 'Close' : 'Options'; // what was put right is kept as it goes: "Close" read as if it might be thrown away
  $('options').setAttribute('aria-expanded', String(open));
}

/** Any touch, mouse or key: the buttons are back for a while (hands-free.ts). */
let touchedAt = null;
let listAt = 0; // when "options" was said
for (const ev of ['pointerdown', 'pointermove', 'keydown']) globalThis.addEventListener?.(ev, (e) => { if (e.target?.closest?.('#peek')) return; const was = touchedAt; touchedAt = Date.now(); if (run && !(was && touchedAt - was < 1000)) draw(); }, { capture: true, passive: true });

/** Buttons, or the whole screen for the lift. */
function drawHands(v, question) {
  const now = Date.now();
  fixOver(v, now);
  const { free, buttons } = handsFree({ phase: v.phase, hears: Boolean(run.follows) || (!run.demo && buddy.hears()), touchedAt: run.follows ? null : touchedAt, now, open: optionsAt !== null || run.open === run.session.i, asks: Boolean(run.buddy && ((buddy.view()?.setAsk && !waysNow(now).length) || buddy.view()?.readyAsk)) });
  run.free = free;
  $('live').dataset.hands = free ? 'free' : 'on';
  $('live').dataset.buttons = String(buttons);
  if (now - listAt >= LIST_MS || question || run.open === run.session.i) listAt = 0; // a question to answer goes first
  allRound.draw({ buttons: buttons || run.demo, hears: !run.demo && buddy.hears() });
  const says = canSay({ phase: v.phase, counting: Boolean(run.count && !run.count.isOff && !run.count.own), canFix: canFix(v), move: Boolean(moveNow(run.session, Date.now())), weight: v.phase === 'set' || run.demo ? 0 : comingAim(run.session, run.kit, pickLoad)?.weight ?? 0 });
  const first = !listAt && v.phase === 'ready' && !question && run.buddy && buddy.hears(); // before the first set the four words stand there by themselves
  drawCanSay($('can-say'), listAt ? says : first ? says.filter(Array.isArray) : [], Boolean(first));
}

const rowKey = (row) => `${row.reps}|${row.weight}`;
/** How long a set put right by voice stays up, so the new number is seen, ms. By hand it stays until "Done": the next tap may come. */
const FIXED_MS = 4000;
function fixOver(v, now) {
  if (v.phase !== 'rest' || run.open !== run.session.i || !run.fix || !v.asking || $('live').dataset.buttons === 'true') return;
  if (run.fix.at === null && rowKey(v.asking) !== run.fix.was) run.fix.at = now;
  if (run.fix.at !== null && now - run.fix.at >= FIXED_MS) run.open = null;
}

/** What a rest or a set keeps folded, by tap or by voice: its options, or the set just done to put right. */
function restOpen(what): boolean {
  const v = run?.session.view(Date.now());
  if (!['rest', 'set'].includes(v?.phase) || (what === 'fixset' && !canFix(v))) return false;
  if (what === 'fixed' && run.open !== run.session.i) return false;
  const fixing = run.open === run.session.i && Boolean(v.asking);
  if (what === 'options' && !fixing) run.open = null; // answered already: this tap opens the options, not closes what is gone
  if (['options', 'fixed'].includes(what) && run.open === run.session.i) return (run.open = null, draw(), true); // "Done": the set stays as it reads
  if (what === 'fixset') Object.assign(run, { open: run.session.i, openAt: Date.now(), fix: { was: rowKey(v.asking), at: null } });
  optionsAt = what === 'options' && optionsAt === null ? `${v.phase}${run.session.i}` : null;
  draw();
  return true;
}

function wireLiftCtl() {
  $('how').addEventListener('click', () => {
    if (run?.free) touchedAt = null; // they want to look: the buttons they came through are out of the way
    teachDo('show');
  });
  const to = (e) => { const li = e.target.closest?.('li[data-part]'); if (!li || !run || !settled()) return false; if (run.free) touchedAt = null; /* the buttons that a touch brings out are not what they came for */ return partGo(Number(li.dataset.part)); };
  $('steps').addEventListener('click', to);
  $('steps').addEventListener('keydown', (e) => { if (['Enter', ' '].includes(e.key) && to(e)) e.preventDefault(); });
  $('options').addEventListener('click', () => { if (run && settled()) { touchedAt = Date.now(); restOpen('options'); } }); // pressed, however: what it unfolds is seen
  $('set-was').addEventListener('click', () => { if (run && settled()) { touchedAt = Date.now(); if (run.buddy && run.session.log.at(-1)?.unsure && buddy.askAgain()) { optionsAt = null; if (run.free) touchedAt = null; draw(); } else restOpen('fixset'); } });
  $('count-again').addEventListener('click', () => settled() && countDo('again'));
  $('count-wait').addEventListener('click', () => settled() && waitDo());
  $('count-off').addEventListener('click', () => settled() && countDo('off'));
  $('swap').addEventListener('click', () => {
    if (!run || run.demo || !settled()) return;
    if (!run.buddy || !buddy.swapLift()) tried(run.session, swapDo);
  });
  $('lowers').addEventListener('click', () => {
    if (!run || run.demo || !settled()) return;
    if (run.buddy) buddy.lowers(); else lowersDo();
    draw();
  });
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
    else tried(run.session, () => play(run.session.dropLift(Date.now())));
    if (run) draw();
  });
}

/** Does what is left stay open if they end it now? Not in the made-up workout. */
const leftKeeps = () => Boolean(run && !run.demo && run.session.startedAt && Date.now() < closesAt(run.partOf ?? run.session.startedAt));

/** "End here?", asked by tap or out loud: one screen, and yes or no works both ways. @param v session.view() */
function askEnd(v: Parameters<typeof endWords>[0] & Parameters<typeof momentOf>[0], spoken: boolean = false) {
  const { session } = run;
  askSure(endWords(v, run.dayId && !DAYS[run.dayId]?.outside ? run.workout.name : '', run.buddy && buddy.hears() ? 'Say “yes” or “no”.' : '', leftKeeps() ? openWord(closesAt(run.partOf ?? session.startedAt), Date.now()) : ''), {
    session, spoken, about: momentOf(v),
    onGo: () => { if (run?.session === session && !(run.buddy && buddy.view()?.ending && buddy.tapped('yes'))) play(session.finish(Date.now())); },
    onStay: () => { if (run?.buddy && buddy.view()?.ending) buddy.tapped('no'); draw(); },
    onOut: () => { if (run?.buddy && buddy.view()?.ending) buddy.tapped('no'); leave(); }, // the arrow undoes the last thing (step-back.ts), so the way out that ends nothing is here
  });
}

/** The answers to "how many more?": how many, or that the set ended before its last rep, and then how many it was (short-set.ts). */
function drawAnswers(options) {
  const { session } = run, at = session.pending, row = session.log[at], host = $('rir-row'), counts = run.shortAt === at && at !== null;
  if (counts) $('question').textContent = FIND_LINE;
  const key = counts ? `counts${at}` : row?.toldReps ? 'left' : 'all';
  if (host.dataset.key === key && host.childElementCount) return;
  host.dataset.key = key;
  const way = (text, label, fn) => actionNode(text, { does: 'save', type: 'button', named: label }, fn);
  if (counts) return host.replaceChildren(...likely(row.reps - 1, true).map((n) => way(String(n), `${n} reps`, () => { session.fix(at, { reps: n }); session.pending = at; answer(0); })));
  const [some, one] = SHORTS, can = !row?.toldReps && !row?.open && row?.reps > 2;
  host.replaceChildren(...options.map((o, n) => way(o, `${o} reps left`, () => answer(n))),
    ...(can ? [way(some[1], `${some[1]}: two or more short of the plan`, () => { run.shortAt = at; draw(); }), way(one[1], `${one[1]}: one rep short of the plan`, () => { session.cutBy(at, 1); answer(0); })] : [])); // drawn before the zero (strength.css)
}

function answer(n) {
  if (!run || run.demo) return;
  buzz('tap');
  const { session } = run;
  const row = session.log[session.pending] ?? null;
  tried(session, () => play(session.rir(n, Date.now())));
  sayLine(run?.limits.follow(row));
  draw();
}

/** The set or rest on screen, as the question before the end remembers it. */
const momentOf = (v) => `${v.phase}${run.session.i}`;

function wireLive() {
  $('go').addEventListener('click', goOff);
  wireWays($('ways'), $('live'));
  $('leave').addEventListener('click', () => {
    if (!run || run.demo) return leave();
    if (!settled()) return; // the second tap of a double tap on what was here
    if (run.buddy) return void (buddy.back(), draw());
    const evs = run.session.back(Date.now());
    if (!evs.length) return leave();
    play(evs);
    draw();
  });
  const onStill = (act) => () => { if (run?.session.view(Date.now()).still) { play(act(run.session, Date.now())); draw(); } };
  const carryOn = onStill((s, now) => s.carryOn(now));
  const stillDone = onStill((s, now) => s.done(now, { counted: true }));
  wireStill({ carryOn, done: stillDone, finish: onStill((s, now) => s.finish(now)) });
  $('done').addEventListener('click', () => {
    if (!run || run.demo || !settled()) return;
    if (run.session.phase === 'ready') return run.go();
    if (run.buddy) buddy.byHand();
    tried(run.session, () => play(run.session.done(Date.now())));
    draw();
  });
  $('more').addEventListener('click', () => { if (run && !run.demo && settled()) { if (moveNow(run.session, Date.now())) { play(skipMove(run.session)); draw(); } else waitDo(); } });
  $('skip').addEventListener('click', () => { if (run && !run.demo && settled()) { if ($('live').dataset.wait !== 'true') teachDo('skip'); if (run.buddy) buddy.byHand(); tried(run.session, () => play(run.session.skipRest(Date.now(), Boolean(run.buddy && buddy.view()?.gate)))); draw(); } });
  $('finish').addEventListener('click', () => {
    if (!run) return;
    const { session } = run;
    const v = session.view(Date.now());
    if (run.demo || sureAbout()) return run.buddy && buddy.tapped('yes') ? undefined : void play(session.finish(Date.now())); // it ends the workout for good, so it asks first; pressed again, that is a yes
    if (run.buddy) buddy.askEnd();
    askEnd(v);
  });
  for (const b of document.querySelectorAll('[data-adj]')) {
    b.addEventListener('click', () => {
      if (!run || run.demo) return;
      const row = run.session.view(Date.now()).asking;
      if (!row) return;
      const field = b.dataset.adj;
      const ex = EXERCISES[row.ex];
      if (field === 'reps') tried(run.session, () => run.session.adjust({ reps: row.reps + Number(b.dataset.by) }));
      else tried(run.session, () => run.session.adjust({ weight: Number(b.dataset.by) > 0 ? nextWeight(ex, run.kit, row.weight) ?? row.weight : prevWeight(ex, run.kit, row.weight) }));
      draw();
    });
  }
  $('sum-under').addEventListener('click', () => { $('sum-more').open = true; $('sum-more').scrollIntoView?.({ behavior: 'smooth' }); });
  $('again').addEventListener('click', () => { sumOff(); $('pick').hidden = false; leave(); });
  $('sum-next').addEventListener('click', () => { sumOff(); if (stillLeft()) { later = false; drawPick(); return void go('', { replace: true }); } go('', { replace: true }); look(); const next = vm.rows.find((d) => !d.today && d.state === 'plan'); if (next) showDay(next.at); }); // the next day's lifts, in the same pictures
  $('sum-progress').addEventListener('click', () => { sumOff(); progress.open(); }); // Close there comes back here
}

/** The summary is left. */
function sumOff() {
  finish.hide();
  showDemo(null);
  closeEnd();
  buddy.stop();
  $('summary').hidden = true;
  drawAgain();
}

/** The lifter once a set is over: where the lift's last rep ends, or where the weights of a press come to. */
function stillAt(ex) {
  return putsDown(ex) ? { t: 0, solid: downSolid(ex, END_SEC) } : { at: 0, ring: [], t: 0, solid: { k: 0, back: false } };
}
/** When a workout cut short began, if its day is done all the same (week-plan.ts joined). */
const countedAt = (row: Parameters<typeof rootOf>[0]|null): number|null => store.sessions.find((s) => row && s.joined && s.at === rootOf(row))?.at ?? null;
/** Longer than any way of putting the weights down takes, seconds. */
const END_SEC = 60;

/** @param o not: it isn't to count (not-counted.ts) */
function end({ not = false }: {not?: boolean} = {}) {
  if (!run) return;
  sheetOff();
  goOff();
  const { session, demo, dayId, watch: counted, past = [] } = run, kit = gearNext(run),
    workout = { ...heldToday(run.workout, session), earlier: lastDone(goneToday()) };
  clearInterval(run.timer);
  releaseWakeLock();
  const { partOf = null } = run;
  if (run.buddy) buddy.closing();
  const times = { startedAt: session.startedAt ?? Date.now(), endedAt: session.endedAt ?? Date.now(), setsPlanned: session.view(0).setsTotal, awayMs: session.awayMs };
  const sum: ReturnType<typeof summarize> & {spent?: ReturnType<typeof run.pace.spent>} = summarize(workout, session.log, kit, times);
  if (!demo && run.pace) sum.spent = run.pace.spent();
  let kept = true, saved = null, row = null, ending = null;
  if (!demo && sum.setsDone > 0) {
    const before = { ...store.lifts };
    const lift = { dayId, name: sum.name, at: sum.at, ...(partOf && { partOf }), coached: true, minutes: sum.minutes, setsDone: sum.setsDone, setsPlanned: sum.setsPlanned, reps: sum.reps, upCount: sum.upCount, ...(sum.spent?.planned && { spent: sum.spent }), lifts: sessionLifts(sum) };
    const next = liftUpdates(workout, nextForWorkout(workout, session.log, kit), before);
    const detail = { ...liftDetail(workout, Object.fromEntries(Object.entries<object>({ ...before, ...next }).map(([ex, v]) => [ex, { ...before[ex], ...v }])), session, before), setsPlanned: sum.setsPlanned };
    kept = store.addSession(lift, next, detail, { asWritten: Boolean(workout.sore) });
    looked = HERE;
    ending = pendingFrom({ session, workout, sum, before, after: store.lifts, kit });
    if (counted && kept) watch.ended(ending);
    row = { ...lift, ...detail };
    goes = [row, ...goes.filter((r) => r.at !== row.at)];
    saved = keepLift(store, liftRows, row); // also when the value had no room: the rows have room of their own
  }
  isHere(false);
  if (!demo && kept) dropOpen(phone); // only now: it reads back, or there was nothing in it. On a full phone it stays open, to finish again
  const against = demo ? [] : againstLast(past, session.log, { at: sum.at, dayId, items: row?.items });
  const line = resultLine(sum, against, EXERCISES), beat = beatsOf(against);
  const left = () => (row && kept && !finish.isNot() ? stillLeft() : null);
  const bye = () => { const o = left(); return o ? restWords(o, Date.now()).say : goodbye(nextWorkout({ ...store.data, sessions: store.sessions }, Date.now())); }, upNext = !demo && sum.setsDone ? bye() : '';
  const first = [counted && sum.setsDone > 0 ? STOP_LINE : '', upNext ? '' : finishLine(sum)].filter(Boolean).join(' '); // the watch is still recording: that first. What was done stands on the screen, so it is said only when nothing is next
  const rates = !demo && kept && sum.setsDone > 0;
  if (run.buddy) buddy.finished(first, rates ? { hurt: () => lateHurt(), not: finish.not, rate: finish.rate, rated: finish.rated, open: finish.openSet, fix: finish.fixSet, log: finish.log, look: finish.look, lift: finish.lift } : null, upNext ? bye : null); // how hard it was, then the goodbye; it stays on a little for what should change next time
  else speaker.say([first, upNext].filter(Boolean).join(' '), PRIORITY.step);
  buddy.drawReport();
  run = null;
  drawStill(null);
  pairOver($('pair-over'), null);
  sureOff();
  $('live').hidden = true;
  showDone({ workout, log: session.log, kit, times, demo, kept, dayId, rates, endedAt: session.endedAt, row, ending, spent: sum.spent, line, beat, steps: session.steps }, { sum, saved, not });
  const from = placeOf(here()).name;
  go('#done', { replace: !['start', 'lift'].includes(from) }); // in the workout's place: Back from here is the first screen, not a workout that is over
  updates.look(); // nothing looked during the lift
}

/** What next time's weights are worked out with: the gear of every day, also after a day with other dumbbells (ADR 0161). */
const gearNext = ({ demo, kit }: { demo: boolean, kit: import('./shapes.ts').Kit }) => (demo ? kit : store.data.kit);
/** The workout with what was told of it late, that it hurt: a page loaded again then says the same weights. */
const asTold = (workout: object, ending: Pending|null) => (ending?.sore ? { ...workout, items: ending.items, sore: true } : workout);
/** They tell on the finish page that something hurt (buddy-doubt.ts). */
let lateHurt = () => {};
/** By lift, how it beat its last time. */
const beatsOf = (against) => Object.fromEntries(against.filter((a) => a.beat).map((a) => [a.ex, a.beat]));

/** What a count put right did to a lift's weight next time. @returns next: that weight, null where it stayed */
function newWeight<T extends object>(ex: string, does: () => T|null): T & {next: number|null}|null {
  const was = store.lifts[ex]?.weight, done = does(), now = store.lifts[ex]?.weight;
  return done && { ...done, next: now > 0 && now !== was ? now : null };
}

/** The workout just finished: as it ends, and again after a refresh, from what this tab kept of it (done-again.ts). It is saved already. */
/* d.steps and d.line: an older version kept neither, and a workout ended in it is still shown whole. */
function showDone(d, { sum = Object.assign(summarize(d.workout, d.log, d.kit, d.times), d.spent && { spent: d.spent }), saved = null, not = false }: { sum?: any; saved?: any; not?: boolean } = {}) {
  keepDone(d);
  const { demo, kept, dayId, kit, rates, row } = d;
  const plan = demo ? null : view();
  let of = sum, up = plan, words = null;
  /** What of it is shown over all its goes: drawn again when their sets are read, for a page opened on it or ended right after it opened. */
  drawDone = () => {
    const now = Date.now(), me = d.row, others = me ? goes.filter((r) => r.at !== me.at) : [];
    const still = me && kept ? openNow(now, [me, ...others]) : null, mine = me ? others.filter((r) => !r.discarded && (r.at === me.partOf || (r.partOf && r.partOf === me.partOf))) : [];
    words = still && still.at === rootOf(me) ? restWords(still, now) : null;
    const all = mine.length ? [...mine, me].toSorted((a, b) => a.at - b.at) : null, day = all ? wholeDay(all, of, kit) : of;
    const against = all && againstLast(wholeRows(others.filter((r) => rootOf(r) !== rootOf(me))), all.flatMap((r) => r.log), { at: rootOf(me), dayId, items: all.flatMap((r) => r.items) });
    const beat = against ? beatsOf(against) : d.beat, line = against ? resultLine(day, against, EXERCISES) : d.line ?? resultLine(sum);
    const rest = words || all ? { ...words, menu: menuOf(all ?? [me], words && still, kit, beat) } : {};
    const vm = summaryView(day, { demo, kept, dayId, next: up?.after ?? '', due: up?.due, counted: countedAt(me), beat, rest });
    drawSummary(vm, kit);
    const steps = [...mine.toSorted((a, b) => a.at - b.at).flatMap((r) => r.log.filter((l) => l.kind === 'work')), ...(d.steps ?? d.log)];
    openEnd({ steps, log: d.log, title: vm.title, line, at: `Done at ${clockAt(d.endedAt ?? Date.now())}${all ? `, ${all.length} visits` : ''}` }, framed());
    finish.rest(words?.next ?? '');
  };
  $('rir-row').replaceChildren();
  showDemo(null);
  $('stage').hidden = true;
  drawDone();
  $('sum-more').open = demo || !rates; // nothing above it, or it says why it isn't saved
  $('pick').hidden = true;
  $('summary').hidden = false;
  const ending = d.ending ?? null;
  /** A set put right on this page, one that never got its count or one that got the wrong one: the weights for next time follow it, and a refresh shows it so. */
  const fix = (i, reps, was?) => {
    const done = newWeight(d.log[i].ex, () => shown(saveSet(store, ending, i, reps, was)));
    watch.recount();
    return done;
  };
  watchTook = (r) => void (d.ending === ending && shown(r) && finish.recheck());
  lateHurt = () => {
    const done = ending && !ending.sore ? saveHurt(store, ending) : null;
    if (done) shown({ ...done, log: d.log }); // no count changed: what the coach holds open about one stays open (fix-talk.ts)
  };
  const shown = (done: ReturnType<typeof saveSet>) => {
    if (!done) return null;
    of = Object.assign(done.sum, sum.spent && { spent: sum.spent });
    up = view();
    keepDone(Object.assign(d, { log: done.log, row: done.lift, workout: asTold(d.workout, ending) }));
    drawDone();
    return { row: done.lift, saved: done.lift && keepLift(store, liftRows, done.lift) };
  };
  finish.show(rates ? { at: sum.at, endedAt: d.endedAt, name: sum.name, row, saved, ...(ending && { sets: unspoken(d.log), fix, log: () => d.log }), hears: Boolean(buddy.hears()), not, wasNot: Boolean(d.not), rest: words?.next } : null);
}

/* ---------- voice health ---------- */

function voiceNote(h) {
  tell($('voice-note'), h === 'ok' ? '' : h === 'unsupported' ? 'This browser has no voice: watch the screen for the rest clock.' : buddy.hears() ? 'I can hear you but not talk yet. Touch anything once.' : 'The voice stopped. Tap any button to wake it.', { urgent: true });
}

const updates = setupUpdateNote({
  isActive: () => Boolean(run), // a lift is on, or the made-up one
  isHeld: () => ['summary', 'usual', 'body', 'tech', 'gear', 'progress-sheet', 'week-panel', 'settings-panel', 'position'].some((id) => !$(id).hidden), // reps still to save, or a card being read
});
void workerHere(); // network-first, so a deploy never mixes old and new modules
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') newDay(); else awaySince ||= Date.now(); });
globalThis.addEventListener?.('pageshow', newDay);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && run) holdWakeLock(() => Boolean(run), () => {}); });
globalThis.addEventListener?.('beforeunload', (e) => {
  if (!run || run.demo || run.follows || run.session.phase === 'ready') return;
  keep();
  e.preventDefault(); // Chrome asks before the back button leaves a workout, as it does on a ride
});
wirePick();
wireOpen();
wireLeft();
wireLive();
wireLiftCtl();
wireTechnique();
wirePosition();
wireGear({ store, canOpen, plan: () => ({ s: { ...store.data, lifts: store.lifts, sessions: store.sessions, now: Date.now(), away: null }, today: vm.today.id }), onChange: drawPick, onFirst: () => { store.setPrefs({ gearSeen: true }); drawPick(); } });
const linked = dayFromQuery(globalThis.location?.search, store.data.days);
if (linked) {
  const at = new URL(location.href);
  at.searchParams.delete('look'); // used once: a reload tomorrow, or after the lift, is not asking for that day again
  globalThis.history?.replaceState(history.state, '', at);
}
drawPick();
const due = vm.rows.find((d) => d.today);
if (linked && (linked !== due?.id || due.state === 'done')) pullIn(linked); // a link opens it, whatever day it is
if (!inWorkout()) look(); // the screen the address names; one in a workout waits for goOn
goOn();
watch.check();
globalThis.addEventListener?.('domestique:came', () => { if (!run && $('summary').hidden) { waits.plan(false); drawAgain(); } }); // a lift from another device (home/follow.ts)
globalThis.addEventListener?.('domestique:round', ({ detail }) => { const first = roundDid === null; roundDid = detail.did === 'kept' ? roundDid : detail.did; if (first && !run && !$('pick').hidden) { waits.plan(false); drawPick(); } });
globalThis.addEventListener?.('storage', (e) => { if (e.key === K.strength && !run && $('summary').hidden) drawAgain(); }); // changed in another tab, or his own plan came there
if (whoseNow()?.waits && !run) { // signed in, and nothing here yet: his own plan before any other (Eric, Dec 29)
  waits.plan(true);
  setTimeout(() => waits.plan(false), PLAN_MS);
}
tookIn = takeIn(store, liftRows);
// The list knows that one may be open before its sets are read: nothing is shown in between, or the first screen would change under their finger
if (!run && !loadOpen(phone) && store.data.sessions.some((s) => s.coached && s.setsDone < s.setsPlanned && Date.now() < closesAt(rootOf(s)))) {
  waits.left(true);
  const show = () => waits.left(false);
  readGoes().then(show, show);
  setTimeout(show, WAIT_MS);
} else readGoes();
tookIn.then(() => liftRows && finishLeaving(phone, liftRows, store)).then((late) => { if (late && !run && $('summary').hidden) drawPick(); progress.look(); }); // nothing on the page waits for it but the progress screen, if the address opens it
$('start').disabled = false; // only now is everything behind it
document.documentElement.dataset.ready = 'strength';
globalThis.dispatchEvent?.(new Event('domestique:booted')); // the boot guard in strength.html stands down
