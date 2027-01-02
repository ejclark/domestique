/**
 * Coach evals: the judgment calls the coach makes, run over many samples.
 *
 * - Voice: every replay rider (tools/replay/riders.mts) on every plan, in
 *   both coaching modes, at several noise seeds. Code graders read each
 *   spoken line against the screen it was heard with (replay.mts
 *   contradiction), plus airtime and silence measures.
 * - Readiness (src/readiness.ts): seeded 60-day wellness histories, checked
 *   with properties and metamorphic relations (make the inputs worse, the
 *   call must never get harder), not with keys written from the same rule.
 * - Difficulty (src/difficulty.ts): random answer and interval sequences
 *   against the caps the module cites (ACSM 2009, Coggan levels).
 * Synthetic data only (ADR 0003): nothing from the owner's account.
 */
import { replay } from '../replay/replay.mts';
import { PERSONAS } from '../replay/riders.mts';
import { dayCall, readinessView } from '../../src/readiness.ts';
import { Difficulty, RANGE, RIDE_RAISE_CAP } from '../../src/difficulty.ts';
import { rng } from './core.mts';

export const PLANS = ['steady', 'vo2', 'threshold'];
export const MODES = ['power', 'hr'] as const;

/**
 * Rider profiles the sweep rides: the owner's ratio (replay's default, threshold HR known), and a new rider
 * who never set a threshold HR (the coach has none). E-1 lived only in the second: a sweep with one profile
 * stopped catching it once replay's default changed (Dec 19), so profiles are an axis, not a default.
 */
export const PROFILES = { owner: {}, 'no-lthr': { lthr: null } };

/** The voice sweep, ridden once and shared by the voice cases. */
export function voiceSweep({ seeds = [7, 23] }: {seeds?: number[]} = {}) {
  const out = [];
  for (const plan of PLANS) for (const mode of MODES) for (const persona of Object.keys(PERSONAS)) for (const [profile, p] of Object.entries(PROFILES)) for (const seed of seeds) {
    const r = replay({ persona, plan, mode, seed, ...p });
    out.push({ label: `${plan}/${mode}/${persona}/${profile}/seed ${seed}`, plan, mode, persona, profile, seed, lines: r.lines, score: r.score });
  }
  return out;
}

const mmss = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

/** Voice cases over a sweep (lazy: the sweep is ridden on first use). */
export function voiceCases(sweep) {
  let rides = null;
  const all = () => (rides ??= sweep());
  return [
    {
      id: 'V-1', area: 'voice', kind: 'regression',
      given: 'any replay rider, on any plan, coached by power or by heart rate, at any noise seed',
      when: 'the coach rides the whole workout with them',
      then: [{ it: 'no spoken line contradicts the screen it was heard with', check: (s) => s.score.contradictions === 0 || `${s.score.contradictions}, first ${mmss(s.score.contradicting[0].t)} ${s.score.contradicting[0].why}` }],
      samples: all,
    },
    {
      id: 'V-2', area: 'voice', kind: 'regression',
      given: 'a rider coached by heart rate, inside the heart-rate band the plan asks for (E-1)',
      when: 'heart rate is high but still in that band',
      then: [{ it: 'the coach never says "near your max" over an in-band screen', check: (s) => { const l = s.lines.find((x) => /near your max/i.test(x.text) && x.screen?.zone === 'in'); return !l || `${mmss(l.t)} "${l.text}"`; } }],
      // by power, "in" is the power band: near max overruling it is the design (ho-11, F-21), not E-1
      samples: () => all().filter((s) => s.mode === 'hr'),
    },
    {
      id: 'V-3', area: 'voice', kind: 'capability',
      given: 'any replay ride',
      when: 'a step change, a choice or a warning comes up',
      then: [{ it: 'it is spoken (or the same kind of line within 10 s), never dropped', check: (s) => s.score.droppedUrgent === 0 || `${s.score.droppedUrgent} dropped` }],
      samples: all,
    },
    {
      id: 'V-4', area: 'voice', kind: 'capability',
      given: 'any replay ride',
      when: 'the rider is out of the band',
      then: [{ it: 'the coach speaks within 30 s in total of silence out of band', check: (s) => s.score.silentOutSec <= 30 || `${s.score.silentOutSec}s silent out of band` }],
      samples: all,
    },
    {
      id: 'V-5', area: 'voice', kind: 'capability',
      given: 'any replay ride',
      when: 'the coach talks over a whole workout',
      then: [
        { it: 'talk stays under 12% of the ride (calm, like car navigation)', check: (s) => s.score.talkPct < 12 || `${s.score.talkPct}% talk` },
        { it: 'no minute holds more than 5 lines', check: (s) => s.score.busiestMinute <= 5 || `${s.score.busiestMinute} lines in one minute` },
      ],
      samples: all,
    },
  ];
}

const DAY = 86400000;
const iso = (t) => new Date(t).toISOString().slice(0, 10);

/**
 * A seeded 60-day wellness history ending today, roughly like a recreational
 * rider's Garmin export (synthetic): HRV, resting HR, sleep, some days missing.
 */
export function history(seed, { days = 60, missing = 0.1 }: { days?: number; missing?: number } = {}) {
  const r = rng(seed);
  const now = Date.parse('2026-12-19T18:00:00Z');
  const base = 45 + r() * 40; // ms, the rider's usual
  const sleepBase = 6.5 * 3600 + r() * 2 * 3600;
  const rows = [];
  for (let i = days - 1; i >= 0; i--) {
    if (r() < missing && i) continue;
    const g = () => (r() + r() + r() - 1.5) / 1.5; // roughly -1..1, bell-shaped
    rows.push({ day: iso(now - i * DAY), hrv: Math.round(base * (1 + 0.12 * g())), rhr: Math.round(52 + 4 * g()), sleepSecs: Math.round(sleepBase + 3000 * g()), sleepScore: Math.round(78 + 10 * g()) });
  }
  return { rows, now, label: `history seed ${seed}` };
}

const RANK = { easy: 0, moderate: 1, hard: 2 };
const callOf = (rows, now) => dayCall(rows, now)?.call ?? null;

/** Readiness cases over n seeded histories. */
export function readinessCases(n = 300) {
  const hs = () => Array.from({ length: n }, (_, i) => history(1000 + i));
  const today = (h) => iso(h.now);
  const worse = (h, f) => ({ ...h, rows: h.rows.map(f) });
  const lastWeek = (d, h) => Date.parse(`${d.day}T12:00:00Z`) > h.now - 7 * DAY;
  return [
    {
      id: 'R-1', area: 'readiness', kind: 'regression',
      given: 'a 60-day sleep and HRV history',
      when: "this week's HRV is 20% lower and nothing else changes",
      then: [{ it: 'the day\'s call is never harder than before', check: (h) => { const a = callOf(h.rows, h.now); const b = callOf(worse(h, (d) => (lastWeek(d, h) ? { ...d, hrv: Math.round(d.hrv * 0.8) } : d)).rows, h.now); return a === null || b === null || RANK[b] <= RANK[a] || `${a} became ${b}`; } }],
      samples: hs,
    },
    {
      id: 'R-2', area: 'readiness', kind: 'regression',
      given: 'a 60-day sleep and HRV history',
      when: 'last night\'s sleep is 2 hours shorter',
      then: [{ it: 'the day\'s call is never harder than before', check: (h) => { const a = callOf(h.rows, h.now); const b = callOf(worse(h, (d) => (d.day === today(h) ? { ...d, sleepSecs: d.sleepSecs - 7200 } : d)).rows, h.now); return a === null || b === null || RANK[b] <= RANK[a] || `${a} became ${b}`; } }],
      samples: hs,
    },
    {
      id: 'R-3', area: 'readiness', kind: 'regression',
      given: 'a 60-day sleep and HRV history',
      when: 'the start screen and the readiness card show today\'s call',
      then: [
        { it: 'the headline and the glance line name the same call', check: (h) => { const c = dayCall(h.rows, h.now); const v = readinessView(h.rows, h.now, 0); if (!c) return v.glance === null || 'a glance with no call'; const head = { easy: /easy ride or rest/i, moderate: /moderate session/i, hard: /hard session is fine/i }[c.call]; return (head.test(v.head) && v.glance.summary.startsWith(c.words)) || `call ${c.call}, head "${v.head}"`; } },
        { it: 'no line shows NaN, undefined or null', check: (h) => { const v = readinessView(h.rows, h.now, 0); const t = [v.head, ...v.lines, v.glance?.summary ?? ''].join(' '); return !/NaN|undefined|null/.test(t) || t.match(/.{0,30}(NaN|undefined|null).{0,10}/)[0]; } },
      ],
      samples: hs,
    },
    {
      id: 'R-4', area: 'readiness', kind: 'regression',
      given: 'fewer than 14 HRV readings in 60 days',
      when: 'readiness is shown',
      then: [{ it: 'it makes no call and says why', check: (h) => { const v = readinessView(h.rows, h.now, 0); return (dayCall(h.rows, h.now) === null && /No suggestion yet/.test(v.head)) || `"${v.head}"`; } }],
      samples: () => Array.from({ length: 50 }, (_, i) => { const h = history(5000 + i, { days: 12 }); return { ...h, label: `thin history seed ${5000 + i}` }; }),
    },
  ];
}

/** Difficulty cases over random rides. */
export function difficultyCases(n = 500) {
  const KINDS = ['harder', 'easier', 'strong', 'weak', null];
  const rides = () => Array.from({ length: n }, (_, i) => {
    const r = rng(9000 + i);
    const start = RANGE[0] + r() * (RANGE[1] - RANGE[0]);
    const steps = Array.from({ length: 3 + Math.floor(r() * 12) }, () => ({ via: r() < 0.5 ? 'nudge' : 'interval', kind: KINDS[Math.floor(r() * KINDS.length)] }));
    return { start, steps, label: `ride seed ${9000 + i}` };
  });
  const play = ({ start, steps }) => {
    const d = new Difficulty(start);
    const trail = [];
    for (const s of steps) {
      const before = d.level;
      const delta = s.via === 'interval' ? d.interval(s.kind === 'harder' || s.kind === 'easier' ? null : s.kind) : d.nudge(s.kind);
      trail.push({ ...s, before, after: d.level, delta });
    }
    return { d, trail };
  };
  const EPS = 1e-9;
  return [{
    id: 'D-1', area: 'difficulty', kind: 'regression',
    given: 'a plan at any kept level, and any run of answers and interval results',
    when: 'the ride adjusts its difficulty',
    then: [
      { it: 'the level stays between 85% and 105% of the plan', check: (x) => { const { trail } = play(x); const bad = trail.find((t) => t.after < RANGE[0] - EPS || t.after > RANGE[1] + EPS); return !bad || `level ${bad.after}`; } },
      { it: 'one ride raises it by at most 2%', check: (x) => { const { d } = play(x); return d.level <= Math.max(d.start, x.start) + RIDE_RAISE_CAP + EPS || `rose ${d.level - d.start}`; } },
      { it: 'an "easier" answer always eases, unless already at the floor', check: (x) => { const { trail } = play(x); const bad = trail.find((t) => t.via === 'nudge' && t.kind === 'easier' && t.before > RANGE[0] + EPS && !(t.after < t.before)); return !bad || `easier left ${bad.before}`; } },
      { it: 'a raise is kept for next time only after two strong intervals', check: (x) => { const { d } = play(x); return d.kept() <= d.start + EPS || d.strong >= 2 || `kept ${d.kept()} with ${d.strong} strong`; } },
    ],
    samples: rides,
  }];
}
