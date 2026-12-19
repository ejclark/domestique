/**
 * Pulse: how the team ships, told as a ride (pulse.html). Reads
 * metrics/ci.jsonl and shows push-to-live as cadence, shipped changes per
 * hour as power, red-main minutes as time in zone 5, and a power curve of
 * best throughput over 1, 6 and 24 hours. Every analogy opens to its real
 * number. The math is pure and exported (test/ship/pulse.test.js); the DOM
 * part runs only in a browser.
 */

export const TARGET_S = 40; // push-to-live target, seconds (docs/ship-safety.md)
export const WINDOWS_H = [1, 6, 24];

/** Parse JSONL text into rows, skipping blank or broken lines. */
export function parseRows(text) {
  return text
    .split('\n')
    .filter((l) => l.trim())
    .flatMap((l) => {
      try {
        return [JSON.parse(l)];
      } catch {
        return [];
      }
    });
}

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null;
};

/**
 * Best changes per hour over any window of `hours`: the throughput version of
 * a mean-max power. @param {number[]} times ms of each change going live
 */
export function bestRate(times, hours) {
  const t = [...times].sort((a, b) => a - b);
  const w = hours * 3600e3;
  let best = 0;
  for (let i = 0, j = 0; i < t.length; i++) {
    while (t[j] < t[i] - w) j++;
    best = Math.max(best, i - j + 1);
  }
  return Math.round((best / hours) * 10) / 10;
}

/**
 * The ride numbers from ci.jsonl rows, over the 24 hours before the newest row.
 * @param {object[]} rows
 */
export function pulse(rows) {
  const at = (r) => Date.parse(r.pushed_at);
  const asOf = Math.max(0, ...rows.map(at));
  const day = rows.filter((r) => at(r) > asOf - 864e5);
  const pushes = day.filter((r) => r.kind === 'push');
  const timed = pushes.filter((r) => !r.batched && Number.isFinite(r.push_to_live_s));
  const lives = rows.filter((r) => r.kind === 'push' && r.live_at && !r.reverted).map((r) => Date.parse(r.live_at));
  const medianS = median(timed.map((r) => r.push_to_live_s));
  const lastHour = lives.filter((t) => t > asOf - 3600e3).length;
  const smoked = day.filter((r) => r.smoke === 'pass' || r.smoke === 'fail');
  return {
    asOf: asOf ? new Date(asOf).toISOString() : null,
    cadence: { rpm: medianS ? Math.round(3600 / medianS) : null, medianS, p90S: timed.length ? [...timed.map((r) => r.push_to_live_s)].sort((a, b) => a - b)[Math.floor(timed.length * 0.9)] : null, n: timed.length, onTarget: medianS !== null && medianS <= TARGET_S },
    power: { perHour: lastHour, pushes24h: pushes.length },
    curve: WINDOWS_H.map((h) => ({ hours: h, perHour: bestRate(lives, h) })),
    z5: { minutes: Math.round(day.reduce((s, r) => s + (r.red_minutes || 0), 0) * 10) / 10, reds: day.filter((r) => r.red_minutes > 0).length },
    drops: { smokeFails: smoked.filter((r) => r.smoke === 'fail').length, smoked: smoked.length, reverts: day.filter((r) => r.reverted).length },
  };
}

/** The power-curve chart as SVG text. */
export function curveSvg(curve, w = 320, h = 140) {
  const pad = { l: 34, r: 10, t: 12, b: 24 };
  const max = Math.max(1, ...curve.map((c) => c.perHour)) * 1.15;
  const x = (i) => pad.l + (i / (curve.length - 1)) * (w - pad.l - pad.r);
  const y = (v) => h - pad.b - (v / max) * (h - pad.t - pad.b);
  const pts = curve.map((c, i) => `${x(i).toFixed(1)},${y(c.perHour).toFixed(1)}`).join(' ');
  const dots = curve.map((c, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(c.perHour).toFixed(1)}" r="4"/><text x="${x(i).toFixed(1)}" y="${(y(c.perHour) - 8).toFixed(1)}" text-anchor="middle">${c.perHour}</text>`).join('');
  const ticks = curve.map((c, i) => `<text class="tick" x="${x(i).toFixed(1)}" y="${h - 6}" text-anchor="middle">${c.hours} h</text>`).join('');
  return `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Best changes per hour over ${curve.map((c) => `${c.hours} h: ${c.perHour}`).join(', ')}"><line class="axis" x1="${pad.l}" y1="${h - pad.b}" x2="${w - pad.r}" y2="${h - pad.b}"/><polyline points="${pts}"/>${dots}${ticks}<text class="tick" x="4" y="${pad.t + 4}">/h</text></svg>`;
}

/** Fill pulse.html from metrics/ci.jsonl. */
async function main() {
  const $ = (id) => document.getElementById(id);
  let rows = [];
  try {
    rows = parseRows(await (await fetch('metrics/ci.jsonl', { cache: 'no-store' })).text());
  } catch {
    $('asof').textContent = 'No metrics yet.';
    return;
  }
  const p = pulse(rows);
  const ago = Math.round((Date.now() - Date.parse(p.asOf)) / 60000);
  $('asof').textContent = `Data to ${new Date(p.asOf).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' })} (${ago < 120 ? `${ago} min` : `${Math.round(ago / 60)} h`} ago), last 24 h of ${rows.length} runs.`;
  const set = (id, big, state, real) => {
    $(`${id}-big`).textContent = big;
    $(id).dataset.state = state;
    $(`${id}-real`).textContent = real;
  };
  const c = p.cadence;
  set('cadence', c.rpm ? `${c.rpm} rpm` : '–', c.onTarget ? 'on' : 'act', c.medianS ? `Median push-to-live ${c.medianS} s (p90 ${c.p90S} s) over ${c.n} pushes. Target ≤ ${TARGET_S} s. rpm = 3600 ÷ median seconds, so the ${TARGET_S} s target is ${Math.round(3600 / TARGET_S)} rpm.` : 'No timed pushes yet.');
  set('power', `${p.power.perHour}/h`, p.power.perHour ? 'on' : 'plan', `${p.power.perHour} changes went live in the last hour; ${p.power.pushes24h} pushes in 24 h. A push that waited for a later run counts when that run shipped it.`);
  set('z5', `${p.z5.minutes} min`, p.z5.minutes ? 'act' : 'on', `Main was red for ${p.z5.minutes} min in 24 h, from ${p.z5.reds} break${p.z5.reds === 1 ? '' : 's'}. Measured from the run that turned main red to the run that turned it green.`);
  set('drops', `${p.drops.reverts}`, p.drops.smokeFails ? 'act' : 'on', `${p.drops.smokeFails} of ${p.drops.smoked} live smoke checks failed; ${p.drops.reverts} auto-revert${p.drops.reverts === 1 ? '' : 's'} put the last green build back.`);
  $('curve').innerHTML = curveSvg(p.curve);
  $('curve-real').textContent = p.curve.map((x) => `Best ${x.hours} h: ${x.perHour} changes/h`).join(' · ');
}

if (typeof document !== 'undefined') main();
