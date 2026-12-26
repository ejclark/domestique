/**
 * "Your gear" cards (src/strength/gear.js, gear-draw.js). Blind beginners
 * stumbled on the kit words the lift cards assume (the dumbbell's dial and
 * cradle, the leg attachment's pegs, roller and pivot, the bench's notches,
 * the EZ bar's bends and clips, the two bands). The checks: every such word
 * the lift cards use is named on a gear card, each card is the technique
 * card's size, its words fit (captions in the band, labels inside the
 * picture, no two labels on top of each other, every leader ends on the
 * picture), and the sheet's words match the cards.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { GEAR, gearFor, gearScene, gearSvg, gearView, gearDescribe, captionLines, partName, GEAR_ROW, GEAR_LATER } from '../../src/strength/gear.js';
import { BACK_NOTCHES, SEAT_NOTCHES } from '../../src/strength/gear-draw.js';
import { PIC, FULL_H, CAP_LINES, cueBox } from '../../src/strength/card.js';
import { toText } from '../../src/strength/render.js';

const named = (g) => [g.title, ...g.parts.map(partName), ...g.lines].join(' ').toLowerCase();
const all = GEAR.map(named).join(' ');
const movesDir = new URL('../../src/strength/moves/', import.meta.url);
const moveWords = readdirSync(movesDir).map((f) => readFileSync(new URL(f, movesDir), 'utf8')).join('\n');

test('one card a kit piece, in the order a beginner meets it, ids unique', () => {
  assert.deepEqual(GEAR.map((g) => g.id), ['dumbbells', 'light-dumbbells', 'bench', 'leg-attachment', 'leg-positions', 'ez-bar', 'bands']);
  assert.equal(gearFor('bench').title, 'Bench notches');
  assert.equal(gearFor('nope'), null);
});

test('every gear word the lift cards assume is named on a gear card, and the lift cards really use it', () => {
  const words = {
    dial: 'dumbbells', cradle: 'dumbbells', 'shake-test': 'dumbbells', plates: 'dumbbells',
    notch: 'bench', 'back pad': 'bench', seat: 'bench',
    peg: 'leg-attachment', pivot: 'leg-attachment', roller: 'leg-attachment',
    'outer bends': 'ez-bar', clip: 'ez-bar',
    medium: 'bands', heavy: 'bands', handle: 'bands',
  };
  for (const [w, id] of Object.entries(words)) {
    assert.ok(named(gearFor(id)).includes(w), `${w} is named on the ${id} card`);
    if (!['medium', 'heavy'].includes(w)) assert.match(moveWords.toLowerCase(), new RegExp(w.replace('-', '.')), `the lift cards use "${w}" (else the gear card explains a word nobody meets)`);
  }
  // the two positions of the leg attachment, each with where the roller goes
  assert.match(named(gearFor('leg-positions')), /sit for extensions, face down for curls/);
  assert.match(all, /knee/);
  // r7 (coach: B4 vs the gear card): the curl's roller is just above the heels, never "backs of your heels"
  const pos = gearScene(gearFor('leg-positions')).filter((p) => p.k === 'text').map((p) => p.s).join(' ');
  assert.match(pos, /roller just above your heels/);
  assert.doesNotMatch(`${pos} ${all}`, /backs of your heels/);
});

test('the bench card draws every notch with its angle, flat and all the way up, as the lift cards count them', () => {
  assert.deepEqual(BACK_NOTCHES, [0, 15, 30, 45, 60, 75, 85]);
  assert.deepEqual(SEAT_NOTCHES, [-15, 0, 10, 20]);
  const texts = gearScene(gearFor('bench')).filter((p) => p.k === 'text').map((p) => p.s);
  for (const d of [15, 30, 45, 60, 75]) assert.ok(texts.includes(`${d}°`), `back pad ${d}°`);
  for (const d of SEAT_NOTCHES) assert.ok(texts.includes(`${d}°`), `seat ${d}°`);
  assert.ok(texts.includes('flat 0°') && texts.includes('all the way up 85°'));
  // the lift cards say "2nd notch up from flat (30°)" and "seat one notch up (10°)": the gear card counts the same way
  assert.equal(BACK_NOTCHES[2], 30);
  assert.equal(SEAT_NOTCHES[SEAT_NOTCHES.indexOf(0) + 1], 10);
  assert.match(named(gearFor('bench')), /2nd notch up is 30°/);
  assert.match(named(gearFor('bench')), /one notch up is 10°/);
  // the leg attachment holds the back pad's end up, so the bench is one slope, never flat or upright
  assert.match(named(gearFor('leg-positions')), /back pad up a notch, seat down a notch/i);
  assert.equal(BACK_NOTCHES[1], -SEAT_NOTCHES[SEAT_NOTCHES.indexOf(0) - 1]);
});

test('each card is the technique card\'s size, with a numbered title and one or two short lines (three at most) that fit the caption band', () => {
  for (const g of GEAR) {
    assert.ok(g.lines.length >= 1 && g.lines.length <= 3, `${g.id}: ${g.lines.length} lines`);
    const cap = captionLines(g);
    assert.ok(cap.length <= CAP_LINES, `${g.id}: ${cap.length} caption lines, the band holds ${CAP_LINES}`);
    for (const l of g.lines) assert.match(l, /^[A-Z]/, `${g.id}: a sentence`);
    const svg = gearSvg(g);
    assert.match(svg, new RegExp(`viewBox="0 0 ${PIC} ${FULL_H}"`));
    assert.equal(FULL_H / PIC, 275 / 200, 'the sheet\'s CSS ratio (200 / 275) fits');
    assert.match(svg, /role="img" aria-label="[^"]+"/);
    const s = gearScene(g);
    assert.ok(s.some((p) => p.k === 'text' && p.s === String(GEAR.indexOf(g) + 1) && p.size === 13), `${g.id}: badge`);
    assert.ok(s.some((p) => p.k === 'text' && p.s === g.title), `${g.id}: title`);
  }
});

test('every word stays inside the card: labels in the picture, clear of the title bar and of each other, leaders end on the picture', () => {
  const W = 0.6; // bold glyph width per unit of size (card.js EM)
  for (const g of GEAR) {
    const boxes = g.parts.map((p) => ({ p, b: cueBox(p) }));
    for (const { p, b } of boxes) {
      assert.ok(b.x >= 2 && b.x + b.w <= PIC - 2, `${g.id} ${p.word}: box inside the card`);
      assert.ok(b.y >= 32 && b.y + b.h <= PIC, `${g.id} ${p.word}: box under the title bar, above the caption`);
      assert.ok(p.to[0] > 0 && p.to[0] < PIC && p.to[1] > 32 && p.to[1] < PIC, `${g.id} ${p.word}: the leader ends on the picture`);
    }
    for (let i = 0; i < boxes.length; i++) for (let k = i + 1; k < boxes.length; k++) {
      const a = boxes[i].b;
      const c = boxes[k].b;
      const apart = a.x + a.w <= c.x || c.x + c.w <= a.x || a.y + a.h <= c.y || c.y + c.h <= a.y;
      assert.ok(apart, `${g.id}: "${boxes[i].p.word}" and "${boxes[k].p.word}" don't overlap`);
    }
    for (const t of gearScene(g).filter((p) => p.k === 'text')) {
      const w = ((t.lead ?? '') + t.s).length * t.size * W;
      const x0 = t.anchor === 'middle' ? t.at[0] - w / 2 : t.anchor === 'end' ? t.at[0] - w : t.at[0];
      assert.ok(x0 >= 1 && x0 + w <= PIC + 3, `${g.id}: "${t.s}" (${Math.round(x0)}..${Math.round(x0 + w)}) fits across the card`);
      assert.ok(t.at[1] > 0 && t.at[1] < FULL_H - 2, `${g.id}: "${t.s}" inside the card`);
    }
  }
});

test('the dumbbell card says how the dial works and the shake-test; the leg attachment names pegs, roller and pivot with what each is for', () => {
  const db = gearFor('dumbbells');
  assert.match(db.lines[0], /^Dials: set both in the cradle, lift straight up\.$/);
  assert.match(db.lines[1], /^Shake-test: no plate moves\.$/);
  // r7: never drop one, with the reason (so it isn't read as banning the Stuck? bailout)
  assert.match(db.lines[2], /^Never drop one: it breaks the dials\.$/);
  // r7: the fixed light dumbbells the light lifts name, each weight on the picture
  const light = gearFor('light-dumbbells');
  assert.match(light.lines.join(' '), /3, 5 and 8 lb, for the lightest lifts/);
  const lt = gearScene(light).filter((p) => p.k === 'text').map((p) => p.s);
  for (const w of ['3 lb', '5 lb', '8 lb']) assert.ok(lt.includes(w), w);
  assert.deepEqual(db.parts.map((p) => p.word.split(/[,:\n]/)[0]), ['dial', 'plates', 'cradle']);
  const leg = gearFor('leg-attachment');
  assert.deepEqual(leg.parts.map((p) => p.word.split(/[:\n]/)[0]), ['pegs', 'pivot', 'lower', 'upper', 'handle']);
  assert.match(leg.lines.join(' '), /Pegs: a plate on each, clips on\. Pivot: knee lines up here\. Lower roller: extensions\. Upper roller: curls\./);
  const ez = gearFor('ez-bar');
  assert.match(ez.lines[0], /^Outer bends: the wider grip/);
  assert.match(gearDescribe(ez), /Named: outer bends, inner bends, plates, clip/);
  assert.match(gearDescribe(gearFor('bands')), /medium \(lighter\), heavy \(harder\), handle/);
});

test('the sheet in words (blind lifters see this): every card, then each card\'s parts and lines', () => {
  const vm = gearView();
  assert.equal(vm.cards.length, GEAR.length);
  assert.equal(vm.cards[0], '1 Adjustable dumbbells');
  const t = toText(vm);
  assert.match(t, /^# Your gear \[Close\]$/m);
  assert.match(t, /^Pictures, left to right: 1 Adjustable dumbbells · 2 Fixed dumbbells · 3 Bench notches · 4 Leg attachment · 5 Extension or curl · 6 EZ bar · 7 Bands$/m);
  assert.match(t, /^1\. Adjustable dumbbells: Named: dial \(one on each end\), plates, cradle\. Dials: /m);
  assert.match(t, /^4\. Leg attachment: Named: pegs \(plates go here\), pivot, lower roller, upper roller, handle\./m);
  assert.match(t, /\[Big button\] Back to the program$/);
  assert.equal(GEAR_ROW, 'New to this gear? 30-second look');
  assert.match(GEAR_LATER, /^Your gear/);
});

test('drawings are our own: the gear modules import only the drawing engine and the move files, no images', () => {
  for (const f of ['gear.js', 'gear-draw.js']) {
    const src = readFileSync(new URL(`../../src/strength/${f}`, import.meta.url), 'utf8');
    assert.doesNotMatch(src, /<image|\.png|\.jpe?g|\.webp|https?:\/\//, `${f} draws, it doesn't load pictures`);
  }
});

test('r8: gear PNGs list 1..7 by file name, and the bands card says how to hold both bands', async () => {
  const { gearStem } = await import('../../src/strength/gear.js');
  const files = GEAR.map(gearStem);
  assert.deepEqual([...files].sort(), files, 'sorted by name = the sheet order');
  assert.equal(files[0], 'gear-1-dumbbells');
  assert.match(gearDescribe(gearFor('bands')), /Both bands: in each hand, hold one handle of each band, so they pull side by side/);
});
