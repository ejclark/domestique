/**
 * The workout open on the phone, big on the laptop (ADR 0128): two browsers with the real pages and the real server. The laptop takes it up by itself, stands where the
 * phone stands within a second, writes nothing, can be put away and brought back, and goes back to the plan when the phone is through. Made-up lifter.
 */
import { writeFileSync } from 'node:fs';
import { serveHome } from '../home/stand-in.mts';
import { before } from './home.mts';
import { findChrome, launch, Cdp } from './run.mts';
import { MAC_LAPTOP, PIXEL_6 } from './devices.mts';

const check = (ok, say) => { if (!ok) throw new Error(say); };
const shot = async (p, name) => { if (process.env.SHOTS) writeFileSync(`${process.env.SHOTS}/${name}.png`, Buffer.from((await p.shot({ format: 'png' })).data, 'base64')); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const READY = `document.documentElement.dataset.ready === 'strength'`;
const SCREEN = `document.getElementById('live').hidden ? 'none' : document.getElementById('live').dataset.screen`;
/** What the line about the phone lies over, at whatever size the window has. */
const LIES = `(() => { const f = document.getElementById('follow').getBoundingClientRect(); const it = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT); const bad = []; for (let n; (n = it.nextNode());) { const e = n.parentElement; if (!n.data.trim() || document.getElementById('follow').contains(e) || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue; const r = document.createRange(); r.selectNodeContents(n); const q = r.getBoundingClientRect(); if (q.width && Math.min(q.right, f.right) - Math.max(q.left, f.left) > 2 && Math.min(q.bottom, f.bottom) - Math.max(q.top, f.top) > 2) bad.push(n.data.trim()); } for (const e of document.querySelectorAll('#track .st-mark, #pick button, #pick a, .st-day-fig img')) { const q = e.getBoundingClientRect(); if (q.width && e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && Math.min(q.right, f.right) - Math.max(q.left, f.left) > 2 && Math.min(q.bottom, f.bottom) - Math.max(q.top, f.top) > 2) bad.push(e.id || e.className || e.textContent); } return f.left < 0 || f.right > innerWidth || f.bottom > innerHeight ? 'it leaves the window' : bad.join(' | '); })()`;
/** The big clock of a rest, in seconds, and the lift that is named. */
const STANDS = `JSON.stringify({ screen: ${SCREEN}, name: document.getElementById('exercise').textContent, clock: document.getElementById('clock').textContent })`;
/** From here on a page notes when it asked the home online and was answered, and its longest stall: 50 ms should be 50 ms. */
const WATCH = `performance.clearResourceTimings(); window.stall = 0; { let was = Date.now(); setInterval(() => { window.stall = Math.max(window.stall, Date.now() - was - 50); was = Date.now(); }, 50); }`;
const asks = (from: number) => `performance.getEntriesByType('resource').filter((e) => /\\/live\\//.test(e.name)).map((e) => [e.startTime, e.responseEnd].map((t) => Math.round(performance.timeOrigin + t - ${from})).join(' to ')).join(', ') + ' (longest stall ' + window.stall + ')'`;
const secs = (t) => t.trim().replace(/^\D+/, '').split(':').reduce((n, x) => n * 60 + Number(x), 0);

export const secondScreenScenario = {
  name: 'the workout open on the phone, on the laptop',
  long: true,
  here: true,
  async run(p, base) {
    const { origin } = new URL(base);
    const h = await serveHome(origin);
    const browser = await launch(findChrome());
    try {
      const cdp = await Cdp.open(browser.ws);
      const mob = await cdp.page(PIXEL_6), laptop = await cdp.page(MAC_LAPTOP); // each a browser of its own
      for (const x of [mob, laptop]) await x.send('Page.addScriptToEvaluateOnNewDocument', { source: before({ home: h.url, google: 'trial-client' }, h.card('rider@example.com')) });
      const lifting = async (x, q = '') => { await x.go(`${base}strength.html${q}`); await x.waitFor(READY, 'the lifting page'); };
      for (const x of [mob, laptop]) {
        await lifting(x);
        if (x === mob) await x.evaluate(`import('./src/strength/store.js').then(async ({ StrengthStore }) => { const { phone } = await import('./src/saved.js'); const s = new StrengthStore(phone); const t = Date.now() - 2 * 86400000;
          s.setPrefs({ days: 4, ease: false }, t); s.setLifts({ 'db-bench': { weight: 45, reps: 9, guess: false, own: true } }); })`);
        await x.go(`${base}devices.html`);
        await x.waitFor(`document.getElementById('google')`, 'Google’s button');
        await x.tap('#google');
        await x.waitFor(`/^(Copied|Signed|Up to)/.test(document.querySelector('.dv-now')?.textContent ?? '')`, 'the sign-in');
        await lifting(x, x === mob ? '?look=u4a' : '?in'); // the bench day, whatever day this runs on
      }
      check(await laptop.evaluate(`document.getElementById('follow').hidden && document.getElementById('live').hidden`), 'the laptop follows before anything is open');

      /** His MacBook's window, a small laptop's, a TV's. */
      const clear = async (what) => {
        for (const [width, height] of [[1512, 860], [1270, 730], [1920, 1080]]) {
          await laptop.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
          await wait(400);
          const lies = await laptop.evaluate(LIES);
          await shot(laptop, `second-${what.replace(/ /g, '-')}-${width}`);
          check(!lies, `${what} at ${width}: the line about the phone lies over ${lies}`);
        }
        await laptop.send('Emulation.setDeviceMetricsOverride', MAC_LAPTOP.metrics);
      };

      p.doing = 'the phone starts';
      if (await mob.evaluate(`document.getElementById('buddy-row').dataset.tone !== 'off'`)) await mob.tap('#buddy-row'); // by taps
      await mob.tap('#start');
      await mob.waitFor(`!document.getElementById('usual').hidden || !document.getElementById('ask-box').hidden`, 'the first question');
      if (await mob.evaluate(`!document.getElementById('usual').hidden`)) await mob.tap('#usual-light');
      await mob.waitFor(`!document.getElementById('ask-box').hidden`, 'whether anything hurts');
      await wait(900); // a tap this soon after a screen changed is taken for a slip
      await mob.tap('#ask-box button');
      await laptop.waitFor(`!document.getElementById('live').hidden && !document.getElementById('follow').hidden`, 'the phone’s workout on the laptop, with nothing pressed there', 15000);
      await shot(laptop, 'second-ready');
      await mob.waitFor(`document.getElementById('live').dataset.screen === 'set' || /ready/.test(document.getElementById('done').textContent)`, 'the first lift');
      if (await mob.evaluate(`document.getElementById('live').dataset.screen !== 'set'`)) await mob.evaluate(`document.getElementById('done').click()`);

      p.doing = 'a set, on both';
      await mob.waitFor(`${SCREEN} === 'set'`, 'the first set on the phone');
      await laptop.waitFor(`${SCREEN} === 'set'`, 'the same set on the laptop', 5000);
      await wait(2500);
      const [a, b] = await Promise.all([mob, laptop].map((x) => x.evaluate(`document.getElementById('exercise').textContent`)));
      check(a.endsWith(b) || a.toLowerCase().includes(b.toLowerCase()), `the phone lifts ${a}, the laptop shows ${b}`);
      check(await laptop.evaluate(`[...document.querySelectorAll('#live :is(button, select)')].every((e) => getComputedStyle(e).visibility === 'hidden' || !e.getClientRects().length)`), 'something on the laptop can be pressed');
      check(await laptop.evaluate(`document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight + 1`), 'the laptop’s page scrolls');
      await clear('a set');

      p.doing = 'a rest, on both';
      const apartBy = JSON.parse(await laptop.evaluate(`JSON.stringify(performance.getEntriesByType('resource').filter((e) => /\\/live\\/[1-9]/.test(e.name)).map((e) => Math.round(e.startTime)).map((t, i, all) => t - all[i - 1]).slice(1))`));
      console.log(`second screen: with a workout on, the laptop asked every ${apartBy.join(', ')} ms`);
      for (const x of [mob, laptop]) await x.evaluate(WATCH);
      await mob.tap('#done');
      await mob.waitFor(`${SCREEN} === 'rest'`, 'the phone’s rest');
      const from = Date.now();
      await laptop.waitFor(`${SCREEN} === 'rest'`, 'the laptop’s rest', 5000);
      const late = Date.now() - from;
      const [told, heard] = await Promise.all([mob, laptop].map((x) => x.evaluate(asks(from))));
      const where = `${late} ms after the phone; in ms from its rest, the phone told ${told}, the laptop asked ${heard}`;
      console.log(`second screen: ${where}`);
      check(late < 2500, `the laptop came ${where}`);
      await wait(3000);
      const apart = [];
      for (let i = 0; i < 6; i++) {
        const [m, l] = (await Promise.all([mob, laptop].map((x) => x.evaluate(STANDS)))).map((x) => JSON.parse(x));
        apart.push(Math.abs(secs(m.clock) - secs(l.clock)));
        await wait(700);
      }
      check(apart.every((x) => x <= 1), `the two clocks are apart by ${apart.join(', ')} s`);
      check(await laptop.evaluate(`[...document.querySelectorAll('#live :is(button, select)')].every((e) => getComputedStyle(e).visibility === 'hidden' || !e.getClientRects().length)`), 'something in the laptop’s rest can be pressed');
      await clear('a rest');
      await shot(mob, 'second-rest-phone');

      p.doing = 'put away, and back';
      await laptop.tap('#follow-go');
      await laptop.waitFor(`document.getElementById('live').hidden && !document.getElementById('pick').hidden`, 'the plan on the laptop');
      check(/Your phone has a workout open/.test(await laptop.evaluate(`document.getElementById('follow').innerText`)), 'nothing says that the workout is still on');
      await wait(2500);
      check(await laptop.evaluate(`document.getElementById('live').hidden`), 'it came back by itself');
      await clear('put away');
      await laptop.tap('#follow-go');
      await laptop.waitFor(`${SCREEN} === 'rest'`, 'the workout again');

      p.doing = 'the page opened anew in the middle';
      await lifting(laptop, '?late');
      await laptop.waitFor(`!document.getElementById('live').hidden && !document.getElementById('follow').hidden`, 'the workout on a page opened late', 10000);
      check(await laptop.evaluate(`import('./src/saved.js').then(async ({ records, phone }) => (await records('lift').ids()).length === 0 && !Object.keys(localStorage).some((k) => /open/.test(k) && localStorage[k] && localStorage[k] !== 'null'))`), 'the laptop kept something of it');

      p.doing = 'the phone is through';
      await mob.evaluate(`document.getElementById('finish').click(); document.getElementById('finish').click()`);
      await mob.waitFor(`!document.getElementById('summary').hidden`, 'the phone’s finish');
      await laptop.waitFor(`document.getElementById('live').hidden && !document.getElementById('pick').hidden && document.getElementById('follow').hidden`, 'the plan back on the laptop', 15000);
      check(h.db.prepare('SELECT count(*) AS n FROM live').get().n === 0, 'the open workout is still online');
      await shot(laptop, 'second-over');
      check(![...mob.errors, ...laptop.errors].length, `an error: ${[...mob.errors, ...laptop.errors][0]}`);
      cdp.ws.close();
      return { late, apart: Math.max(...apart) };
    } finally {
      await browser.stop();
      h.close();
    }
  },
};
