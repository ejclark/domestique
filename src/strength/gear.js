/**
 * "Your gear": one picture card a kit piece, naming the parts the lift
 * cards' words assume (blind beginner rounds stumbled on the dumbbell's
 * dial and cradle, the leg attachment's pegs, roller and pivot, the bench's
 * notches, the EZ bar's bends and clips, the two bands). Same card as the
 * technique sheet: a 200 x 200 picture with a numbered title bar, parts
 * named by labelled leaders (the cue boxes' look), and a caption band of
 * one or two short lines, each led by the word it explains ("Dial: ...").
 * Pure: primitives here, drawings in gear-draw.js, SVG via card.js toSvg,
 * PNG via tools/strength/frames.mjs --gear. Shown from the program screen
 * (gear-ui.js): a compact row near the top until it has been opened once,
 * then a button under today's plan.
 */
import { PIC, FULL_H, CAP_LINES, CAP_CHARS, wrap, cueBox, toSvg, esc } from './card.js';
import { FLOOR } from './figure.js';
import { PIECES, list } from './kit.js';
import { DEFAULT_KIT, fixedOf } from './library.js';
import { dumbbellCard, lightCard, benchCard, legCard, positionsCard, ezCard, bandsCard, DB, BENCH, LEGS, EZB, BAND } from './gear-draw.js';

const LINE = 13;
const CAP_SIZE = 11;

/**
 * The cards, in the order a beginner meets the kit. parts: the named
 * parts, each a label box (word, its first line's baseline-left at `at`,
 * \n for a second line; name: how the words list says it, if not the
 * label) with a leader to the part (`to`). lines: the caption sentences.
 */
export const GEAR = [
  {
    id: 'dumbbells', floor: true, title: 'Adjustable dumbbells', kit: 'SelectTech 552 dumbbells (5 to 52.5 lb)', draw: dumbbellCard,
    parts: [
      { word: 'dial,\neach end', name: 'dial (one on each end)', at: [6, 56], to: DB.dialL },
      { word: 'plates', at: [48, 90], to: DB.plates },
      { word: 'cradle', at: [118, 160], to: DB.cradle },
    ],
    // r7: never drop one, with the reason, so it isn't read as banning the Stuck? bailout
    lines: ['Dials: set both in the cradle, lift straight up.', 'Shake-test: no plate moves.', 'Never drop one: it breaks the dials.'],
  },
  {
    // r7: the light lifts name "the fixed 8 lb dumbbells"; a card shows which ones those are
    id: 'light-dumbbells', title: 'Fixed dumbbells', kit: 'the fixed 8 and 15 lb dumbbells', draw: lightCard,
    parts: [],
    lines: ['Fixed: a pair of 8 lb and a pair of 15 lb.', 'No dial: pick the pair shown on the lift.'],
  },
  {
    id: 'bench', floor: true, title: 'Bench notches', kit: 'the bench (back pad and seat)', draw: benchCard,
    parts: [
      { word: 'back pad', at: [126, 160], to: BENCH.back },
      { word: 'seat', at: [74, 172], to: BENCH.seat },
    ],
    lines: ['Back pad: count up from flat (0°); the 2nd notch up is 30°.', 'Seat: one notch up is 10°.'],
  },
  {
    id: 'leg-attachment', floor: true, title: 'Leg attachment', kit: 'the bench\'s leg extension and leg curl attachment', draw: legCard,
    parts: [
      { word: 'pegs: plates\ngo here', name: 'pegs (plates go here)', at: [118, 172], to: LEGS.peg },
      { word: 'pivot', at: [92, 52], to: LEGS.pivot },
      { word: 'lower\nroller', at: [42, 172], to: LEGS.roller },
      { word: 'upper\nroller', at: [140, 52], to: LEGS.upper },
      { word: 'handle', at: [44, 78], to: LEGS.handle },
    ],
    lines: ['Pegs: a plate on each, clips on.', 'Pivot: knee lines up here.', 'Lower roller: extensions. Upper roller: curls.'],
  },
  {
    id: 'leg-positions', title: 'Extension or curl', kit: 'the leg attachment, its two ways', draw: positionsCard,
    parts: [],
    lines: ['Same lever: sit for extensions, face down for curls.', 'Both: back to 15°, seat down 15°.'],
  },
  {
    id: 'ez-bar', title: 'EZ bar', kit: 'the EZ bar, plates and spring clips', draw: ezCard,
    parts: [
      { word: 'outer bends', at: [18, 62], to: EZB.outer },
      { word: 'inner bends', at: [56, 150], to: EZB.innerL },
      { word: 'plates', at: [130, 62], to: EZB.plate },
      { word: 'clip', at: [154, 150], to: EZB.clip },
    ],
    lines: ['Outer bends: the wider grip; inner bends: closer.', 'Clips: tight against the plates, each end.'],
  },
  {
    id: 'bands', title: 'Bands', kit: 'the medium and heavy bands', draw: bandsCard,
    parts: [
      { word: 'medium\n(lighter)', at: [72, 98], to: BAND.medium },
      { word: 'heavy\n(harder)', at: [76, 164], to: BAND.heavy },
      { word: 'handle', at: [8, 92], to: BAND.handle },
    ],
    // r8: "hold the two together" was unclear: one handle of each band in each hand
    // (the picture's labels already say medium is lighter, heavy harder)
    lines: ['Both bands: in each hand, hold one handle of each band, so they pull side by side.', 'Handles: one on each end.'],
  },
];

/** A part's name in words: its own name, else its label on one line. */
export const partName = (p) => p.name ?? p.word.replace(/\n/g, ' ');

/** The cards of what they have, their own pairs named on the one that shows them; all of them while they have nothing with a card. @param {object} [kit] */
export function cardsFor(kit = DEFAULT_KIT) {
  const own = new Set(PIECES.filter((p) => kit[p.id]).flatMap((p) => p.cards));
  const pairs = [...fixedOf(kit)].sort((a, b) => a - b);
  const cards = GEAR.filter((g) => own.has(g.id)).map((g) => (g.id !== 'light-dumbbells' ? g : { ...g, kit: `the fixed ${list(pairs)} lb dumbbells`, draw: () => lightCard(pairs), lines: [pairs.length > 3 ? `Fixed: ${pairs.length} pairs, ${pairs[0]} to ${pairs.at(-1)} lb.` : `Fixed: ${list(pairs.map((lb) => `a pair of ${lb} lb`))}.`, g.lines[1]] }));
  return cards.length ? cards : GEAR;
}

/** A gear card by id. */
export const gearFor = (id) => GEAR.find((g) => g.id === id) ?? null;
/** A card's number on its badge (1, 2, ...). */
export const gearBadge = (g) => String(GEAR.findIndex((x) => x.id === g.id) + 1);
/**
 * A card's file stem for review pictures: the badge number first, so a folder
 * listed by name (the blind rounds' strip) reads 1..7 in the sheet's order
 * (fix list r8: the strip ran 7,3,1,6,4,5,2 because it sorted by id).
 */
export const gearStem = (g) => `gear-${gearBadge(g)}-${g.id}`;

/** A named part: its box, a leader from the box's nearest edge, a dot on the part. */
export function partShapes(part) {
  const box = cueBox(part);
  const t = part.to;
  const edge = [Math.min(Math.max(t[0], box.x), box.x + box.w), Math.min(Math.max(t[1], box.y), box.y + box.h)];
  return [
    { k: 'line', pts: [edge, t], w: 1.8, c: 'text' },
    { k: 'circle', at: t, r: 3.4, c: 'text', stroke: 'bg', sw: 1.2 },
    { k: 'rect', x: box.x, y: box.y, w: box.w, h: box.h, rx: 4, c: 'bg', stroke: 'rule', sw: 1 },
    ...box.lines.map((s, i) => ({ k: 'text', at: [box.x + 4, part.at[1] + 1.5 + i * LINE], s, size: 11, c: 'text', anchor: 'start', weight: 800 })),
  ];
}

/** The caption's lines: each sentence starts a line; a lead before ':' (within 16 characters) is drawn cyan. */
export function captionLines(g) {
  const out = [];
  for (const s of g.lines) {
    const colon = s.indexOf(':');
    const lead = colon > 0 && colon < 16 ? s.slice(0, colon + 1) : '';
    wrap(s, CAP_CHARS).forEach((line, i) => {
      const own = i === 0 && lead && line.replace(/\u00a0/g, ' ').startsWith(lead);
      out.push(own ? { lead, s: line.slice(lead.length) } : { lead: '', s: line });
    });
  }
  return out;
}

/** A gear card as primitives: frame, floor, picture, named parts, title bar, caption band. */
export function gearScene(g) {
  const P = [
    { k: 'rect', x: 1.5, y: 1.5, w: PIC - 3, h: FULL_H - 3, rx: 10, c: 'bg', stroke: 'rule', sw: 1 },
    ...(!g.floor ? [] : [{ k: 'line', pts: [[6, FLOOR], [PIC - 6, FLOOR]], w: 1.5, c: 'rule' }]),
    ...g.draw(),
  ];
  for (const part of g.parts) P.push(...partShapes(part));
  P.push({ k: 'circle', at: [17, 17], r: 11, c: 'cyan' });
  P.push({ k: 'text', at: [17, 21.5], s: gearBadge(g), size: 13, c: 'ink', anchor: 'middle', weight: 800 });
  P.push({ k: 'text', at: [34, 22], s: g.title, size: 14, c: 'text', anchor: 'start', weight: 800 });
  P.push({ k: 'line', pts: [[6, PIC + 1], [PIC - 6, PIC + 1]], w: 1, c: 'rule' });
  captionLines(g).forEach((l, i) => P.push({ k: 'text', at: [6, PIC + 15 + i * LINE], s: l.s, ...(l.lead ? { lead: l.lead, lc: 'cyan' } : {}), size: CAP_SIZE, c: 'text', anchor: 'start', weight: 700 }));
  return P;
}

/** A gear card in words (alt text and the sheet's list): title, the parts it names, its lines. */
export function gearDescribe(g) {
  const parts = g.parts.map(partName).join(', ');
  return [`${gearBadge(g)}, ${g.title}: ${g.kit}`, parts ? `Named: ${parts}` : '', ...g.lines].filter(Boolean).join('. ').replace(/\.\./g, '.');
}

/** A gear card as an SVG string (the technique sheet's card size, so its CSS ratio fits). */
export function gearSvg(g) {
  return `<svg class="st-fig" viewBox="0 0 ${PIC} ${FULL_H}" role="img" aria-label="${esc(gearDescribe(g))}" font-family="Manrope, ui-sans-serif, system-ui, sans-serif">${gearScene(g).map(toSvg).join('')}</svg>`;
}

/** The program screen's two ways in: a compact row near the top (until opened once), a button under the plan. */
export const GEAR_ROW = 'New to this gear? 30-second look';
export const GEAR_ROW_SUB = 'dials, notches, pegs, clips, bands';
export const GEAR_LATER = 'Your gear: change it, or see what each part is called';
export const GEAR_META = 'What each part is called';

/** The gear sheet's cards as a view model (the page draws it; toText reads it for blind lifters). @param {object} [kit] */
export function gearView(kit = DEFAULT_KIT) {
  const own = cardsFor(kit);
  return {
    screen: 'gear',
    title: 'Your gear',
    meta: GEAR_META,
    cards: own.map((g) => `${gearBadge(g)} ${g.title}`),
    steps: own.map((g) => ({ label: g.title, text: [g.parts.length ? `Named: ${g.parts.map(partName).join(', ')}.` : '', ...g.lines].filter(Boolean).join(' ') })),
  };
}

export { CAP_LINES };
