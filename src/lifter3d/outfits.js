/**
 * What the lifter can wear, as plain data: lifter.wear('red-black') or lifter.wear({ shorts: 0x223344 }). No three.js here.
 * A color is a number, or the name of one of the look's own colors (COLOR in lifter.js), so `plain` follows the look.
 *   shoe:     { shape, and a color for each slot of that shape (SHAPES) }
 *   shorts, waist: colors. stripe: a color down the outside of each leg of the shorts, or null
 *   socks:    { color, high: metres off the floor or null for the body's own, ring: color, rings: up to 2 of [metres under the top, how wide] }
 *   headband: a color, or null for none
 *   top: null, or the tank { cloth, mark: colors, worn, heart, back, chalk: how much of each (tank.js wear) }
 * Colors keep clear of the ones that teach: work green, warning red, amber. Red cloth is deep and never at the ankle, where the
 * warning light may show. Shapes, color sets and names are our own: nobody's team, brand or number.
 */
export const SHAPES = {
  low: ['side', 'collar', 'tongue', 'laces', 'sole', 'tread'],
  high: ['toe', 'side', 'heel', 'collar', 'stay', 'tongue', 'laces', 'sole', 'tread'], // stay: the strip the lace holes are in
};
const NIGHT = 0x111a30;
export const OUTFITS = {
  plain: { shoe: { shape: 'low', side: 'cloth', collar: 'cloth', tongue: 'band', laces: 'shoe', sole: 'shoe', tread: NIGHT }, shorts: 'cloth', waist: 'band', stripe: null, socks: { color: 'band', high: null, ring: null, rings: [] }, headband: null },
  'red-black': {
    shoe: { shape: 'high', toe: 0x23262e, side: 0x7a1f2a, heel: 0x23262e, collar: 0x23262e, stay: 0x23262e, tongue: 0x7a1f2a, laces: 0xe6e8ee, sole: 0xe6e8ee, tread: 0x23262e },
    shorts: 0x23262e, waist: 0x7a1f2a, stripe: 0x7a1f2a, socks: { color: 0x2b2e37, high: 0.215, ring: 0xc9ccd4, rings: [[0.014, 0.007]] }, headband: 0x7a1f2a,
  },
  'blue-red-stripe': {
    shoe: { shape: 'high', toe: 0x2a4d92, side: 0xe4e7ee, heel: 0x2a4d92, collar: 0x2a4d92, stay: 0x7a1f2a, tongue: 0xe4e7ee, laces: 0xe4e7ee, sole: 0xe4e7ee, tread: 0x7a1f2a },
    shorts: 0x2a4d92, waist: 0xe4e7ee, stripe: 0x7a1f2a, socks: { color: 0xe4e7ee, high: 0.215, ring: 0x2a4d92, rings: [[0.012, 0.007], [0.026, 0.007]] }, headband: 0xe4e7ee,
  },
  'orange-navy': {
    shoe: { shape: 'high', toe: 0xa3441d, side: 0x26365f, heel: 0xa3441d, collar: 0x26365f, stay: 0x26365f, tongue: 0xa3441d, laces: 0xe9e4da, sole: 0xe9e4da, tread: 0xa3441d },
    shorts: 0xa3441d, waist: 0x26365f, stripe: 0x26365f, socks: { color: 0xe9e4da, high: 0.215, ring: 0x26365f, rings: [[0.014, 0.012]] }, headband: 0x26365f,
  },
};
/** The tank he comes in: dark blue green, washed many times, the bars small over his heart and large in the cloth's own tone on his back, chalk where he wipes his hand. */
export const TANK = { cloth: 0x0f4650, mark: 0x9fc3c4, worn: 0.8, heart: 0.85, back: 0.55, chalk: 1 };
/** What the app's choice is called, and what it puts on him: `tank` for everybody who hasn't chosen, `bare` for those who would rather see the muscles. */
export const TOPS = { tank: { top: TANK }, bare: { top: null } };
/** A whole outfit from a name, or from data that says only what differs from plain. */
export function outfit(want = 'plain') {
  const o = typeof want === 'string' ? OUTFITS[want] ?? TOPS[want] : want, { plain } = OUTFITS;
  if (!o) throw new Error(`no outfit called ${want}: ${Object.keys(OUTFITS).join(', ')}`);
  const shape = o.shoe?.shape ?? 'low'; if (!SHAPES[shape]) throw new Error(`no shoe shape called ${shape}: ${Object.keys(SHAPES).join(', ')}`);
  const shoe = { shape, ...Object.fromEntries(SHAPES[shape].map((s) => [s, o.shoe?.[s] ?? plain.shoe[s] ?? plain.shoe.side])) };
  return { top: null, ...plain, ...o, shoe, socks: { ...plain.socks, ...o.socks } };
}
