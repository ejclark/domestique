/**
 * Lifts from the laptop, on the phone (ADR 0104), as he would walk it: Sign in at the foot of the laptop's start screen, untick a try,
 * Google in the small window, which ends on that start screen again, first with the wrong account and out of it; then the phone, signed in as ever, has the lift and not the try. The real pages, the
 * laptop's real server and the real home, with a made-up Google. SHOTS=<folder> keeps pictures.
 */
import { createServer } from 'node:http';
import { writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { serveHome } from '../home/stand-in.mts';
import { createLocal } from '../local/serve.mts';
import { before } from './home.mts';
import { findChrome, launch, Cdp } from './run.mts';
import { MAC_LAPTOP } from './devices.mts';
import { TAP_MS } from '../../src/home/page.ts';
import { K } from '../../src/saved-keys.ts';

const must = (ok, why) => { if (!ok) throw new Error(why); };
const sleep = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
const shot = async (p, name) => { if (process.env.SHOTS) writeFileSync(`${process.env.SHOTS}/${name}.png`, Buffer.from((await p.shot({ format: 'png' })).data, 'base64')); };
const READY = `document.documentElement.dataset.ready === 'strength'`;
const WAY = `(document.querySelector('[data-home] a')?.innerText ?? '').replace(/\\s+/g, ' ').trim()`;
const LISTED = `Promise.all([import('./src/saved.js'), import('./src/saved-keys.js')]).then(([{ phone }, { K }]) => (JSON.parse(phone.getItem(K.strength))?.sessions ?? []).map((s) => s.at))`;
const WEIGHT = `Promise.all([import('./src/saved.js'), import('./src/saved-keys.js')]).then(([{ phone }, { K }]) => JSON.parse(phone.getItem(K.strength)).lifts['db-bench']?.weight)`;
/** A finished lift, kept the way the lifting page keeps it. */
const lifted = (at, name, weight, setsDone, dayId = 'u4a', ex = 'db-bench') => `Promise.all([import('./src/strength/store.js'), import('./src/strength/lift-rows.js'), import('./src/saved.js')]).then(async ([{ StrengthStore }, { keepLift }, { phone, records }]) => {
  const store = new StrengthStore(phone);
  const sum = { at: ${at}, dayId: '${dayId}', name: ${JSON.stringify(name)}, coached: true, minutes: 41, setsDone: ${setsDone}, setsPlanned: 13, reps: 100, upCount: 0, lifts: [] };
  const more = { items: [{ ex: '${ex}', sets: 3, reps: [8, 10] }], weights: { '${ex}': { weight: ${weight}, guess: false } }, log: [{ ex: '${ex}', reps: 10, weight: ${weight}, at: ${at} + 60000 }], end: ${at} + 2460000, awayMs: 0 };
  store.addSession(sum, more.weights, more);
  return keepLift(store, records('lift'), { ...sum, ...more });
})`;

/** The public site, with the made-up Google in place before its scripts: a window it opens in is a page this harness doesn't own yet. */
async function publicSite(base) {
  const site = { script: '' };
  const s = createServer(async (req, res) => {
    const r = await fetch(new URL(`.${req.url}`, base));
    const type = r.headers.get('content-type') ?? '';
    const body = Buffer.from(await r.arrayBuffer());
    res.writeHead(r.status, { 'content-type': type });
    res.end(type.startsWith('text/html') ? body.toString('utf8').replace('<head>', () => `<head><script>${site.script}</script>`) : body);
  });
  await new Promise<void>((ok) => { s.listen(0, '127.0.0.1', ok); });
  return Object.assign(site, { base: `http://127.0.0.1:${(s.address() as AddressInfo).port}/`, close: () => { s.closeAllConnections(); s.close(); } });
}

/** The window the page just opened, to look at and tap in. */
async function smallWindow(cdp, context) {
  for (let i = 0; i < 50; i += 1) {
    const { targetInfos } = await cdp.send('Target.getTargets');
    const t = targetInfos.find((x) => x.type === 'page' && x.browserContextId === context && /#laptop$/.test(x.url));
    if (t) {
      const { sessionId } = await cdp.send('Target.attachToTarget', { targetId: t.targetId, flatten: true });
      const evaluate = async (expression) => (await cdp.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }, sessionId)).result.value;
      return { evaluate, shot: (o) => cdp.send('Page.captureScreenshot', o, sessionId), open: async () => (await cdp.send('Target.getTargets')).targetInfos.some((x) => x.targetId === t.targetId) };
    }
    await sleep(100);
  }
  throw new Error('no window opened');
}

export const liftsAcrossScenario = {
  name: 'lifts from the laptop, on the phone',
  here: true, // its home is a server on this machine
  async run(phone, base) {
    const site = await publicSite(base);
    const h = await serveHome(new URL(site.base).origin);
    const net = { on: true };
    const browser = await launch(findChrome());
    let local, port;
    const start = async (o = {}) => {
      for (let left = 5; ; left -= 1) {
        port = 20000 + Math.floor(Math.random() * 10000);
        local = createLocal({ port, ask: null, keeper: { save: async () => ({}) }, home: { url: h.url, door: `${site.base}devices.html#laptop`, get: (...a: Parameters<typeof fetch>) => (net.on ? fetch(...a) : Promise.reject(new TypeError('fetch failed'))) }, ...o });
        try { await local.listen(); return `http://localhost:${port}/`; } catch (e) { if (e.code !== 'EADDRINUSE' || !left) throw e; }
      }
    };
    const stop = () => { local.server.closeAllConnections(); local.server.close(); };
    try {
      const cdp = await Cdp.open(browser.ws);
      const lap = await cdp.page(MAC_LAPTOP);

      const dry = await start({ practice: true });
      await lap.go(`${dry}strength.html`);
      await lap.waitFor(READY, 'a practice run');
      must((await lap.evaluate(WAY)) === '', 'a practice run offers a way online');
      stop();

      const at = await start();
      site.script = before({ home: h.url, google: 'trial-client', laptop: at.slice(0, -1) }, h.card('rider@example.com'));
      const monday = Date.now() - 3600_000;
      const [tried, later] = [monday - 3 * 86400_000, monday + 1800_000];
      await lap.go(`${at}strength.html`);
      await lap.waitFor(READY, 'Lifting on the laptop');
      await lap.evaluate(lifted(tried, 'Easy day', 99, 2));
      await lap.evaluate(lifted(monday, 'Bench day', 30, 13));
      await lap.go(`${at}strength.html?again`);
      await lap.waitFor(READY, 'Lifting, with what was lifted'); await lap.tap('#settings-row'); await lap.waitFor(`${WAY} === 'Sign in See lifts on your phone'`, 'the way to sign in, at the foot of Plan'); await lap.evaluate(`document.querySelector('[data-home] a').scrollIntoView({ block: 'end', behavior: 'instant' })`);
      const seen = await lap.evaluate(`(() => { const r = document.querySelector('[data-home] a').getBoundingClientRect(); const over = [...document.querySelectorAll('#settings-panel :is(button, h1, li, b)')].filter((e) => { const q = e.getBoundingClientRect(); if (!e.checkVisibility()) return false; /* behind a fold */  return q.width && q.left < r.right && q.right > r.left && q.top < r.bottom && q.bottom > r.top; }); return { in: r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth && r.height >= 40, over: over.map((e) => e.textContent.slice(0, 20)) }; })()`);
      must(seen.in && !seen.over.length, `the way to sign in can't be seen, or lies over something: ${JSON.stringify(seen)}`);
      await shot(lap, '1-laptop-start');
      await lap.tap('[data-home] a');
      await lap.waitFor(`document.querySelectorAll('[data-lift]').length === 2`, 'the lifts already on the laptop');
      await lap.tap(`[data-lift="${tried}"]`);
      await lap.waitFor(`document.querySelectorAll('[data-lift]:checked').length === 1`, 'the try, left out');
      await shot(lap, '2-laptop-sign-in');
      await lap.tap('[data-do="window"]');
      const people = () => h.db.prepare('SELECT count(*) AS n FROM people').get().n;
      const online = (who = 'rider') => h.db.prepare('SELECT kind, rows.id, gone FROM rows JOIN people ON people.id = person WHERE email = ? ORDER BY rows.id').all(`${who}@example.com`).map((r) => `${r.kind} ${r.id}${r.gone ? ' gone' : ''}`);
      /** Google in the small window, which says whose account it is before anything is copied. */
      const pick = async (who, name) => {
        const small = await smallWindow(cdp, lap.context);
        const sees = async (what, why) => { for (let i = 0; i < 50; i += 1) { if (await small.evaluate(what)) return; await sleep(100); } throw new Error(`the small window: ${why}`); };
        const asks = (whose) => sees(`!document.getElementById('dv-sure').hidden && document.getElementById('dv-sure').innerText.startsWith('Lifts will go to ${whose}@example.com')`, `asks whether ${whose} is the one`);
        const [n, other] = [people(), who === 'rider' ? 'partner' : 'rider'];
        await sees(`Boolean(document.getElementById('google'))`, 'Google’s button');
        await small.evaluate(`gotCard({ credential: ${JSON.stringify(h.card(`${other}@example.com`))} })`);
        await asks(other);
        await small.evaluate(`document.querySelector('[data-do="pick"]').click()`);
        await sees(`document.getElementById('dv-sure').hidden && !document.getElementById('dv-google').hidden`, 'another can be picked');
        await small.evaluate(`gotCard({ credential: ${JSON.stringify(h.card(`${who}@example.com`))} })`);
        await asks(who);
        must(people() === n, 'the home was asked before he said yes');
        await shot(small, name);
        await small.evaluate(`document.querySelector('[data-do="yes"]').click()`);
        await lap.waitFor(`${READY} && location.pathname === '/strength.html' && /^Signed in/.test(${WAY})`, 'Lifting again, saying he is signed in');
        must(await lap.evaluate(`location.search === '?again' && !document.getElementById('settings-panel').hidden`), 'not the screen he pressed Sign in on');
        await shot(lap, `${name}-back`);
        for (let i = 0; i < 30 && (await small.open()); i += 1) await sleep(100);
        must(!(await small.open()), 'the small window stayed open');
        await lap.waitFor(`/^Signed in Past workouts synced/.test(${WAY})`, 'the lift to be copied, said on the same spot');
      };
      await pick('partner', '3-small-window-wrong');
      must(online('partner').join() === `lift ${monday}`, 'the wrong pick copied something else');
      await lap.tap('[data-home] a');
      await lap.waitFor(`document.getElementById('devices')?.innerText.includes('Your lifts go to partner@example.com')`, 'where the laptop’s lifts go');
      await shot(lap, '3-laptop-wrong-account');
      await lap.tap('[data-do="other"]');
      await lap.waitFor(`document.querySelector('[data-do="another"]')`, 'what another account means');
      await shot(lap, '3-laptop-another');
      await sleep(TAP_MS + 100);
      await lap.tap('[data-do="another"]');
      await lap.waitFor(`/^1 lift is here, and no longer in that account/.test(document.getElementById('dv-said')?.textContent)`, 'the way out of the wrong account');
      must(online('partner').join() === `lift ${monday} gone`, 'the wrong account still has it');
      must((await lap.evaluate(LISTED)).join() === String(monday), 'the laptop lost its lift');
      await lap.tap('[data-do="window"]');
      await pick('rider', '3-small-window');
      await shot(lap, '4-laptop-signed-in');
      must(online().join() === `lift ${monday}`, `online is not the one lift: ${online()}`);

      // the phone, signed in as ever
      await phone.go(`${site.base}devices.html`);
      await phone.waitFor(`document.getElementById('google')`, 'the phone’s page You');
      await phone.tap('#google');
      await phone.waitFor(`document.getElementById('dv-said')?.textContent === 'Done: 1 came from your other devices.'`, 'the lift on the phone');
      await phone.go(`${site.base}strength.html`);
      await phone.waitFor(READY, 'Lifting on the phone');
      must((await phone.evaluate(LISTED)).join() === String(monday), 'the phone’s list is not the one lift');
      must((await phone.evaluate(WEIGHT)) === 30, 'the phone’s next bench is not from the laptop’s lift');
      await shot(phone, '5-phone-lifting');

      // from then on by itself; and first with no internet
      net.on = false;
      await lap.evaluate(lifted(later, 'Leg day', 35, 13, 'a-day-only-a-newer-version-has'));
      await lap.waitFor(`/1 only on this laptop/.test(${WAY})`, 'word that it waits');
      await shot(lap, '6-laptop-no-internet');
      net.on = true;
      await lap.go(`${at}strength.html?later#settings`);
      await lap.waitFor(`/^Signed in Past workouts synced/.test(${WAY})`, 'it to go by itself');
      await shot(lap, '7-laptop-synced');
      // and it comes while the phone has no room for its list: the next open puts it in
      const { identifier } = await phone.send('Page.addScriptToEvaluateOnNewDocument', { source: `{ const { setItem } = Storage.prototype; Storage.prototype.setItem = function (k, v) { if (k === ${JSON.stringify(K.strength)}) throw new DOMException('full', 'QuotaExceededError'); return setItem.call(this, k, v); }; }` }); // from its first moment: the copy comes at once
      await phone.go(`${site.base}strength.html?full`);
      await phone.waitFor(READY, 'the phone');
      await phone.waitFor(`import('./src/saved.js').then(({ records }) => records('lift').ids()).then((l) => l.length === 2)`, 'the lift itself on a full phone');
      must((await phone.evaluate(LISTED)).length === 1, 'the phone was not full');
      await phone.send('Page.removeScriptToEvaluateOnNewDocument', { identifier });
      await phone.go(`${site.base}strength.html?later`);
      await phone.waitFor(`${LISTED}.then((l) => l.length === 2)`, 'the second lift on the phone, with nothing tapped');
      must((await phone.evaluate(LISTED)).join() === `${later},${monday}`, 'the phone has them twice, or in the wrong order');
      must((await phone.evaluate(WEIGHT)) === 35, 'the newest lift does not set the weight');

      // one thrown away on the laptop goes from the phone, with the weight it had set
      await lap.evaluate(`Promise.all([import('./src/strength/leave-out.js'), import('./src/saved.js')]).then(([m, s]) => m.leaveOut(s.phone, s.records('lift'), ${later}))`);
      for (let i = 0; i < 100 && !online().includes(`lift ${later} gone`); i += 1) await sleep(100);
      await phone.go(`${site.base}strength.html?gone`);
      await phone.waitFor(`${LISTED}.then((l) => l.length === 1)`, 'the lift to leave the phone’s list');
      await phone.waitFor(`${WEIGHT}.then((w) => w === 30)`, 'its weight to go back');

      // one comes while the phone shows the workout it just finished: back on the start screen it counts, without opening the page again
      await phone.go(`${site.base}strength.html?look=easy`);
      await phone.waitFor(READY, 'the phone');
      if (await phone.evaluate(`document.getElementById('buddy-row').dataset.tone !== 'off'`)) await phone.tap('#buddy-row'); // by taps
      await phone.tap('#start');
      await phone.waitFor(`!document.getElementById('usual').hidden || !document.getElementById('ask-box').hidden`, 'the first question');
      if (await phone.evaluate(`!document.getElementById('usual').hidden`)) await phone.tap('#usual-light');
      await phone.waitFor(`!document.getElementById('ask-box').hidden`, 'whether anything hurts');
      await sleep(TAP_MS);
      await phone.tap('#ask-box button');
      await phone.waitFor(`document.getElementById('live').dataset.screen === 'set' || document.getElementById('done').textContent === 'I’m ready' || document.getElementById('done').textContent === "I'm ready"`, 'the first lift on the phone');
      if (await phone.evaluate(`document.getElementById('live').dataset.screen !== 'set'`)) await phone.evaluate(`document.getElementById('done').click()`);
      await phone.waitFor(`document.getElementById('live').dataset.screen === 'set'`, 'the first set on the phone');
      const meanwhile = Date.now() - 60_000;
      await lap.evaluate(lifted(meanwhile, 'Leg day', 25, 13, 'u4a', 'split-squat'));
      for (let i = 0; i < 100 && !online().includes(`lift ${meanwhile}`); i += 1) await sleep(100);
      must(online().includes(`lift ${meanwhile}`), 'the laptop’s next lift is not online');
      await sleep(2000); // a Done right after Go is taken for a slip
      await phone.tap('#done');
      await phone.waitFor(`document.getElementById('live').dataset.screen === 'rest'`, 'the phone’s rest');
      await phone.evaluate(`document.getElementById('finish').click(); document.getElementById('finish').click()`);
      await phone.waitFor(`!document.getElementById('summary').hidden`, 'the phone’s finish');
      await phone.waitFor(`${LISTED}.then((l) => l.includes(${meanwhile}))`, 'the laptop’s lift, while the finish shows');
      must(!(await phone.evaluate(`document.getElementById('summary').hidden`)), 'the finish was taken away');
      await shot(phone, '8-phone-finish');
      const START = `['today-title', 'front-line', 'day-add', 'week-sub', 'plan', 'day-week'].map((id) => document.getElementById(id).textContent).join(' | ').replace(/\\s+/g, ' ')`;
      await phone.evaluate(`document.getElementById('again').click()`);
      const seenNow = await phone.evaluate(START);
      await shot(phone, '9-phone-back');
      await phone.go(`${site.base}strength.html?opened`);
      await phone.waitFor(`${READY} && document.getElementById('pick').dataset.wait !== 'true'`, 'the phone, opened again, what is left read'); // until then it shows nothing, and its title isn't settled
      const seenAfter = await phone.evaluate(START);
      const from = [...seenNow].findIndex((c, i) => c !== seenAfter[i]), near = (t) => t.slice(Math.max(0, from - 60), from + 90); // the gate's log keeps 400 letters
      must(seenNow === seenAfter, `the start screen missed the lift that came during the finish: "${near(seenNow)}", and opened again "${near(seenAfter)}"`);

      await lap.go(`${at}devices.html`);
      await lap.waitFor(`document.querySelector('[data-do="out"]')`, 'the way to sign out');
      await lap.tap('[data-do="out"]');
      await lap.waitFor(`document.querySelector('h1')?.textContent === 'Lifting is signed out here'`, 'signed out, said');
      must(h.db.prepare('SELECT count(*) AS n FROM devices').get().n === 1, 'the phone was signed out with it');
      must(!lap.errors.length, `the laptop: ${lap.errors[0]}`);
      cdp.ws.close();
      return { lifts: 2 };
    } finally {
      stop();
      await browser.stop();
      h.close();
      site.close();
    }
  },
};
