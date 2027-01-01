/**
 * The rider's numbers and lifting setup online, in a real browser (ADR 0127): typed and ticked on the pages, the browser's data for
 * the site cleared, signed in again, and all of it back where he set it, with nothing asked. Then a second device with other numbers:
 * asked once, both shown, nothing moved before the answer, and the answer taken back. Made-up people and numbers; the real server, here.
 */
import { writeFileSync } from 'node:fs';
import { serveHome } from '../home/stand-in.mjs';
import { before } from './home.mjs';
import { findChrome, launch, Cdp } from './run.mjs';
import { MAC_LAPTOP, PIXEL_6 } from './devices.mjs';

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
    // from one of our pages by a link, as anyone gets there: by its address Chrome on GitHub's machines may never answer once a film has played on the lifting page (run.mjs go)
    const signIn = async (x) => {
      if (await x.evaluate(`location.origin === ${JSON.stringify(origin)}`)) await x.evaluate(`setTimeout(() => location.assign('devices.html'))`, { userGesture: true });
      else await x.go(`${base}devices.html`);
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
      await p.evaluate(`(() => { const b = [...document.querySelectorAll('#kit-boxes label')].find((l) => /Preacher/.test(l.textContent)).querySelector('input'); b.click(); const e = document.querySelector('[data-kit="ezBar"]'); e.value = '15'; e.dispatchEvent(new Event('change', { bubbles: true })); document.getElementById('superset').click(); [...document.querySelectorAll('#phase :is(label, button)')].at(-1).click(); })()`);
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
        // a browser that kept nothing, and not this one wiped: Chrome on GitHub's machines sometimes left the page after a wipe empty for good (Dec 30)
        const c = await cdp.page(device);
        await c.send('Page.addScriptToEvaluateOnNewDocument', { source: before({ home: h.url, google: 'trial-client', notes: true }, h.card('rider@example.com')) });
        if (opened) {
          await ride(c, '?cleared');
          check(/^200 190/.test(await c.evaluate(BOXES)), `nothing was cleared: ${await c.evaluate(BOXES)}`);
          await lifting(c, '?cleared');
        }
        await signIn(c);
        await c.waitFor(`/your numbers and lifting setup are here/.test(${SAID})`, 'the page to say that they are back');
        check(!(await c.evaluate(`document.querySelector('.dv-differ')`)), 'it asked');
        await shot(c, `sets-back-${opened}`);
        await ride(c, '?back');
        check((await c.evaluate(BOXES)) === boxes, `after clearing, the boxes read ${await c.evaluate(BOXES)}`);
        await lifting(c, '?back');
        check((await c.evaluate(LIFTING)) === setup, `after clearing, lifting has ${await c.evaluate(LIFTING)}, not ${setup}`);
        check(!c.errors.length, `the cleared browser: ${c.errors[0]}`);
        await c.close();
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

/** What the first lifting screen says: whether it is held back, the day, each lift's weight, and what stands beside it about whose plan it is. */
const FIRST = `JSON.stringify({ wait: document.getElementById('pick').dataset.wait === 'true', title: document.getElementById('today-title').innerText.replace(/\\s+/g, ' ').trim(), lifts: [...document.querySelectorAll('#day-lifts li')].map((l) => [(l.querySelector('.st-tile-name') ?? l.querySelector('b')).textContent.trim(), l.querySelector('select')?.value ?? ''].join(' ')), note: document.getElementById('week-note').hidden ? '' : document.getElementById('week-note').innerText.replace(/\\s+/g, ' ').trim() })`;

/**
 * Eric, Dec 29: his phone had Bench, his laptop, signed in at the same address, "a completely different workout". A phone some days into four days a week, and a laptop
 * nobody lifted on: signed out it says whose plan that is; from the sign-in on it is the phone's, first thing, and so is the next change.
 */
export const sameWorkoutScenario = {
  name: 'the phone’s workout on the laptop, signed out and in',
  long: true,
  here: true,
  async run(p, base) {
    const { origin } = new URL(base);
    const h = await serveHome(origin);
    const browser = await launch(findChrome());
    try {
      const cdp = await Cdp.open(browser.ws);
      const mob = await cdp.page(PIXEL_6);
      const laptop = await cdp.page(MAC_LAPTOP); // each page is a browser of its own
      for (const x of [mob, laptop]) await x.send('Page.addScriptToEvaluateOnNewDocument', { source: before({ home: h.url, google: 'trial-client' }, h.card('rider@example.com')) });
      const lifting = async (x, q = '') => { await x.go(`${base}strength.html${q}`); await x.waitFor(`document.documentElement.dataset.ready === 'strength'`, 'the lifting page'); };
      const signIn = async (x) => { await x.waitFor(`document.getElementById('google')`, 'Google’s button'); await x.tap('#google'); };
      const first = async (x) => JSON.parse(await x.evaluate(FIRST));

      p.doing = 'the laptop, signed out';
      await lifting(laptop);
      const starter = await first(laptop);
      check(/This is a starter plan.*Sign in/.test(starter.note), `signed out, nothing says whose plan it is: ${JSON.stringify(starter)}`);
      await shot(laptop, 'whose-signed-out');
      await lifting(mob);
      check(/Starter plan\. Sign in/.test(await mob.evaluate(`document.getElementById('front-line').innerText`)), 'nor on a phone');
      await shot(mob, 'whose-signed-out-phone');

      p.doing = 'the phone, two days a week'; // a plan that is always due, whatever day this runs on, and not the one everybody starts with
      await mob.evaluate(`import('./src/strength/store.js').then(async ({ StrengthStore }) => { const { phone } = await import('./src/saved.js'); const s = new StrengthStore(phone); const t = Date.now() - 2 * 86400000;
        s.setPrefs({ days: 2, ease: false }, t); s.setLifts({ 'db-bench': { weight: 45, reps: 9, guess: false, own: true }, row: { weight: 42.5, reps: 8, guess: false } });  })`);
      await mob.go(`${base}devices.html`);
      await signIn(mob);
      await mob.waitFor(`/^Copied online/.test(${NOW})`, 'the phone’s copy');
      await lifting(mob, '?signed-in');
      const his = await first(mob);
      check(/Day A/.test(his.title) && his.lifts.some((l) => /45/.test(l)), `the made-up phone is not as meant: ${JSON.stringify(his)}`);

      p.doing = 'one tap on the laptop, and the sign-in';
      await laptop.evaluate(`document.querySelector('#note-sub a').click()`);
      await signIn(laptop);
      await laptop.waitFor(`document.documentElement.dataset.ready === 'strength' && /45/.test([...document.querySelectorAll('#day-lifts select')].map((s) => s.value).join()) && document.getElementById('pick').dataset.wait !== 'true'`, 'the phone’s workout on the laptop', 20000);
      const there = await first(laptop);
      check(JSON.stringify([there.lifts, there.note]) === JSON.stringify([his.lifts, his.note]) && /Day A/.test(there.title), `the phone has ${JSON.stringify(his)}, the laptop ${JSON.stringify(there)}`);
      await shot(laptop, 'whose-his');

      p.doing = 'a weight changed on the phone';
      await mob.evaluate(`import('./src/strength/store.js').then(async ({ StrengthStore }) => { const { phone } = await import('./src/saved.js'); new StrengthStore(phone).setLifts({ 'db-bench': { weight: 50 } }); })`);
      const row = () => JSON.stringify(h.db.prepare("SELECT changed FROM rows WHERE kind = 'set' AND id = 'weights'").all());
      const was = row();
      for (let i = 0; i < 100 && row() === was; i++) await new Promise((r) => setTimeout(r, 200));
      await lifting(laptop, '?again');
      await laptop.waitFor(`[...document.querySelectorAll('#day-lifts li')].some((l) => /50/.test(l.textContent))`, 'the new weight on the laptop', 10000);
      check(![...mob.errors, ...laptop.errors].length, `an error: ${[...mob.errors, ...laptop.errors][0]}`);
      cdp.ws.close();
      return { same: true };
    } finally {
      await browser.stop();
      h.close();
    }
  },
};
