/**
 * The technique engine's options (card.js, figure.js), checked on small
 * made-up moves so they hold whatever a lift's file does. Each option is
 * opt-in: a move file that doesn't use it draws exactly as before.
 *  - starts: 'bottom' (rows, curls, raises): 0 Set up, 1 Start (the low
 *    pose), 2 Top (up tempo), 3 Down (down tempo), then Don't; per-card
 *    verb and title words so a face pull doesn't read "Down/Up".
 *  - a Finish card (the safe way out after the last rep).
 *  - views: a front-view figure, an inset from above (elbow angle), and a
 *    figure scale so a standing overhead press fits under the title.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOVES } from '../../src/strength/technique.js';
import { CARDS, cardsOf, farCard, badge, title, caption, steps, poseOf, scene, repPhase, sheetCards, thumbLabel, tempoLine, cardSvg, jointsOf, toCard } from '../../src/strength/card.js';
import { leg, arm, SEG, FLOOR, THICK, joints } from '../../src/strength/figure.js';
import { frontJoints, fromAbove } from '../../src/strength/figure-views.js';
import { setLook } from '../../src/strength/look.js';

setLook('flat'); // this file reads the plain drawing's shapes, whichever look the page wears

const live = MOVES.row;
// a default (top-start) move to test against: the one-arm row's cards in the old order, built from
// the live file so the fixture survives the row's own move to starts: 'bottom' (no verbs, plain titles)
const plain = ({ verb, title: t, ...c }) => c;
const row = live.starts !== 'bottom' ? live : {
  ...live, starts: undefined, down: undefined, finish: undefined, tooHeavy: undefined,
  cards: {
    setup: live.cards.setup,
    start: { ...plain(live.cards.top), depthAt: undefined, ghost: undefined, say: 'Row it up first, then lower over 2 s.',
      arrows: [{ a: [186, 96], b: [186, 144], label: 'down\n2 s', at: [178, 126], anchor: 'end' }] },
    bottom: { ...plain(live.cards.start), depthAt: { x0: 110, x1: 150, y: 156 } },
    up: { ...plain(live.cards.down), ghost: 'bottom', arrows: [{ a: [186, 146], b: [186, 98], label: 'up\n1 s', at: [178, 112], anchor: 'end' }] },
    mistake: live.cards.mistake,
  },
};
// the one-arm row redrawn to start at the bottom: arm long, row up in 1 s, lower in 2 s
const flip = {
  ...row,
  id: 'flip-row',
  name: 'Flip row',
  starts: 'bottom',
  up: 'pull your elbow back past your back.',
  down: 'lower until your arm is long again.',
  cards: {
    setup: row.cards.setup,
    start: { ...row.cards.bottom, depthAt: undefined, say: 'Arm long, back flat.', arrows: [] },
    top: { pose: row.cards.start.pose, depthAt: { x0: 96, x1: 130, y: 100 }, cues: row.cards.start.cues,
      arrows: [{ a: [186, 146], b: [186, 98], label: 'up\n1 s', at: [178, 112], anchor: 'end' }] },
    down: { ...row.cards.up, ghost: 'top', arrows: [{ a: [186, 96], b: [186, 144], label: 'down\n2 s', at: [178, 126], anchor: 'end' }] },
    mistake: row.cards.mistake,
  },
};
const pull = { ...flip, id: 'flip-pull', cards: { ...flip.cards, top: { ...flip.cards.top, title: 'Pulled in', verb: 'pull' }, down: { ...flip.cards.down, verb: 'arms out' } } };

test('starts bottom: cards read 0 Set up, 1 Start, 2 Top, 3 Down, Don\'t; default lifts keep 0-3 Set up, Start, Bottom, Up', () => {
  assert.deepEqual(cardsOf(row), CARDS);
  assert.deepEqual(cardsOf(flip), ['setup', 'start', 'top', 'down', 'mistake']);
  assert.equal(farCard(row), 'bottom');
  assert.equal(farCard(flip), 'top');
  assert.deepEqual(sheetCards(flip), ['0 Set up', '1 Start', '2 Top', '3 Down', '✕ Chest swings up to heave it']);
  assert.deepEqual(sheetCards(row), ['0 Set up', '1 Start', '2 Bottom', '3 Up', '✕ Chest swings up to heave it']);
  assert.equal(badge(flip, 'down'), '3');
});

test('starts bottom: Top carries the up tempo, Down the down tempo, in captions and the sheet\'s words', () => {
  assert.equal(caption(flip, 'top'), 'Up in 1 s: pull your elbow back past your back.');
  assert.equal(caption(flip, 'down'), 'Down in 2 s: lower until your arm is long again.');
  assert.equal(caption(flip, 'start'), 'Arm long, back flat.');
  assert.deepEqual(steps(flip).map((s) => s.label), ['Set up', 'Start', 'Up in 1 s', 'How far', 'Down in 2 s', 'Each side', "Don't: chest swings up to heave it"]);
  assert.equal(tempoLine(flip), 'Up 1 s, down 2 s');
  assert.equal(tempoLine(row), 'Down 2 s, up 1 s');
  assert.match(cardSvg(flip, 'top'), /aria-label="2, Top\./);
});

test('verbs: a card\'s verb and title replace Up/Down in its title, caption, tempo line and sheet label', () => {
  assert.equal(title(pull, 'top'), 'Pulled in');
  assert.equal(title(pull, 'down'), 'Arms out');
  assert.equal(caption(pull, 'top'), 'Pull in 1 s: pull your elbow back past your back.');
  assert.equal(caption(pull, 'down'), 'Arms out in 2 s: lower until your arm is long again.');
  assert.equal(tempoLine(pull), 'Pull 1 s, arms out 2 s');
  assert.ok(steps(pull).some((s) => s.label === 'Arms out in 2 s'));
  const lower = { ...row, cards: { ...row.cards, start: { ...row.cards.start, verb: 'lower' }, up: { ...row.cards.up, verb: 'row' } } };
  assert.equal(title(lower, 'up'), 'Row');
  assert.equal(caption(lower, 'up'), `Row in 1 s: ${row.up}`);
  assert.equal(steps(lower)[1].label, 'Lower in 2 s');
});

test('starts bottom: the looping rep goes start -> top over the up tempo, holds, then back over the down tempo', () => {
  const t = { down: 2, up: 1 };
  assert.equal(repPhase(t, 0, 'bottom'), 0);
  assert.equal(repPhase(t, 1.2, 'bottom'), 1, 'at the top after 1 s');
  assert.ok(Math.abs(repPhase(t, 0.5, 'bottom') - 0.5) < 1e-9);
  assert.ok(Math.abs(repPhase(t, 2.5, 'bottom') - 0.5) < 1e-9, 'halfway down 1 s into the 2 s lower');
  assert.equal(repPhase(t, 3.6, 'bottom'), 0);
  assert.equal(repPhase(t, 1), repPhase(t, 1, 'top'), 'default unchanged');
  assert.deepEqual(poseOf(flip, 1).arms.near.wrist, flip.cards.top.pose.arms.near.wrist, 'the rep frame 1 is the Top pose');
  assert.deepEqual(poseOf(flip, 0).arms.near.wrist, flip.cards.start.pose.arms.near.wrist);
  const dash = (p) => p.k === 'line' && p.dash && p.c === 'cyan' && p.pts[0][1] === 100;
  assert.ok(scene(flip, 0.9, { mode: 'demo' }).some(dash), 'the peak line shows near the top of the rep');
  assert.ok(scene(flip, 'top').some(dash) && !scene(flip, 'start').some(dash));
});

test('the picture label on today\'s list names the two thumbnails', () => {
  assert.equal(thumbLabel(row), '1 Start, 2 Bottom');
  assert.equal(thumbLabel(flip), '1 Start, 2 Top');
});

// db-bench draws its own Finish card and set-up steps now; the fixture is the bench press without them
const { finish: _drawn, ...noFinish } = MOVES['db-bench'].cards;
const { frames: _steps, ...oneSetup } = noFinish.setup;
const bench = { ...MOVES['db-bench'], cards: { ...noFinish, setup: oneSetup } };
// the bench press with a Finish card: dumbbells to the chest, then the thighs, then sit up
const fin = { ...bench, cards: { ...bench.cards, finish: { pose: bench.cards.bottom.pose, cues: bench.cards.bottom.cues } } };

test('finish: an optional card after the rep and before the Don\'t, numbered 4, captioned with the move\'s finish words', () => {
  assert.deepEqual(cardsOf(fin), ['setup', 'start', 'bottom', 'up', 'finish', 'mistake']);
  assert.deepEqual(cardsOf(bench), CARDS, 'no finish card unless the move draws one');
  assert.equal(badge(fin, 'finish'), '4');
  assert.equal(title(fin, 'finish'), 'Finish');
  assert.equal(caption(fin, 'finish'), bench.finish);
  assert.deepEqual(sheetCards(fin).slice(4), ['4 Finish', '✕ Dumbbells drift over face']);
  assert.ok(!scene(fin, 'finish').some((p) => p.c === 'lime'), 'the set is over: no working muscle');
  assert.ok(scene(fin, 'finish').some((p) => p.k === 'text' && p.s === '4'));
  assert.deepEqual(cardsOf({ ...flip, cards: { ...flip.cards, finish: fin.cards.finish } }), ['setup', 'start', 'top', 'down', 'finish', 'mistake']);
  assert.deepEqual(steps(fin), steps(bench), 'the sheet already says how to finish');
});

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const FEET = { near: leg([114, 175.5], 20, 1), far: leg([86, 175.5], 160, -1) };
const frontPose = (near, far, more = {}) => ({ hip: [100, 101], lean: 0, head: 0, legs: FEET, arms: { near: arm(near, -1), far: arm(far, 1) }, ...more });
const sides = frontPose([121, 104], [79, 104]);
const tee = frontPose([167, 58], [33, 58]);
// a lateral raise drawn from the front: it starts at the bottom, arms rise out to the sides
const raise = {
  ...lean0(), id: 'front-raise', name: 'Front raise', starts: 'bottom', muscles: ['shoulders'],
  up: 'raise your arms out to the sides to shoulder height.', down: 'lower to your sides.', depth: 'hands level with the shoulders',
  hold: () => ({ near: [], far: [] }), kit: () => [], supports: [],
  cards: {
    setup: { view: 'front', pose: sides, cues: [{ word: 'Feet hip\nwidth', part: 'foot', at: [130, 150] }, { word: 'Palms in', part: 'hands', at: [130, 110] }] },
    start: { view: 'front', pose: sides, say: 'Arms by your sides.', cues: [{ word: 'Shoulders\ndown', part: 'shoulder', at: [130, 40] }, { word: 'Soft\nelbows', part: 'elbow', side: 'far', at: [6, 100] }] },
    top: { view: 'front', pose: tee, depthAt: { x0: 20, x1: 180, y: 58 }, cues: [{ word: 'Lead with\nelbows', part: 'elbow', at: [130, 90] }, { word: 'Stop level', part: 'hands', side: 'far', at: [6, 90] }],
      arrows: [{ a: [150, 100], b: [166, 72], label: 'up 1 s', at: [120, 140] }] },
    down: { view: 'front', pose: tee, ghost: 'top', cues: [{ word: 'Slow', part: 'hands', at: [130, 90] }, { word: 'Ribs down', part: 'chest', at: [6, 140] }],
      arrows: [{ a: [166, 72], b: [150, 100], label: 'down 2 s', at: [110, 140] }] },
    mistake: { view: 'front', pose: frontPose([167, 46], [33, 46]) },
  },
};
function lean0() { return { tempo: { down: 2, up: 1 }, setup: 'Stand tall, a dumbbell in each hand at your sides.', mistake: { fault: 'Shrugging up high', fix: 'shoulders down, stop level', parts: ['shoulder'] }, sources: [] }; }

test('front view: two shoulders, hands and feet on their marks, legs keep length, feet on the floor', () => {
  for (const c of cardsOf(raise)) {
    const pose = poseOf(raise, c);
    const j = jointsOf(raise, c);
    assert.equal(j.view, 'front', c);
    assert.ok(Math.abs(j.near.shoulder[0] - j.far.shoulder[0] - 30) < 1e-9 && j.near.shoulder[1] === j.far.shoulder[1], `${c}: shoulders side by side`);
    for (const side of ['near', 'far']) {
      const s = j[side];
      assert.ok(dist(s.wrist, pose.arms[side].wrist) < 0.6 && dist(s.ankle, pose.legs[side].ankle) < 0.3, `${c} ${side} reaches`);
      assert.ok(dist(s.hip, s.ankle) <= SEG.thigh + SEG.shin && dist(s.hip, s.knee) <= SEG.thigh + 0.05, `${c} ${side} leg: foreshortens from the front, never stretches`);
      const low = Math.max(s.heel[1], s.toe[1]) + THICK.foot / 2;
      assert.ok(low <= FLOOR + 0.5 && low >= FLOOR - 4, `${c} ${side} foot on the floor (${low})`);
    }
  }
  assert.ok(jointsOf(raise, 'top').near.wrist[1] < jointsOf(raise, 'top').near.shoulder[1] + 8, 'the T: hands at shoulder height');
  assert.equal(jointsOf(row, 'start').view, undefined, 'side view by default');
});

test('front view: a straight arm in front foreshortens instead of bending; a bent torso shortens and lowers the head', () => {
  const ahead = frontJoints(frontPose([116, 66], [84, 66], { arms: { near: arm([116, 66], 0), far: arm([84, 66], 0) } }));
  assert.ok(Math.abs(ahead.near.elbow[0] - 115.5) < 1 && ahead.near.elbow[1] > ahead.near.shoulder[1] && ahead.near.elbow[1] < 66, 'elbow on the line shoulder-hand');
  const up = frontJoints(sides);
  const bent = frontJoints({ ...sides, lean: 70 });
  assert.ok(bent.shoulder[1] > up.shoulder[1] + 25 && bent.shoulder[1] < up.hip[1], `bent torso foreshortened (${bent.shoulder[1].toFixed(1)})`);
  assert.ok(bent.head[1] > up.head[1] + 25, 'the head drops with it');
});

test('front view draws both sides bright (no far tone), its muscles on both sides, cues on the side they name, in cards and the loop', () => {
  for (const c of [...cardsOf(raise), 0.3, 0.8]) {
    const P = scene(raise, c, { mode: typeof c === 'number' ? 'demo' : 'full' });
    assert.ok(!P.some((p) => p.c === 'far'), `${c}: no dim far side from the front`);
    if (['start', 'top', 'down', 0.3, 0.8].includes(c)) assert.equal(P.filter((p) => p.c === 'lime').length, 2, `${c}: both delts lime`);
  }
  const j = jointsOf(raise, 'start');
  const leader = (P) => P.filter((p) => p.k === 'circle' && p.c === 'text').map((p) => p.at);
  const dots = leader(scene(raise, 'start'));
  assert.ok(dots.some((d) => dist(d, j.far.elbow) < 0.01) && dots.some((d) => dist(d, j.near.shoulder) < 0.01), 'cue dots on the named side');
  assert.ok(scene(raise, 'mistake').filter((p) => p.k === 'circle' && p.stroke === 'amber').length === 2, 'both shoulders ringed on the Don\'t card');
});

/** The box a primitive covers (text by a cautious glyph width). */
function extent(p) {
  if (p.k === 'cap') { const r = p.w / 2; return [Math.min(p.a[0], p.b[0]) - r, Math.min(p.a[1], p.b[1]) - r, Math.max(p.a[0], p.b[0]) + r, Math.max(p.a[1], p.b[1]) + r]; }
  if (p.k === 'circle') { const r = p.r + (p.sw ?? 0) / 2; return [p.at[0] - r, p.at[1] - r, p.at[0] + r, p.at[1] + r]; }
  if (p.k === 'line' || p.k === 'poly') { const xs = p.pts.map((q) => q[0]); const ys = p.pts.map((q) => q[1]); const r = (p.w ?? 0) / 2; return [Math.min(...xs) - r, Math.min(...ys) - r, Math.max(...xs) + r, Math.max(...ys) + r]; }
  if (p.k === 'text') { const w = p.s.length * p.size * 0.6; const x0 = p.anchor === 'middle' ? p.at[0] - w / 2 : p.anchor === 'end' ? p.at[0] - w : p.at[0]; return [x0, p.at[1] - p.size * 0.75, x0 + w, p.at[1] + 2]; }
  return [p.x, p.y, p.x + p.w, p.y + p.h];
}

test('inset from above: arms about 45° toward the HIPS (not the head), the T dim with a ✕, the Don\'t card rings the fault amber', () => {
  const P = fromAbove(120, 40, 45, { wrong: 90 });
  assert.ok(P.some((p) => p.k === 'text' && p.s === '45°'));
  const head = P.find((p) => p.k === 'circle' && p.c === 'body' && p.r > 5);
  const right = P.filter((p) => p.k === 'cap' && p.c === 'body' && p.w === 5);
  assert.equal(right.length, 2, 'two upper arms');
  for (const a of right) {
    assert.ok(a.b[1] > a.a[1] + 10, 'the elbow sits below the shoulder: angled toward the hips');
    assert.ok(Math.abs(Math.abs(a.b[0] - a.a[0]) - (a.b[1] - a.a[1])) < 0.5, 'at 45° from the body');
    assert.ok(head.at[1] < a.a[1] - 8, 'the head is above the shoulders, apart from them');
  }
  const t = P.filter((p) => p.k === 'cap' && p.c === 'ghost');
  assert.equal(t.length, 2, 'the wrong arms, dim');
  for (const a of t) assert.ok(Math.abs(a.b[1] - a.a[1]) < 0.01, 'the wrong one is the T (90°)');
  assert.ok(P.some((p) => p.s === '✕') && !P.some((p) => p.c === 'amber' || p.stroke === 'amber'));
  assert.ok(P.some((p) => p.c === 'body' && p.k === 'cap' && p.w === 6), 'legs drawn: the picture has a head end and a feet end');
  const D = fromAbove(120, 40, 90, { wrong: 45, fault: true });
  assert.equal(D.filter((p) => p.stroke === 'amber').length, 2, 'the Don\'t card rings both flared elbows amber');
  assert.ok(D.filter((p) => p.k === 'cap' && p.c === 'ghost').every((a) => a.b[1] > a.a[1] + 10) && !D.some((p) => p.s === '✕'), 'the right angle dim, no ✕');
  assert.deepEqual(fromAbove(120, 40, 45, { lying: true }).filter((p) => p.c === 'sub').map((p) => p.s), ['seen from above,', 'lying down']);
  assert.deepEqual(fromAbove(120, 40, 45).filter((p) => p.c === 'sub').map((p) => p.s), ['from above']);
  const m = { ...bench, cards: { ...bench.cards, bottom: { ...bench.cards.bottom, inset: { above: 45, wrong: 90, at: [124, 34] } }, mistake: { ...bench.cards.mistake, inset: { above: 90, wrong: 45, at: [124, 34] } } } };
  assert.ok(scene(m, 'bottom').some((p) => p.s === '45°'));
  assert.ok(!scene(m, 'bottom', { mode: 'thumb' }).some((p) => p.s === '45°') && !scene(m, 0.9, { mode: 'demo' }).some((p) => p.s === '45°'));
  assert.ok(scene(m, 'mistake').some((p) => p.s === '90°') && scene(m, 'mistake').some((p) => p.stroke === 'amber' && p.k === 'circle' && p.r === 5), 'the Don\'t card shows the flare it warns about');
  assert.ok(!scene(m, 'bottom').some((p) => p.c === 'amber'), 'amber stays on the Don\'t card');
});

test('inset from above never runs past its panel, and the panel stays on the card (P-142)', () => {
  for (const deg of [0, 15, 30, 45, 60, 75, 90]) for (const wrong of [null, 0, 45, 90]) for (const lying of [false, true]) for (const label of [null, 'elbows ~45°']) for (const fault of [false, true]) for (const x of [0, 124, 190]) {
    const P = fromAbove(x, 34, deg, { wrong, lying, label, fault });
    const [panel, ...rest] = P;
    assert.ok(panel.x >= 4 && panel.x + panel.w <= 196, `panel on the card at x ${x}`);
    for (const p of rest) {
      const [x0, y0, x1, y1] = extent(p);
      const where = `${deg}° wrong ${wrong} lying ${lying} label ${label} fault ${fault}: ${p.k} ${p.s ?? ''}`;
      assert.ok(x0 >= panel.x + 0.5 && x1 <= panel.x + panel.w - 0.5 && y0 >= panel.y + 0.5 && y1 <= panel.y + panel.h - 0.5, `${where} [${[x0, y0, x1, y1].map((n) => n.toFixed(1))}] inside [${panel.x}, ${panel.y}, ${panel.x + panel.w}, ${panel.y + panel.h}]`);
    }
  }
});

test('a lying lift\'s inset says "seen from above, lying down"; a push-up\'s says "from above"', () => {
  const sub = (id) => scene(MOVES[id], 'bottom').filter((p) => p.k === 'text' && p.c === 'sub' && p.s !== '✕').map((p) => p.s).join(' ');
  for (const id of ['db-bench', 'floor-press', 'ez-floor-press']) assert.match(sub(id), /seen from above, lying down/, id);
  assert.match(sub('push-up'), /^from above$/);
  assert.doesNotMatch(sub('incline-press'), /lying down/);
});

test('scale: a standing overhead press fits under the title; the floor stays put; words keep their size', () => {
  const press = { ...row, id: 'press', starts: undefined, scale: 0.78, supports: [], kit: () => [], hold: () => ({ near: [], far: [] }),
    cards: { ...row.cards, start: { ...row.cards.start, pose: { hip: [100, 101], lean: 0, head: 0, legs: { near: leg([104, 177], 0, -1), far: leg([98, 177], 0, -1) }, arms: { near: arm([102, -1], -1), far: arm([99, 0], -1) } } } } };
  const j = joints(press.cards.start.pose);
  assert.ok(j.near.wrist[1] < 0, 'unscaled, the hands go off the top');
  assert.ok(toCard(press, j.near.wrist)[1] > 34, 'scaled, they clear the title bar');
  assert.deepEqual(toCard(press, [100, FLOOR]), [100, FLOOR]);
  assert.deepEqual(toCard(row, [3, 4]), [3, 4], 'no scale: unchanged');
  const P = scene(press, 'start');
  const fists = P.filter((p) => p.k === 'circle' && p.c === 'body' && p.r < 6);
  assert.ok(fists.every((f) => f.at[1] > 34 && Math.abs(f.r - THICK.fist * 0.78) < 1e-9), 'the body is drawn scaled');
  assert.ok(P.filter((p) => p.k === 'text').every((p) => [9, 10, 11, 13, 14, 15].includes(p.size)), 'text keeps its size');
  const dots = P.filter((p) => p.k === 'circle' && p.c === 'text').map((p) => p.at);
  assert.ok(dots.every((d) => fists.length && d[1] > 0), 'cue leaders point at the scaled body');
});

test('the strength page\'s own classes are prefixed st- so none collides with the ride pages\' stylesheets (P-100)', async () => {
  const { readFileSync, readdirSync } = await import('node:fs');
  const read = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');
  const sel = (css) => new Set([...css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\{[^}]*\}/g, '{}').matchAll(/\.([a-zA-Z][\w-]*)/g)].map((m) => m[1]));
  const mine = sel(read('strength.css'));
  const shared = new Set([...sel(read('styles.css')), ...sel(read('parts.css'))]);
  assert.ok(mine.size > 40);
  for (const c of mine) assert.ok(c.startsWith('st-'), `strength.css .${c} has no st- prefix`);
  for (const c of mine) assert.ok(!shared.has(c), `.${c} is also in styles.css or parts.css`);
  const used = [...read('strength.html').matchAll(/class="([^"]*)"/g)].flatMap((m) => m[1].split(/\s+/));
  for (const f of readdirSync(new URL('../../src/strength/', import.meta.url)).filter((x) => x.endsWith('.js'))) {
    const js = read(`src/strength/${f}`);
    for (const line of js.split('\n').filter((l) => l.includes('className:'))) {
      // the className value: its string pieces, minus comparisons ('mistake') and the props after it
      const v = line.split('className:').slice(1).join(' ').split(/textContent|innerHTML|type:|\.\.\.props|\s\}/)[0].replace(/===\s*'[^']*'/g, '').replace(/\/[^/]+\/\.test\([^)]*\)/g, '');
      used.push(...[...v.matchAll(/'([^']*)'|`([^`]*)`/g)].flatMap((m) => (m[1] ?? m[2]).replace(/\$\{[^}]*\}?/g, ' ').split(/\s+/)));
    }
    used.push(...[...js.matchAll(/classList\.\w+\('([^']*)'/g)].map((m) => m[1]));
    used.push(...[...js.matchAll(/class="([^"$]*)"/g)].flatMap((m) => m[1].split(/\s+/)));
  }
  const theRides = ['gears', 'gear-sw', 'ping']; // gear.css: the ride page's own microphone switch, the same part on purpose
  assert.match(read('strength.html'), /href="gear\.css"/);
  for (const c of used.filter((x) => x && !theRides.includes(x))) assert.ok(c.startsWith('st-') || c.startsWith('pt-'), `class "${c}" on the strength page has no st- prefix`);
});

test('front view: standing legs are straight and hip-width, never knock-kneed (coach review round 2)', () => {
  for (const m of Object.values(MOVES)) for (const c of cardsOf(m)) {
    const j = jointsOf(m, c);
    if (j.view !== 'front') continue;
    for (const s of ['near', 'far']) {
      const L = j[s];
      const off = (p) => Math.abs(p[0] - j.hip[0]);
      assert.ok(off(L.knee) >= Math.min(off(L.hip), off(L.ankle)) - 0.01, `${m.id} ${c} ${s}: the knee isn't closer in than the hip and the foot`);
      const cross = (L.ankle[0] - L.hip[0]) * (L.knee[1] - L.hip[1]) - (L.ankle[1] - L.hip[1]) * (L.knee[0] - L.hip[0]);
      assert.ok(Math.abs(cross) < 1, `${m.id} ${c} ${s}: hip, knee and ankle in one straight line`);
      assert.ok(Math.abs(L.ankle[0] - L.hip[0]) <= 2.5, `${m.id} ${c} ${s}: the foot under the hip (hip-width), off by ${(L.ankle[0] - L.hip[0]).toFixed(1)}`);
    }
  }
});

test('set-up steps: setup.frames makes one full-size card a step, Set up 1 .. N; the last keeps the id setup; the first says the set-up words and the start', async () => {
  const { cardsOf, setupCards, cardOf, stepIndex, title, caption, describe, steps, jointsOf, sheetCards, firstSetup, PIC } = await import('../../src/strength/card.js');
  const b = bench; // one Set up picture, no steps
  const lieBack = { ...b.cards.start.pose };
  const sit = b.cards.setup.pose;
  const m = { ...b, cards: { ...b.cards, setup: { frames: [
    { pose: sit, say: 'Sit, dumbbells on thighs' },
    { pose: sit, say: 'Feet flat, grip tight' },
    { pose: lieBack, say: 'Lie back, knees drive them up', arrows: [{ a: [100, 78], b: [120, 54], bow: -6 }] }] } } };
  // order: the steps first, the last one is 'setup'; the first owns the set-up words and the start line
  assert.deepEqual(setupCards(m), ['setup-1', 'setup-2', 'setup']);
  assert.equal(firstSetup(m), 'setup-1');
  assert.equal(firstSetup(b), 'setup');
  assert.deepEqual(cardsOf(m).slice(0, 4), ['setup-1', 'setup-2', 'setup', 'start']);
  assert.deepEqual(['setup-1', 'setup-2', 'setup'].map((c) => title(m, c)), ['Set up 1', 'Set up 2', 'Set up 3']);
  assert.deepEqual(sheetCards(m).slice(0, 4), ['0 Set up 1', '0 Set up 2', '0 Set up 3', '1 Start']);
  assert.equal(stepIndex(m, 'setup-2'), 1);
  assert.equal(stepIndex(b, 'setup'), null, 'a one-picture set-up has no steps');
  // full size: the step draws its own pose at card scale (same joints as the plain pose), with the set-up kit
  assert.deepEqual(jointsOf(m, 'setup-1').head, joints(sit).head);
  assert.deepEqual(jointsOf(m, 'setup').head, joints(lieBack).head);
  const P1 = scene(m, 'setup-1', { start: 'Start: 25 lb each hand' });
  assert.ok(P1.some((p) => p.k === 'line' && p.pts?.[0][1] === FLOOR && p.c === 'rule'), 'the card floor, one figure, full size');
  const pad = b.kit(joints(sit), 'setup').find((p) => p.k === 'rect' || p.k === 'poly');
  assert.ok(P1.some((p) => JSON.stringify(p) === JSON.stringify(pad)), 'the bench at full scale, not shrunk');
  assert.ok(P1.some((p) => p.k === 'text' && p.lead === 'Start:' && p.at[1] === PIC - 5), 'the first step owns the start line: the weight before you pick anything up');
  assert.ok(P1.some((p) => p.k === 'text' && p.s === 'Set up 1'), 'titled Set up 1');
  assert.ok(P1.some((p) => p.k === 'text' && p.s === '0'), 'badge 0: before the rep');
  assert.equal(caption(m, 'setup-1'), b.setup, 'the first step\'s caption is the move\'s set-up words (bench notches, shake-test)');
  const cap1 = P1.filter((p) => p.k === 'text' && p.at[1] > PIC);
  assert.ok(/Back pad and seat flat/.test(cap1[0].lead + cap1[0].s) || /Back pad and seat flat/.test(cap1[0].s), 'the set-up words lead (blind riders read them on the last step as backwards)');
  const sayAt = cap1.findIndex((p) => /Sit, dumbbells on/.test(p.s));
  assert.ok(sayAt > 0 && cap1[sayAt].c === 'cyan', 'then the step\'s own words, in cyan');
  assert.ok(!P1.some((p) => p.c === 'lime'), 'no working muscle on a set-up step');
  // later steps, the last included: their arrow and only their own words, no start line
  const P3 = scene(m, 'setup', { start: 'Start: 25 lb each hand' });
  assert.ok(P3.some((p) => p.k === 'poly' && p.c === 'cyan'), 'the step\'s arrow');
  assert.ok(!P3.some((p) => p.k === 'text' && p.lead === 'Start:'), 'only the first step says the start weight');
  const cap = P3.filter((p) => p.k === 'text' && p.at[1] > PIC);
  assert.deepEqual(cap.map((p) => p.s).join(' '), 'Lie back, knees drive them up.', 'only its own words');
  assert.equal(caption(m, 'setup'), 'Lie back, knees drive them up.');
  assert.equal(caption(m, 'setup-2'), 'Feet flat, grip tight.');
  assert.equal(cardOf(m, 'setup').pose, lieBack);
  // words: the alt text and the sheet follow the cards
  assert.match(describe(m, 'setup-1'), /^0, Set up 1\. Back pad and seat flat.*Sit, dumbbells on thighs\./);
  assert.match(describe(m, 'setup-2'), /^0, Set up 2\. Feet flat, grip tight\.$/);
  assert.match(describe(m, 'setup'), /^0, Set up 3\. Lie back, knees drive them up\.$/);
  assert.deepEqual(steps(m).slice(0, 4).map((x) => x.label), ['Set up 1', 'Set up 2', 'Set up 3', 'Down in 2 s']);
  assert.match(steps(m)[0].text, /^Back pad and seat flat.* Sit, dumbbells on thighs\.$/);
  assert.equal(steps(m)[2].text, 'Lie back, knees drive them up.');
  // a move without frames draws as before: one Set up card
  assert.deepEqual(cardsOf(b).slice(0, 2), ['setup', 'start']);
  assert.equal(steps(b)[0].label, 'Set up');
  assert.equal(steps(b)[0].text, b.setup);
  assert.equal(caption(b, 'setup'), b.setup);
});

test('every move with set-up steps: one full-size card a step, numbered, each with its words and the move\'s own kit', async () => {
  const { setupCards, cardsOf, caption, fullH } = await import('../../src/strength/card.js');
  const stepped = Object.values(MOVES).filter((m) => m.cards.setup.frames);
  assert.ok(stepped.length >= 15, `${stepped.length} moves with steps`);
  for (const m of stepped) {
    const ids = setupCards(m);
    assert.equal(ids.length, m.cards.setup.frames.length, m.id);
    assert.equal(ids.at(-1), 'setup', m.id);
    assert.deepEqual(cardsOf(m).slice(0, ids.length + 1), [...ids, 'start'], m.id);
    for (const [i, c] of ids.entries()) {
      const P = scene(m, c, { start: 'Start: 25 lb each hand' });
      assert.ok(P.some((p) => p.k === 'text' && p.s === `${m.cards.setup.title ?? 'Set up'} ${i + 1}`), `${m.id} ${c}: titled`);
      assert.equal(P.filter((p) => p.k === 'line' && p.pts?.[0][1] === FLOOR && p.w === 1.5).length, 1, `${m.id} ${c}: one full-size floor`);
      assert.ok(P.every((p) => p.k !== 'text' || p.at[1] <= fullH(m)), `${m.id} ${c}: words inside the card`);
      assert.ok(P.some((p) => p.k === 'text' && p.at[1] > 200 && caption(m, c).startsWith(((p.lead ?? '') + p.s).replace(/\u00a0/g, ' '))), `${m.id} ${c}: its words`);
      assert.equal(P.some((p) => p.k === 'text' && p.lead === 'Start:'), i === 0, `${m.id} ${c}: only the first step says the start`);
    }
  }
});

test('r8: every stepped move\'s first card fits its set-up words, its own step words and the plan\'s reps (and EZ plates) in its band', async () => {
  const { firstSetup, firstSay, CAP_CHARS, wrap, PIC } = await import('../../src/strength/card.js');
  const { startText } = await import('../../src/strength/words.js');
  const { withReps } = await import('../../src/strength/render.js');
  const { EXERCISES } = await import('../../src/strength/library.js');
  const W = { each: 15, one: 20, plates: 20, ez: 30, band: 1, body: 0 };
  for (const m of Object.values(MOVES).filter((x) => x.cards.setup.frames)) {
    const ex = EXERCISES[m.id];
    const start = withReps(startText({ load: ex?.load ?? 'each', weight: W[ex?.load ?? 'each'] }), '3 × 8-12 each side');
    const P = scene(m, firstSetup(m), { start }).filter((p) => p.k === 'text' && p.at[1] > PIC);
    const text = P.map((p) => (p.lead ?? '') + p.s).join(' ').replace(/\u00a0/g, ' ');
    assert.ok(text.startsWith(wrap(m.setup, CAP_CHARS)[0].replace(/\u00a0/g, ' ')), `${m.id}: the set-up words lead`);
    if (firstSay(m, firstSetup(m))) assert.ok(text.includes(firstSay(m, firstSetup(m))), `${m.id}: "${firstSay(m, firstSetup(m))}" fits after the set-up words`);
    assert.ok(P.some((p) => p.lead === 'Reps:'), `${m.id}: the reps fit (${start})`);
    if (ex?.load === 'ez') assert.ok(P.some((p) => p.lead === 'Plates:'), `${m.id}: the plates fit`);
  }
});

test('starting weight: the Set up card and the set screen demo say the plan\'s start weight under the floor; band lifts name the band', async () => {
  const { startText } = await import('../../src/strength/words.js');
  const { PIC } = await import('../../src/strength/card.js');
  const { liftLine, techView, toText } = await import('../../src/strength/render.js');
  const { DEFAULT_KIT, EXERCISES } = await import('../../src/strength/library.js');
  assert.equal(startText({ load: 'each', weight: 25 }), 'Start: 25 lb each hand');
  assert.equal(startText({ load: 'band', weight: 1 }), 'Start: medium band');
  assert.equal(startText({ load: 'band', weight: 3 }), 'Start: both bands');
  assert.equal(startText({ load: 'body', weight: 0 }), 'Start: bodyweight');
  const said = (P) => P.filter((p) => p.k === 'text' && p.lead === 'Start:').map((p) => p.lead + p.s);
  const b = MOVES['db-bench'];
  assert.deepEqual(said(scene(b, 'setup-1', { start: 'Start: 25 lb each hand' })), ['Start: 25 lb each hand'], 'the first Get in card');
  assert.deepEqual(said(scene(b, 'setup', { start: 'Start: 25 lb each hand' })), [], 'not the last Get in card');
  assert.deepEqual(said(scene(b, 0.4, { mode: 'demo', start: 'Start: 25 lb each hand' })), ['Start: 25 lb each hand'], 'the set screen\'s loop');
  assert.deepEqual(said(scene(b, 'bottom', { mode: 'demo', start: 'Start: 25 lb each hand' })), ['Start: 25 lb each hand'], 'the still demo (reduced motion)');
  for (const c of ['start', 'bottom', 'mistake']) assert.deepEqual(said(scene(b, c, { start: 'Start: 25 lb each hand' })), [], `${c}: only the Set up card`);
  assert.deepEqual(said(scene(b, 'setup', { mode: 'thumb', start: 'x' })), []);
  const p = said(scene(b, 'setup-1', { start: 'Start: 40 lb on the EZ bar' }));
  const line = scene(b, 'setup-1', { start: 'Start: 40 lb on the EZ bar' }).find((q) => q.lead === 'Start:');
  assert.ok(line.at[1] > FLOOR + 8 && line.at[1] < PIC && 8 + p[0].length * 11 * 0.6 <= PIC - 2, 'under the floor, inside the picture');
  const it = { ex: 'db-bench', sets: 3, low: 8, high: 12, reps: 10, weight: 25 };
  assert.equal(liftLine(it, DEFAULT_KIT).start, 'Start: 25 lb each hand · 3 × 8-12', 'the plan\'s weight and reps, the same ones its line shows');
  assert.match(liftLine(it, DEFAULT_KIT).line, /25 lb each hand/);
  const band = Object.values(EXERCISES).find((e) => e.load === 'band');
  assert.equal(liftLine({ ex: band.id, sets: 2, low: 12, high: 15, reps: 12, weight: 2 }, DEFAULT_KIT).start, 'Start: heavy band · 2 × 12-15');
  assert.match(toText(techView('db-bench', 'Start: 25 lb each hand')), /Under the Set up picture: Start: 25 lb each hand/);
});

test('no spotter: a bail flag draws the way out on the far card and the load rule on the Don\'t card, in the sheet too', async () => {
  const { BAIL, LOAD_RULE, safety, fullH, FULL_H, PIC } = await import('../../src/strength/card.js');
  const want = { press: ['db-bench', 'floor-press', 'incline-press', 'close-press'], bar: ['ez-floor-press'], skull: ['skull-crusher'], overhead: ['ohp', 'seated-ohp', 'ez-ohp'], hinge: ['rdl', 'ez-rdl', 'sl-rdl'] };
  for (const [kind, list] of Object.entries(want)) for (const id of list) assert.equal(MOVES[id].bail, kind, id);
  assert.match(BAIL.press, /lower them to your chest, hold them tight, knees up, rock up to sitting/, 'riders couldn\'t picture rolling up holding two dumbbells');
  assert.match(BAIL.skull, /push your elbows forward and lower the bar to your chest, like a close-grip press/);
  assert.match(BAIL.overhead, /lower to your shoulders, then your thighs/);
  assert.equal(LOAD_RULE, 'stop 2-3 reps before your form breaks; if you must lean, twist or shrug to finish, go down one step.');
  const b = MOVES['db-bench'];
  const words = (P) => P.filter((p) => p.k === 'text' && p.at[1] > PIC).map((p) => (p.lead ?? '') + p.s).join(' ').replace(/\u00a0/g, ' ');
  assert.match(words(scene(b, 'bottom')), /Stuck\? lower them to your chest, hold them tight, knees up, rock up to sitting\. Can't\? Let go, one out to each side\./);
  // a move with no tooHeavy of its own shows the shared load rule; the bench names its own sign (fix list r4)
  assert.match(words(scene({ ...b, tooHeavy: undefined }, 'mistake')), /Too heavy\? stop 2-3 reps before your form breaks; if you must lean, twist or shrug to finish, go down one step\./);
  assert.match(words(scene(b, 'mistake')), /Too heavy\? elbows flare or the dumbbells wobble: 2\.5 lb lighter on the dial\./);
  assert.equal(safety(b, 'start'), '');
  assert.equal(safety(MOVES.ohp, farCard(MOVES.ohp)).slice(0, 6), 'Stuck?', 'a rep that starts low: on its Top card');
  assert.ok(scene(b, 'bottom').some((p) => p.lead === 'Stuck?' && p.lc === 'cyan') && scene(b, 'mistake').some((p) => p.lead === 'Too heavy?' && p.lc === 'amber'));
  for (const c of cardsOf(b)) assert.match(cardSvg(b, c), new RegExp(`viewBox="0 0 ${PIC} ${fullH(b)}"`), 'every card of the move the same height');
  assert.ok(fullH(b) > FULL_H && fullH(MOVES['push-up']) === FULL_H, 'only flagged moves grow');
  const sheet = steps(b).map((s) => s.label);
  assert.ok(sheet.includes('Stuck? (no spotter)') && sheet.includes('Too heavy?'));
  assert.ok(!steps(MOVES['push-up']).some((s) => s.label === 'Too heavy?'));
});

test('the load rule is on the strength page once', async () => {
  const { programView, toText } = await import('../../src/strength/render.js');
  const { DEFAULT_KIT } = await import('../../src/strength/library.js');
  const vm = programView({ days: 3, phase: 'build', short: false, superset: false, kit: DEFAULT_KIT, lifts: {}, sessions: [], startAt: Date.UTC(2026, 11, 14), now: Date.UTC(2026, 11, 16) });
  assert.match(vm.load, /stop 2-3 reps before your form breaks; if you must lean, twist or shrug to finish, go down one step/);
  assert.equal(toText(vm).split('go down one step').length - 1, 1, 'once');
  const { readFileSync } = await import('node:fs');
  assert.match(readFileSync(new URL('../../strength.html', import.meta.url), 'utf8'), /id="load"/);
});

test('a taller (bail) card carries its own aspect ratio, so the sheet\'s 200 / 275 rule doesn\'t squash it', async () => {
  const { fullH } = await import('../../src/strength/card.js');
  assert.match(cardSvg(MOVES['db-bench'], 'bottom'), new RegExp(`style="aspect-ratio: 200 / ${fullH(MOVES['db-bench'])}"`));
  assert.doesNotMatch(cardSvg(MOVES['push-up'], 'bottom'), /style=/);
});
