/**
 * The home online in a real browser (ADR 0067): two devices, each its own browser storage, and the real server on this
 * computer with a made-up Google. A ride saved on one is on the other; then every copy is deleted and both keep theirs.
 * Someone signed out sees one line about it at most, and nothing is asked of it.
 */
import { serveHome } from '../home/stand-in.mjs';
import { writeFileSync } from 'node:fs';
import { findChrome, launch, Cdp } from './run.mjs';
import { WHERE } from '../../src/home/where.js';

const check = (ok, say) => { if (!ok) throw new Error(say); };
const SAID = `document.getElementById('dv-said')?.textContent ?? ''`;
const RIDES = `import('./src/saved.js').then(({ records }) => records('ride').all())`;

/** Before the page's scripts: where the home is, and Google's button as one that hands over a made-up card. */
const before = (where, card) => `globalThis.domestiqueHome = ${JSON.stringify(where)};
  globalThis.google = { accounts: { id: { initialize: (o) => { globalThis.gotCard = o.callback; }, renderButton: (at) => {
    const b = document.createElement('button'); b.id = 'google'; b.textContent = 'Sign in with Google'; b.onclick = () => gotCard({ credential: ${JSON.stringify(card)} }); at.append(b); } } } };`;

/** A picture for whoever reviews the page, when SHOTS names a folder (home.yml). */
const shot = async (p, name) => { if (process.env.SHOTS) writeFileSync(`${process.env.SHOTS}/${name}.png`, Buffer.from((await p.shot({ format: 'png' })).data, 'base64')); };

const signIn = async (p, base) => {
  await p.go(`${base}devices.html`);
  await p.waitFor(`document.getElementById('google')`, 'Google’s button');
  await shot(p, 'signed-out');
  await p.tap('#google');
  await p.waitFor(`/^(Done|Everything)/.test(${SAID})`, 'the first copy');
  return p.evaluate(SAID);
};

export const homeScenario = {
  name: 'a ride on two devices',
  async run(p, base, device) {
    await p.go(`${base}index.html`);
    await p.waitFor(`document.querySelector('#apps a')`, 'the front door');
    // as the site itself is set: a home is mentioned only once there is one, and asked nothing by someone signed out
    check((await p.evaluate(`document.querySelector('[data-home]').hidden`)) === !WHERE.home, `the front door ${WHERE.home ? 'has no way to the home' : 'mentions a home that isn’t open'}`);
    check(!p.requests.some((u) => /workers\.dev|accounts\.google/.test(u)), 'signed out, the front door asked the home or Google');

    const h = await serveHome(new URL(base).origin);
    const browser = await launch(findChrome());
    try {
      const cdp = await Cdp.open(browser.ws);
      const q = await cdp.page(device); // the other device: another browser altogether
      for (const x of [p, q]) await x.send('Page.addScriptToEvaluateOnNewDocument', { source: before({ home: h.url, google: 'trial-client', notes: true }, h.card('rider@example.com')) });
      await p.go(`${base}devices.html?a`);
      await p.waitFor(`document.getElementById('google')`, 'the page');
      const id = Date.now() - 86400000;
      await p.evaluate(`import('./src/saved.js').then(({ records }) => records('ride').put({ id: ${id}, sum: { moving: '15:00', bests: [{ sec: 60, w: 240 }] }, events: [], talk: [{ heard: 'pretend' }],
        samples: Array.from({ length: 900 }, (_, i) => ({ t: ${id} + i * 1000, watts: 200, hr: 140, rpm: 85, mph: 18 })) }))`);
      check((await signIn(p, base)) === 'Done: 1 sent.', 'the ride was not sent');
      check((await signIn(q, base)) === 'Done: 1 fetched.', 'the ride was not fetched');
      const [got] = await q.evaluate(RIDES);
      check(got.id === id && got.samples.length === 900 && !got.talk, 'the ride did not come whole, or brought the coach’s report');
      await shot(q, 'copied');
      const wide = await q.evaluate('document.documentElement.scrollWidth - innerWidth');
      check(wide <= 0, `the page is ${wide} px too wide`);

      // by itself, from then on: a ride saved on the second device, the ride page opened on the first
      await q.evaluate(`import('./src/saved.js').then(({ records }) => records('ride').put({ id: ${id + 5000}, sum: { moving: '1:00' }, events: [], samples: [{ t: ${id + 5000}, watts: 200 }] }))`);
      await q.go(`${base}today.html`);
      await q.waitFor(`import('./src/home/sync.js').then(async (m) => { const { phone } = await import('./src/saved.js'); return Object.keys(m.markOf(phone, 1).sent).length === 2; })`, 'the second ride to go by itself');
      await p.go(`${base}ride.html#past`);
      await p.waitFor(`document.querySelectorAll('#history li').length === 2`, 'it in Past rides on the first device');

      await shot(p, 'past-rides');

      // feedback goes by itself for someone signed in: no GitHub page opens
      await p.go(`${base}ride.html#feedback`);
      await p.waitFor(`document.getElementById('send-go')?.offsetParent && !document.getElementById('send-auto-row').hidden`, 'the feedback page, with Send as I ride');
      await p.evaluate(`(() => { const t = document.getElementById('send-text'); t.value = 'Pretend: bigger text'; t.dispatchEvent(new Event('input')); })()`);
      await p.tap('#send-go');
      await p.waitFor(`/Sent, number 41/.test(document.getElementById('send-gone').textContent)`, 'the comment to be on the list');
      check(h.github.calls.length === 1 && h.github.calls[0].body.title === 'Feedback: Pretend: bigger text', 'not filed once, as one issue');
      await shot(p, 'feedback-sent');

      await p.go(`${base}devices.html`);
      await p.waitFor(`document.querySelector('[data-do="sure"]')`, 'the way to delete');
      await p.tap('[data-do="sure"]');
      await p.waitFor(`document.querySelector('[data-do="delete"]')`, 'the question before it');
      await p.tap('[data-do="delete"]');
      await p.waitFor(`/^Deleted/.test(${SAID})`, 'the copies to be deleted');
      check(h.db.prepare('SELECT count(*) AS n FROM rows').get().n === 0, 'a copy is still there');
      check((await p.evaluate(RIDES)).length === 2 && (await q.evaluate(RIDES)).length === 2, 'a device lost a ride');
      check(!q.errors.length, `the other device: ${q.errors[0]}`);
      cdp.ws.close();
      return { readings: got.samples.length };
    } finally {
      await browser.stop();
      h.close();
    }
  },
};
