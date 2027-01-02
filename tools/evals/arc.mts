/**
 * Arc evals: does a whole structured workout feel coached, not just correct?
 *
 * The blind-rider tasks ask about one frozen moment ("what happens next?").
 * They can't hear the arc of a 47-minute workout: whether the coach marks
 * progress, speaks in the unit it coaches, follows up on what it promised,
 * turns a miss into an instruction, and closes with something learned. These
 * cases read whole replay transcripts (tools/replay) for those openings.
 * They are capability cases (W-1..W-6, the workout arc): a rate to grow,
 * not a gate (docs/evals.md).
 *
 * Why these five (lovable vs works, Dec 20 process round): a heart-rate
 * replay of 5 x 3 min VO2 said "That one stayed under 212 watts, so it added
 * little VO2 work" five times, identically, to a rider shown only beats and
 * feel; never said which interval was the last; promised "heart rate drops
 * under 137 within 2 minutes" in every rest and never said whether it did;
 * and ended "Workout done: all 5 intervals ridden" after five "added little".
 * Synthetic riders only (ADR 0003).
 */
import { replay } from '../replay/replay.mts';

export const ARC_PLANS = ['vo2', 'threshold'];
export const ARC_MODES = ['power', 'hr'] as const;
export const ARC_PERSONAS = ['steady', 'fader', 'eager', 'ignorer'];

/** Ride the arc sweep once: structured plans x modes x personas. */
export function arcSweep({ seeds = [7] }: {seeds?: number[]} = {}) {
  const out = [];
  for (const plan of ARC_PLANS) for (const mode of ARC_MODES) for (const persona of ARC_PERSONAS) for (const seed of seeds) {
    const r = replay({ persona, plan, mode, seed });
    out.push({ label: `${plan}/${mode}/${persona}/seed ${seed}`, plan, mode, persona, seed, lines: r.lines.filter((l) => l.spoken) });
  }
  return out;
}

const mmss = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

/** How many intervals the plan has, read from its spoken "Interval n of N". */
export const repsOf = (lines) => Math.max(0, ...lines.map((l) => +(/Interval \d+ of (\d+)/.exec(l.text)?.[1] ?? 0)));

/** Rests as [start, end) windows, from each spoken rest line to the next step line. */
export function rests(lines) {
  const steps = lines.filter((l) => l.kind === 'step');
  const out = [];
  steps.forEach((l, i) => {
    if (/^(Rest\b|.*\bRest\. )/.test(l.text)) out.push({ at: l.t, end: steps.slice(i + 1).find((s) => /in 10 seconds/.test(s.text))?.t ?? Infinity, text: l.text });
  });
  return out;
}

/** A line that tells the rider an interval fell short. */
export const SHORT = /stayed under|under target|added little|missed one/i;
/** Words that turn a shortfall into something to do next. */
export const ACT = /\b(next one|aim|push|build|lift|go harder|go for|add|try)\b/i;

/** Arc cases over a sweep (lazy: ridden on first use). */
export function arcCases(sweep = arcSweep) {
  let rides = null;
  const all = () => (rides ??= sweep());
  return [
    {
      id: 'W-1', area: 'arc', kind: 'capability',
      given: 'a rider in a structured interval workout',
      when: 'the last interval comes up',
      then: [{
        it: 'the coach says it is the last one (heads-up or go line)',
        check: (s) => {
          const n = repsOf(s.lines);
          // anchor on "n of n" alone, so the check doesn't depend on the wording it grades
          const i = s.lines.findIndex((l) => new RegExp(`\\b${n} of ${n}\\b`).test(l.text));
          if (i < 0) return 'last interval never named';
          const near = s.lines.filter((l) => l.t >= s.lines[i].t && l.t <= s.lines[i].t + 15000);
          return near.some((l) => /\b(last|final)\b/i.test(l.text)) || `${mmss(s.lines[i].t)} "${s.lines[i].text}"`;
        },
      }],
      samples: all,
    },
    {
      id: 'W-2', area: 'arc', kind: 'capability',
      given: 'a rider coached by heart rate (beats and feel on the screen)',
      when: 'the coach speaks a step line or grades an interval',
      then: [{
        it: 'it never grades the effort in watts',
        check: (s) => { const l = s.lines.find((x) => x.kind === 'step' && /\bwatts\b/.test(x.text)); return !l || `${mmss(l.t)} "${l.text}"`; },
      }],
      samples: () => all().filter((s) => s.mode === 'hr'),
    },
    {
      id: 'W-3', area: 'arc', kind: 'capability',
      given: 'a rest coached by heart rate that promises "heart rate drops under N within 2 minutes"',
      when: 'the rest runs',
      then: [{
        it: 'before the rest ends the coach says how heart rate came down',
        check: (s) => {
          const rs = rests(s.lines).filter((r) => /drops under/.test(r.text));
          if (!rs.length) return 'no heart-rate rest';
          const miss = rs.filter((r) => !s.lines.some((l) => l.t > r.at && l.t < r.end && /heart rate/i.test(l.text) && /\b(down|dropped|came|fell|recover)/i.test(l.text)));
          return !miss.length || `${miss.length} of ${rs.length} rests unanswered, first at ${mmss(miss[0].at)}`;
        },
      }],
      samples: () => all().filter((s) => s.mode === 'hr'),
    },
    {
      id: 'W-4', area: 'arc', kind: 'capability',
      given: 'an interval that fell short',
      when: 'the coach says so',
      then: [
        { it: 'the same line says what to do in the next one (or that none is left)', check: (s) => { const l = s.lines.find((x) => SHORT.test(x.text) && !ACT.test(x.text) && !/cool-down|done/i.test(x.text)); return !l || `${mmss(l.t)} "${l.text}"`; } },
        { it: 'no shortfall sentence is said three times word for word', check: (s) => {
          const counts: Loose = {};
          for (const l of s.lines) for (const sent of l.text.split(/(?<=\.)\s+/)) if (SHORT.test(sent)) counts[sent] = (counts[sent] ?? 0) + 1;
          const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
          return !top || top[1] < 3 || `${top[1]}x "${top[0]}"`;
        } },
      ],
      samples: all,
    },
    {
      id: 'W-5', area: 'arc', kind: 'capability',
      given: 'a rider who finishes a structured workout',
      when: 'the workout ends',
      then: [{
        it: 'the last line tells them one thing learned from this ride, in its own numbers (beyond the interval count)',
        check: (s) => {
          const l = s.lines.find((x) => /Workout done/.test(x.text));
          if (!l) return 'no done line';
          return /\d+\s*(watts|beats|seconds|percent|%)/.test(l.text) || `"${l.text}"`;
        },
      }],
      samples: all,
    },
    {
      id: 'W-6', area: 'arc', kind: 'capability',
      given: 'a rider inside a hard interval of 2 minutes or more',
      when: 'the interval runs',
      then: [{
        it: 'the coach says something between the go and the next heads-up (halfway, time left, the last minute)',
        check: (s) => {
          const goes = s.lines.filter((l) => /^Go\./.test(l.text));
          const silent = goes.filter((g) => {
            const next = s.lines.find((l) => l.t > g.t && /in 10 seconds/.test(l.text));
            return next && next.t - g.t >= 110000 && !s.lines.some((l) => l.t > g.t + 5000 && l.t < next.t);
          });
          return !silent.length || `${silent.length} of ${goes.length} intervals silent, first at ${mmss(silent[0].t)}`;
        },
      }],
      samples: all,
    },
  ];
}
