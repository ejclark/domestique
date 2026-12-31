/**
 * One question at a time on the workout's screen, over whatever the moment shows. Before the first set it is the whole screen, and
 * everything the coach asks out loud is on it, big, with what can be said back: what hurts (hurt-ask.js), beside a body to point at,
 * then what they usually lift, a picture a lift, filling in as it is heard. In a workout it is a raise that is a lot (limits-live.js):
 * a line and its buttons, and so is anything else the coach asks in a rest (buddy-asks.js). And the same check beside a weight typed before Start. The words come from the rule files; this only draws them.
 */
import { typedLimit } from './limits.js';
import { AREAS } from './areas.js';
import { BOX, areaAt, bodySvg } from './body-map.js';
import { shortName } from './buddy-words.js';
import { stillPic } from './stills.js';
import { moveFor } from './technique.js';
import { usualIn } from './heard.js';
import { HEARD_NOTE, JOINTS, NOTE } from './hurt-ask.js';
import { usualRows } from './usual-ui.js';

const SURE = 'Tap again to delete';
/** A tap this soon after a question appears was meant for what was there before (main.js settles its own buttons the same way). */
const SETTLE_MS = 600;
const make = (tag, className, textContent = '') => Object.assign(document.createElement(tag), { className, textContent });
const button = (label, className, fn) => {
  const b = make('button', className, label);
  b.type = 'button';
  b.addEventListener('click', fn);
  return b;
};

/** "Say “no” or “my shoulder”": answers that work. @param {string[]} words */
export const sayThis = (words) => (words.length ? `Say ${words.map((w) => `“${w}”`).join(' or ')}` : '');

/** The body, front and back, what hurts lit; a tap on it names the part, as its button does. */
function body(sore, on, onPick) {
  const areas = Object.fromEntries(Object.keys(AREAS).map((a) => [a, { done: sore.includes(a) ? 1 : 0, share: sore.includes(a) ? 1 : 0 }]));
  const box = make('div', 'st-ask-body');
  box.setAttribute('aria-hidden', 'true'); // the buttons say the same
  box.append(...['front', 'behind'].map((side) => {
    const fig = make('div', 'st-ask-fig');
    fig.innerHTML = bodySvg({ areas, nudge: null }, { side, picked: on });
    if (onPick) {
      fig.addEventListener('click', (e) => {
        const r = fig.getBoundingClientRect();
        const a = areaAt(BOX.x + ((e.clientX - r.left) / r.width) * BOX.w, BOX.y + ((e.clientY - r.top) / r.height) * BOX.h, side);
        onPick(a);
      });
    }
    return fig;
  }));
  return box;
}

/** What the last answer did to the day: the lifts that are out, and the ones that got lighter, from one weight to the other. */
function newsBox({ title, lifts }) {
  const box = make('div', 'st-ask-news');
  const row = (label, names) => {
    const p = make('p', 'st-ask-lifts');
    p.append(make('span', '', label), make('b', '', names.join(', ')));
    return names.length ? [p] : [];
  };
  const same = lifts.filter((l) => l.same).map((l) => l.name);
  box.append(make('p', '', title),
    ...row('Lighter', lifts.filter((l) => l.to).map((l) => `${l.name} ${l.from}\u00a0→\u00a0${l.to.replaceAll(' ', '\u00a0')}`)),
    ...row('Not today', lifts.filter((l) => l.out).map((l) => l.name)),
    ...row('Same', same.length ? [...same.slice(0, -1), `${same.at(-1)}. Skip one if it hurts`] : []));
  return box;
}

/** One lift's picture, its name and its weight: filled in by voice, or picked here. */
function liftTile(r, onPick) {
  const move = moveFor(r.ex);
  const tile = make('label', 'st-ask-tile');
  const pic = make('span', 'st-ask-pic');
  pic.innerHTML = move ? stillPic(move) : '';
  pic.setAttribute('aria-hidden', 'true');
  const lb = make('b', '');
  const pick = make('select', '');
  pick.setAttribute('aria-label', `${r.name}, pounds`);
  pick.append(...['', ...r.weights].map((w) => Object.assign(make('option', '', w === '' ? 'Not sure' : `${w} lb`), { value: String(w) })));
  pick.addEventListener('change', () => onPick(`usual:${r.ex}:${pick.value}`));
  const words = make('span', 'st-ask-name', r.name);
  const each = make('small', '', r.counted.replace(' in', '').replace('one dumbbell', 'one hand').replace(/^lb,? /, 'lb\n'));
  const weight = make('span', 'st-ask-lb');
  weight.append(lb, each);
  tile.append(pic, words, weight, pick);
  /** @param {number|null} w */
  const fill = (w) => {
    lb.textContent = w ? String(w) : '';
    tile.dataset.on = String(Boolean(w));
    if (pick.value !== String(w ?? '')) pick.value = String(w ?? '');
  };
  return { ex: r.ex, tile, fill };
}

/**
 * @param {HTMLElement} host @param {{onPick: (id: string) => void, onWipe: () => void}} o
 * @returns {(q: object|null) => void} draws a question (questionOf), or none. What is heard while it is up goes in without drawing it again
 */
export function askBox(host, { onPick, onWipe }) {
  let shown = '';
  let hear = () => {};
  /** Before the first set: the question, how to answer it, the answers, and beside them the body or the lifts. */
  function whole(q, live) {
    const pick = (id) => live(() => onPick(id));
    const line = make('p', 'st-ask-line', q.line);
    const say = make('p', 'st-ask-say');
    const top = make('div', 'st-ask-top');
    if (q.news) top.append(newsBox(q.news));
    top.append(line, say);
    const ways = make('div', 'st-ask-ways');
    ways.append(...q.buttons.map(([id, label]) => {
      const b = button(label, id === q.main ? 'st-primary' : AREAS[id] ? 'st-ask-part' : '', pick(id));
      if (JOINTS[id]) b.append(make('small', '', JOINTS[id]));
      b.dataset.sore = String(Boolean(q.sore?.includes(id)));
      return b;
    }));
    ways.dataset.parts = String(q.buttons.some(([id]) => AREAS[id]));
    const foot = make('div', 'st-ask-foot');
    if (q.back) foot.append(button(`‹ ${q.back[1]}`, 'st-ghost', pick(q.back[0])));
    if (q.sub) foot.append(make('p', 'st-sub', q.sub));
    if (q.wipe) {
      const w = button(q.wipe, 'st-ghost st-ask-wipe', live(() => { if (w.textContent === SURE) onWipe(); else w.textContent = SURE; }));
      foot.append(w);
    }
    const tiles = (q.lifts ?? []).map((r) => liftTile(r, onPick));
    const board = make('div', 'st-ask-board');
    board.append(...tiles.map((t) => t.tile));
    hear = ({ hearing, told }) => {
      const now = { ...told, ...(tiles.length && hearing ? usualIn(hearing) : null) };
      const words = hearing ? `“${hearing}”` : q.say;
      if (say.textContent !== words) say.textContent = words;
      say.dataset.heard = String(Boolean(hearing));
      for (const t of tiles) t.fill(now[t.ex] ?? null);
    };
    return tiles.length ? [top, board, ways] : [body(q.sore, q.on, q.point ? (a) => pick(a)() : null), top, ways, foot];
  }
  /** In a workout: a line and its buttons. */
  function small(q, live) {
    const box = make('div', 'st-ask-ways');
    box.dataset.n = String(q.buttons.length);
    box.append(...q.buttons.map(([id, label], k) => button(label, k || q.plain ? '' : 'st-primary', live(() => onPick(id)))));
    const line = make('p', 'st-ask-line', q.choice ? q.line.slice(0, -q.choice.length) : q.line);
    if (q.choice) line.append(make('span', 'st-ask-choice', q.choice)); // what the buttons say again: a phone's rest has no room for it
    return [line, ...(q.say ? [make('p', 'st-ask-say', q.say)] : []), box];
  }
  return (q) => {
    host.hidden = !q;
    const { hearing = '', told = {}, ...rest } = q ?? {};
    const key = q ? JSON.stringify(rest) : '';
    if (key !== shown) {
      shown = key;
      hear = () => {};
      const at = Date.now();
      const live = (fn) => () => { if (Date.now() - at >= SETTLE_MS) fn(); };
      host.dataset.first = String(Boolean(q?.first));
      host.dataset.kind = q?.kind ?? '';
      host.replaceChildren(...(!q ? [] : q.first ? whole(q, live) : small(q, live)));
    }
    hear({ hearing, told });
  };
}

/** Each lift by the name the coach is sure to hear (heard.js usualIn): what a tile is called is what they will say. */
const heard = (ex) => shortName({ ex });
/** The weights picked by tap, as the line that says the same out loud. @param {Record<string, number>} picks */
export const usualLine = (picks) => Object.entries(picks).map(([ex, w]) => `${heard(ex)} ${w}`).join(', ') || 'not sure';
/** The question itself, on the screen: a pair of dumbbells has two numbers, and it wants the one in each hand. */
const USUAL_LINE = 'What do you usually lift for 10 reps, in each hand?';

/**
 * What the screen asks now, if anything.
 * @param {{hurt?: object|null, limits?: object|null, picks?: Record<string, number>, kit?: object, session?: object}} run
 * @param {{view?: object|null, hears?: boolean}} [coach] who asks out loud: what it is hearing (Buddy.view), and whether its microphone works
 */
export function questionOf({ hurt = null, limits = null, picks = {}, kit = null, session = null }, { view = null, hears = false } = {}) {
  const h = hurt?.view();
  const say = (words) => (!view ? '' : hears ? sayThis(words) : 'Tap your answer');
  if (h && hurt.shows) return { kind: 'warm', line: h.title, say: hears ? say(h.say) : '', buttons: h.options, plain: true }; // the warm-up (warm-up.js): its two ways, none brighter
  if (h && hurt.inRest) return { line: h.title, buttons: h.options, plain: true }; // where they felt a lift, asked in a rest (lesson/felt.js): a line and its answers, like the limits
  if (h) {
    const point = h.options.some(([id]) => AREAS[id]);
    return { first: true, kind: 'hurt', line: h.title, say: h.say.length ? say(h.say) : '', sub: hears ? h.sub.replace(NOTE, HEARD_NOTE) : h.sub, buttons: h.options, main: ['move', 'where'].includes(hurt.step) ? null : h.options[0][0], back: h.back, wipe: h.wipe, news: h.news,
      sore: hurt.sore, on: hurt.step === 'move' ? hurt.area : null, point, hearing: view?.hearing ?? '' };
  }
  if (view?.usual && session?.phase === 'ready') {
    const told = { ...view.usual.told, ...picks };
    const any = Object.keys(told).length > 0; // one is in: another, or on to the first lift
    return { first: true, kind: 'usual', line: USUAL_LINE, say: any ? (hears ? `Got it. Say another lift, or “that’s all”` : 'Pick another, or start') : say(['bench press 40', 'not sure']),
      lifts: usualRows(kit).map((r) => ({ ...r, name: heard(r.ex), on: null })), buttons: [['usual', any ? 'That’s all, start' : 'Not sure, start light']], main: any ? 'usual' : null,
      hearing: view.hearing, told };
  }
  const l = limits?.view() ?? null;
  if (l || !view?.ask) return l;
  const { line, words, free, buttons } = view.ask; // what the coach has just asked out loud (buddy-asks.js)
  return { kind: 'coach', plain: true, line, say: `${say(words)}${free ? ', or nothing' : ''}`, buttons: buttons.map(([id, label]) => [`coach:${id}`, label]) };
}

/**
 * A weight typed on the edit screen: kept at once, or asked about first when it is a big jump.
 * @param {HTMLElement} row the lift's row, where the question goes @param {{ex: string, lb: number, was: object, history: object, kit: object, keep: (lb: number) => void}} o
 */
export function typedWeight(row, { ex, lb, was, history, kit, keep }) {
  row.querySelector?.('.st-typed')?.remove();
  const over = typedLimit(ex, lb, { was, history, kit });
  if (!over) return keep(lb);
  const box = make('div', 'st-typed');
  const ways = make('div', 'st-ask-ways');
  ways.dataset.n = '2';
  for (const [w, label] of [[over.safe, `${over.safe} instead`], [lb, `${lb} anyway`]]) {
    const b = make('button', '', label);
    b.type = 'button';
    b.addEventListener('click', () => keep(w));
    ways.append(b);
  }
  box.append(make('p', '', over.line), ways);
  box.setAttribute('role', 'status');
  row.append(box);
}
