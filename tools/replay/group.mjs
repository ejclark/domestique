#!/usr/bin/env node
/**
 * Group ride replay: 2 to 6 simulated riders (2-4 is the useful test bed)
 * ride the same workout together, each a different person with their own
 * FTP, max heart rate and habit, and each phone shows the group panel the
 * app draws today (duo.js: share of own FTP, zone, "Together in Z4" or
 * "Sam 1 zone harder").
 *
 *   node tools/replay/group.mjs --riders beginner,pro,tech-averse [--plan vo2] [--mode power|hr] [--quick] [--loss 0.1] [--seed 7] [--json]
 *
 * A rider is a library persona (tools/ux-eval/personas.mjs: beginner,
 * returning, owner, pro, tech-averse, older, ux-expert) or a replay habit
 * (riders.mjs: steady, eager, fader...). Each rides its own replay: the
 * app's Coach, Director and Workout, scored the same way as run.mjs. Then
 * every second each phone sends its packet through the same check a real
 * phone's gets (duo.js readPacket), with --loss of them dropped, and every
 * phone's room builds its rows and its together line.
 *
 * Per rider: in band, cues heard, nudges that worked, contradictions with
 * its own screen, and whether the partner line was clear: shown, naming
 * everyone (no "+2 more"), no partner showing signal lost, unchanged long
 * enough to read in a glance (GLANCE_S), and true to where the partners
 * really are (wrong means a lost or late packet left it saying something
 * stale).
 *
 * Exact because nothing flows back today: the coach says nothing about
 * partners and riders don't react to each other, so each replay can run
 * alone and the packets are joined after. When either changes (a partner
 * cue, riders matching pace), this needs a lockstep loop.
 */
import { replay } from './replay.mjs';
import { PERSONAS as HABITS, seeded } from './riders.mjs';
import { PERSONAS as PEOPLE } from '../ux-eval/personas.mjs';
import { makePacket, readPacket, createRoom, rows, together, MAX_RIDERS } from '../../src/duo.js';
import { POWER_ZONES, zoneIndex } from '../../src/zones.js';

/** A line shorter-lived than this can't be read at a glance, in seconds. */
export const GLANCE_S = 5;

/**
 * Who rides: a library persona or a replay habit, as replay settings.
 * @param {string} who
 * @param {number} i place in the group (seeds and ids differ per rider)
 */
export function riderSpec(who, i) {
  const p = PEOPLE[who];
  if (p) return { id: `r${i}`, name: p.label.slice(0, 12), who, habit: p.replay.habit, ftp: p.replay.ftp, maxHr: p.replay.maxHr };
  if (HABITS[who]) return { id: `r${i}`, name: who.slice(0, 12), who, habit: who, ftp: 200, maxHr: 190 };
  throw new Error(`Unknown rider "${who}". Try: ${[...Object.keys(PEOPLE), ...Object.keys(HABITS)].join(', ')}`);
}

/**
 * Ride a group and score every rider.
 * @param {{riders: string[], plan?: string, mode?: 'power'|'hr', quick?: boolean, loss?: number, seed?: number, seconds?: number}} o
 * @returns {{riders: object[], togetherPct: number}}
 */
export function groupRide({ riders, plan = 'vo2', mode = 'power', quick = false, loss = 0, seed = 7, seconds } = {}) {
  if (!riders || riders.length < 2 || riders.length > MAX_RIDERS) throw new Error(`a group ride needs 2 to ${MAX_RIDERS} riders`);
  const specs = riders.map(riderSpec);
  const runs = specs.map((s, i) => replay({ persona: s.habit, plan, mode, quick, ftp: s.ftp, maxHr: s.maxHr, seed: seed + i * 101, seconds }));
  const n = Math.min(...runs.map((r) => r.ridden.length));
  const drop = seeded(seed * 31 + 1);
  const rooms = specs.map((s) => createRoom(s.id));
  const zoneAt = (k, t) => { const w = runs[k].ridden[t]?.watts; return w ? zoneIndex(Math.round((w / specs[k].ftp) * 100) / 100, 1, POWER_ZONES) : -1; }; // as the packet rounds it
  const truth = (j, t) => { // the together line if every packet arrived on time
    const me = zoneAt(j, t);
    const order = [...rooms[j].riders.keys(), ...specs.map((s) => s.id)]; // the room's order, so naming a different rider first isn't "wrong"
    const list = specs.map((s, k) => ({ id: s.id, you: k === j, stale: false, zone: zoneAt(k, t), name: k === j ? 'You' : s.name }))
      .sort((x, y) => order.indexOf(x.id) - order.indexOf(y.id));
    return together(me < 0 ? [] : list).text;
  };
  const tally = specs.map(() => ({ moving: 0, shown: 0, hidden: 0, stale: 0, wrong: 0, clear: 0, flips: 0, together: 0, last: null, since: 0 }));
  let allTogether = 0;
  let anyMoving = 0;
  for (let t = 0; t < n; t++) {
    const now = (t + 1) * 1000;
    const pkts = specs.map((s, k) => JSON.stringify(makePacket(s.id, s.name, runs[k].ridden[t], { power: s.ftp, hr: s.maxHr }, now)));
    const zs = specs.map((_, k) => zoneAt(k, t));
    if (zs.some((z) => z >= 0)) anyMoving++;
    if (zs.every((z) => z >= 0 && z === zs[0])) allTogether++;
    specs.forEach((s, j) => {
      pkts.forEach((raw, k) => { if (k === j || drop() >= loss) rooms[j].hear(readPacket(raw), now); });
      const list = rows(rooms[j], now);
      const line = together(list).text;
      const c = tally[j];
      if (line !== c.last) { if (c.last !== null) c.flips++; c.last = line; c.since = 0; } else c.since++;
      if (zs[j] < 0) return; // stopped: the panel isn't what this rider is reading
      c.moving++;
      const hidden = /\+\d+ more/.test(line);
      const stale = list.some((r) => !r.you && r.stale);
      const wrong = line !== truth(j, t);
      if (line) c.shown++;
      if (hidden) c.hidden++;
      if (stale) c.stale++;
      if (wrong) c.wrong++;
      if (line.startsWith('Together')) c.together++;
      if (line && !hidden && !stale && !wrong && c.since >= GLANCE_S - 1) c.clear++;
    });
  }
  const pct = (x, of) => (of ? Math.round((x / of) * 100) : null);
  return {
    togetherPct: pct(allTogether, anyMoving),
    riders: specs.map((s, j) => {
      const sc = runs[j].score;
      const c = tally[j];
      return {
        name: s.name, who: s.who, habit: s.habit, ftp: s.ftp, maxHr: s.maxHr,
        inBandPct: sc.inBandPct, inBandSettledPct: sc.inBandSettledPct, cuesHeard: sc.spoken, nudges: sc.nudges,
        nudgesWorkedPct: sc.nudgesWorkedPct, contradictions: sc.contradictions,
        partner: {
          clearPct: pct(c.clear, c.moving), shownPct: pct(c.shown, c.moving), togetherPct: pct(c.together, c.moving),
          hiddenPct: pct(c.hidden, c.moving), stalePct: pct(c.stale, c.moving), wrongPct: pct(c.wrong, c.moving),
          flipsPerMin: +(c.flips / (n / 60)).toFixed(2),
        },
      };
    }),
  };
}

const HEAD = ['rider', 'habit', 'FTP', 'inBand', 'settled', 'cues', 'worked%', 'contra', 'clear%', 'shown%', 'hidden%', 'stale%', 'wrong%', 'flips/m'];

/** One rider as a table row. */
function line(r) {
  const p = r.partner;
  return [r.name, r.habit, r.ftp, `${r.inBandPct}%`, `${r.inBandSettledPct ?? '-'}%`, r.cuesHeard, r.nudgesWorkedPct ?? '-', r.contradictions, p.clearPct, p.shownPct, p.hiddenPct, p.stalePct, p.wrongPct, p.flipsPerMin]
    .map(String).map((c, i) => (i < 2 ? c.padEnd(11) : c.padStart(7))).join(' ');
}

function main(argv) {
  const opt = (k) => (argv.includes(`--${k}`) ? argv[argv.indexOf(`--${k}`) + 1] : undefined);
  const o = {
    riders: (opt('riders') ?? 'beginner,pro,tech-averse').split(','), plan: opt('plan') ?? 'vo2', mode: opt('mode') ?? 'power',
    quick: argv.includes('--quick'), loss: Number(opt('loss') ?? 0), seed: Number(opt('seed') ?? 7), seconds: opt('seconds') ? Number(opt('seconds')) : undefined,
  };
  const r = groupRide(o);
  if (argv.includes('--json')) return console.log(JSON.stringify(r, null, 2));
  console.log(`group of ${o.riders.length}, plan ${o.plan}, ${o.mode}${o.quick ? ', quick' : ''}${o.loss ? `, ${Math.round(o.loss * 100)}% packets lost` : ''}; all in one zone ${r.togetherPct}% of the ride`);
  console.log(HEAD.map((c, i) => (i < 2 ? c.padEnd(11) : c.padStart(7))).join(' '));
  for (const x of r.riders) console.log(line(x));
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
