/**
 * The rider's numbers and lifting setup online, in a real browser (ADR 0108): typed and ticked on the pages, the browser's data for
 * the site cleared, signed in again, and all of it back where he set it, with nothing asked. Then a second device with other numbers:
 * asked once, both shown, nothing moved before the answer, and the answer taken back. Made-up people and numbers; the real server, here.
 */
import { writeFileSync } from 'node:fs';
import { serveHome } from '../home/stand-in.mjs';
import { before } from './home.mjs';
import { findChrome, launch, Cdp } from './run.mjs';

const check = (ok, say) => { if (!ok) throw new Error(say); };
const SAID = `document.getElementById('dv-said')?.textContent ?? ''`;
const NOW = `document.querySelector('.dv-now')?.textContent ?? ''`;
const shot = async (p, name) => { if (process.env.SHOTS) writeFileSync(`${process.env.SHOTS}/${name}.png`, Buffer.from((await p.shot({ format: 'png' })).data, 'base64')); };
const type = (p, id, v) => p.evaluate(`(() => { const e = document.getElementById('${id}'); e.value = '${v}'; e.dispatchEvent(new Event('change', { bubbles: true })); })()`);
/** The boxes in Settings, as they read. */
const BOXES = `['ftp', 'max-hr', 'lthr', 'weight', 'weight-unit'].map((id) => document.getElementById(id).value).join(' ')`;
/** The lifting page: the kit's boxes, the days, the goal, and next time's bench. */
const LIFTING = `import('./src/strength/store.js').then(async ({ StrengthStore }) => { const { phone } = await import('./src/saved.js'); const s = new StrengthStore(phone);
  return JSON.stringify({ kit: [...document.querySelectorAll('#kit-boxes input')].map((i) => i.checked), bar: document.querySelector('[data-kit="ezBar"]').value, days: s.data.days, phase: s.data.phase, superset: s.data.superset, startAt: s.data.startAt, bench: s.lifts['db-bench'], usual: s.data.usual?.weights }); })`;

export const homeSetsScenario = {
  name: 'numbers and lifting setup on two devices',
  long: true,
  here: true, // its home is a server on this machine
  async run(p, base, device) {
    const { origin } = new URL(base);
    const h = await serveHome(origin);
    const browser = await launch(findChrome());
    const online = () => h.db.prepare("SELECT id, changed FROM rows WHERE kind = 'set' ORDER BY id").all();
    const ride = async (x, q = '') => { await x.go(`${base}ride.html${q}`); await x.waitFor(`document.getElementById('ftp')?.value`, 'the ride page'); };
    const lifting = async (x, q = '') => { await x.go(`${base}strength.html${q}`); await x.waitFor(`document.documentElement.dataset.ready === 'strength'`, 'the lifting page'); };
    const signIn = async (x) => {
      await x.go(`${base}devices.html`);
      await x.waitFor(`document.getElementById('google')`, 'Google’s button');
      await x.tap('#google');
    };
    try {
      const cdp = await Cdp.open(browser.ws);
      const q = await cdp.page(device);
      for (const x of [p, q]) await x.send('Page.addScriptToEvaluateOnNewDocument', { source: before({ home: h.url, google: 'trial-client', notes: true }, h.card('rider@example.com')) });

      p.doing = 'setting them, signed out';
      await ride(p);
      check(await p.evaluate(`[...document.querySelectorAll('.settings [data-only]')].some((e) => !e.hidden && /on this (device|phone) only/.test(e.textContent))`), 'signed out, the numbers don’t say that nobody copies them');
      for (const [id, v] of [['ftp', 231], ['max-hr', 187], ['lthr', 169], ['weight', 171.5]]) await type(p, id, v);
      const boxes = await p.evaluate(BOXES);
      check(boxes === '231 187 169 171.5 lb', `the boxes read ${boxes}`);
      await lifting(p);
      check(await p.evaluate(`[...document.querySelectorAll('#settings-panel [data-only]')].some((e) => !e.hidden)`), 'signed out, the plan settings don’t say so');
      await p.evaluate(`(() => { const b = [...document.querySelectorAll('#kit-boxes label')].find((l) => /Preacher/.test(l.textContent)).querySelector('input'); b.click(); const e = document.querySelector('[data-kit="ezBar"]'); e.value = '15'; e.dispatchEvent(new Event('change', { bubbles: true })); document.getElementById('superset').click(); [...document.querySelectorAll('#phase button')].at(-1).click(); })()`);
      await p.evaluate(`import('./src/strength/store.js').then(async ({ StrengthStore }) => { const { phone } = await import('./src/saved.js'); const s = new StrengthStore(phone); s.setUsual({ 'db-bench': 45 }); s.setLifts({ 'db-bench': { weight: 45, reps: 9, guess: false } }); })`);
      const setup = await p.evaluate(LIFTING);
      check(!online().length, 'something went before anybody signed in');

      p.doing = 'the first copy';
      await signIn(p);
      await p.waitFor(`/^Copied online/.test(${NOW})`, 'the page to say copied');
      check(online().map((r) => r.id).join(' ') === 'kit numbers program weight weights', `online there is ${JSON.stringify(online())}`);
      const first = JSON.stringify(online());

      for (const opened of [true, false]) {
        p.doing = `the browser cleared, ${opened ? 'pages opened before' : 'straight to'} signing in`;
        await p.go('about:blank');
        await p.send('Storage.clearDataForOrigin', { origin, storageTypes: 'all' });
        if (opened) {
          await ride(p, '?cleared');
          check(/^200 190/.test(await p.evaluate(BOXES)), `nothing was cleared: ${await p.evaluate(BOXES)}`);
          await lifting(p, '?cleared');
        }
        await signIn(p);
        await p.waitFor(`/your numbers and lifting setup are here/.test(${SAID})`, 'the page to say that they are back');
        check(!(await p.evaluate(`document.querySelector('.dv-differ')`)), 'it asked');
        await shot(p, `sets-back-${opened}`);
        await ride(p, '?back');
        check((await p.evaluate(BOXES)) === boxes, `after clearing, the boxes read ${await p.evaluate(BOXES)}`);
        await lifting(p, '?back');
        check((await p.evaluate(LIFTING)) === setup, `after clearing, lifting has ${await p.evaluate(LIFTING)}, not ${setup}`);
      }
      check(JSON.stringify(online()) === first, 'a cleared browser wrote over what was online');

      // a ride page that was open all along takes them on without a reload, and writes none of its own over them
      p.doing = 'a number set on one, seen on the other';
      await signIn(q);
      await q.waitFor(`/are here/.test(${SAID})`, 'the second device to have them');
      await ride(q);
      await type(q, 'ftp', 240);
      for (let i = 0; i < 100 && JSON.stringify(online()) === first; i++) await new Promise((r) => setTimeout(r, 200));
      await ride(p, '?open');
      await p.waitFor(`document.getElementById('ftp').value === '240'`, 'the new FTP on the open page', 15000);

      p.doing = 'two that differ';
      await q.go(`${base}devices.html`);
      await q.waitFor(`document.querySelector('[data-do="auto"]')`, 'the switch');
      await q.evaluate(`document.querySelector('[data-do="auto"]').click()`); // copying off, while each is changed
      await ride(q, '?apart');
      await type(q, 'ftp', 250);
      const was = JSON.stringify(online());
      await type(p, 'ftp', 222);
      for (let i = 0; i < 100 && JSON.stringify(online()) === was; i++) await new Promise((r) => setTimeout(r, 200));
      await q.go(`${base}devices.html?apart`);
      await q.waitFor(`document.querySelector('[data-do="auto"]')`, 'the switch again');
      const apart = JSON.stringify(online());
      await q.evaluate(`document.querySelector('[data-do="auto"]').click()`);
      await q.waitFor(`document.querySelectorAll('.dv-pair button').length === 2`, 'the question');
      const words = await q.evaluate(`document.querySelector('.dv-pair').innerText.replace(/\\s+/g, ' ')`);
      check(/On this device FTP 250 W.*Online FTP 222 W/.test(words), `the question reads: ${words}`);
      await shot(q, 'sets-differ');
      check((await q.evaluate('document.documentElement.scrollWidth - innerWidth')) <= 0, 'the page is too wide');
      check(JSON.stringify(online()) === apart, 'something moved before the answer');
      await q.go(`${base}index.html`);
      await q.waitFor(`/Two devices differ/.test(document.querySelector('[data-home]')?.innerText)`, 'the front door to say so');
      await q.go(`${base}devices.html?answer`);
      await q.waitFor(`document.querySelector('[data-do="set-online"]')`, 'the question again');
      await q.tap('[data-do="set-online"]');
      await q.waitFor(`document.querySelector('[data-do="set-back"]') && !document.querySelector('[data-do="set-online"]')`, 'the way back');
      await shot(q, 'sets-picked');
      await ride(q, '?picked');
      check(/^222 /.test(await q.evaluate(BOXES)), `picked online, and the box reads ${await q.evaluate(BOXES)}`);
      await q.go(`${base}devices.html?back`);
      await q.waitFor(`document.querySelector('[data-do="set-back"]')`, 'the way back, still there');
      const mid = JSON.stringify(online());
      await q.tap('[data-do="set-back"]');
      for (let i = 0; i < 100 && JSON.stringify(online()) === mid; i++) await new Promise((r) => setTimeout(r, 200));
      await ride(p, '?taken-back');
      await p.waitFor(`document.getElementById('ftp').value === '250'`, 'his second thought on the other device', 15000);

      p.doing = 'deleting the account';
      await p.go(`${base}devices.html?leave`);
      await p.waitFor(`document.querySelector('[data-do="sure"]')`, 'the way to delete');
      await p.tap('[data-do="sure"]');
      await p.waitFor(`document.querySelector('[data-do="delete"]')`, 'the question before it');
      check(/numbers, equipment and lifting plan/.test(await p.evaluate(`document.getElementById('devices').textContent`)), 'the question doesn’t say that the numbers go too');
      await new Promise((r) => setTimeout(r, 900));
      await p.tap('[data-do="delete"]');
      await p.waitFor(`document.querySelector('#devices h1')?.textContent === 'Your account is deleted'`, 'the account deleted');
      check(h.db.prepare('SELECT count(*) AS n FROM rows').get().n === 0, 'something of it is still online');
      await ride(p, '?gone');
      check(/^250 187 169 171.5/.test(await p.evaluate(BOXES)), 'deleting the account took the numbers here');
      check(!q.errors.length, `the second device: ${q.errors[0]}`);
      cdp.ws.close();
      return { online: 5 };
    } finally {
      await browser.stop();
      h.close();
    }
  },
};
