/**
 * The camera that shows what one side view can't: the lift moves in its main view, stops at the moment that matters,
 * the camera goes round him and closes in on the spot, waits while one line is read, comes back, and the reps go on.
 * One unbroken path, the floor always level, and he only moves while the camera is home, so up never turns into another way.
 * A lift gives data only (spots.ts). Nothing here draws.
 *
 * A place to look from, "seat" below: { at: the point looked at [x, y, z], round: degrees round him (0 his left side, 90 his
 * front or the foot end, 180 his right), up: degrees above level, tall: how many metres fill the height of the picture, slide: metres the
 * camera stands to its own right, which leaves that much more room for words on the right }.
 */
import { clamp, mix, rad, deg, sub, len } from './maths.ts';

export const FOV = 28;
/** Seconds: getting there, reading one line, or each of two, coming back; and how long he takes to come to a stop and to start again. */
export const PACE = { go: 1.7, hold: 2.6, each: 1.7, back: 1.6, ease: 0.35 };
/** A move that starts and ends with no push at all. */
const glide = (u) => { const x = clamp(u); return x * x * x * (x * (x * 6 - 15) + 10); };

/** The camera for a seat: { from, to, fov }. */
export function camera({ at: middle, round, up, tall, slide = 0, fov = FOV }) {
  const d = tall / 2 / Math.tan(rad(fov / 2)), [r, u] = [rad(round), rad(up)], at = [middle[0] + Math.cos(r) * slide, middle[1], middle[2] + Math.sin(r) * slide];
  return { from: [at[0] - Math.sin(r) * Math.cos(u) * d, at[1] + Math.sin(u) * d, at[2] + Math.cos(r) * Math.cos(u) * d], to: [...at], fov };
}
/** The seat a camera is already in, looking at the point of its own line that is nearest his middle. */
export function seatOf({ from, to, fov = FOV }) {
  const v = sub(from, to), d = len(v); return { at: [...to], round: deg(Math.atan2(-v[0], v[2])), up: deg(Math.asin(v[1] / d)), tall: 2 * d * Math.tan(rad(fov / 2)), fov };
}
/** u of the way from one seat to another: it goes round first and closes in a little later, and sizes change by the same share each moment. */
export function between(a, b, u) {
  const go = glide(u / 0.9), near = glide((u - 0.1) / 0.9), way = ((b.round - a.round + 540) % 360) - 180;
  return { at: a.at.map((v, i) => mix(v, b.at[i], go * 0.5 + near * 0.5)), round: a.round + way * go, up: mix(a.up, b.up, go), slide: mix(a.slide ?? 0, b.slide ?? 0, near), tall: Math.exp(mix(Math.log(a.tall), Math.log(b.tall), near)), fov: mix(a.fov ?? FOV, b.fov ?? FOV, near) };
}

/**
 * The lesson as a clock.
 *   rep     seconds of one rep
 *   spots   [{ when: seconds into the rep, say: [{ line, secs }] }], in the order they come up; one or two. One thing a line.
 *   before  whole reps first; after: whole reps at the end
 *   holds   (whole reps in all) => [{ from, to }]: when a line or angle to hold is up in the main view, in seconds of the lift
 * at(sec) answers { rep: seconds into the lift since the start (whole reps go on counting), go: 0..1 how far the camera
 * is from home, spot: which, said: which of its lines or null, line, show: 0..1 how much of the line and its mark is there,
 * hold: which of the holds is up or null; its show is the same number, stay: 0..1 how much of the mark alone is there (it stays while the
 * next line is about the same thing), drift: 0..1 how far he has drifted from right to too far, light: 0..1 how much of the
 * light in his working muscles to show }. Green says one thing at a time: the light is out before a line, angle or range
 * comes up, stays out while it is there, and comes back once it has gone.
 */
/** Seconds the light in his muscles takes to go out, and to come back. */
export const LIGHT = { out: 0.4, back: 0.5 };
/** How much light there is at a moment, with marks up over these stretches [[from, to]]. */
const lit = (now, marks) => marks.reduce((least, [a, b]) => Math.min(least, now < b ? clamp((a - now) / LIGHT.out) : clamp((now - b) / LIGHT.back)), 1);

export function swingClock({ rep, spots, before = 1, after = 1, pace = PACE, holds = () => [] }: { rep: any; spots: any; before?: number; after?: number; pace?: any; holds?: (...a: any[]) => any }) {
  const beats = []; let clock = 0, lift = 0;
  const run = (to) => { if (to - lift > 1e-6) { beats.push({ kind: 'move', from: clock, to: clock + (to - lift), lift, until: to }); clock += to - lift; lift = to; } };
  spots.forEach((s, i) => {
    let to = before * rep + s.when; while (to < lift - 1e-6) to += rep; run(to);
    const says = s.say.map((x) => ({ ...x, secs: x.secs ?? (s.say.length > 1 ? pace.each : pace.hold) })), hold = says.reduce((a, x) => a + x.secs, 0); beats.push({ kind: 'look', from: clock, to: clock + pace.go + hold + pace.back, lift, spot: i, hold, says }); clock += pace.go + hold + pace.back;
  });
  run((Math.ceil(lift / rep - 1e-6) + after) * rep);
  const length = clock, lines = holds(Math.round(lift / rep));
  const at = (sec) => {
    const t = clamp(sec, 0, length), b = beats.find((x) => t < x.to) ?? beats[beats.length - 1];
    if (b.kind === 'move') { // he eases out of a stop and into the next one, and the clock makes up for it in between
      const T = b.to - b.from, u = t - b.from, i = beats.indexOf(b), e0 = beats[i - 1] ? Math.min(pace.ease, T / 3) : 0, e1 = beats[i + 1] ? Math.min(pace.ease, T / 3) : 0, top = T / (T - e0 / 2 - e1 / 2);
      const gone = u < e0 ? (u * u) / (2 * e0) : u > T - e1 ? T - e0 / 2 - e1 / 2 - (T - u) ** 2 / (2 * e1) : u - e0 / 2;
      const now = b.lift + gone * top, i0 = lines.findIndex((h) => now >= h.from && now < h.to), h = lines[i0];
      return { rep: now, go: 0, spot: null, said: null, line: null, hold: h ? i0 : null, show: h ? clamp((now - h.from) / 0.35) * clamp((h.to - now) / 0.25) : 0, drift: 0, light: lit(now, lines.map((l) => [l.from, l.to])) };
    }
    const u = t - b.from, there = pace.go + b.hold, go = u < pace.go ? u / pace.go : u > there ? 1 - (u - there) / pace.back : 1;
    let start = pace.go, said = 0; while (said < b.says.length - 1 && u >= start + b.says[said].secs) start += b.says[said++].secs;
    const lead = said ? 0 : pace.go * 0.2, show = clamp((u - start + lead) / 0.35) * (1 - clamp((u - start - b.says[said].secs + 0.25) / 0.25));
    const same = (i) => b.says[i]?.mark && b.says[i].mark === b.says[said].mark, stay = Math.max(show, u >= start && same(said - 1) && u < start + 0.6 ? 1 : 0, same(said + 1) && u > start + 0.6 ? 1 : 0);
    const was = said ? b.says[said - 1].drift ?? 0 : 0, drift = b.says[said].drift == null ? 0 : mix(was, b.says[said].drift, glide((u - start) / 0.9));
    let when = pace.go; const marks = b.says.flatMap((x, i) => { const from = when - (i ? 0 : pace.go * 0.2); when += x.secs; return x.mark ? [[from, when]] : []; });
    return { rep: b.lift, go: clamp(go), spot: b.spot, said: show > 0 ? said : null, line: show > 0 ? b.says[said].line : null, hold: null, show, stay, drift, light: lit(u, marks) };
  };
  return { length, at, beats };
}

/** Where the camera is at a moment: home, a spot, or on the way. home is a seat; a spot's seat is one too, or asks the solved body for it. */
export function swingAt(moment, home, spots, solved) {
  if (moment.spot == null || moment.go <= 0) return camera(home);
  const { seat } = spots[moment.spot]; return camera(between(home, { fov: FOV, ...(typeof seat === 'function' ? seat(solved) : seat) }, moment.go));
}
