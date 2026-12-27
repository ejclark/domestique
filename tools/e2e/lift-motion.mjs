/**
 * Every moving figure in a workout, watched picture by picture in real time on a computer made slow on purpose (ADR 0077). Eric
 * saw it "pause and then accelerate and catch up" (Dec 25), so this measures the only thing that matters: how far the figure
 * moves on between two pictures it really drew. It never goes back, never goes further than an ordinary slow picture's worth,
 * and what it missed is never made up.
 *
 * Six checks share the machine, and GitHub's differ by half in speed: slowed four times on top of that, a page there drew four
 * pictures a second, where the figure keeps the pace by rule (figure-clock.js), and this failed with nothing wrong (Dec 25).
 * So it is the page that is held slow, not the processor: the slowing is let go while pictures hardly come, and put back after.
 */
import { STALL_MS, STALLS } from '../../src/strength/figure-clock.js';

/** An ordinary slow picture's worth, ms. */
const MOST = 130;
const SLOWER = 4; // times, at most
/** Between the page's stalls, pictures a second: under the first the slowing is halved, over the second it is put back. */
const HELD = [11, 22];
/** The wait is read a moment before or after the figure's own reading of it, ms. */
const LOOSE = 40;
const STALL = 700; // ms the page is kept busy, now and then
const screen = (is) => `document.getElementById('live').dataset.screen === '${is}'`;

/** Page code: watch until STOP. The page's own work, plus a stall every two seconds. It begins before the press that brings the figure: one whose first pictures nobody saw can't be judged. */
const WATCH = `(() => {
  const seen = window.watched = []; const host = document.getElementById('demo-fig'); const t0 = performance.now(); let next = 2000;
  const look = () => {
    const now = performance.now() - t0; const s = host.filmed;
    if (s && seen.at(-1)?.[3] !== s) seen.push([now, s.id, s.t, s]);
    if (now > next) { next += 2000; const until = performance.now() + ${STALL}; while (performance.now() < until); }
    if (window.watched === seen) requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
})()`;
/** @returns the pictures drawn: [ms, figure, its seconds] */
const STOP = `(() => { const seen = window.watched.map((x) => x.slice(0, 3)); window.watched = null; return seen; })()`;

/** How much to slow the processor from here on, by the pictures drawn in the last two seconds (one stall among them). */
export function slowing(rate, drawn) {
  const each = drawn / (2 - STALL / 1000);
  return each < HELD[0] ? Math.max(1, rate / 2) : each > HELD[1] ? Math.min(SLOWER, rate * 1.5) : rate;
}

/**
 * What is wrong with a run of pictures, in words, and the largest step in it. A step longer than MOST is right only where the
 * figure's own rule says so: every picture before it took as long, STALLS of them in a row, and it moves on by no more than the wait.
 * A figure that has just come starts from nothing: what was slow before it is not its own. The figure's clock and this one read the time a few ms apart. Where pictures take about STALL_MS, one saw five slow ones in a row and the
 * other started over at the third, so a right step was called a jump (Dec 26). A picture nearly that slow goes on with the row, then, but
 * only among pictures that were slow for certain: after quick ones a long step stays a jump.
 */
export function jumps(seen) {
  const bad = [];
  let most = 0;
  let row = 0; // slow pictures one after another, each about as long as the last
  let slow = Infinity;
  const waits = [];
  for (let k = 1; k < seen.length; k += 1) {
    const [[before, was, a], [at, id, b]] = [seen[k - 1], seen[k]];
    const gap = at - before;
    if (id !== was) { row = 0; slow = Infinity; waits.length = 0; continue; }
    const near = gap > STALL_MS - LOOSE;
    row = !near ? 0 : gap > 2 * slow ? 1 : row + 1;
    if (near) slow = gap;
    const sure = waits.slice(-STALLS).some((w) => w > STALL_MS); // of the pictures before this one
    waits.push(gap);
    const by = Math.round((b - a) * 1000);
    most = Math.max(most, by);
    if (by < 0) bad.push(`${id} goes back ${-by} ms at ${(at / 1000).toFixed(1)} s`);
    if (by > MOST + 1 && !(row > STALLS && sure && by <= gap + LOOSE)) bad.push(`${id} jumps ${by} ms at ${(at / 1000).toFixed(1)} s (waits and steps up to it: ${seen.slice(Math.max(1, k - 8), k + 1).map(([t, , c], n, all) => `${Math.round(t - seen[Math.max(0, k - all.length + n)][0])}/${Math.round((c - seen[Math.max(0, k - all.length + n)][2]) * 1000)}`).join(' ')})`);
  }
  return { bad, most, pictures: seen.length };
}

export const liftMotionScenario = {
  name: 'every moving figure: never back, never a jump, on a slow computer',
  long: true,
  async run(p, base) {
    await p.send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
    await p.go(`${base}strength.html?day=easy`);
    await p.waitFor(`document.documentElement.dataset.ready === 'strength'`, 'the lifting page');
    const wait = (ms) => p.evaluate(`new Promise((ok) => setTimeout(ok, ${ms}))`);
    if (await p.evaluate(`document.getElementById('buddy-row').dataset.tone !== 'off'`)) await p.tap('#buddy-row'); // by taps: there is no microphone
    await p.tap('#start');
    for (let k = 0; k < 40 && !(await p.evaluate(screen('set'))); k += 1) {
      await wait(500);
      await p.evaluate(`(() => { const u = document.getElementById('usual'), a = document.getElementById('ask-box'); if (!u.hidden) document.getElementById('usual-light').click(); else if (!a.hidden) a.querySelector('button')?.click(); })()`);
    }
    await p.waitFor(screen('set'), 'the first set');
    let rate = SLOWER;
    await p.send('Emulation.setCPUThrottlingRate', { rate });
    const out = {};
    const hold = async (going) => {
      const drawn = [0];
      while (going.on) {
        await new Promise((ok) => setTimeout(ok, 1000));
        drawn.push(await p.evaluate('window.watched?.length ?? 0'));
        if (!going.on || drawn.length < 3) continue;
        const next = slowing(rate, drawn.at(-1) - drawn.at(-3));
        if (next !== rate) await p.send('Emulation.setCPUThrottlingRate', { rate: rate = next });
        least = Math.min(least, rate);
      }
    };
    let least = SLOWER;
    const watch = async (what, ms, press = () => {}) => {
      const going = { on: true };
      least = rate;
      await p.evaluate(WATCH);
      await press();
      const held = hold(going);
      await wait(ms).finally(() => { going.on = false; });
      const seen = await p.evaluate(STOP);
      await held;
      const v = jumps(seen);
      if (v.pictures < (ms / 1000) * 5) v.bad.push(`only ${v.pictures} pictures in ${ms / 1000} s`);
      if (v.bad.length) throw new Error(`${what}: ${v.bad.slice(0, 6).join('; ')}`);
      out[what] = `${v.pictures} pictures, at most ${v.most} ms apart, slowed ${least} to ${SLOWER} times`;
    };
    await watch('a set, from picking up to counting', 14000);
    const done = async () => { await p.evaluate(`document.getElementById('done').click()`); await p.waitFor(screen('rest'), 'the rest'); };
    const skip = async () => { await wait(900); await p.evaluate(`document.getElementById('skip').click()`); await p.waitFor(screen('set'), 'the next set'); await wait(900); };
    await watch('a rest between two sets', 5000, done);
    await skip(); await done(); await skip();
    await watch('the next lift, from standing to clean reps', 30000, done);
    return out;
  },
};
