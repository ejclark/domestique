/**
 * Heart rate near max: when it overrules the band, whatever is coached.
 *
 * One judgment, read by every surface that coaches (coach.ts nudges and
 * status line, spotlight.ts watch line and voice, zone-bars.ts and trace.ts
 * rows), so the screen and the voice never disagree (LESSONS: two readers of
 * one judgment drift apart). Held-out ho-11 and expert F-21: heart rate 186
 * of max 190 on a steady power ride read "All clear", the voice said "in
 * your band", and the heart-rate row said "follow power" over a power row
 * asking for 2 W more.
 *
 * Pure: no DOM.
 */
import { targetOf, bandOf } from './plan.ts';
import { POWER_ZONES, POWER_RPE } from './zones.ts';
import type { Step } from './plan.ts';

/** What kind of effort this is, for a heart rate near max (effortKind, below). */
export type Effort = 'steady'|'hard'|'easing';

/**
 * Heart rate a steady effort shouldn't reach. Garmin's zone 5 starts at 90%
 * of max and is "unsustainable for long period of time" (sources.ts
 * hr-zones); with a threshold heart rate set, it must also be past Friel's
 * zone 5a (100-102% of threshold, sources.ts friel-hr-zones), above the
 * effort you can hold for an hour (threshold-hour), so a steady ride at
 * threshold, a beat or two over it, isn't flagged.
 * @returns bpm, or null with no max set
 */
export function nearMaxBpm(anchors: {hr?: number, lthr?: number}|null, stepTop = null): number|null {
  const max = anchors?.hr;
  if (!(max > 0)) return null;
  // A steady work block's own heart-rate band can top out on the 90% line (the 3 x 8 threshold plan with
  // no threshold HR set: 82-90% of max). The plan asked for that band, so its top stands in for the missing
  // threshold and the same Friel 5a margin applies past it (E-1, docs/evals.md: the voice said "near your max, ease"
  // over a screen saying "in your band").
  return Math.max(0.9 * max, anchors.lthr > 0 ? 1.02 * anchors.lthr : 0, stepTop > 0 ? 1.02 * stepTop : 0);
}

/**
 * How far heart rate must fall below nearMaxBpm before near max lets go,
 * once it is on (hysteresis, P-192). Without it, near max released the
 * second heart rate dipped one beat under the line: the coach then asked to
 * push back up to the band, heart rate climbed straight back, and threshold
 * work alternated "ease to 150 W" and "push" about every minute.
 * Why 4 bpm: Friel's zone 5a, the band between threshold and near max, is
 * 100-102% of threshold heart rate (sources.ts friel-hr-zones), about
 * 3.5 bpm at 175, so 4 bpm under the line puts heart rate back under
 * threshold, the effort the rider can hold for an hour, before the band
 * comes back; with no threshold set it is about 2% of a 190 max, more than
 * a strap's beat-to-beat wobble. A heart that hovers just under the line
 * (lagging 90-120 s behind the eased power, TrainerRoad) keeps the ease line.
 */
export const NEAR_MAX_RELEASE_BPM = 4;

/**
 * What kind of effort a workout step is, for a heart rate near max:
 * - 'steady': no plan, a warm-up, or a work block under Coggan's level 5
 *   (106% of FTP: tempo, sweet spot, threshold). Near max here means ease off.
 * - 'hard': a work block at level 5 or over (VO2 and up), meant to reach
 *   zone 5 for a short spell (sources.ts power-levels: level 5 intervals of
 *   3 to 8 min). Power keeps coaching; near max is expected, not all clear.
 * - 'easing': a rest or cool-down after an effort, heart rate still coming
 *   down (it lags 90-120 s, workout.ts LAG_WINDOW).
 * */
export function effortKind(step: Partial<Step>|null|undefined): Effort {
  if (!step) return 'steady';
  if (step.kind === 'rest' || step.kind === 'cooldown') return 'easing';
  if (step.kind === 'work') return targetOf(step, 'power')[0] < 1.06 ? 'steady' : 'hard';
  return 'steady';
}

/** Seconds of power that make "now" for a free-ride surge (freeEffort): long enough to be meant, not a pedal stab. */
export const SURGE_SEC = 20;
/** The rider's steady power: the middle pedaling reading from 6 min to 1 min ago (freeEffort). */
export const STEADY_FROM_SEC = 360;
export const STEADY_TO_SEC = 60;
/** How long heart rate is still coming down after a surge ends: 90-120 s to answer an effort (TrainerRoad). */
export const SURGE_EASE_SEC = 120;

/**
 * What kind of effort a free ride (no plan step) is right now, for a heart
 * rate near max (P-209). A ride with no plan reads as steady, so the free
 * Simulate ride's 60 s surge to 145% of FTP said "ease to about 150 watts"
 * at heart rate 187 for most of a minute each loop; to a cyclist a short,
 * meant surge with a rising heart rate is normal, as in a VO2 interval.
 * 'hard' when the last SURGE_SEC average is at Coggan's level 5 or over
 * (106% of FTP, as effortKind judges a work block) AND at least 15% of FTP
 * over the rider's steady power, one whole Coggan level (they are about 15%
 * wide: 76-90, 91-105, 106-120) above how they had been riding. Steady power
 * is the middle (median) pedaling reading from 6 min to 1 min ago, so an
 * earlier surge or a stop at a light doesn't move it. Once hard, it holds
 * down to 100% of FTP, so wobble at the line doesn't flip the screen.
 * A ride that sits near max at its steady power still gets "ease off": past
 * about 6 min, a held effort becomes the steady power (no jump left), close
 * to the longest Coggan level-5 effort (3-8 min, sources.ts power-levels).
 * 'easing' for SURGE_EASE_SEC after a surge ends: heart rate still coming down.
 * @param log pedaling readings (ms, W), oldest first; stops left out
 * @param s
 *   was: the judgment a second ago; surgeAt: the last second judged hard (ms)
 * */
export function freeEffort(log: {t: number, w: number}[], { now, ftp = null, was = 'steady', surgeAt = null }: {now: number, ftp?: number|null, was?: 'steady'|'hard'|'easing', surgeAt?: number|null}): 'steady'|'hard'|'easing' {
  if (ftp > 0 && log?.length) {
    const recent = [];
    const before = [];
    for (const { t, w } of log) {
      if (t > now - SURGE_SEC * 1000) recent.push(w);
      else if (t > now - STEADY_FROM_SEC * 1000 && t <= now - STEADY_TO_SEC * 1000) before.push(w);
    }
    // three quarters of the window read, and a minute of riding to call steady
    if (recent.length >= SURGE_SEC * 0.75 && before.length >= 60) {
      const avg = recent.reduce((a, b) => a + b, 0) / recent.length;
      const sorted = before.sort((a, b) => a - b);
      const steady = sorted[Math.floor(sorted.length / 2)];
      if (avg >= (was === 'hard' ? 1 : 1.06) * ftp && avg - steady >= 0.15 * ftp) return 'hard';
    }
  }
  return surgeAt !== null && now - surgeAt <= SURGE_EASE_SEC * 1000 ? 'easing' : 'steady';
}

/**
 * Where to ease to with heart rate near max on a steady effort: a number to
 * ride to, never the interval's band (F-35: "ease off" with no number, over
 * an effort control still showing 190-210 W). With power reading, Coggan's
 * level 2, endurance (sources.ts power-levels: 56-75% of FTP, zones.ts
 * POWER_ZONES), said as its top rounded down to 5 W ("about 150 W" on a
 * 200 W FTP), easy enough for heart rate to come down while still riding.
 * With no power (a lost meter, a strap-only ride), level 2's perceived
 * exertion, "easy spin, 2-3 of 10" (zones.ts POWER_RPE), so a by-feel effort
 * never stands beside the ease-off line (F-36).
 * Already at or under that number, the words turn to holding it while heart
 * rate catches up (it lags the effort 90-120 s, TrainerRoad), so a rider who
 * did ease isn't told to again, and every surface says the same.
 * @param s watts: the live power, null when it isn't reading
 * @returns
 *   screen: the watch line's action; short: the workout panel's one-line do line; pill: the coached row's
 *   push cue; effort: the effort control's target; say: the spoken action, lower case
 */
export function easeTarget({ ftp = null, watts = null }: {ftp?: number|null, watts?: number|null} = {}): {by: 'power'|'feel', band: number[]|null, watts: number|null, eased: boolean, screen: string, short: string, pill: string, effort: string, say: string} {
  if (ftp > 0 && Number.isFinite(watts)) {
    const [, z2] = POWER_ZONES;
    const hi = Math.floor((z2.hi * ftp) / 5) * 5;
    const lo = Math.round(z2.lo * ftp);
    const base = { by: 'power' as const, band: [lo, hi], watts: hi };
    if (watts <= hi) return { ...base, eased: true, screen: `stay under ${hi} W, let it drop`, short: `Stay under ${hi} W`, pill: '\u2713 easy, let HR drop', effort: `stay under ${hi} W`, say: `stay under ${hi} watts and let it come down` };
    return { ...base, eased: false, screen: `ease to about ${hi} W`, short: `Ease to about ${hi} W`, pill: `\u25BC ease to ${hi} W`, effort: `ease to ${hi} W`, say: `ease to about ${hi} watts` };
  }
  const feel = POWER_RPE[1];
  return { by: 'feel', band: null, watts: null, eased: false, screen: `ease to an easy spin, ${feel} of 10`, short: `Easy spin: ${feel} of 10`, pill: `\u25BC easy spin, ${feel} of 10`, effort: `easy spin, ${feel} of 10`, say: `ease to an easy spin, ${feel.replace('\u2013', ' to ')} out of 10` };
}

/**
 * Is heart rate near max right now, and what does that mean for this step?
 * kind 'ease' (steady effort: ease off, never push), 'spike' (a hard
 * interval: expected, power still leads), 'easing' (a rest: let it come
 * down). Null under the limit, with no reading, or with no max set.
 * An 'ease' carries `to`, where to ease to (easeTarget), from FTP
 * (anchors.power) and the live power.
 * A steady work step (`step`) lifts the line past its own heart-rate band (nearMaxBpm).
 * Pass `was`, the judgment a second ago (coach.hot), so a heart rate that
 * was near max stays so until it is NEAR_MAX_RELEASE_BPM under the line;
 * every surface passes the coach's, so they all let go on the same second.
 * `free`: a ride with no plan step, so a 'spike' is the rider's own surge (freeEffort), said as a hard
 * effort, not an interval.
 * `asked`: the top of the heart-rate band the rider set for a ride with no plan step. They asked to be there, so with
 * no threshold set it stands in for one, as a step's own band does: the coach said "ease to 150" at 167 while its band
 * read 165 to 176, every 30 s for as long as the rider held it (rehearsal, Dec 22).
 * */
export function hotHeart({ hr, anchors, effort = 'steady', watts = null, step = null, was = null, free = false, asked = null }: {hr: number|null|undefined, anchors: Loose|null, effort?: 'steady'|'hard'|'easing', watts?: number|null, step?: Partial<Step>|null, was?: Loose|null, free?: boolean, asked?: number|null}): {kind: 'ease'|'spike'|'easing', hr: number, max: number, over: boolean, to?: ReturnType<typeof easeTarget>, free?: boolean}|null {
  // only with no threshold HR set: a set threshold is the sourced line, and the plan stays on hold past it (F-46)
  const open = effort === 'steady' && anchors?.hr > 0 && !(anchors.lthr > 0);
  const top = !open ? null : step?.kind === 'work' ? bandOf(step, 'hr', anchors.hr)[1] : step ? null : Math.min(asked ?? 0, anchors.hr / 1.02); // never past max itself
  const entry = nearMaxBpm(anchors, top);
  // once on, it holds until heart rate is clearly down (NEAR_MAX_RELEASE_BPM), not one beat under the line
  const limit = entry && was ? entry - NEAR_MAX_RELEASE_BPM : entry;
  if (!limit || !(hr > 0) || hr < limit) return null;
  const kind = ({ steady: 'ease', hard: 'spike', easing: 'easing' } as const)[effort] ?? 'ease';
  const max = Math.round(anchors.hr);
  const bpm = Math.round(hr);
  const out: ReturnType<typeof hotHeart> = { kind, hr: bpm, max, over: bpm > max };
  if (kind === 'ease') out.to = easeTarget({ ftp: anchors.power, watts });
  if (kind === 'spike' && free) out.free = true;
  return out;
}

/**
 * The watch line for a heart rate near max: the action first, in plain
 * words. Only 'ease' is an act-now line (amber, the brand's act-now
 * colour), and it names where to ease to, on screen and in the voice alike
 * (F-35); the others say why it's fine and what to expect, so a hard
 * interval never reads "All clear".
 * @returns
 *   urgent: an act-now line the rider hasn't acted on yet (power still over the easy number, or no power
 *   to tell); again: the words for a repeat while the line stands
 */
export function hotLine(h: NonNullable<ReturnType<typeof hotHeart>>): {text: string, tone: 'warn'|'calm', act?: boolean, urgent?: boolean, say: string, again?: string} {
  const near = `${h.over ? 'over' : 'near'} your max ${h.max}`;
  const nearSaid = `${h.over ? 'over' : 'near'} your max of ${h.max}`;
  if (h.kind === 'spike') {
    // a free ride's surge has no power to keep to: it's the rider's own hard effort (freeEffort, P-209)
    if (h.free) return { text: `Heart rate ${h.hr}, ${near}: normal in a hard effort`, tone: 'calm', say: `Heart rate ${h.hr}, ${nearSaid}. That's normal in a hard effort.` };
    return {
      text: `Heart rate ${h.hr}, ${near}: normal in a hard interval`,
      tone: 'calm',
      say: `Heart rate ${h.hr}, ${nearSaid}. That's normal in a hard interval; keep to the power.`,
    };
  }
  if (h.kind === 'easing') {
    return {
      text: `Heart rate ${h.hr}, ${near}: spin easy and let it come down`,
      tone: 'calm',
      say: `Heart rate ${h.hr}, ${nearSaid}. Spin easy and let it come down.`,
    };
  }
  const to = h.to ?? easeTarget();
  const act = `${to.say[0].toUpperCase()}${to.say.slice(1)}.`;
  // again: the shorter line for a repeat while it stands (spotlight.ts spotlightSpeech), the words the
  // status line uses (coach.ts statusLine); urgent: not yet eased, so the voice comes back sooner (F-49)
  return {
    text: `Heart rate ${h.hr}, ${near}: ${to.screen}`,
    tone: 'warn',
    act: true,
    urgent: !to.eased,
    say: `Heart rate ${h.hr}, ${nearSaid}. ${act}`,
    again: `Heart rate ${h.hr}, still ${h.over ? 'over' : 'near'} your max. ${act}`,
  };
}
