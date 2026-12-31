/**
 * A real ride shows only the views its sensors can fill (ADR 0064), in the made-up world of the pilot rehearsal. A phone that
 * opens on Heart rate starts with no strap, connects one, takes an update, takes another while on a screen that is gone, and loses the strap; then a practice ride shows every view.
 */
import { check, clean, note, stage } from './swap.mjs';

const VIEW = `(document.body.dataset.lens || document.body.dataset.view)`;
/** The swipe line as the arrows walk it, back where it began at the end. */
const LINE = `(async () => {
  const step = (d) => document.querySelector('[data-view-step="' + d + '"]');
  const at = () => ${VIEW};
  const from = at();
  while (!step(-1).disabled) step(-1).click();
  const line = [at()];
  while (!step(1).disabled) { step(1).click(); line.push(at()); }
  while (at() !== from) step(-1).click();
  return line.join();
})()`;

export const sensorViewsScenario = (serve) => ({
  name: 'views wait for their sensor',
  long: true,
  async run(p, base, d) {
    const s = await stage(p, serve);
    const line = () => p.evaluate(LINE);
    const at = (what) => { p.doing = what; };
    const says = async (want, when) => { const got = await line(); check(got === want, `${when}: the line is ${got}, not ${want}`); return got; };
    try {
      await p.go(`${s.url}ride.html`);
      await p.waitFor('window.started', 'the page');
      await p.evaluate(`localStorage.setItem('ride-coach:view', 'heart'); localStorage.setItem('ride-coach:view-first', 'overview'); window.started = false`);
      await p.go(`${s.url}ride.html?go`);
      await p.waitFor('window.started', 'the ride page');
      await s.run(1500);
      await p.evaluate(`document.getElementById('setup-bike')?.click(); document.getElementById('start').click()`);
      await s.run(3000);
      check((await p.evaluate(VIEW)) === 'overview', `no strap, and the ride opened on ${await p.evaluate(VIEW)}`);
      check((await p.evaluate(`localStorage.getItem('ride-coach:view')`)) === 'heart', 'the view he rides on was forgotten');
      const bare = await says('overview,data', 'no sensors');
      await p.evaluate(`{ localStorage.setItem('ride-coach:view', 'heart'); while (!document.querySelector('[data-view-step="1"]').disabled) document.querySelector('[data-view-step="1"]').click(); }`);
      // a strap mid-ride brings its view, and the screen stays where it was
      await p.evaluate(`rehearsal.ble.hr = 120; document.getElementById('connect-hr').click()`);
      await s.run(4000);
      check((await p.evaluate(VIEW)) === 'data', `connecting a strap moved the screen to ${await p.evaluate(VIEW)}`);
      await says('overview,heart,data', 'a strap');
      // back on Heart rate, an update: its page has heard no sensor yet, and the view is still there
      await p.evaluate(`{ const back = document.querySelector('[data-view-step="-1"]'); while (${VIEW} !== 'heart') back.click(); }`);
      at('the update');
      await s.run(30000);
      await s.release('bbbbbbb');
      await p.tap('#pause');
      await s.offer('a pause');
      await p.evaluate(`window.old = true; ${note}.click()`);
      await s.back('bbbbbbb');
      await s.run(2000);
      check((await p.evaluate(VIEW)) === 'heart', `after the update the ride is on ${await p.evaluate(VIEW)}`);
      await says('overview,heart,data', 'after an update, the strap still to tap');
      // and one on a screen that the newer version no longer has (Bars, the Lab stop) goes on, on Overview
      at('an update from a screen that is gone');
      await p.tap('#pause');
      await s.run(3000);
      await s.release('ccccccc');
      await p.tap('#pause');
      await s.offer('a second pause');
      await p.evaluate(`localStorage.setItem('ride-coach:view', 'lab'); window.old = true; ${note}.click()`);
      await s.back('ccccccc');
      await s.run(2000);
      check((await p.evaluate(VIEW)) === 'overview', `left on the Lab stop, the ride is on ${await p.evaluate(VIEW)}`);
      await says('overview,heart,data', 'after the second update');
      at('the strap lost');
      // connected again and lost: it keeps its place, and the view says so
      await p.tap('#platform-note [data-note="hr"]');
      await s.run(3000);
      await p.tap('#pause');
      await s.run(3000);
      await p.evaluate(`rehearsal.ble.on = false; rehearsal.devices[0x180d].drop()`);
      await s.run(9000);
      await says('overview,heart,data', 'the strap lost');
      check((await p.evaluate(VIEW)) === 'overview', 'losing the strap changed the screen');
      await s.stop();
      at('the practice ride');
      // a practice ride is for looking: every view, with made-up numbers
      await p.evaluate(`window.started = false; localStorage.removeItem('ride-coach:current-log')`);
      await p.go(`${s.url}ride.html?again`);
      await p.waitFor('window.started', 'the page for a practice ride');
      await s.run(1500);
      await p.evaluate(`document.getElementById('demo-workout').click()`);
      await s.run(3000);
      const all = (await line()).split(',').sort().join();
      check(all === 'data,heart,overview,pwr', `a practice ride shows ${all}`);
      await clean(p);
      return { bare };
    } finally {
      s.close();
    }
  },
});
