/**
 * Holds a lift's drawings to its technique sheet: rep frames, the still cards of the same moments, the set-up cards a
 * sheet names, the Don't card, the small view from above and the grip. Pure; the ruler is technique-measure.js.
 *
 * misses(move, sheet) -> [{ lift, check, guards, part, fault, reads, wants, at }], worst reading of each check, [] when all hold.
 */
import { MEASURES, picture, solid, between } from './technique-measure.js';
import { STANCES } from '../../src/strength/ink-stance.js';
import { gripOf } from '../../src/strength/grips.js';
import { backCard, cardsOf, farCard, jointsOf } from '../../src/strength/card.js';
import { BACK_T } from '../../src/strength/teaching/index.js';

/** The moments a check looks at: 20 frames of a stretch, plus the way-back still when the stretch covers it. */
export function moments(at, move) {
  if (!Array.isArray(at)) return [at];
  const [a, b] = at;
  const back = backCard(move);
  const inside = move.cards[back] && a <= BACK_T && b >= BACK_T;
  return [...Array.from({ length: 21 }, (_, i) => a + ((b - a) * i) / 20), ...(inside ? [back] : [])];
}
const both = ['near', 'far'];
const off = (v, { min = -Infinity, max = Infinity }) => Math.max(min - v, v - max, 0);
const round = (v) => Math.round(v * (Math.abs(v) < 3 ? 100 : 1)) / (Math.abs(v) < 3 ? 100 : 1);
/** A check's name: what it measures and when. */
export const nameOf = (c) => `${c.measure} at ${Array.isArray(c.at) ? c.at.join(' to ') : c.at}${c.side ? ` (${c.side})` : ''}`;
const range = ({ min, max }) => (min === undefined ? `up to ${max}` : max === undefined ? `${min} or more` : `${min} to ${max}`);

/** True of every lift: an arm solved in depth is still an arm's length (the far one is nudged off its shoulder on purpose, for depth). */
const EVERY = [{ at: [0, 1], measure: 'limbOff', max: 0.6, side: 'near', guards: 'joint', part: 'arm', fault: 'an arm longer or shorter than an arm' }];

export function misses(move, sheet, { loads = 0 } = {}) {
  const out = [];
  const add = (check, more) => out.push({ lift: move.id, check, ...more });
  for (const c of [...sheet.checks, ...EVERY]) {
    let worst = null;
    let read = 0;
    for (const at of moments(c.at, move)) {
      const p = picture(move, at, { loads });
      for (const side of c.side ? [c.side] : both) {
        const v = MEASURES[c.measure](p, side);
        if (Number.isNaN(v)) continue;
        read++;
        const by = off(v, c);
        if (by > 0 && (!worst || by > worst.by)) worst = { by, v, at, side };
      }
    }
    const about = { guards: c.guards, part: c.part, fault: c.fault, wants: range(c) };
    if (!read && !EVERY.includes(c)) add(nameOf(c), { ...about, reads: 'nothing: this picture cannot show it', at: c.at });
    else if (worst) add(nameOf(c), { ...about, reads: `${round(worst.v)} (${worst.side} side)`, at: typeof worst.at === 'number' ? round(worst.at) : worst.at });
  }
  // the hands: the drawn grip is the one the sheet names
  const g = gripOf(move.id);
  const want = sheet.hold ?? {};
  if (g.grip !== want.grip || (want.press ?? g.press) !== g.press) add('grip', { guards: 'joint', part: 'wrist', fault: 'the hand holds it another way than the words say', reads: `${g.grip} ${g.press ?? ''}`.trim(), wants: `${want.grip} ${want.press ?? ''}`.trim(), at: 'every picture' });
  // the second view a sheet asks for is drawn: how far the elbows open on the same joints, from above or from the feet (angled.js), from the front on the panel (ink-stance.js)
  const two = sheet.views.second;
  if (two && !(two.view === 'above' ? (move.angled && jointsOf(move, 1).near.z) || move.ahead : STANCES[move.id])) add(`second view: ${two.view}`, { guards: 'both', part: 'the picture', fault: `it hides ${two.shows}`, reads: 'not drawn', wants: `a view from ${two.view === 'above' ? 'above' : 'the front'}`, at: two.at });
  // the Don't card shows its fault
  if (sheet.dont && move.cards.mistake) {
    const p = picture(move, 'mistake', { loads });
    const v = (sheet.dont.side ? [sheet.dont.side] : both).map((s) => MEASURES[sheet.dont.measure](p, s)).filter((x) => !Number.isNaN(x));
    if (!v.length || v.every((x) => off(x, sheet.dont) > 0)) add(`dont shows ${sheet.dont.measure}`, { guards: 'joint', part: 'the fault', fault: 'the picture of the mistake does not show it', reads: v.map(round).join(', ') || 'nothing', wants: range(sheet.dont), at: 'mistake' });
  }
  // the small view from above says the angle that is drawn beside it
  for (const id of cardsOf(move)) {
    const above = move.cards[id]?.inset?.above;
    if (above === undefined || id === 'mistake') continue;
    const S = solid(jointsOf(move, id));
    const drawn = between(S.near.upper, S.torso.map((x) => -x));
    if (Math.abs(drawn - above) > 12) add(`view from above on ${id}`, { guards: 'joint', part: 'elbow', fault: 'the small view gives an angle the big one does not draw', reads: `${above} written, ${round(drawn)} drawn`, wants: 'the same angle, within 12', at: id });
  }
  return out;
}

/** What every sheet has to hold, as a list of what is missing. */
export function gaps(sheet, sources, move) {
  const out = [];
  const no = (what) => out.push(`${sheet.id}: ${what}`);
  const phases = move.starts === 'bottom' ? ['in', 'start', 'up', 'top', 'lowering', 'end', 'out'] : ['in', 'start', 'lowering', 'bottom', 'up', 'end', 'out'];
  for (const p of phases) if (!sheet.phases?.[p]) no(`no words for "${p}"`);
  if (!sheet.job) no('says nothing about what the lift is for');
  if (!sheet.honest) no('does not say what nobody has shown');
  if (!sheet.dont) no('does not say what the Don\'t card must show');
  if (!sheet.views?.main?.shows) no('names no view');
  const two = sheet.views?.second;
  if (two && !(two.view && two.why && two.shows && two.at !== undefined)) no('has a second view with no reason');
  if (!sheet.checks.some((c) => c.guards !== 'muscle')) no('protects no joint');
  if (!sheet.checks.some((c) => c.guards !== 'joint')) no('keeps no work on the muscle');
  for (const c of sheet.checks) {
    const n = nameOf(c);
    if (!MEASURES[c.measure]) no(`${n}: no such measure`);
    if (c.min === undefined && c.max === undefined) no(`${n}: no limit`);
    if (c.aim !== undefined && off(c.aim, c) > 0) no(`${n}: aims outside its own limits`);
    if (!['joint', 'muscle', 'both'].includes(c.guards)) no(`${n}: does not say what it protects`);
    if (!c.fault || !c.why || !c.part) no(`${n}: no fault, reason or body part`);
    for (const s of c.src) if (!sources[s]) no(`${n}: no source ${s}`);
    if (c.backing === 'ours') continue;
    const who = new Set(c.src.map((s) => sources[s] && (sources[s].kind === 'coaching' ? new URL(sources[s].url).host : s))); // two pages of one body are one voice; two studies are two
    if (!c.src.length) no(`${n}: names no source and is not marked ours`);
    else if (c.guards !== 'muscle' && who.size < 2 && !c.one) no(`${n}: a joint check on one source, and no reason why (one)`);
  }
  return out;
}
export { farCard };
