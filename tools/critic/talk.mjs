/**
 * Every line the ride coach says, as one page for the reader who judges the talk (ride-looks.mjs): first the walk's own ride,
 * with what the rider said and tapped, then a few whole rides from the replay harness (tools/replay) with riders who
 * don't do as asked. Those know nothing of the questions or of Claude: the walk has these. Beside each line stands what the rider was doing in that second.
 */
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** The rides beside the walk's: between them each coaching by watts and by beats, a rest ridden hot, a fade, stops, and no workout at all. */
const RIDES = [
  { persona: 'fader', plan: 'vo2', mode: 'hr', quit: 1500, who: 'coached by heart rate; starts each interval right and fades' },
  { persona: 'eager', plan: 'threshold', mode: 'power', quit: 1900, who: 'coached by power; goes out too hard and rides the rests too hard' },
  { persona: 'stopper', plan: 'tempo', mode: 'power', quit: 1300, who: 'coached by power; stands still for half a minute every five' },
  { persona: 'steady', plan: 'steady', mode: 'hr', quit: 1200, who: 'no workout, coached by heart rate; does what is asked' },
];

const clock = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const ago = (s) => (s === null ? 'first line' : `quiet ${s < 90 ? `${Math.round(s)} s` : `${Math.round(s / 60)} min`}`);

/** The walk's ride, sounds only. @param {object[]} rows walk.jsonl */
export function fromWalk(rows) {
  let last = null;
  return rows.filter((r) => ['IT SAYS', 'I SAY', 'I TAP', 'I HOLD', 'MEANWHILE'].includes(r.who)).map((r) => {
    if (r.who !== 'IT SAYS') return `${clock(r.s)}  ${r.who === 'MEANWHILE' ? `(${r.what})` : `THE RIDER ${r.who === 'I SAY' ? 'SAYS' : r.who === 'I TAP' ? 'TAPS' : 'HOLDS'}: ${r.what}`}`;
    const line = `${clock(r.s)}  [${[r.now, ago(last === null ? null : r.s - last)].filter(Boolean).join('; ')}]  ${r.what}`;
    last = r.s + r.what.split(/\s+/).length * 0.37;
    return line;
  });
}

/** @param {object[]} rows the walk @param {string} root the checkout whose coach talks @param {string} code four letters only a reader who came to the end can name */
export async function talkText(rows, root, code) {
  const { replay } = await import(pathToFileURL(join(root, 'tools/replay/replay.mjs')).href);
  const out = ['RIDE 1. Coached by power, a workout of 5 times 3 minutes hard. The rider does what is asked, except where it says otherwise.', ...fromWalk(rows)];
  RIDES.forEach((r, i) => {
    const { lines, ridden } = replay({ ...r, seconds: r.quit });
    out.push('', `RIDE ${i + 2}. The rider is ${r.who}. (Only what the coach says by itself; this one asks nothing.)`);
    let last = null;
    for (const l of lines.filter((x) => x.spoken && !x.chime)) {
      const s = l.t / 1000;
      const at = ridden[Math.min(ridden.length - 1, Math.round(s))] ?? {};
      out.push(`${clock(s)}  [riding ${Math.round(at.watts ?? 0)} W, heart ${Math.round(at.hr ?? 0)}; ${ago(last === null ? null : s - last)}]  ${l.text}`);
      last = s + l.text.split(/\s+/).length * 0.37;
    }
  });
  return `${out.join('\n')}\n\n(The end. The code is ${code}.)\n`;
}
