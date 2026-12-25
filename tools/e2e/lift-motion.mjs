/**
 * Every moving figure in a workout, watched picture by picture in real time on a computer made slow on purpose (ADR 0077). Eric
 * saw it "pause and then accelerate and catch up" (Dec 25), so this measures the only thing that matters: how far the figure
 * moves on between two pictures it really drew. It never goes back, never goes further than an ordinary slow picture's worth,
 * and what it missed is never made up.
 */

/** An ordinary slow picture's worth, ms. */
const MOST = 130;
const SLOWER = 4; // times
const STALL = 700; // ms the page is kept busy, now and then
const screen = (is) => `document.getElementById('live').dataset.screen === '${is}'`;

/** Page code: watch for this long. The page's own work, plus a stall every two seconds. @returns the pictures drawn: [ms, figure, its seconds] */
const WATCH = (ms) => `new Promise((ok) => {
  const seen = []; const host = document.getElementById('demo-fig'); const t0 = performance.now(); let next = 2000;
  const look = () => {
    const now = performance.now() - t0; const s = host.filmed;
    if (s && seen.at(-1)?.[3] !== s) seen.push([now, s.id, s.t, s]);
    if (now > next) { next += 2000; const until = performance.now() + ${STALL}; while (performance.now() < until); }
    if (now < ${ms}) requestAnimationFrame(look); else ok(seen.map((x) => x.slice(0, 3)));
  };
  requestAnimationFrame(look);
})`;

/** What is wrong with a run of pictures, in words, and the largest step in it. */
export function jumps(seen) {
  const bad = [];
  let most = 0;
  for (let k = 1; k < seen.length; k += 1) {
    const [[, was, a], [at, id, b]] = [seen[k - 1], seen[k]];
    if (id !== was) continue;
    const by = Math.round((b - a) * 1000);
    most = Math.max(most, by);
    if (by < 0) bad.push(`${id} goes back ${-by} ms at ${(at / 1000).toFixed(1)} s`);
    if (by > MOST + 1) bad.push(`${id} jumps ${by} ms at ${(at / 1000).toFixed(1)} s`);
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
    if (await p.evaluate(`document.getElementById('buddy-row').getAttribute('aria-pressed') === 'true' || /on/.test(document.getElementById('buddy-title').textContent)`)) await p.tap('#buddy-row'); // by taps: there is no microphone
    await p.tap('#start');
    for (let k = 0; k < 40 && !(await p.evaluate(screen('set'))); k += 1) {
      await wait(500);
      await p.evaluate(`(() => { const u = document.getElementById('usual'), a = document.getElementById('ask-box'); if (!u.hidden) document.getElementById('usual-light').click(); else if (!a.hidden) a.querySelector('button')?.click(); })()`);
    }
    await p.waitFor(screen('set'), 'the first set');
    await p.send('Emulation.setCPUThrottlingRate', { rate: SLOWER });
    const out = {};
    const watch = async (what, ms) => {
      const v = jumps(await p.evaluate(WATCH(ms)));
      if (v.pictures < (ms / 1000) * 5) v.bad.push(`only ${v.pictures} pictures in ${ms / 1000} s`);
      if (v.bad.length) throw new Error(`${what}: ${v.bad.slice(0, 6).join('; ')}`);
      out[what] = `${v.pictures} pictures, at most ${v.most} ms apart`;
    };
    await watch('a set, from picking up to counting', 14000);
    await p.evaluate(`document.getElementById('done').click()`);
    await p.waitFor(screen('rest'), 'the rest');
    await watch('a rest between two sets', 5000);
    for (let k = 0; k < 2; k += 1) {
      await wait(900); await p.evaluate(`document.getElementById('skip').click()`); await p.waitFor(screen('set'), 'the next set');
      await wait(900); await p.evaluate(`document.getElementById('done').click()`); await p.waitFor(screen('rest'), 'the next rest');
    }
    await watch('the next lift, from standing to clean reps', 30000);
    return out;
  },
};
