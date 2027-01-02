/**
 * The page of "Practice the position" (position.ts says what each step is, ../lifter3d/way-in/scene.ts draws him). It opens from a lift's how-to and has its own
 * address. Every step is a button and a word: Next, Again, a step by its name; "next", "again", "back", "stop". The microphone is on only while this is open,
 * only after they came here by a tap, and what it hears is matched here and kept nowhere. With no 3D, or while it is slow to come, a still of him at the end of that step stands there (position-pics.ts).
 */
import { wears } from './wears.ts';
import { after, asksFor, begin, flows, LESSONS, mirrored, nextWords, partOf, roundOf, roundWords, stepsOf, teaches } from './position.ts';
import { asked, handheld, noCard, state as lifter } from './in3d.ts';
import { stepPic } from './position-pics.ts';
import { standsStill } from './technique-ui.ts';
import { go, here, leave, onPlace, placeOf, positionHash } from './places.ts';
import { Listener } from '../talk-listen.ts';
import { holdWakeLock, releaseWakeLock } from '../wake.ts';
import { say as tell } from '../kit/say/said.ts';

const $ = (id) => document.getElementById(id);
/** A word is taken as it comes in, and comes in once more as a finished line, this much later at most: that is not a second ask. */
const TWICE_MS = 4000;
const HEARD = { next: 'Heard “next”', again: 'Heard “again”', back: 'Heard “back”', rep: 'Heard “the rep”', in: 'Heard “start over”' };
const EARS = { listening: 'Say “next”, “again” or “back”', blocked: 'Microphone blocked: use the buttons', 'no-mic': 'No microphone: use the buttons', offline: 'I can’t hear you offline: use the buttons', unsupported: 'This browser can’t listen: use the buttons', off: 'Microphone off' };

let at = null; // where they are, or null: closed
let t = 0; // seconds into the move of this step
let shown = null; // the scene: { lift, way, lessons }
let flat = false; // a still stands in for him
let late: ReturnType<typeof setTimeout>|0 = 0; // the timer for a slow one
let ear = null, byTap = false, taken = null, raf = 0, was = 0, told: ReturnType<typeof setTimeout>|0 = 0;

const say = (words, yes = false) => { tell($('position-ears'), words); $('position-ears').dataset.heard = String(yes); };

/** Everything but the picture. */
function draw() {
  const steps = stepsOf(at), s = steps[at.step];
  $('position-round').textContent = roundWords(at);
  $('position-say').textContent = s.say;
  $('position-more').textContent = [s.more, !flat && s.live].filter(Boolean).join(' ');
  if (flat) still();
  $('position-next').textContent = nextWords(at);
  $('position-part').textContent = partOf(at) === 'in' ? 'Just the rep' : 'Getting in';
  $('position-steps').replaceChildren(...steps.map((x, i) => {
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: x.name, className: 'st-ghost' });
    if (i === at.step) b.setAttribute('aria-current', 'step');
    b.addEventListener('click', () => act(i));
    return b;
  }));
}

/** A word or a button. */
function act(what) {
  if (!at) return;
  const to = after(at, what);
  if (!to) return close();
  if (shown && !flows(at, to, shown.lessons[stepsOf(at)[at.step].part].settled(t))) melt();
  at = to; t = 0;
  draw();
}

function heard(text, whole) {
  const what = asksFor(text), now = Date.now(), twice = taken?.what === what && now - taken.at < TWICE_MS;
  if (!what || !at) return;
  taken = whole ? null : twice ? taken : { what, at: now };
  if (twice) return;
  act(what);
  if (!at || !HEARD[what]) return;
  say(HEARD[what], true);
  clearTimeout(told); told = setTimeout(() => at && ear?.on && say(EARS.listening), 1800);
}
function listen(on) {
  ear?.stop(); ear = null;
  $('position-mic').dataset.state = on ? 'on' : 'off';
  $('position-mic').setAttribute('aria-pressed', String(on));
  $('position-mic').setAttribute('aria-label', on ? 'Microphone on: tap to turn it off' : 'Microphone off: tap to turn it on');
  if (!on) return say('Microphone off: tap it to go on by voice');
  const mine = new Listener({
    Recognition: globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition ?? null,
    onHeard: (text) => heard(text, true), onWords: (text) => heard(text, false), onSame: () => { taken = null; },
    onState: (s) => { if (ear !== mine) return; say(EARS[s] ?? ''); $('position-mic').dataset.state = s === 'listening' ? 'on' : s === 'off' ? 'off' : 'lost'; },
  });
  ear = mine;
  mine.start();
}

/* ---------- the picture ---------- */

const host = () => $('position-fig');
/**
 * What is left free round him, shares of the picture: his shoes and the line on the floor stay clear of its edge. Beside the words the whole of his way, back foot and all, stands
 * right of the middle: the words fill the other side, and a gap between them and him would be the only empty place on the page (Eric, Dec 27).
 */
const roomIn = ({ left, width, height }) => (left <= 60 ? [0.04, 0.04, 0.09, 0.05] : width > height * 0.88 ? [0.27, 0.11, 0.09, 0.05] : [0.12, 0.09, 0.09, 0.05]); // a narrow half: he keeps his size
/** Seconds one picture takes to melt into the next, where he would have to jump. */
const MELT = 0.45;
let melting = 0; // what is left of it
/** The picture that is up stays over the new one and fades. */
function melt() {
  const over = shown.over; if (standsStill() || !shown.scene.keep(over)) return;
  melting = MELT; over.style.opacity = '1';
}
/** The step they are at, as a still. A picture that can't be fetched leaves the words alone: never another step's. */
function still() {
  const file = stepPic(at); if (host().dataset.still === file) return;
  host().dataset.still = file; host().innerHTML = file;
  host().querySelector?.('img')?.addEventListener('error', (e) => e.target.remove());
}
/** He isn't there, and why; coming: he may still be, and then takes the still's place. */
function plain(why, coming = false) {
  shown = null; flat = true;
  host().dataset.state = coming ? 'late' : 'plain'; host().dataset.why = why;
  draw();
}
/** This long is a wait, longer is nothing to copy, ms: the still comes, and he takes over from it once he is there. */
const LATE_MS = 6000;
async function load(lift) {
  try {
    const how = asked(), none = how === 'off' ? 'off' : how === 'any' ? '' : noCard();
    if (none) return plain(none);
    host().dataset.state = 'loading';
    host().replaceChildren();
    late = setTimeout(() => at?.lift === lift && !shown && plain('slow to come', true), LATE_MS);
    const [{ makeWay }, { lessonOf, partsOf }] = await Promise.all([import('../lifter3d/way-in/scene.ts'), import('../lifter3d/way-in/lesson.ts')]);
    if (at?.lift !== lift) return;
    const canvas = document.createElement('canvas'), words = document.createElement('canvas'), over = document.createElement('canvas'), box = host().getBoundingClientRect(), { width, height } = box, size = [Math.round(width), Math.round(height)];
    const scene = await makeWay(canvas, lift, { width: size[0], height: size[1], room: roomIn(box), outfit: wears(), size: handheld() ? 'phone' : 'laptop', ...(lifter().man === 'drawn' && { man: false }), marks: words, font: getComputedStyle(document.body).fontFamily });
    if (at?.lift !== lift) return scene.stop();
    canvas.addEventListener('webglcontextlost', () => at && plain('the graphics card let go'));
    shown = { lift, scene, size, over, lessons: Object.fromEntries(partsOf(lift).map((p) => [p, lessonOf(scene.way, p)])) };
    clearTimeout(late);
    const stood = flat ? host().querySelector('img') : null;
    over.style.opacity = '0'; melting = 0;
    host().replaceChildren(canvas, words, over);
    if (stood) { stood.classList.add('st-pos-gone'); host().append(stood); setTimeout(() => stood.remove(), MELT * 1000); }
    if (flat) { flat = false; delete host().dataset.still; draw(); }
    host().dataset.state = 'on';
    t = 0; was = 0;
  } catch (e) { clearTimeout(late); if (at) plain(String(e?.message ?? e)); }
}
/** Seconds the line of light has been on the floor: it comes as he comes to rest on his knee, and stays for as long as his feet do. */
const lined = (part) => (part === 'kneel' ? t - shown.lessons.kneel.sec : 9);
function frame(now) {
  if (!at) return;
  raf = requestAnimationFrame(frame);
  const by = was ? Math.min((now - was) / 1000, 0.1) : 0; was = now;
  if (!shown) return;
  const { scene, lessons, over } = shown, box = host().getBoundingClientRect(), { width, height } = box, size = [Math.round(width), Math.round(height)], { part } = stepsOf(at)[at.step], l = lessons[part], still = standsStill();
  if (size[0] < 2 || size[1] < 2) return;
  if (size[0] !== shown.size[0] || size[1] !== shown.size[1]) { shown.size = size; scene.size(...size, roomIn(box)); }
  t += by; // with less motion he is where each part ends from its first moment
  if (melting > 0) { melting = Math.max(0, melting - by); const u = melting / MELT; over.style.opacity = String(u * u * (3 - 2 * u)); }
  const empty = !roundOf(at).bells;
  const m = l.at(still ? l.sec : t, { empty, calm: still ? t : null }), view = m.sides?.view ?? null;
  host().dataset.seen = String(Boolean(view)); if (view) host().dataset.view = view === 'front' ? 'From the front' : 'From the side';
  scene.put(m, { empty, mirrored: mirrored(at), rep: part === LESSONS[at.lift].rep, by: still ? 1000 : by * 1000, lined: still && part === 'kneel' ? 9 : lined(part), line: part !== 'out' });
  host().dataset.at = `${at.round}.${part}.${still || t >= l.sec ? 'held' : 'moving'}`; // for the check that walks through it
}

/* ---------- open and closed ---------- */

function show(lift) {
  if (at?.lift === lift) return;
  if (at) hide();
  at = begin(lift); t = 0; was = 0; leaving = false; flat = false; delete host().dataset.still;
  $('position-title').textContent = LESSONS[lift].name;
  for (const x of ['pick', 'tech', 'summary']) $(x).hidden = true;
  $('position').hidden = false;
  draw();
  load(lift);
  if (byTap) listen(true); else listen(false);
  byTap = false;
  holdWakeLock(() => Boolean(at), () => {});
  $('position-next').focus?.({ preventScroll: true }); // Enter and Space are Next
  if (globalThis.requestAnimationFrame) raf = requestAnimationFrame(frame);
}
function hide() {
  if (!at) return;
  at = null;
  globalThis.cancelAnimationFrame?.(raf);
  clearTimeout(told); clearTimeout(late);
  ear?.stop(); ear = null;
  shown?.scene.stop(); shown = null;
  releaseWakeLock();
  $('position').hidden = true;
}
/** Back to where it was opened from, once: the browser's step back comes a moment later, and a second tap in that moment would go two places back. */
let leaving = false;
const close = () => { if (!at || leaving) return; leaving = true; leave(); };

function look() {
  const { name, lift } = placeOf(here());
  if (name === 'position') show(lift); else hide();
  $('tech-position').hidden = !(name === 'how' && teaches(lift)); $('front-position').hidden = !(name === 'lift' && teaches(lift)); // its doors: on the lift, large, and on a link's how-to
}

/** Wire the screen and its door on the how-to (call once, before the page looks at its address). */
export function wirePosition() {
  onPlace(look);
  for (const door of ['tech-position', 'front-position']) $(door).addEventListener('click', () => { byTap = true; go(positionHash(placeOf(here()).lift)); });
  $('position-close').addEventListener('click', close);
  $('position-next').addEventListener('click', () => act('next'));
  $('position-again').addEventListener('click', () => act('again'));
  $('position-part').addEventListener('click', () => at && act(partOf(at) === 'in' ? 'rep' : 'in'));
  $('position-mic').addEventListener('click', () => listen(!ear));
  document.addEventListener?.('keydown', (e) => {
    if (!at || e.altKey || e.ctrlKey || e.metaKey) return;
    const what = { ArrowRight: 'next', ArrowLeft: 'back', Escape: 'done' }[e.key];
    if (what) { e.preventDefault(); act(what); }
  });
  document.addEventListener?.('visibilitychange', () => { if (document.visibilityState === 'visible' && at) { was = 0; holdWakeLock(() => Boolean(at), () => {}); } });
}
