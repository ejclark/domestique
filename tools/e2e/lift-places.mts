/**
 * Every lifting screen at its own address, in a real Chrome: its own Back and Forward, a real refresh, a link, a second tab (ADR 0107).
 * The rules are tested on a stand-in page (test/strength/places.test.ts); this is the browser's word for them.
 *   node tools/look/ask.mts run tools/e2e/lift-places.mts --out "{out}" [--size laptop,phone]     the same walk, with a picture at each stop
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const must = (ok, why) => { if (!ok) throw new Error(why); };
/** Made up: a lifter with one workout behind them, taps only. */
const SEED = JSON.stringify({ startAt: 1, buddy: false, gearSeen: true, usual: { at: 0, weights: {} }, sessions: [{ name: 'Day A', at: 5, minutes: 30 }] });
const SCREENS = ['pick', 'live', 'summary', 'week-panel', 'settings-panel', 'usual', 'body', 'tech', 'gear', 'progress-sheet'];
const AT = `({ hash: location.hash, seen: ${JSON.stringify(SCREENS)}.filter((id) => document.getElementById(id).getClientRects().length).join(), card: document.getElementById('open-lift').getClientRects().length ? document.getElementById('open-title').textContent + '|' + document.getElementById('open-sub').textContent : '', screen: document.getElementById('live').dataset.screen, clock: document.getElementById('clock').textContent, log: JSON.parse(localStorage.getItem('domestique:strength:open') ?? 'null')?.session.log.length ?? 0, saved: JSON.parse(localStorage.getItem('domestique:strength:v2')).sessions.length })`;
const READY = `document.documentElement.dataset.ready === 'strength'`;

/** @param {(name: string) => Promise<void>} [snap] a picture here */
export const liftPlacesScenario = {
  name: 'every lifting screen at its own address: Back, refresh, links, a second tab',
  async run(p, base, device, snap: (...a: any[]) => any = async () => {}) {
    // Chrome asks before a page with a lift on is loaded again; here the answer is yes
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `addEventListener('beforeunload', (e) => e.stopImmediatePropagation(), true); if (location.protocol.startsWith('http') && !localStorage.getItem('domestique:strength:v2')) localStorage.setItem('domestique:strength:v2', ${JSON.stringify(SEED)});` });
    const at = () => p.evaluate(AT);
    const is = async (hash, seen, why) => {
      p.doing = why;
      for (let i = 0; i < 40; i += 1) { const now = await at(); if (now.hash === hash && now.seen === seen) return now; await new Promise((ok) => { setTimeout(ok, 50); }); }
      throw new Error(`${why}: wanted ${hash || 'no hash'} and ${seen}, got ${JSON.stringify(await at())}`);
    };
    const press = (id) => p.tap(`#${id}`); // a person's own tap: Chrome keeps the step back it leaves
    const back = () => p.evaluate('history.back()');
    const forward = () => p.evaluate('history.forward()');
    const refresh = async () => { p.doing = `a refresh at ${p.doing}`; await p.evaluate(`document.documentElement.dataset.ready = ''`); await p.send('Page.reload'); await p.waitFor(READY, 'the page after a refresh'); };
    // by way of another page of ours, as a person comes back: from about:blank this Chrome never came back once a clip had been fetched (Dec 29), and no way a person has of leaving did that
    const load = async (hash = '') => { p.doing = `leaving for ${hash}, from ${p.doing}`; await p.go(`${base}apps.html`); p.doing = `loading ${hash}`; await p.go(`${base}strength.html${hash}`); await p.waitFor(READY, 'the lifting page'); };
    const wait = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
    await load('?look=easy');

    for (const [door, hash, screen, close] of [['week-row', '#week', 'week-panel', 'week-close'], ['settings-row', '#settings', 'settings-panel', 'settings-close'], ['body-row', '#body', 'body', 'body-close'], ['gear-later', '#gear', 'gear', 'gear-close'], ['progress-row', '#progress', 'progress-sheet', 'progress-close']]) {
      await press(door); await is(hash, screen, `opening ${hash}`);
      await back(); await is('', 'pick', `Back from ${hash}`);
      await forward(); await is(hash, screen, `Forward to ${hash}`);
      await refresh(); await is(hash, screen, `a refresh at ${hash}`);
      await press(close); await is('', 'pick', `closing ${hash}`);
    }

    // a workout: started, one set, left for the first screen, and back in; the easy day, whose first set is a set (a day of the plan begins with a warm-up, and a warm-up alone is no workout)
    await load('?look=easy');
    await p.tap('#start');
    await is('#workout', 'live', 'Start');
    for (let i = 0; i < 12 && (await at()).screen === 'ready'; i += 1) { await p.evaluate(`[...document.querySelectorAll('#ask-box button')].find((b) => b.textContent === 'No')?.click()`); await wait(700); await p.evaluate(`{ const d = document.getElementById('done'); if (document.getElementById('live').dataset.screen === 'ready' && !d.hidden) d.click(); }`); await wait(300); }
    must((await at()).screen === 'set', `the first set never came: ${JSON.stringify(await at())}`);
    await wait(800); await snap('set');
    await press('done'); await wait(1500);
    const rest = await at();
    must(rest.screen === 'rest' && rest.log === 1, `after one set: ${JSON.stringify(rest)}`);
    await snap('rest');
    await back();
    const left = await is('', 'pick', 'Back out of a rest');
    must(/still on\|/.test(left.card) && left.log === 1, `the card on the first screen: ${JSON.stringify(left)}`);
    await wait(400);
    must(await p.evaluate(`['open-go', 'open-done'].every((id) => { const b = document.getElementById(id).getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight; })`), 'the way back in is below the first screen');
    await snap('first-screen-still-on');
    await forward(); await is('#workout', 'live', 'Forward into the workout');
    await wait(700); await p.evaluate(`dispatchEvent(new Event('pointermove'))`); await wait(100);
    await p.tap('#finish'); await p.tap('#sure-out'); await is('', 'pick', 'Step out');
    await p.tap('#open-go'); await is('#workout', 'live', 'the way back in');
    const before = (await at()).clock;
    await refresh();
    const after = await is('#workout', 'live', 'a refresh in a rest');
    const sec = (t) => Number(t.split(':')[0]) * 60 + Number(t.split(':')[1]);
    must(after.screen === 'rest' && after.log === 1, `a refresh in a rest: ${JSON.stringify(after)}`);
    await wait(300);
    must(Math.abs(sec(before) - sec((await at()).clock)) <= 6, `the rest went from ${before} to ${(await at()).clock}`);
    await wait(700); await press('skip'); await wait(700);
    if ((await at()).screen === 'set') { await refresh(); const set = await is('#workout', 'live', 'a refresh in a set'); must(set.screen === 'set' && set.log === 1,
        `a refresh in a set: ${JSON.stringify(set)}`); }

    // the same lift in a second page, with this tab's own marks, as a copied tab has them: it waits there, and once carried on there it is let go here
    await p.evaluate(`document.body.append(Object.assign(document.createElement('iframe'), { id: 'two', src: 'strength.html#workout' }))`);
    const two = "document.getElementById('two').contentDocument";
    await p.waitFor(`${two}?.documentElement?.dataset.ready === 'strength'`, 'the second page');
    await wait(600);
    must(await p.evaluate(`${two}.getElementById('live').hidden && !${two}.getElementById('open-lift').hidden`), 'a second page started the lift by itself');
    await p.evaluate(`${two}.getElementById('open-go').click()`);
    await is('', 'pick', 'the first page, once the second has the lift');
    await p.evaluate(`document.getElementById('two').remove()`);
    await refresh(); await p.tap('#open-go'); await is('#workout', 'live', 'back in the first page');

    await p.evaluate(`document.getElementById('finish').click(); document.getElementById('sure-go').click()`);
    const done = await is('#done', 'summary', 'the end');
    await refresh();
    const again = await is('#done', 'summary', 'a refresh on the summary');
    must(done.saved === 2 && again.saved === 2, `one lift before and one now, saved: ${done.saved}, after the refresh ${again.saved}`);
    await wait(3800); await snap('summary-after-refresh');
    await back(); await is('', 'pick', 'Back from the summary');

    for (const hash of ['#nonsense', '#workout', '#done', '#how-nothing']) { await load(hash); if (hash !== '#done') await is('', 'pick', `the address ${hash}`); }
    await load('#how-goblet-squat'); await is('#how-goblet-squat', 'tech', 'a link to a lift');
    await p.waitFor(`document.querySelector('#tech lift-loop')?.dataset.state === 'plays'`, 'the clip'); await refresh(); await is('#how-goblet-squat', 'tech', 'a refresh while the clip goes round');
    await load('#demo'); await is('#demo', 'live', 'a link to the made-up workout');
    p.doing = 'Back out of the made-up workout'; await back(); await p.evaluate(`localStorage.clear(); sessionStorage.clear()`).catch(() => {});
    return { screens: SCREENS.length };
  },
};

/** By itself, with pictures. Not awaited at the top: run.mts reads this file too. */
async function pictures() {
  const { Cdp, findChrome, launch, serve } = await import('./run.mts');
  const { deviceOf } = await import('../look/shots.mts');
  const opt = (f, d) => (process.argv.includes(f) ? process.argv[process.argv.indexOf(f) + 1] : d);
  const out = resolve(opt('--out', 'out'));
  mkdirSync(out, { recursive: true });
  const site = await serve();
  const browser = await launch(findChrome());
  const cdp = await Cdp.open(browser.ws);
  for (const size of opt('--size', 'laptop,phone').split(',')) {
    const p = await cdp.page(deviceOf(size));
    const snap = async (name) => writeFileSync(join(out, `${size}-${name}.png`), Buffer.from((await p.shot({ format: 'png' })).data, 'base64'));
    try { console.log(size, JSON.stringify(await liftPlacesScenario.run(p, site.url, null, snap)), p.errors.join(' ')); } catch (e) { process.exitCode = 1; console.error(size, e.message, p.errors.join(' ')); await snap('stopped-here'); }
    await p.close();
  }
  await browser.stop();
  site.close();
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) pictures();
