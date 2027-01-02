#!/usr/bin/env node
/**
 * Deprivation test (Eric, Dec 21): a rider sees only live power, with FTP and
 * the power zones as their own knowledge, and names what's missing. Signals
 * are added back one at a time in the order the rider asks for them; the
 * order across riders and ride moments is the information hierarchy for a
 * screen (what earns the glance, what goes a tap away). Method:
 * docs/deprivation-test.md.
 *
 *   node tools/ux-eval/deprive.mts catalog [--workout vo2|endurance] [--anchor power|hr|cadence|time]
 *   node tools/ux-eval/deprive.mts show <moment> [id,id,...] [--workout ..] [--anchor ..]   # the screen as text
 *
 * Eric, Dec 21: start from other metrics too, and let the workout type vary
 * ("zone 2 rides care mostly about heart rate, not as much about power").
 *   node tools/ux-eval/deprive.mts tally <answers.json ...>      # ranked hierarchy (--json)
 *
 * Moment keys may be "<workout>/<anchor>/<moment>" (with "fit": 1-7 for the anchor) to compare anchors.
 * Answers file: {"riders":[...]} of, or one, {"rider":"..","moments":{"<moment>":{"free":["..."],
 *   "ladder":["id"|"wish:text", ...], "glance":<count of ladder items that make the glance screen>}}}
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/** Rider's own knowledge before the ride: given, never a signal. */
export const BASE_VO2 = 'Your FTP is 200 W. Power zones (% of FTP): Z1 under 55%, Z2 55-75%, Z3 76-90%, Z4 91-105%, Z5 106-120%, Z6 121-150%, Z7 over 150%. Workout: 5 x 3 min hard (212-240 W) with 3 min easy rests (under 110 W).';

/** VO2 interval ride moments. */
export const MOMENTS = {
  interval: { label: 'Mid-interval, a bit short', power: '204 W (3 s average)' },
  rest: { label: 'Mid-rest', power: '96 W (3 s average)' },
  last30: { label: 'Last 30 seconds of a hard interval', power: '226 W (3 s average)' },
  fading: { label: 'Late in the workout, fading', power: '207 W (3 s average)' },
};

/** Signals Domestique can show; each value per moment. */
export const SIGNALS = {
  power: { label: 'Power (3 s average)', v: { interval: '204 W', rest: '96 W', last30: '226 W', fading: '207 W' } },
  target: { label: 'Power target for this step', v: { interval: '212-240 W', rest: 'under 110 W', last30: '212-240 W', fading: '212-240 W' } },
  time_left: { label: 'Time left in this step', v: { interval: '1:30 of 3:00', rest: '1:30 of 3:00', last30: '0:30 of 3:00', fading: '1:05 of 3:00' } },
  next_step: { label: 'What comes next', v: { interval: 'Rest, 3 min under 110 W', rest: 'Interval 2 of 5, 3 min at 212-240 W', last30: 'Rest, 3 min under 110 W', fading: 'Rest, 3 min under 110 W, then the last interval' } },
  intervals_left: { label: 'Hard intervals done and left', v: { interval: 'Interval 1 of 5 (4 after this)', rest: '1 done, 4 left', last30: 'Interval 3 of 5 (2 after this)', fading: 'Interval 4 of 5 (1 after this)' } },
  workout_left: { label: 'Whole workout: time done and left', v: { interval: '11:30 done, 28:30 left', rest: '14:30 done, 25:30 left', last30: '26:00 done, 14:00 left', fading: '30:55 done, 9:05 left' } },
  zone: { label: 'Zone now and target zone', v: { interval: 'Z4 (just under Z5), target Z5', rest: 'Z1, target Z1', last30: 'Z5, target Z5', fading: 'Z4 (just under Z5), target Z5' } },
  effort_word: { label: 'How this step should feel', v: { interval: 'Very hard, 3 minutes is the limit', rest: 'Easy, recover', last30: 'Very hard, finish it', fading: 'Very hard, finish it' } },
  instruction: { label: 'What to do, in words', v: { interval: 'Up 10-15 W', rest: 'Keep it easy', last30: 'Hold it, 30 s', fading: 'Up 5-10 W, or hold 207 if you must' } },
  step_avg: { label: 'Average power this step', v: { interval: '209 W', rest: '101 W', last30: '224 W', fading: '219 W' } },
  power_trend: { label: 'Power trend in this step', v: { interval: 'steady', rest: 'steady', last30: 'steady', fading: 'falling: 232 W at the start, 207 W now' } },
  vs_last: { label: 'This interval vs the last one', v: { interval: 'first one', rest: 'Interval 1 averaged 221 W', last30: 'on pace with interval 2 (225 W)', fading: '6 W under interval 3 so far' } },
  hr: { label: 'Heart rate', v: { interval: '184 bpm', rest: '132 bpm', last30: '182 bpm', fading: '187 bpm' } },
  hr_context: { label: 'Heart rate trend and meaning', v: { interval: 'rising, normal for this effort (max 190)', rest: 'falling fast, recovering well', last30: 'rising, normal for this effort', fading: 'near max (190), higher than interval 3 at the same power' } },
  cadence: { label: 'Cadence', v: { interval: '96 rpm', rest: '88 rpm', last30: '98 rpm', fading: '84 rpm' } },
  cadence_target: { label: 'Cadence guide for this step', v: { interval: '90-100 rpm, you are in it', rest: 'any, 80-95 is comfortable', last30: '90-100 rpm, in it', fading: '90-100 rpm, you are under' } },
  ride_clock: { label: 'Ride clock', v: { interval: '11:30', rest: '14:30', last30: '26:00', fading: '30:55' } },
  speed: { label: 'Speed (estimated)', v: { interval: '21.5 mph', rest: '16.5 mph', last30: '22.3 mph', fading: '21.6 mph' } },
  wkg: { label: 'Watts per kg', v: { interval: '2.4 W/kg', rest: '1.1 W/kg', last30: '2.7 W/kg', fading: '2.4 W/kg' } },
  voice_line: { label: 'What the coach last said', v: { interval: '"A little more. Ten to fifteen watts."', rest: '"Easy now. Ninety seconds."', last30: '"Thirty seconds. Hold it."', fading: '"You\'re fading. Five watts, you\'ve got this."' } },
};


/** Base knowledge for the endurance ride. */
export const BASE_END = 'Your FTP is 200 W and your max heart rate about 190. Workout: 60 min endurance, steady zone 2 (110-150 W, heart rate guide 120-140 bpm), after a 10 min warm-up.';

/** Endurance (Z2) ride moments. */
export const MOMENTS_END = {
  early: { label: 'Minute 15 of 60, settled in' },
  late: { label: 'Minute 48 of 60, heart rate drifting up' },
  surge: { label: 'Minute 30, a song came on and you pushed' },
};

/** Endurance signals; power is one of them, not the anchor. */
export const SIGNALS_END = {
  power: { label: 'Power (3 s average)', v: { early: '134 W', late: '133 W', surge: '178 W' } },
  hr: { label: 'Heart rate', v: { early: '127 bpm', late: '143 bpm', surge: '139 bpm, rising' } },
  cadence: { label: 'Cadence', v: { early: '88 rpm', late: '83 rpm', surge: '95 rpm' } },
  time_left: { label: 'Time left in this block', v: { early: '45:00 of 60:00', late: '12:00 of 60:00', surge: '30:00 of 60:00' } },
  target: { label: 'Power target', v: { early: '110-150 W', late: '110-150 W', surge: '110-150 W' } },
  hr_target: { label: 'Heart rate guide', v: { early: '120-140 bpm', late: '120-140 bpm (you are 3 over)', surge: '120-140 bpm' } },
  instruction: { label: 'What to do, in words', v: { early: 'Hold this', late: 'Ease 10-15 W to bring heart rate back under 140', surge: 'Back off about 30 W' } },
  effort_word: { label: 'How this should feel', v: { early: 'Easy, you could chat', late: 'Easy, you could chat', surge: 'Easy, you could chat' } },
  drift: { label: 'Heart rate drift at the same power', v: { early: '+1% (normal)', late: '+9% since minute 15 (tiring or hot)', surge: '+3%' } },
  zone: { label: 'Zone now (power and heart rate)', v: { early: 'Power Z2, HR Z2', late: 'Power Z2, HR Z3', surge: 'Power Z3, HR Z2' } },
  time_in_zone: { label: 'Time in zone 2 so far', v: { early: '14:10 of 15:00', late: '44:30 of 48:00', surge: '27:40 of 30:00' } },
  avg_power: { label: 'Average power this block', v: { early: '132 W', late: '134 W', surge: '136 W' } },
  workout_left: { label: 'Whole workout: time done and left', v: { early: '25:00 done, 45:00 left', late: '58:00 done, 22:00 left', surge: '40:00 done, 40:00 left' } },
  ride_clock: { label: 'Ride clock', v: { early: '25:00', late: '58:00', surge: '40:00' } },
  speed: { label: 'Speed (estimated)', v: { early: '18.2 mph', late: '18.1 mph', surge: '20.6 mph' } },
  fuel: { label: 'Since last drink or food', v: { early: '12 min', late: '31 min', surge: '20 min' } },
  voice_line: { label: 'What the coach last said', v: { early: '"Nice and steady."', late: '"Heart rate is creeping. Ease a touch."', surge: '"That\'s a tempo push. Back to easy."' } },
};

/** Every scenario: base knowledge, moments, signals. */
export const SCENARIOS = {
  vo2: { base: BASE_VO2, moments: MOMENTS, signals: SIGNALS },
  endurance: { base: BASE_END, moments: MOMENTS_END, signals: SIGNALS_END },
};

/** The one signal a rider starts with, by anchor name. */
export const ANCHORS = { power: 'power', hr: 'hr', cadence: 'cadence', time: 'time_left' };

/** Back-compat name: the VO2 base. */
export const BASE = BASE_VO2;

/** What one rider picked at one moment: signals in order, how many of them make a glance, how well the anchor fits (1-7). */
type Picked = { ladder?: string[], glance?: number, fit?: number };
type Ranked = { id: string, score: number, asked: number, glance: number };

/** The signal menu, labels only (values would bias the pick). */
export function catalog({ workout = 'vo2', anchor = 'power' }: { workout?: string; anchor?: string } = {}) {
  const sc = SCENARIOS[workout];
  return Object.entries<{ label: string }>(sc.signals).filter(([id]) => id !== ANCHORS[anchor]).map(([id, s]) => `${id}: ${s.label}`).join('\n');
}

/** The screen at a moment with the given signals added to power. */
export function show(moment, ids = [], { workout = 'vo2', anchor = 'power' }: { workout?: string; anchor?: string } = {}) {
  const sc = SCENARIOS[workout];
  if (!sc) throw new Error(`unknown workout ${workout}; one of ${Object.keys(SCENARIOS).join(', ')}`);
  const m = sc.moments[moment];
  if (!m) throw new Error(`unknown moment ${moment}; one of ${Object.keys(sc.moments).join(', ')}`);
  const a = sc.signals[ANCHORS[anchor]];
  if (!a) throw new Error(`unknown anchor ${anchor}; one of ${Object.keys(ANCHORS).join(', ')}`);
  const SIGNALS = sc.signals;
  const lines = [`MOMENT: ${m.label}`, `${a.label.toUpperCase()}: ${a.v[moment]}`];
  for (const id of ids) {
    if (id.startsWith('wish:')) lines.push(`${id.slice(5)}: (not available yet, logged as a wish)`);
    else if (SIGNALS[id]) lines.push(`${SIGNALS[id].label}: ${SIGNALS[id].v[moment]}`);
    else lines.push(`${id}: (unknown id; pick from the catalog or write wish:<text>)`);
  }
  return lines.join('\n');
}

/** How each signal did, by its id. */
type Bag = Record<string, { id: string, score: number, asked: number, glance: number }>;
/**
 * Borda-rank ladders: an item at position i of a ladder n long scores n - i;
 * glance share is the share of ladders that put it inside their glance cut.
 * Wishes are kept apart so missing features surface.
 */
export function tally(answers) {
  const per: Record<string, Bag> = {};
  const all: Bag = {};
  const add = (bag: Bag, id, score, inGlance) => {
    const e = (bag[id] ??= { id, score: 0, asked: 0, glance: 0 });
    e.score += score; e.asked += 1; if (inGlance) e.glance += 1;
  };
  let ladders = 0;
  const anchors: Loose = {};
  const flat = answers.flatMap((a) => (Array.isArray(a.riders) ? a.riders : [a]));
  for (const a of flat) {
    for (const [moment, r] of Object.entries<Picked>(a.moments ?? {})) {
      const lad = r.ladder ?? [];
      ladders += 1;
      const pre = moment.includes('/') ? moment.split('/').slice(0, 2).join('/') : null;
      if (pre) {
        const e = (anchors[pre] ??= { n: 0, glance: 0, fit: 0, fitN: 0 });
        e.n += 1; e.glance += r.glance ?? lad.length;
        if (Number.isFinite(r.fit)) { e.fit += r.fit; e.fitN += 1; }
      }
      lad.forEach((id, i) => {
        const inG = i < (r.glance ?? 0);
        add((per[moment] ??= {}), id, lad.length - i, inG);
        add(all, id, lad.length - i, inG);
      });
    }
  }
  const rank = (bag: Record<string, Ranked>) => Object.values(bag).sort((x, y) => y.score - x.score || y.glance - x.glance);
  return {
    ladders,
    overall: rank(all),
    moments: Object.fromEntries(Object.entries(per).map(([m, bag]) => [m, rank(bag)])),
    // per "workout/anchor": add-backs needed to reach a glance (fewer = the anchor carries more) and fit 1-7
    anchors: Object.fromEntries(Object.entries(anchors).map(([k, e]) => [k, {
      ladders: e.n, toGlance: +(e.glance / e.n).toFixed(2), fit: e.fitN ? +(e.fit / e.fitN).toFixed(2) : null,
    }])),
  };
}

function main(argv) {
  const [cmd, ...rest] = argv;
  const flag = (n, d) => { const i = rest.indexOf(`--${n}`); return i >= 0 ? rest.splice(i, 2)[1] : d; };
  const opts = { workout: flag('workout', 'vo2'), anchor: flag('anchor', 'power') };
  if (cmd === 'catalog') return console.log(catalog(opts));
  if (cmd === 'show') return console.log(show(rest[0], (rest[1] ?? '').split(',').filter(Boolean), opts));
  if (cmd === 'tally') {
    const json = rest.includes('--json');
    const files = rest.filter((f) => f !== '--json');
    const t = tally(files.map((f) => JSON.parse(readFileSync(f, 'utf8'))));
    if (json) return console.log(JSON.stringify(t, null, 1));
    const fmt = (e) => `${e.id} (score ${e.score}, glance ${e.glance}/${e.asked})`;
    console.log(`${t.ladders} ladders\nOverall:\n${t.overall.map((e, i) => `${i + 1}. ${fmt(e)}`).join('\n')}`);
    for (const [m, r] of Object.entries(t.moments)) console.log(`\n${m}: ${r.slice(0, 8).map(fmt).join(' > ')}`);
    const an = Object.entries(t.anchors);
    if (an.length) console.log(`\nAnchors (add-backs to a glance, fit 1-7):\n${an.map(([k, e]) => `${k}: ${e.toGlance} to glance, fit ${e.fit ?? '-'} (${e.ladders})`).join('\n')}`);
    return;
  }
  console.log('usage: deprive.mts catalog | show <moment> [ids] | tally <files> [--json]');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main(process.argv.slice(2));
