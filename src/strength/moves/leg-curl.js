/**
 * Lying leg curl on the bench's leg attachment: the pad moved to its curl
 * spot and a plate on each peg first, then face down with the kneecaps
 * just off the end of the pad and the knees in line with the lever's
 * pivot, the pad on the backs of the ankles. The rep starts with the legs
 * long (a tiny bend, not locked), curls the heels up as far as the pad
 * allows, and lowers under control. The lower legs hang past the bench on
 * purpose (hangs() lists the feet for the foot check). Move file format:
 * docs/strength-moves.md. Cues are standard coaching cues; prone curls on
 * the plate-loaded pegs are from the maker's page (leg-attachment). How
 * the pad moves to its curl spot isn't on the maker's page, so it is drawn
 * generically.
 */
import { bench, leg, arm, blend, add, sub, mul, unit, lerp2, joints } from '../figure.js';
import { lever, hangs, pivotMark, swingOffInset, plateInHand, pegAt, kitNote, ghostPose } from '../figure-legs.js';

const BENCH = { x0: 10, x1: 128, y: 140 }; // the knees sit just past its end
const prone = (near, far, more = {}) => ({ face: -1, hip: [96, 129], lean: -90, upper: -90, head: -4, ...more, legs: { near, far }, arms: { near: arm([26, 152], -1), far: arm([30, 152], -1) } });

// the top: shins about upright over the knees, hips still down
// the thigh lies still on the pad; only the shin turns about the knee (deg on screen: 0 level, -90 upright)
const KNEE = [135.9, 131.8];
const shin = (deg, foot) => leg([KNEE[0] + 39.8 * Math.cos((deg * Math.PI) / 180), KNEE[1] + 39.8 * Math.sin((deg * Math.PI) / 180)], foot, 1);
const curled = prone(shin(-87, -40), shin(-83, -40));
// legs long with a tiny bend (not locked), toes pulled toward the shins
const straight = prone(shin(-2, 80), shin(1, 80));
// getting on (and off): face down first with straight legs, lying a little toward the head end so the
// heels sit short of the roller; then slide back until the roller rests just above the heels. (Lower legs
// hanging off the pad's end below the roller can't be done face down: the knee would bend backward.)
const heelsOut = { ...prone(leg([150, 132], 80, 1), leg([146, 132], 80, 1)), hip: Object.assign([71, 129], { out: true }) };
// the pad sits on the back of the lower calf, just above the heel (not on the
// Achilles tendon); the lever pivots at the knee
const pad = (n) => { const d = unit(sub(n.ankle, n.knee)); return add(lerp2(n.knee, n.ankle, 0.76), mul([d[1], -d[0]], 9)); };
const pivot = (j) => add(j.near.knee, [0, 3]);
const PIVOT = pivot(joints(straight));
const REST_PAD = pad(joints(straight).near); // the roller where it waits: just above the heels of the straight legs
// the standing steps draw the bench SHIFT units left so the lifter beside the attachment fits the frame
const SHIFT = -50;
const sh = (p) => add(p, [SHIFT, 0]);
const REST = { pivot: sh(PIVOT), pad: sh(REST_PAD) };
/** Where the roller sits for leg extensions: the lever's nearer hole (fix list r7: drawn generically). */
const EXT_HOLE = lerp2(REST.pivot, REST.pad, 0.45);

// set-up steps 1 and 2: standing past the attachment's end, bent at the hips, knees soft, facing the bench
const standing = (wrist, what) => ({ face: -1, hip: Object.assign([162, 116], { stand: what }), lean: -55, head: 22,
  legs: { near: leg([152, 177], 180, 1), far: leg([158, 177], 180, 1) }, arms: { near: arm(wrist, 1), far: arm(add(wrist, [3, -1]), 1) } });
const atRoller = standing(add(REST.pad, [4, -5]), 'roller');
const PLATE_AT = (j) => add(j.near.wrist, [-9, 2]); // the plate held by its rim, sliding onto the near peg
const atPeg = standing(add(pegAt(REST), [9, -2]), 'plates');
// set-up step 3: kneeling on the bench, hands down on the pad, about to walk them forward
const kneel = { face: -1, hip: [86, 94], lean: -75, head: 10, legs: { near: leg([121, 134], 0, 1), far: leg([117, 134], 0, 1) }, arms: { near: arm([36, 134], 1), far: arm([40, 134], 1) } };
/**
 * Close-up of the roller swap (top-left x, y; 88 x 104): the lever as a bar
 * from its pivot at the bench end, two holes, the roller dim at the hole
 * nearest the bench (extensions) and bright at the hole farthest from it
 * (curls), a cyan arrow between, the pin above the far hole. Fix list r8:
 * the 84-unit close-up read as tiny and "far hole" didn't say far from
 * what, so it is bigger and the label names the direction. How the real
 * roller moves isn't on the maker's page: drawn generically.
 */
const rollerInset = (x, y) => {
  const P = [{ k: 'rect', x, y, w: 88, h: 104, rx: 6, c: 'panel', stroke: 'rule', sw: 1 }];
  P.push({ k: 'text', at: [x + 44, y + 13], s: 'close-up', size: 9.5, c: 'text', anchor: 'middle', weight: 800 });
  const by = y + 50;
  P.push({ k: 'circle', at: [x + 11, by], r: 5.5, c: 'kit' }, { k: 'cap', a: [x + 11, by], b: [x + 82, by], w: 8, c: 'kit' });
  P.push({ k: 'text', at: [x + 5, by + 20], s: 'pivot', size: 9, c: 'sub', anchor: 'start', weight: 800 });
  for (const hx of [x + 40, x + 68]) P.push({ k: 'circle', at: [hx, by], r: 2.4, c: 'panel' });
  P.push({ k: 'circle', at: [x + 40, by], r: 11.5, c: 'none', stroke: 'ghost', sw: 3.4 });
  P.push({ k: 'circle', at: [x + 68, by], r: 11.5, c: 'none', stroke: 'kit', sw: 3.4 });
  // the pin: a T-handle above the far hole
  P.push({ k: 'line', pts: [[x + 68, by - 14], [x + 68, by - 26]], w: 2.8, c: 'cyan' }, { k: 'line', pts: [[x + 61, by - 26], [x + 75, by - 26]], w: 2.8, c: 'cyan' });
  P.push({ k: 'text', at: [x + 57, by - 21], s: 'pull pin', size: 10, c: 'cyan', anchor: 'end', weight: 800 });
  // slide: the hole nearest the bench -> the hole farthest from it, under the bar
  P.push({ k: 'line', pts: [[x + 40, by + 19], [x + 59, by + 19]], w: 2.8, c: 'cyan' }, { k: 'poly', pts: [[x + 67, by + 19], [x + 58, by + 13.5], [x + 58, by + 24.5]], c: 'cyan' });
  P.push({ k: 'text', at: [x + 58, by + 36], s: 'farthest from', size: 9, c: 'cyan', anchor: 'middle', weight: 800 });
  P.push({ k: 'text', at: [x + 58, by + 46], s: 'the bench', size: 9, c: 'cyan', anchor: 'middle', weight: 800 });
  return P;
};
/** The lever before anyone is on it, for the standing steps: roller pinned at the far hole. */
const standKit = (what) => {
  const P = [...bench({ ...BENCH, x0: BENCH.x0 + SHIFT, x1: BENCH.x1 + SHIFT }), ...lever({ ...REST, post: [BENCH.x1 + SHIFT - 2, 172], plate: false })];
  if (what === 'roller') {
    // the near hole (extensions), dim; the roller slid to the far hole and pinned
    P.push({ k: 'circle', at: EXT_HOLE, r: 6, c: 'panel', stroke: 'ghost', sw: 2.6 });
  } else {
    // the far peg already loaded (dim), the near peg bare: the plate is going on
    const pg = pegAt(REST);
    const mid = lerp2(REST.pivot, REST.pad, 0.5);
    P.push({ k: 'circle', at: add(pg, [-4, -4]), r: 9, c: 'panel', stroke: 'far', sw: 3.2 }, { k: 'line', pts: [mid, add(pg, [4, -1])], w: 3, c: 'kit' });
  }
  return P;
};

const cards = {
  // fix list r7: one numbered step a card, in order (1 roller to the curl spot, 2 plates, 3 lie down, 4 heels under)
  setup: {
    pose: straight,
    // no way-in loop (getin.js), like the leg extension: steps 1-2 stand beside a bench drawn further
    // left, so the bench would jump between steps; the four stills say it better
    loop: false,
    frames: [
      { pose: atRoller, say: 'Roller to the hole farthest from the bench',
        extra: () => rollerInset(4, 34) },
      { pose: atPeg, say: 'Plate on each peg, clips on', hold: (j) => ({ near: plateInHand(PLATE_AT(j)), far: [] }),
        extra: () => kitNote([8, 100], ['then a clip', 'on each peg'], add(pegAt(REST), [-8, -6])) },
      { pose: kneel, say: 'Kneel, walk hands forward, lie face down', behind: () => ghostPose(heelsOut),
        cues: [{ word: 'Knees on\nthe bench', part: 'knee', at: [116, 60] }, { word: 'Hands walk\nforward', part: 'hands', at: [34, 46] }], arrows: [{ a: [34, 124], b: [6, 124], bow: 0 }] },
      { pose: straight, say: 'Slide back until the roller is just above your heels', behind: () => ghostPose(heelsOut), arrows: [{ a: [66, 108], b: [94, 108], bow: 0 }] },
    ],
  },
  start: {
    pose: straight,
    // r8: "knees in line with the pivot" in words a rider can see: just past the end of the bench pad
    say: 'Knees just past the high end of the bench pad, at the pivot. Hold the low end of the pad (or the bench legs), hips down.',
    // r8: "toes to shins" was a puzzle: said in full
    cues: [{ word: 'Hips stay\ndown', part: 'hips', at: [30, 88] }, { word: 'Legs long,\ntiny bend', part: 'knee', at: [118, 48] }, { word: 'Toes pulled\ntoward shins', part: 'foot', at: [140, 88] }],
    extra: (j) => pivotMark(pivot(j), 'pivot', [140, 162]),
  },
  top: {
    pose: curled,
    depthAt: { x0: 92, x1: 150, y: 88 },
    cues: [{ word: 'Shins about\nupright', part: 'heel', at: [8, 44] }, { word: 'Hips\npressed down', part: 'hips', at: [20, 100] }],
    arrows: [{ a: [186, 112], b: [150, 62], bow: 16, label: 'up\n1 s', at: [166, 46] }],
  },
  down: {
    pose: blend(curled, straight, 0.45),
    ghost: 'top',
    cues: [{ word: 'Slow,\nunder control', part: 'heel', at: [70, 44] }, { word: 'Hips\ndown', part: 'hips', at: [20, 100] }],
    arrows: [{ a: [160, 56], b: [188, 106], bow: -14, label: 'down\n2 s', at: [194, 132], anchor: 'end' }],
  },
  finish: {
    // the way off is the way on, backwards: heels slide out from under the roller, then the legs
    // swing off the bench's side (seen from above); never climb down past the roller
    pose: heelsOut,
    title: 'Get off',
    cues: [{ word: 'Heels out\nfrom under', part: 'foot', at: [8, 44] }, { word: 'Still\nface down', part: 'hips', at: [8, 82] }],
    arrows: [{ a: [94, 108], b: [66, 108], bow: 0, label: '', at: [0, 0] }],
    extra: () => swingOffInset(100, 34, { w: 96 }),
  },
  mistake: {
    // hips pike up off the pad to swing the heels in
    pose: { ...prone(leg([136, 96], -10, 1), leg([140, 96], -10, 1)), hip: [98, 116], lean: -70, upper: -86 },
  },
};

export default {
  id: 'leg-curl',
  short: 'Leg curl',
  starts: 'bottom',
  muscles: ['hamstrings'],
  tempo: { down: 2, up: 1 },
  // r8: these words lead Get in 1, beside the roller step: no repeat of the pin or the plates
  setup: 'Back pad up a notch, seat down a notch: one 15° slope, head low. Knees at the pivot, roller just above your heels.',
  depth: 'heels up until your shins are about upright, hips still down',
  up: 'curl your heels up until your shins are about upright, hips pressed into the pad.',
  down: 'lower your heels until your legs are long again (a tiny bend), plates not resting.',
  finish: 'Stop while you could still do 2-3 more good reps. Plates resting: slide forward, then swing your legs off the side.',
  tooHeavy: 'your hips lift off the pad: take the plates off and use the attachment alone.',
  mistake: { fault: 'Hips lift off the pad', fix: 'hips and belly pressed into the pad', parts: ['hips'] },
  supports: [BENCH, ...hangs(cards, 'near'), ...hangs(cards, 'far')],
  sources: ['leg-attachment'],
  // heels out from under it, the roller waits where the straight legs meet it; heels under, it rides on the legs
  kit: (j) => (j.hip.stand ? standKit(j.hip.stand) : bench(BENCH)),
  // in front of the leg it rolls on, so the roller and the arm that holds it are seen joined
  hold: (j) => ({ far: [], near: j.hip.stand ? [] : lever({ pivot: j.hip.out || !j.near.knee || j.hip[1] < 110 ? PIVOT : pivot(j), pad: j.hip.out || j.hip[1] < 110 ? REST_PAD : pad(j.near), post: [BENCH.x1 - 2, 172], both: true }) }),
  cards,
};
