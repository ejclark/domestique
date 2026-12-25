#!/usr/bin/env node
/**
 * What plain code can say about a whole workout, from its beats (bases.mjs): no model, no tokens. Every rule here was a
 * planted fault that a reader missed, or one that a reader needn't be paid for. Each is about what a person meets, never
 * about how the app is built.
 *
 *   node tools/plant/check-walk.mjs <beats.json> [...]      exit 1 when something is broken
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const num = (s) => { const m = /\d+(\.\d+)?/.exec(s ?? ''); return m ? Number(m[0]) : null; };
const secs = (c) => { const m = /^-?(\d+):(\d\d)$/.exec(c ?? ''); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
const weight = (s) => { const m = [...(s ?? '').matchAll(/(\d+(?:\.\d+)?) lb/g)].at(-1); return m ? Number(m[1]) : null; };
const reps = (s) => { const m = /(?:\/ )?(\d+)(?:\+\d+)? reps/.exec(s ?? ''); return m ? Number(m[1]) : null; };
const setOf = (s) => { const m = /\b(Warm-up|warm-up|Set|set) (\d+) of (\d+)/.exec(s ?? ''); return m ? { warm: /w/i.test(m[1][0]) && m[1].length > 4, n: Number(m[2]), of: Number(m[3]) } : null; };
const SHORT = /\b(squat|bench press|press|row|curl|raise|extension|deadlift|thrust|fly|kickback|pull-apart|bridge|lunge|crunch|bug|push-up)s?\b/gi;
/** The words a lift is known by: "Dumbbell bench press" and "Bench press" agree, "Chest press" and "Bench press" don't. */
const core = (s) => (s ?? '').toLowerCase().replace(/\(.*?\)/g, '').replace(/\b(dumbbell|dumbbells|ez-bar|bodyweight|band|one-arm|barbell|lying|seated|standing)\b/g, '').replace(/[^a-z -]/g, '').replace(/\s+/g, ' ').trim();
const same = (a, b) => { const [x, y] = [core(a), core(b)]; return !x || !y || x.includes(y) || y.includes(x); };

/** @param {object[]} beats @returns {{rule: string, at: number, why: string}[]} */
export function checkWalk(beats) {
  const out = [];
  const add = (rule, b, why) => { if (!out.some((o) => o.rule === rule && o.why === why)) out.push({ rule, at: b.at, why }); };
  const work = beats.filter((b) => ['set', 'rest', 'checkin'].includes(b.screen));
  const place = (b, name) => b.buttons.find((x) => x.startsWith(`${name}@`))?.split('@')[1] ?? null;
  const home = new Map();
  const silent = [];
  let before = null, set = null, marks = 0;
  for (const b of work) {
    const said = b.says.map(([, t]) => t).join(' ');
    // the clock and the count move while time goes by
    const c = b.clocks ?? [];
    for (let i = 1; i < c.length; i++) if (secs(c[i - 1][1]) && c[i][0] - c[i - 1][0] > 8) add('stands still', b, `the clock stands at ${c[i - 1][1]} for ${c[i][0] - c[i - 1][0]} s`);
    if (c.length && secs(c.at(-1)[1]) && b.at + b.secs - c.at(-1)[0] > 12) add('stands still', b, `the clock stands at ${c.at(-1)[1]} for ${b.at + b.secs - c.at(-1)[0]} s`);
    for (const [, t] of c) if (/^-|:[6-9]\d$/.test(t) || (secs(t) ?? 0) > 600) add('true clock', b, `a rest clock reads ${t}`);
    // a rest is as long as it says
    const first = secs(c[0]?.[1]);
    if (b.screen === 'rest' && first > 20 && b.secs < first * 0.4 && !/skip|ready/i.test(said)) add('rest as long as it says', b, `a rest of ${first} s is over after ${b.secs} s, and nobody skipped it`);
    // the marks only fill
    if (b.of && b.done < marks) add('marks only fill', b, `the marks at the top fall back from ${marks} to ${b.done}`);
    if (b.of) marks = Math.max(marks, b.done);
    // voice and screen say the same
    const text = `${b.label} ${b.target} ${b.last?.target ?? ''} ${b.next} ${b.last?.next ?? ''}`;
    const [sr, tr] = [reps(said.replace(/^.*?(?=\d+ reps)/, '')), reps(b.screen === 'set' ? b.last?.target ?? b.target : b.next)];
    if (/\b\d+ reps/.test(said) && sr && tr && sr !== tr) add('voice and screen agree', b, `the voice says ${sr} reps, the screen ${tr}`);
    const sw = /\b(?:to|of) (\d+(?:\.\d+)?)s?(?: pounds| lb)/.exec(said);
    const tw = weight(b.next || b.target);
    if (sw && tw && Number(sw[1]) !== tw) add('voice and screen agree', b, `the voice says ${sw[1]} pounds, the screen ${tw}`);
    const ss = /(right|left) (arm|leg), then/.exec(said), ts = /(right|left) (arm|leg)/.exec(b.screen === 'set' ? text : beats[beats.indexOf(b) + 1]?.last?.target ?? '');
    if (ss && ts && ss[1] !== ts[1]) add('voice and screen agree', b, `the voice starts with the ${ss[1]} ${ss[2]}, the screen with the ${ts[1]}`);
    const sset = setOf(said), tset = setOf(b.screen === 'set' ? b.label : b.next);
    if (sset && tset && !tset.warm && sset.n !== tset.n) add('voice and screen agree', b, `the voice says set ${sset.n}, the screen set ${tset.n}`);
    const named = /(?:^|\. )([A-Z][A-Za-z -]+?) next\b/.exec(said)?.[1] ?? /^([A-Z][a-z-]+(?: [a-z-]+){0,3})\. \d+ (?:reps|on)/.exec(b.says.at(-1)?.[1] ?? '')?.[1];
    const shown = b.lift || (b.next ?? '').replace(/ (set \d|warm-up \d|\d).*$/, '');
    if (named && shown && !same(named, shown) && SHORT.test(named)) add('one name', b, `the voice says ${named}, the screen ${shown}`);
    SHORT.lastIndex = 0;
    if (b.screen === 'set') {
      const n = setOf(b.label);
      const w = weight(b.target);
      if (n && n.n > n.of) add('sets go on', b, `set ${n.n} of ${n.of}`);
      // what the rest promised is what came
      if (before?.screen === 'rest' && before.next && !same(before.next.replace(/ (set \d|warm-up \d|\d).*$/, ''), b.lift)) add('next comes next', b, `the rest showed ${before.next.replace(/ (set \d|warm-up \d|\d).*$/, '')}, then came ${b.lift}`);
      if (set && set.lift === b.lift && n && set.n && !n.warm && !set.n.warm && before?.screen === 'rest' && n.n !== set.n.n + 1) add('sets go on', b, `${b.lift}: after set ${set.n.n} comes set ${n.n}`);
      // a weight doesn't leap without a word
      if (set && set.lift === b.lift && w && set.w && !set.n?.warm && w > set.w * 1.34 && w - set.w > 5 && !/heavier|up to \d|(pounds|lb) more/i.test(`${before?.says.map(([, t]) => t).join(' ')} ${said}`)) add('no leap without a word', b, `${b.lift}: ${set.w} lb, then ${w} lb, and nobody says so`);
      // a button stays where it was
      for (const name of ['Set done']) {
        const at = place(b, name);
        if (!at) { if (home.has(name) && b.secs > 12) add('buttons stay', b, `no "${name}" in ${b.lift}, it was there before`); } else if (!home.has(name)) home.set(name, at);
        else { const [x, y] = [at, home.get(name)].map((s) => s.split(',').map(Number)); if (Math.hypot(x[0] - y[0], x[1] - y[1]) > 2.5) add('buttons stay', b, `"${name}" is somewhere else in ${b.lift}`); }
      }
      // the lifter who lies on a bench hears where he is
      if (b.secs > 20 && !b.says.length) silent.push(b);
      if (/great|well done|nice work/i.test(said)) add('praise for what is done', b, `praise in ${b.lift} before the set is over`);
      const talk = b.says.filter(([s, t]) => s > 12 && !/^(\d+|that's \d+)\W*$/i.test(t)).length; // counting is help, not talk
      if (talk > 3) add('let him lift', b, `${talk} lines in the middle of a set of ${b.lift}`);
      set = { lift: b.lift, n, w };
    }
    if (b.screen === 'rest' && b.logged && before?.screen === 'set') { const did = /^(\d+) ?\/ ?(\d+)/.exec(before.last?.target ?? ''); if (did && Number(did[1]) >= Number(did[2]) && Number(b.logged) !== Number(did[2])) add('written down as done', b, `${did[2]} reps done, ${b.logged} written down`); }
    if (b.screen === 'rest' && b.secs > 25 && !/ready/i.test(b.last?.clock ?? '') && !b.says.some(([t]) => t > b.secs - 22)) add('a sign before it starts', b, 'the rest runs out without a word');
    if (b.screen === 'rest' && b.secs > 25 && before && before.lift && b.next && !same(b.next.replace(/ (set \d|warm-up \d|\d).*$/, ''), before.lift) && !/\b(get|dial|put|bench|band|bar|pair|empty hands|one dumbbell|pad|at \d+)\b/i.test(said.replace(/bench press/ig, ''))) add('what to fetch', b, `nobody says what to get or set up for ${b.next.replace(/ (set \d|warm-up \d|\d).*$/, '')}`);
    if (b.screen === 'rest' && b.says.some(([t, x]) => t > 15 && /great|well done|nice work/i.test(x))) add('praise for what is done', b, 'praise in the middle of a rest');
    before = b;
  }
  // over the whole workout
  const sets = work.filter((b) => b.screen === 'set' && b.secs > 20);
  if (silent.length > sets.length / 3) add('something is said', silent[0], `${silent.length} of ${sets.length} sets pass without a word, the longest ${Math.max(...silent.map((b) => b.secs))} s`);
  const over = beats.at(-1).screen === 'page' && beats.at(-1) !== beats[0]; // a walk cut off by the clock has no end to judge
  const tips = new Map();
  for (const b of work.filter((x) => x.screen === 'rest')) for (const t of new Set([b.cue, b.last?.cue].filter(Boolean))) { const l = b.next.replace(/ (set \d|warm-up \d|\d).*$/, ''); tips.set(t, (tips.get(t) ?? new Set()).add(l)); }
  for (const [t, lifts] of tips) if (lifts.size > 2) add('tips of its own', work[0], `the same tip for ${lifts.size} exercises: "${t}"`);
  const colors = [...new Set(work.map((b) => b.color).filter(Boolean))];
  if (colors.length > 1) add('one color, one meaning', work.find((b) => b.color === colors[1]), `the working color changes from ${colors[0]} to ${colors[1]}`);
  const lefts = work.map((b) => secs(/(\d+:\d\d)$/.exec(b.left ?? '')?.[1])).filter(Boolean);
  if (lefts.length > 4 && lefts.at(-1) - lefts[0] > 12 && lefts.filter((x, i) => i && x > lefts[i - 1]).length > lefts.length * 0.4) add('done by', work.at(-1), `the time it is over moves from ${lefts[0]} to ${lefts.at(-1)} minutes past, step by step`);
  const end = beats.at(-1), endSays = beats.slice(-3).flatMap((b) => b.says.map(([, t]) => t)).join(' ');
  if (over && work.length > 5 && !/done|sets in|finished|that's it|saved/i.test(`${endSays}`) ) add('it ends', end, 'nothing said at the end that the workout is over');
  if (work.length > 5 && end.screen === 'page' && !end.label) add('it ends', end, 'the last page is empty');
  if (over && work.length > 5 && !work.some((b) => /how many more/i.test(b.says.map(([, t]) => t).join(' ')) || b.buttons.some((x) => /^4\+/.test(x)))) add('it asks', end, 'nobody ever asks how heavy it was');
  // what was planned came: the marks all fill
  const last = [...work].reverse().find((b) => b.of);
  if (over && last && last.done < last.of - 1) add('all of the plan', end, `${last.of - last.done} of ${last.of} planned sets never came`);
  return out.map((o) => ({ ...o, num: num(o.why) }));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  let bad = 0;
  for (const f of process.argv.slice(2)) {
    const got = checkWalk(JSON.parse(readFileSync(f, 'utf8')));
    bad += got.length;
    console.log(`${f}: ${got.length ? '' : 'nothing broken'}`);
    for (const g of got) console.log(`  ✗ ${g.rule} (${Math.floor(g.at / 60)}:${String(g.at % 60).padStart(2, '0')}): ${g.why}`);
  }
  process.exitCode = bad ? 1 : 0;
}
