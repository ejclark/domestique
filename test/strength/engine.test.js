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

const live = MOVES.row;
// a default (top-start) move to test against: the one-arm row's cards in the old order, built from
// the live file so the fixture survives the row's own move to starts: 'bottom' (no verbs, plain titles)
const plain = ({ verb, title: t, ...c }) => c;
const row = live.starts !== 'bottom' ? live : {
  ...live, starts: undefined, down: undefined,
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
  assert.deepEqual(sheetCards(flip), ['0 Set up', '1 Start', '2 Top', '3 Down', '✕ Torso twists to heave it']);
  assert.deepEqual(sheetCards(row), ['0 Set up', '1 Start', '2 Bottom', '3 Up', '✕ Torso twists to heave it']);
  assert.equal(badge(flip, 'down'), '3');
});

test('starts bottom: Top carries the up tempo, Down the down tempo, in captions and the sheet\'s words', () => {
  assert.equal(caption(flip, 'top'), 'Up in 1 s: pull your elbow back past your back.');
  assert.equal(caption(flip, 'down'), 'Down in 2 s: lower until your arm is long again.');
  assert.equal(caption(flip, 'start'), 'Arm long, back flat.');
  assert.deepEqual(steps(flip).map((s) => s.label), ['Set up', 'Start', 'Up in 1 s', 'How far', 'Down in 2 s', 'Each side', "Don't: torso twists to heave it"]);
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

// db-bench draws its own Finish card now; the fixture is the bench press without it
const { finish: _drawn, ...noFinish } = MOVES['db-bench'].cards;
const bench = { ...MOVES['db-bench'], cards: noFinish };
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
      assert.ok(Math.abs(dist(s.hip, s.knee) - SEG.thigh) < 0.05 && Math.abs(dist(s.knee, s.ankle) - SEG.shin) < 0.05, `${c} ${side} leg`);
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

test('inset from above: elbows about 45° from the body, a 90° flare dim behind (amber on the Don\'t card), full cards only', () => {
  const P = fromAbove(120, 40, 45, { wrong: 90 });
  assert.ok(P.some((p) => p.k === 'text' && p.s === '45°'));
  assert.ok(P.filter((p) => p.c === 'ghost').length === 2 && !P.some((p) => p.c === 'amber'));
  assert.ok(fromAbove(120, 40, 90, { wrong: 45, tone: 'amber' }).some((p) => p.c === 'amber'));
  for (const p of P.filter((q) => q.k === 'cap')) for (const pt of [p.a, p.b]) assert.ok(pt[0] >= 120 && pt[0] <= 192 && pt[1] >= 40 && pt[1] <= 124, 'inside its panel');
  const m = { ...bench, cards: { ...bench.cards, bottom: { ...bench.cards.bottom, inset: { above: 45, wrong: 90, at: [124, 34] } }, mistake: { ...bench.cards.mistake, inset: { above: 90, wrong: 45, at: [124, 34] } } } };
  assert.ok(scene(m, 'bottom').some((p) => p.s === '45°'));
  assert.ok(!scene(m, 'bottom', { mode: 'thumb' }).some((p) => p.s === '45°') && !scene(m, 0.9, { mode: 'demo' }).some((p) => p.s === '45°'));
  assert.ok(scene(m, 'mistake').some((p) => p.s === '90°') && scene(m, 'mistake').some((p) => p.c === 'amber' && p.k === 'cap' && p.w === 6), 'the Don\'t card shows the flare it warns about, the right angle in amber dim');
  assert.ok(!scene(m, 'bottom').some((p) => p.c === 'amber'), 'amber stays on the Don\'t card');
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
  for (const c of used.filter(Boolean)) assert.ok(c.startsWith('st-') || c.startsWith('pt-'), `class "${c}" on the strength page has no st- prefix`);
});
