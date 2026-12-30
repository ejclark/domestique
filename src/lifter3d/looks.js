/**
 * The looks of the gym, as numbers only: colors, how rough things are, and the lights. LOOK is the one in use; the
 * others are kept for the next contest (rounds and scores: README). Green is always good work and is not a look's to change.
 *   back: the picture behind everything, [middle, edge], and where its glow sits (shares of the picture)
 *   floor: { color, mat: the matte gym mat he trains on, fleck 0..1, tile metres or 0, near and far: where it starts and ends fading into the dark }
 *   key, rims: { color, power, at }. sky: light from all round { above, below, power }. front: a soft lamp that goes with the camera, so what it swings round to is never in the dark. room: what steel reflects { power, warm }
 *   under: how dark the touch shadows are. gear: colors and roughness. body: the lifter's own colors, only if the look changes them
 */
const LOOKS = {
  /** What the first press was filmed in, on the new gear. */
  first: {
    back: { mid: 0x02050b, edge: 0x02050b, at: [0.5, 0.5] }, floor: { color: 0x141d33, fleck: 0, tile: 0, near: 0.4, far: 4.2 },
    key: { color: 0xfff4e6, power: 2.5, at: [-0.9, 3.5, 1.9] }, rims: [{ color: 0x86aaff, power: 2.2, at: [2.6, 2.2, -3] }, { color: 0x86aaff, power: 1.1, at: [-3, 1.4, -2.4] }],
    sky: { above: 0x9db4e8, below: 0x0a0f1c, power: 0.22 }, room: { power: 0.38, warm: 0 }, exposure: 1.05, under: 0,
    gear: { stand: [0x6d778c, 0.62], pad: [0x1d2740, 0.55], board: [0x10141f, 0.8], steel: [0x7f8dab, 0.38, 0.75], dark: [0x151b29, 0.6], bright: [0xdfe6f2, 0.3, 0.85], plate: [0x8894ad, 0.42, 0.35] },
  },
  /** A dark studio: a soft glow behind him, a cool edge light, near-neutral steel. */
  studio: {
    back: { mid: 0x1c2740, edge: 0x04070e, at: [0.5, 0.44] }, floor: { color: 0x141c2e, mat: 0x232b3b, fleck: 0, tile: 0, near: 0.9, far: 4.4 },
    key: { color: 0xfff1df, power: 3, at: [-1.2, 3.6, 1.7] }, rims: [{ color: 0x9dbcff, power: 3, at: [2.4, 2.3, -3] }, { color: 0x9dbcff, power: 1.6, at: [-3, 1.5, -2.2] }],
    sky: { above: 0xd3d9e6, below: 0x3a3f4c, power: 0.8 }, front: 0.7, room: { power: 0.6, warm: 0 }, exposure: 1, under: 0.75,
    gear: { stand: [0x6d778c, 0.62], pad: [0x141a28, 0.42], board: [0x0d1018, 0.8], steel: [0x59637a, 0.42, 0.6], dark: [0x0d1119, 0.75], bright: [0xe6ebf4, 0.24, 0.95], plate: [0x868c99, 0.5, 0.2] },
  },
  /** The garage with its lights on (Eric, Dec 27; docs/palette.md): near-black blue at the edges, one warm lamp behind him, gray iron. The lamp on his skin is the studio's, so he is the same man. */
  garage: {
    back: { mid: 0x3a2a1c, edge: 0x04070d, at: [0.5, 0.36] }, floor: { color: 0x15181f, mat: 0x252830, fleck: 0, tile: 0, near: 0.9, far: 4.4 },
    key: { color: 0xfff1df, power: 3, at: [-1.2, 3.6, 1.7] }, rims: [{ color: 0xffdcb0, power: 2.7, at: [2.4, 2.5, -3] }, { color: 0xc3d0e8, power: 1.4, at: [-3, 1.5, -2.2] }],
    sky: { above: 0xd3d9e6, below: 0x3a3f4c, power: 0.8 }, front: 0.7, room: { power: 0.6, warm: 0.6 }, exposure: 1, under: 0.75,
    gear: { stand: [0x59626f, 0.62], pad: [0x161a22, 0.42], board: [0x0d1016, 0.8], steel: [0x575d68, 0.42, 0.6], dark: [0x0e1117, 0.75], bright: [0xe6ebf4, 0.24, 0.95], plate: [0x858a94, 0.5, 0.2] },
    body: { cloth: 0x2e3a4a, band: 0x7c8a9c },
  },
  /** A real gym at night: flecked rubber tiles, black vinyl, charcoal steel, one warm lamp overhead. */
  rubber: {
    back: { mid: 0x1e1f24, edge: 0x060708, at: [0.5, 0.4] }, floor: { color: 0x191a1d, mat: 0x2a2b2f, fleck: 0, tile: 0, near: 1.2, far: 4.6 },
    key: { color: 0xffe3c2, power: 3.4, at: [-0.6, 3.8, 1.4] }, rims: [{ color: 0xcfe0ff, power: 2.4, at: [2.6, 2.4, -2.8] }, { color: 0xffd9b0, power: 1.1, at: [-3, 1.7, -2] }],
    sky: { above: 0xe2ddd6, below: 0x45413c, power: 0.85 }, front: 0.7, room: { power: 0.65, warm: 0.5 }, exposure: 1, under: 0.85,
    gear: { stand: [0x6d778c, 0.62], pad: [0x17181b, 0.38], board: [0x0c0c0e, 0.8], steel: [0x3c3f46, 0.45, 0.55], dark: [0x0b0b0d, 0.8], bright: [0xf0f0ee, 0.22, 1], plate: [0x2c2e33, 0.55, 0.1] },
    body: { skin: 0xc49a7c, cloth: 0x39465f, band: 0x8a94a8, hair: 0x231a14, shoe: 0xf0efec },
  },
  /** Night sport on TV: strong lights from behind draw his whole edge, the front stays soft. */
  broadcast: {
    back: { mid: 0x16305a, edge: 0x03060d, at: [0.5, 0.36] }, floor: { color: 0x12203c, mat: 0x1d2b47, fleck: 0, tile: 0, near: 0.8, far: 3.8 },
    key: { color: 0xffffff, power: 2.3, at: [-2, 2.8, 2.6] }, rims: [{ color: 0xd8e6ff, power: 6, at: [2.2, 2.7, -2.6] }, { color: 0xd8e6ff, power: 4.5, at: [-2.8, 2.2, -2.4] }],
    sky: { above: 0xb9c8ee, below: 0x303a50, power: 0.7 }, front: 0.6, room: { power: 0.75, warm: 0 }, exposure: 0.95, under: 0.75,
    gear: { stand: [0x6d778c, 0.62], pad: [0x0f1626, 0.35], board: [0x0a0e18, 0.8], steel: [0x8b97b0, 0.32, 0.8], dark: [0x0b0f18, 0.75], bright: [0xffffff, 0.2, 1], plate: [0x2b3550, 0.4, 0.3] },
  },
  /** A museum figure: one matte light body and pale gear on a dark plinth, light from all round, hardly any shine. */
  plaster: {
    back: { mid: 0x2a2e38, edge: 0x0a0b0f, at: [0.5, 0.45] }, floor: { color: 0x2a2e38, mat: 0x3a3f4b, fleck: 0, tile: 0, near: 0.8, far: 4 },
    key: { color: 0xfff6ea, power: 2.2, at: [-1.4, 3.6, 2] }, rims: [{ color: 0xffffff, power: 1.5, at: [2.6, 2.4, -2.8] }],
    sky: { above: 0xffffff, below: 0x565a66, power: 1.15 }, room: { power: 0.3, warm: 0 }, exposure: 0.95, under: 0.9,
    gear: { stand: [0x6d778c, 0.62], pad: [0x59606f, 0.8], board: [0x3b404b, 0.9], steel: [0x8a909e, 0.75, 0], dark: [0x30343d, 0.9], bright: [0xc7ccd6, 0.6, 0.1], plate: [0x6d7485, 0.75, 0] },
    body: { skin: 0xd9d2c8, cloth: 0x47556f, band: 0x8a94a8, hair: 0x4a4540, shoe: 0xefece6 },
  },
};
export { LOOKS };
export const LOOK = 'garage';
