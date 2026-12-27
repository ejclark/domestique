/**
 * Lift technique pictures (src/strength/figure.js, card.js, moves/). A
 * beginner reads these from the floor, so the checks are about whether the
 * picture can be trusted and says what every beginner in the judging round
 * was missing: set-up, how deep, the way up with its tempo, only the cues
 * that apply to each card, and a Don't card that names the fault and the
 * fix. Geometry: limbs never stretch, hands and feet land where the pose
 * puts them, feet stand on the floor or the bench, and lift-specific
 * positions (bar over mid-foot, back knee near the floor, forearm upright).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { MOVES, moveFor } from '../../src/strength/technique.js';
import { cardOf, stepIndex, CARDS, CAP_LINES, CAP_CHARS, EM, FULL_H, PIC, safety, fullH, capLines, scene, cardSvg, caption, cueBox, describe, steps, title, wrap, poseOf, repPhase, cardsOf, farCard, jointsOf, toCard } from '../../src/strength/card.js';
import { frontPart } from '../../src/strength/figure-views.js';
import { angledView } from '../../src/strength/angled.js';
import { PARTS, PALETTE, SEG, THICK, FLOOR, joints, partPoint, worn } from '../../src/strength/figure.js';
import { EXERCISES } from '../../src/strength/library.js';

const ids = Object.keys(MOVES).sort();
/** A move's picture cards other than the Don't card. */
const doCards = (m) => cardsOf(m).filter((c) => c !== 'mistake');
/** The card whose arrow says the way down, and the way up (card.js: starts 'bottom' flips them). */
const downCard = (m) => (m.starts === 'bottom' ? 'down' : 'start');
const upCard = (m) => (m.starts === 'bottom' ? 'top' : 'up');
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const ts = Array.from({ length: 11 }, (_, i) => i / 10);
const words = (s) => s.replace(/\n/g, ' ').split(' ').filter(Boolean).length;
const shinDeg = (s) => (Math.atan2(s.knee[0] - s.ankle[0], s.ankle[1] - s.knee[1]) * 180) / Math.PI;
const angleAt = (a, o, b) => {
  const u = [a[0] - o[0], a[1] - o[1]];
  const v = [b[0] - o[0], b[1] - o[1]];
  return (Math.acos((u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v))) * 180) / Math.PI;
};

test('the registry: one file per lift, keyed by real library ids, the three asked for drawn', () => {
  for (const id of ['rfe-split-squat', 'db-bench', 'ez-rdl']) assert.ok(MOVES[id], id);
  for (const id of ids) {
    assert.ok(EXERCISES[id], `${id} is a lift in library.js`);
    assert.equal(MOVES[id].name, EXERCISES[id].name, `${id} is titled the way the workout list names it`);
  }
  const files = readdirSync(new URL('../../src/strength/moves/', import.meta.url)).filter((f) => f !== 'index.js').map((f) => f.replace(/\.js$/, '')).sort();
  assert.deepEqual(files, ids, 'every move file is registered, and every registered id has its own file');
  assert.equal(moveFor('no-such-lift'), null, 'a lift with no file yet has no move (the page shows a placeholder)');
});

test('the move file format is documented on one screen, with a template', () => {
  const doc = readFileSync(new URL('../../docs/strength-moves.md', import.meta.url), 'utf8');
  for (const field of ['id', 'short', 'muscles', 'tempo', 'setup', 'depth', 'up', 'mistake', 'fault', 'fix', 'kit', 'hold', 'cards', 'cues', 'arrows', 'depthAt', 'supports', 'sources']) assert.match(doc, new RegExp(`\\b${field}\\b`), field);
  assert.ok(doc.split('\n').length < 90, 'one screen');
});

test('every move has its cards in order: 0 Set up, 1 Start, 2 Bottom (or Top), 3 Up (or Down), Don\'t', () => {
  assert.deepEqual(CARDS, ['setup', 'start', 'bottom', 'up', 'mistake']);
  for (const id of ids) for (const c of cardsOf(MOVES[id])) {
    assert.ok(cardOf(MOVES[id], c)?.pose, `${id} ${c}`);
    assert.ok(scene(MOVES[id], c).length > 25, `${id} ${c} draws something`);
  }
});

test('set-up, depth, the way up and the fix are in words, and every caption fits its band', () => {
  for (const id of ids) {
    const m = MOVES[id];
    assert.ok(m.setup.length > 20, `${id} set-up`);
    assert.ok(m.depth.length > 10, `${id} depth`);
    if (m.starts === 'bottom') assert.ok(m.down?.length > 10, `${id} down words`);
    else assert.match(caption(m, 'bottom'), new RegExp(m.depth.slice(0, 12)), `${id}: the bottom card says how deep`);
    assert.ok(m.cards[farCard(m)].depthAt, `${id}: the ${farCard(m)} card marks the depth`);
    assert.ok(m.up.length > 10, `${id} up`);
    assert.ok(m.cards.start.say, `${id} start words`);
    if (m.cards.finish) assert.ok(m.finish?.length > 20, `${id}: a Finish card needs finish words`);
    for (const c of cardsOf(m)) assert.ok(wrap(caption(m, c), CAP_CHARS).length <= CAP_LINES, `${id} ${c}: "${caption(m, c)}" fits ${CAP_LINES} lines`);
    for (const c of cardsOf(m)) {
      const n = wrap(caption(m, c), CAP_CHARS).length + (safety(m, c) ? wrap(safety(m, c), CAP_CHARS).length : 0);
      assert.ok(n <= capLines(m), `${id} ${c}: caption and safety words fit ${capLines(m)} lines (${n})`);
    }
  }
});

test('tempo both ways: the way-down card (Start, or Down) and the way-up card (Up, or Top) say their seconds', () => {
  for (const id of ids) {
    const m = MOVES[id];
    assert.ok(m.tempo.down > 0 && m.tempo.up > 0);
    assert.ok(m.cards[downCard(m)].arrows.some((a) => a.label.replace(/\n/g, ' ').includes(`${m.tempo.down} s`)), `${id} down tempo`);
    assert.ok(m.cards[upCard(m)].arrows.some((a) => a.label.replace(/\n/g, ' ').includes(`${m.tempo.up} s`)), `${id} up tempo`);
    assert.match(caption(m, upCard(m)), new RegExp(`in ${m.tempo.up} s`, 'i'));
    if (m.starts === 'bottom') assert.match(caption(m, 'down'), new RegExp(`in ${m.tempo.down} s`, 'i'));
  }
});

test('the RDL way up says hips forward in words on its arrow, not a bare sideways arrow', () => {
  const up = MOVES['ez-rdl'].cards.up.arrows;
  const side = up.find((a) => Math.abs(a.b[1] - a.a[1]) < Math.abs(a.b[0] - a.a[0]));
  assert.ok(side.b[0] > side.a[0], 'points the way the lifter faces');
  assert.match(side.label, /hips\nforward/);
  assert.match(MOVES['ez-rdl'].up, /hips forward.*squeeze your glutes.*stand tall.*Don't lean back/);
});

test('cues: 2 or 3 per card, short, only on that card, each on a body part the figure has', () => {
  for (const id of ids) for (const c of doCards(MOVES[id]).filter((k) => stepIndex(MOVES[id], k) === null || cardOf(MOVES[id], k).cues)) {
    const cues = cardOf(MOVES[id], c).cues;
    assert.ok(cues.length >= 2 && cues.length <= 3, `${id} ${c}: ${cues.length} cues`);
    const j = jointsOf(MOVES[id], c);
    for (const q of cues) {
      assert.ok(PARTS.includes(q.part), `${id} ${c}: ${q.part}`);
      assert.ok(words(q.word) <= 5, `${id} ${c}: "${q.word}" is a cue, not a sentence`);
      assert.ok((j.view === 'front' ? frontPart : partPoint)(j, q.part, q.side ?? 'near').every(Number.isFinite));
    }
  }
  assert.ok(!MOVES['rfe-split-squat'].cards.start.cues.some((q) => /back knee/i.test(q.word)), 'no "back knee down" on the start card');
});

test('split squat cue wording: the front knee may travel, the heel stays, the back knee drops straight', () => {
  const all = Object.values(MOVES['rfe-split-squat'].cards).flatMap((c) => c.cues ?? []).map((q) => q.word.replace(/\n/g, ' '));
  assert.ok(!all.some((w) => /over toes/i.test(w)), '"knee over toes" read as a fault');
  assert.ok(all.includes('Knee can go forward') && all.includes('Heel down') && all.includes('Back knee straight down'));
  assert.match(MOVES['rfe-split-squat'].cards.start.say, /slight forward lean is fine/);
});

test('cue labels stay inside the picture, below the title, clear of each other and the head', () => {
  for (const id of ids) for (const c of doCards(MOVES[id]).filter((k) => stepIndex(MOVES[id], k) === null || cardOf(MOVES[id], k).cues)) {
    const m = MOVES[id];
    const head = toCard(m, jointsOf(m, c).head);
    const boxes = cardOf(m, c).cues.map((q) => cueBox(q));
    boxes.forEach((b, i) => {
      assert.ok(b.x >= 3 && b.x + b.w <= PIC - 3 && b.y >= 32 && b.y + b.h <= PIC, `${id} ${c} cue ${i} inside`);
      const near = [Math.min(Math.max(head[0], b.x), b.x + b.w), Math.min(Math.max(head[1], b.y), b.y + b.h)];
      assert.ok(dist(near, head) > THICK.head * (m.scale ?? 1) - 1, `${id} ${c} cue ${i} covers the head`);
      for (const o of boxes.slice(i + 1)) assert.ok(b.x + b.w <= o.x || o.x + o.w <= b.x || b.y + b.h <= o.y || o.y + o.h <= b.y, `${id} ${c}: two cue labels overlap`);
    });
  }
});

test('arrow words stay inside the picture, in the sheet and in the bigger thumbnail type', () => {
  for (const id of ids) for (const c of cardsOf(MOVES[id])) for (const mode of ['full', 'thumb']) {
    for (const p of scene(MOVES[id], c, { mode }).filter((x) => x.k === 'text' && x.c === 'cyan' && !x.lead)) {
      const w = p.s.length * p.size * EM;
      const x0 = p.anchor === 'end' ? p.at[0] - w : p.anchor === 'middle' ? p.at[0] - w / 2 : p.at[0];
      assert.ok(x0 >= 2 && x0 + w <= PIC - 2, `${id} ${c} ${mode}: "${p.s}" spans ${x0.toFixed(0)}-${(x0 + w).toFixed(0)}`);
    }
  }
});

test('the Don\'t card names the fault in its title, says the fix in a few words, amber only there', () => {
  const expect = { 'rfe-split-squat': 'Front heel lifts', 'db-bench': 'Dumbbells drift over face', 'ez-rdl': 'Back rounds' };
  for (const id of ids) {
    const m = MOVES[id];
    if (expect[id]) assert.equal(m.mistake.fault, expect[id]);
    assert.equal(title(m, 'mistake'), m.mistake.fault);
    assert.ok(words(m.mistake.fix) >= 3 && words(m.mistake.fix) <= 7, `${id} fix: "${m.mistake.fix}"`);
    assert.match(caption(m, 'mistake'), /^Fix: /);
    const p = scene(m, 'mistake');
    assert.ok(p.some((x) => x.c === 'amber' && x.k !== 'text' && x.k !== 'rect'), `${id}: the fault is marked`);
    assert.ok(!p.some((x) => ['work', 'lime'].includes(x.c)), `${id}: no lime on the Don't card`);
    for (const c of doCards(m)) assert.ok(!scene(m, c).some((x) => x.c === 'amber' || x.stroke === 'amber' || x.lc === 'amber'), `${id} ${c}: amber means the mistake only`);
  }
  assert.ok(MOVES['db-bench'].cards.mistake.behind, 'the bench Don\'t ghosts the right spot behind the wrong path');
});

// The owner's rule for every figure, the flat one too: no color on a working muscle, ever, one even tone (LESSONS 198, 210).
test('nothing colors a working muscle: at work he is the same figure as at rest', () => {
  const PLAIN = ['body', 'far', 'bg', 'ghost', 'kit', 'panel', 'rule', 'none', 'mood', 'ink', 'sub', 'text']; // him, his clothes, his gear and the room
  const speck = (p) => p.k === 'line' || p.k === 'text' || p.k === 'arrow' || (p.k === 'circle' && p.r <= 3); // where to go and how far: thin marks beside him, too small to be a patch
  const patches = (list) => list.filter((p) => p.works || p.c === 'work' || (!PLAIN.includes(p.c) && !speck(p))).map((p) => `${p.k} in ${p.c}`);
  for (const id of ids) {
    const m = MOVES[id];
    for (const name of m.muscles) assert.ok([...EXERCISES[id].muscles, ...EXERCISES[id].also].includes(name), `${id}: ${name}`);
    for (const mode of ['demo', 'still', 'full']) for (const at of [0, 0.25, 0.5, 0.75, 1, ...Object.keys(m.cards).filter((c) => c !== 'mistake')]) {
      if (typeof at === 'number' && mode !== 'demo') continue;
      const inside = scene(m, at, { mode }).filter((p) => !(p.k === 'circle' && p.c === 'none') && p.c !== 'cyan'); // cyan is the plan: arrows and rings, never on the body
      assert.deepEqual(patches(inside), [], `${id} ${at} ${mode}`);
    }
    for (const at of [0, 0.5, 1]) assert.deepEqual(patches((angledView(m, at, { sec: 0.5 }) ?? []).filter((p) => p.c !== 'cyan')), [], `${id} from the feet, ${at}`);
    for (const name of [...EXERCISES[id].muscles, ...EXERCISES[id].also]) assert.deepEqual(worn().muscle(jointsOf(m, 0.5), name, 'lime'), [], `${id}: ${name} asks for no paint`);
  }
});

test('limbs keep their length in every card and rep frame, and hands and feet land on their marks', () => {
  for (const id of ids) {
    const m = MOVES[id];
    for (const c of [...cardsOf(m), ...ts]) {
      const pose = poseOf(m, c);
      const j = jointsOf(m, c);
      for (const side of ['near', 'far']) {
        const s = j[side];
        const at = `${id} ${c} ${side}`;
        // from the front a bent knee comes toward you, so the leg foreshortens: it never stretches past full length
        if (j.view === 'front') assert.ok(dist(s.hip, s.ankle) <= SEG.thigh + SEG.shin && dist(s.hip, s.knee) <= SEG.thigh + 0.05, `${at} leg length`);
        else assert.ok(Math.abs(dist(s.hip ?? j.hip, s.knee) - SEG.thigh) < 0.05 && Math.abs(dist(s.knee, s.ankle) - SEG.shin) < 0.05, `${at} leg length`);
        // from the front an arm pointing partly at you foreshortens (figure-views.js), so only the side view pins arm length
        // a press opens its elbows toward you: the same lengths, counted in depth (figure.js openArm)
        const [dx, dy] = pose.arms[side].press?.nudge ?? [0, 0];
        if (s.z) assert.ok(Math.abs(Math.hypot(s.elbow[0] - dx - j.shoulder[0], s.elbow[1] - dy - j.shoulder[1], s.z.elbow) - SEG.upper) < 0.05 && Math.abs(Math.hypot(dist(s.elbow, s.wrist), s.z.wrist - s.z.elbow) - SEG.fore) < 0.05, `${at} arm length, in depth`);
        else if (j.view !== 'front' && pose.arms[side].elbow) assert.ok(dist(j.shoulder, s.elbow) <= SEG.upper + 0.05 && dist(s.elbow, s.wrist) <= SEG.fore + 0.05, `${at} arm length, swinging toward you`);
        else if (j.view !== 'front') assert.ok(Math.abs(dist(j.shoulder, s.elbow) - SEG.upper) < 0.05 && Math.abs(dist(s.elbow, s.wrist) - SEG.fore) < 0.05, `${at} arm length`);
        assert.ok(dist(s.ankle, pose.legs[side].ankle) < 0.3, `${at}: the foot reaches its spot (no stretched leg)`);
        // cards: the hand is where the pose says; mid-rep
        // the arm swings from its joints (tween.js; lengths still hold, checked above)
        if (typeof c === 'string') assert.ok(dist(s.wrist, pose.arms[side].wrist) < 0.6, `${at}: the hand reaches its spot (no stretched arm)`);
      }
    }
  }
});

test('feet stand on the floor or on the bench, never in it or floating', () => {
  for (const id of ids) {
    const m = MOVES[id];
    for (const c of [...cardsOf(m), ...ts]) {
      const j = jointsOf(m, c);
      for (const side of ['near', 'far']) {
        const s = j[side];
        const low = Math.max(s.heel[1], s.toe[1]) + THICK.foot / 2;
        const x = (s.heel[0] + s.toe[0]) / 2;
        const onFloor = low <= FLOOR + 0.5 && low >= FLOOR - 4;
        // flat on it, or the ball of the foot on its edge with the heel hanging off (a calf raise on a plate)
        const onBench = (m.supports ?? []).some((b) => [x, s.toe[0]].some((q) => q >= b.x0 && q <= b.x1) && low <= b.y + 1 && low >= b.y - 4);
        // a rep that changes a foot's place steps it (realism.test.js: it never slides), so mid-rep that foot is in the air
        const steps = typeof c === 'number' && c > 0 && c < 1 && Math.abs(m.cards.start.pose.legs[side].ankle[0] - m.cards[farCard(m)].pose.legs[side].ankle[0]) > 4 && low <= FLOOR && low > FLOOR - 20;
        assert.ok(onFloor || onBench || steps, `${id} ${c} ${side}: foot bottom at ${low.toFixed(1)}`);
      }
    }
  }
});

test('split squat: the back foot is on the bench, the back knee ends just above the floor, the front heel stays down', () => {
  const m = MOVES['rfe-split-squat'];
  const b = joints(m.cards.bottom.pose);
  assert.ok(b.far.knee[1] + THICK.shin / 2 < FLOOR && b.far.knee[1] > FLOOR - 16, `back knee at ${b.far.knee[1].toFixed(1)}`);
  for (const c of ['setup', 'start', 'bottom', 'up']) assert.equal(m.cards[c].pose.legs.near.foot, 0, `${c}: front foot flat`);
  assert.ok(m.cards.mistake.pose.legs.near.foot > 20, 'the Don\'t card lifts the heel');
  const shins = (dist(b.far.ankle, [m.supports[0].x1, FLOOR]) / SEG.shin);
  assert.ok(shins > 0.8, 'back foot is up on the bench end');
  const s = joints(m.cards.setup.pose);
  const stride = (s.near.heel[0] - m.supports[0].x1) / SEG.shin;
  assert.ok(stride > 1.2 && stride < 1.8, `front heel ${stride.toFixed(2)} shin lengths from the bench`); // set by the back knee landing under the hip (technique-sheets/rfe-split-squat.js)
});

test('bench: dumbbells over the shoulders at the top, forearm upright at the bottom, feet flat and knees near 90°', () => {
  const m = MOVES['db-bench'];
  const s = joints(m.cards.start.pose);
  assert.ok(Math.abs(s.near.wrist[0] - s.shoulder[0]) <= 4 && s.near.wrist[1] < s.shoulder[1] - 45, 'over the shoulders');
  const b = joints(m.cards.bottom.pose);
  assert.ok(Math.abs(b.near.wrist[0] - b.near.elbow[0]) <= 4 && b.near.wrist[1] < b.near.elbow[1] - 20, 'wrist stacked over the elbow');
  assert.ok(b.near.elbow[1] >= b.shoulder[1], 'the elbow sits at or below the chest, not up in a V');
  for (const c of ['start', 'bottom', 'up', 'mistake']) {
    const j = joints(m.cards[c].pose);
    const knee = angleAt(j.hip, j.near.knee, j.near.ankle);
    assert.ok(knee > 75 && knee < 105, `${c}: knee ${knee.toFixed(0)}°`);
  }
  const mist = joints(m.cards.mistake.pose);
  assert.ok(mist.near.wrist[0] > mist.shoulder[0] + 10, 'the Don\'t card drifts the dumbbells toward the face');
  assert.ok(m.finish && /thighs/.test(m.finish) && /Not stuck\? Never drop them/.test(m.finish), 'how to finish the set');
});

test('RDL: the bar stays over mid-foot, the knees keep a slight bend, the grip shows from the front', () => {
  const m = MOVES['ez-rdl'];
  const knee = {};
  for (const c of ['setup', 'start', 'bottom', 'up']) {
    const j = joints(m.cards[c].pose);
    const midFoot = (j.near.heel[0] + j.near.toe[0]) / 2;
    assert.ok(Math.abs(j.near.wrist[0] - midFoot) <= 11, `${c}: bar ${j.near.wrist[0].toFixed(1)} over mid-foot ${midFoot.toFixed(1)}`);
    knee[c] = shinDeg(j.near) + (Math.atan2(j.near.knee[0] - j.hip[0], j.near.knee[1] - j.hip[1]) * 180) / Math.PI; // shin forward + thigh forward = the bend
    assert.ok(knee[c] > 5 && knee[c] < 40, `${c}: knees soft (${knee[c].toFixed(1)}°), not locked or squatting`);
  }
  assert.ok(Math.abs(knee.start - knee.bottom) < 20 && Math.abs(knee.start - knee.up) < 20, 'the bend stays small');
  const b = joints(m.cards.bottom.pose);
  assert.ok(b.near.wrist[1] > b.near.knee[1] && b.near.wrist[1] < b.near.knee[1] + 15, 'bar just below the knees');
  assert.match(m.setup, /shoulder-width on the angled grips, palms (facing|to) you/);
  assert.ok(scene(m, 'setup').some((p) => p.k === 'text' && /front view/.test(p.s)), 'front-view grip inset');
});

test('every color is a theme role; thumbnails drop the cue labels and captions; SVG is clean', () => {
  for (const id of ids) for (const c of [...cardsOf(MOVES[id]), 0.5]) {
    for (const p of scene(MOVES[id], c)) for (const k of ['c', 'stroke', 'lc']) if (p[k]) assert.ok(p[k] === 'none' || PALETTE[p[k]], `${id} ${c}: ${p[k]}`);
    const svg = cardSvg(MOVES[id], c);
    assert.doesNotMatch(svg, /NaN|undefined/);
    assert.match(svg, /role="img" aria-label="[^"]{12,}"/);
  }
  const m = MOVES['rfe-split-squat'];
  const thumb = scene(m, 'bottom', { mode: 'thumb' }).filter((p) => p.k === 'text').map((p) => p.s).join(' ');
  assert.doesNotMatch(thumb, /Heel|How deep/);
  assert.match(cardSvg(m, 'bottom'), new RegExp(`viewBox="0 0 ${PIC} ${fullH(m)}"`), 'a move with its own too-heavy line is taller');
  assert.match(cardSvg(m, 'bottom', { mode: 'thumb' }), new RegExp(`viewBox="0 0 ${PIC} ${PIC}"`));
  assert.match(describe(m, 'bottom'), /2, Bottom.*Back knee straight down.*How deep: back knee just above the floor/);
});

test('the sheet\'s words follow the cards: set up, down, how deep, up, finish, then the Don\'t', () => {
  const s = steps(MOVES['db-bench']).map((x) => x.label);
  assert.deepEqual(s, ['Get in 1', 'Get in 2', 'Get in 3', 'Down in 2 s', 'How deep', 'Up in 1 s', 'When the set is done', 'Stuck? (no spotter)', 'Too heavy?', "Don't: dumbbells drift over face"]);
  assert.ok(steps(MOVES['rfe-split-squat']).some((x) => x.label === 'Each side'));
});

test('a rep loops at its tempo: down, a short hold, up, a short hold', () => {
  const tempo = { down: 2, up: 1 };
  assert.equal(repPhase(tempo, 0), 0);
  assert.equal(repPhase(tempo, 2.2), 1);
  assert.ok(Math.abs(repPhase(tempo, 1) - 0.5) < 1e-9);
  assert.equal(repPhase(tempo, 3.6), 0);
  assert.equal(repPhase(tempo, 4), 0, 'one rep is 4 s, then it starts again');
});

test('set-up steps (setup.frames): 2 or more, each a pose and a caption that fits under its full-size picture', () => {
  for (const id of ids) {
    const f = MOVES[id].cards.setup.frames;
    if (!f) continue;
    assert.ok(f.length >= 2, `${id}: two steps or more`);
    for (const [i, x] of f.entries()) {
      assert.ok(x.pose && x.say, `${id}: pose and say`);
      // the first step shares its band with the move's set-up words and the reps; a later step has its band to itself
      const max = i === 0 ? 2 : CAP_LINES;
      assert.ok(wrap(x.say, CAP_CHARS).length <= max, `${id}: "${x.say}" fits ${max} caption lines`);
    }
  }
});
