/**
 * The body map's drawing: our own mannequin, front or from behind, in a 200-wide box. One colour job each (body.css):
 * cyan = the picked area, or the one the map leans toward; the rest brighten as more of their share of the week is done.
 * areaAt() reads where a thumb landed, so gaps, hands and edges go to the nearest area instead of nowhere.
 */
import { AREAS } from './areas.ts';

export const BOX = { x: 10, y: 0, w: 180, h: 366 };

/** Half a body each (x up to 100); drawn twice, mirrored. 'rest' parts belong to no area. */
const PARTS: Record<string, Record<string, string[]>> = {
  front: {
    back: ['M97 60 L97 68 L66 72 Q82 66 88 56z'],
    chest: ['M97 74 L97 104 Q80 114 65 101 Q61 92 74 77z'],
    legs: ['M69 167 Q84 182 97 189 Q98 224 88 254 L72 254 Q60 210 69 167z'],
    core: ['M97 109 L97 160 L84 160 Q79 138 80 114 Q90 114 97 109z', 'M76 114 Q75 138 80 160 L73 158 Q67 134 66 107z'],
    rest: ['M97 165 L97 184 Q84 178 71 164z'],
  },
  behind: {
    back: ['M97 52 L97 104 L72 75 Q88 68 90 54z', 'M69 80 L97 109 L97 143 L82 135 Q68 112 66 88z', 'M97 148 L97 164 L75 160 Q80 148 82 140z'],
    legs: ['M97 169 L97 198 Q80 204 70 190 Q68 176 73 165z', 'M69 197 Q84 209 96 203 Q97 230 88 256 L72 256 Q63 226 69 197z'],
  },
  both: {
    shoulders: ['M66 74 Q46 74 43 98 Q52 100 60 92 Q64 84 72 76z'],
    arms: ['M42 102 Q51 104 58 98 Q58 122 50 140 L38 138 Q35 120 42 102z'],
    legs: ['M74 277 L88 277 Q92 304 84 342 L76 342 Q66 306 74 277z'],
    rest: ['M37 143 L50 145 Q47 168 37 184 L28 181 Q29 160 37 143z', 'M27 186 L36 189 Q36 202 28 204 Q21 200 27 186z', 'M73 259 L88 259 L87 272 L75 272z', 'M76 346 L85 346 Q88 356 84 360 L66 360 Q66 354 76 346z'],
  },
};

/** The side that shows an area: the back only from behind, the chest and the core only from the front, the rest from either. */
export const sideFor = (area, now = 'front') => (area === 'back' ? 'behind' : ['chest', 'core'].includes(area) ? 'front' : now);

/** The area under a point on the figure, in its own units. Never nothing. */
export function areaAt(x, y, side) {
  const out = Math.abs(x - 100);
  const beside = out >= (y < 98 ? 34 : 39) && !(y >= 165 && out < 50); // past the trunk, but not the outside of a thigh
  if (y < 210 && beside) return y < 98 ? 'shoulders' : 'arms';
  if (y >= 163) return 'legs';
  if (side === 'behind') return 'back';
  return y < 109 ? 'chest' : 'core';
}

const HEAD = '<g data-m="rest" data-tone="none"><circle cx="100" cy="26" r="19"/><rect x="91" y="46" width="18" height="14" rx="4"/></g>';
const twice = (d) => `<path d="${d}"/><path d="${d}" transform="translate(200 0) scale(-1 1)"/>`;

/**
 * The figure as SVG for one workout (the Today page): what it trains most is lit, what else it trains is half lit.
 * @param sets areas.ts setsIn()
 */
export function workoutSvg(sets: Record<string, number>) {
  const most = Object.keys(sets).reduce((a, b) => (sets[b] > sets[a] ? b : a));
  const side = sideFor(most);
  const tone = (a: string) => (!(sets[a] > 0) ? 'none' : a === most ? 'aim' : 'part');
  const parts = [PARTS[side], PARTS.both].flatMap((set) => Object.entries(set)).map(([a, ds]) => `<g data-m="${a}" data-tone="${tone(a)}">${ds.map(twice).join('')}</g>`).join('');
  const words = `Trains ${Object.keys(sets).filter((a) => sets[a] > 0).sort((a, b) => sets[b] - sets[a]).map((a) => AREAS[a].name.toLowerCase()).join(', ')}, most first.`;
  return `<svg class="st-bm" viewBox="${BOX.x} ${BOX.y} ${BOX.w} ${BOX.h}" role="img" aria-label="${words}">${HEAD}${parts}</svg>`;
}

/** Where each of the library's muscles is on the drawing: which side, whose part, and which of that part's shapes. */
const MUSCLES = {
  chest: [['front', 'chest', 0]], core: [['front', 'core', 0], ['front', 'core', 1]], back: [['behind', 'back', 1]], glutes: [['behind', 'legs', 0]], hamstrings: [['behind', 'legs', 1]],
  quads: [['front', 'legs', 0]], calves: [['behind', 'legs', 2]], shoulders: [['front', 'shoulders', 0]], 'rear-delts': [['behind', 'shoulders', 0]], biceps: [['front', 'arms', 0]], triceps: [['behind', 'arms', 0]],
};
/** What a lift works, the main one first: at most two, the names a lifter uses. @param ex library.ts */
export const worksOf = ({ muscles, also = [] }: {muscles: string[], also?: string[]}) => [...muscles, ...also].slice(0, 2);

/** Muscles on the body, front and back side by side, each in its tone (body.css), the rest plain. @param tones by muscle */
const musclesSvg = (tones: Record<string, string>) => ['front', 'behind'].map((side) => {
  const lit = Object.fromEntries(Object.entries(tones).flatMap(([m, tone]) => (MUSCLES[m] ?? []).filter(([s]) => s === side).map(([, a, k]) => [`${a}${k}`, tone])));
  const shapes = { ...PARTS.both, ...PARTS[side], legs: [...PARTS[side].legs, ...PARTS.both.legs], rest: [...(PARTS[side].rest ?? []), ...PARTS.both.rest] };
  const parts = Object.entries(shapes).map(([a, ds]) => ds.map((d, k) => `<g data-tone="${lit[`${a}${k}`] ?? 'none'}">${twice(d)}</g>`).join('')).join('');
  return `<svg class="st-bm" viewBox="24 4 152 358" aria-hidden="true">${HEAD}${parts}</svg>`;
}).join('');

/** One lift's muscles, in the chart's own green. */
export const worksSvg = (muscles: string[]) => musclesSvg(Object.fromEntries(muscles.map((m) => [m, 'works'])));
/** What a workout trained: the muscles its lifts are for, bright, and those that only helped, dim. @param worked summary.ts */
export const workedSvg = (worked: Record<string, 'main'|'helped'>) => musclesSvg(Object.fromEntries(Object.entries(worked).map(([m, how]) => [m, how === 'main' ? 'full' : 'some'])));

/** The six names' heights beside the figure (body.css stands them there), and the spot each one's line runs to on the sides that show it. */
const NAMES = {
  shoulders: { from: [10, 62], to: { front: [52, 88], behind: [52, 88] } },
  arms: { from: [10, 130], to: { front: [47, 122], behind: [47, 122] } },
  core: { from: [10, 200], to: { front: [86, 142] } },
  chest: { from: [190, 62], to: { front: [122, 92] } },
  back: { from: [190, 130], to: { behind: [120, 116] } },
  legs: { from: [190, 215], to: { front: [122, 220], behind: [122, 220] } },
};
/** Can this side of the body show the area? */
export const showsOn = (area, side) => Boolean(NAMES[area].to[side]);
/** A line from each name to its part, a dot at the part. */
const leads = (side, picked) => Object.entries(NAMES).filter(([a]) => showsOn(a, side)).map(([a, { from, to }]) =>
  `<g class="st-bm-lead"${a === picked ? ' data-on="true"' : ''}><path d="M${from.join(' ')}L${to[side].join(' ')}"/><circle cx="${to[side][0]}" cy="${to[side][1]}" r="2.6"/></g>`).join('');

/** The figure as SVG. picked: the tapped area (ringed and lit); with none, the nudge is lit. named: a line from each name beside it to its part. */
export function bodySvg(view, { side = 'front', picked = null, named = false }: { side?: string; picked?: any; named?: boolean } = {}) {
  const lit = picked ?? view.nudge;
  const tone = (a) => (a === lit ? 'aim' : a === 'rest' || !view.areas[a].done ? 'none' : view.areas[a].share >= 0.67 ? 'full' : 'some');
  let parts = '';
  let ring = '';
  for (const set of [PARTS[side], PARTS.both]) for (const [a, ds] of Object.entries(set)) {
    const shapes = ds.map(twice).join('');
    parts += `<g data-m="${a}" data-tone="${tone(a)}">${shapes}</g>`;
    if (a === picked) ring += shapes;
  }
  const words = `Your body ${side === 'behind' ? 'from behind' : 'from the front'}. ${lit && AREAS[lit] ? `Lit: ${AREAS[lit].name.toLowerCase()}. ` : ''}${Object.keys(AREAS).map((a) => `${AREAS[a].name} ${Math.round(view.areas[a].share * 100)}% of its week`).join(', ')}.`;
  return `<svg class="st-bm" viewBox="${BOX.x} ${BOX.y} ${BOX.w} ${BOX.h}" role="img" aria-label="${words}">${HEAD}${parts}${ring ? `<g class="st-bm-ring">${ring}</g>` : ''}${named ? leads(side, picked) : ''}</svg>`;
}

/** Where the tape goes, on the same mannequin: close up on the part, a cyan band round it, its end hanging. The lifter's right is on the left, as in a mirror turned round. */
const TAPES = {
  arm: { box: '18 66 100 72', lit: 'arms', band: 'M38 118 Q48 125 58.5 119', end: 'M56 121 L62 131' },
  chest: { box: '38 58 124 89', lit: 'chest', band: 'M62 95 Q100 108 138 95', end: 'M118 101 L124 113' },
};
export function tapeSvg(part: 'arm'|'chest') {
  const t = TAPES[part];
  const parts = [PARTS.front, PARTS.both].flatMap((set) => Object.entries(set)).map(([a, ds]) => `<g data-tone="${a === t.lit ? 'some' : 'none'}">${ds.map(twice).join('')}</g>`).join('');
  return `<svg class="st-bm" viewBox="${t.box}" role="img" aria-label="${part === 'arm' ? 'The tape round the right upper arm, halfway down, the arm hanging' : 'The tape level round the chest, under the arms'}">${HEAD}${parts}<g class="st-bm-tape"><path d="${t.end}"/><path d="${t.band}"/><path class="st-bm-ticks" d="${t.band}"/></g></svg>`;
}
