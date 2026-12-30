/**
 * The home online in a real browser (ADR 0067): two devices, each its own browser storage, and the real server on this
 * computer with a made-up Google. A ride saved on one is on the other; then every copy is deleted and both keep theirs.
 * It is walked as a rider would, from the front door: Sign in, at the top of the first screen, and the way back says who's in.
 * Someone signed out sees that one button about it, and nothing is asked of it.
 */
import { serveHome } from '../home/stand-in.mjs';
import { writeFileSync } from 'node:fs';
import { findChrome, launch, Cdp } from './run.mjs';
import { WHERE } from '../../src/home/where.js';
import { TAP_MS } from '../../src/home/page.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const check = (ok, say) => { if (!ok) throw new Error(say); };
const SAID = `document.getElementById('dv-said')?.textContent ?? ''`;
const TITLE = `document.querySelector('#devices h1')?.textContent`;
const RIDES = `import('./src/saved.js').then(({ records }) => records('ride').all())`;

/** Before the page's scripts: where the home is, and Google's button as one that hands over a made-up card. */
export const before = (where, card) => `globalThis.domestiqueHome = ${JSON.stringify(where)};
  globalThis.google = { accounts: { id: { initialize: (o) => { globalThis.gotCard = o.callback; }, renderButton: (at) => {
    const b = document.createElement('button'); b.id = 'google'; b.textContent = 'Sign in with Google'; b.onclick = () => gotCard({ credential: ${JSON.stringify(card)} }); at.append(b); } } } };`;

/** A picture for whoever reviews the page, when SHOTS names a folder (home.yml). */
const shot = async (p, name) => { if (process.env.SHOTS) writeFileSync(`${process.env.SHOTS}/${name}.png`, Buffer.from((await p.shot({ format: 'png' })).data, 'base64')); };

/** The front door's one button about this: its words, and whether it is whole, on the first screen and big enough to tap. */
const WAY = `(() => { const a = document.querySelector('[data-home] a'); const r = a?.getBoundingClientRect(); return r?.height ? { says: a.innerText.replace(/\\s+/g, ' ').trim(), fits: r.top >= 0 && r.bottom < 140 && r.right <= innerWidth && r.height >= 48 } : null; })()`;

const signIn = async (p, base) => {
  await p.go(`${base}index.html`);
  await p.waitFor(`document.querySelector('#apps a')`, 'the front door');
  const way = await p.evaluate(WAY);
  check(/^Sign in/.test(way?.says) && way.fits, `no Sign in at the top of the front door: ${JSON.stringify(way)}`);
  await p.tap('[data-home] a');
  await p.waitFor(`document.getElementById('google')`, 'Google’s button');
  await shot(p, 'signed-out');
  await p.tap('#google');
  await p.waitFor(`document.querySelector('#apps a') && /^Signed in/.test((${WAY})?.says)`, 'the front door again, saying who is in');
  await p.waitFor(`/^Signed in Synced/.test((${WAY})?.says)`, 'the first copy');
};

export const homeScenario = {
  name: 'a ride on two devices',
  here: true, // its home is a server on this machine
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
      p.beside = q; // a long wait of either is said (run.mjs, waited)
      for (const x of [p, q]) await x.send('Page.addScriptToEvaluateOnNewDocument', { source: before({ home: h.url, google: 'trial-client' }, h.card('rider@example.com')) });
      await p.go(`${base}devices.html?a`);
      await p.waitFor(`document.getElementById('google')`, 'the page');
      const id = Date.now() - 86400000;
      await p.evaluate(`import('./src/saved.js').then(({ records }) => records('ride').put({ id: ${id}, sum: { moving: '15:00', bests: [{ sec: 60, w: 240 }] }, events: [], talk: [{ heard: 'pretend' }],
        samples: Array.from({ length: 900 }, (_, i) => ({ t: ${id} + i * 1000, watts: 200, hr: 140, rpm: 85, mph: 18 })) }))`);
      await signIn(p, base);
      check(h.db.prepare('SELECT count(*) AS n FROM rows').get().n === 1, 'the ride was not sent');
      await signIn(q, base);
      const mine = await p.evaluate(WAY);
      check(/^Signed in Synced/.test(mine?.says) && mine.fits, `signed in, the front door doesn't show it: ${JSON.stringify(mine)}`);
      const [got] = await q.evaluate(RIDES);
      check(got?.id === id && got.samples.length === 900 && !got.talk, 'the ride did not come whole, or brought the coach’s report');
      await q.tap('[data-home] a');
      await q.waitFor(`/^Copied online/.test(document.querySelector('.dv-now')?.textContent)`, 'the account');
      check((await q.evaluate(TITLE)) === 'You’re signed in', 'signed in, and the page doesn’t say so first');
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

      // the copies online are wiped, and nothing can go up: the page names what is only here; then it goes again by itself (ADR 0085)
      h.db.exec(`DELETE FROM rows; CREATE TRIGGER full BEFORE INSERT ON rows BEGIN SELECT RAISE(ABORT, 'full'); END`);
      await p.go(`${base}devices.html`);
      await p.waitFor(`document.querySelectorAll('.dv-only li').length === 2 && document.querySelector('.dv-now').textContent === '2 workouts are only on this device'`, 'the two workouts named that are only here');
      await shot(p, 'only-here');
      await p.go(`${base}index.html`);
      await p.waitFor(`/2 only on this phone/.test((${WAY})?.says)`, 'the front door to say so');
      const door = await p.evaluate(WAY);
      check(door.fits, `the front door's button doesn't fit: ${JSON.stringify(door)}`);
      await shot(p, 'only-here-door');
      h.db.exec('DROP TRIGGER full');
      await p.go(`${base}devices.html`);
      await p.waitFor(`/^Copied online/.test(document.querySelector('.dv-now')?.textContent) && !document.querySelector('.dv-only')`, 'both to go again by themselves');
      check(h.db.prepare('SELECT count(*) AS n FROM rows WHERE length(body) > 0').get().n === 2, 'called copied, and not there');
      check((await p.evaluate(RIDES)).length === 2, 'a ride went missing here');

      // told that all is copied, and then a ride that can't go: the two are never on the screen together (F-96)
      await p.evaluate(`document.querySelector('[data-do="auto"]').click()`);
      await p.waitFor(`document.querySelector('[data-do="auto"]:not(:checked)') && /Copying is off/.test(document.querySelector('.dv-now').textContent)`, 'copying switched off');
      await p.evaluate(`document.querySelector('[data-do="auto"]').click()`);
      await p.waitFor(`${SAID} === 'Everything is copied.'`, 'on again, and all copied');
      await p.evaluate(`document.querySelector('[data-do="auto"]').click()`);
      await p.waitFor(`/Copying is off/.test(document.querySelector('.dv-now').textContent)`, 'switched off once more');
      h.db.exec(`CREATE TRIGGER full BEFORE INSERT ON rows BEGIN SELECT RAISE(ABORT, 'full'); END`);
      // saved while the round this page began is still going: it has to be noticed all the same (the night of Dec 26 timed out on it)
      await p.evaluate(`(async () => {
        const { records } = await import('./src/saved.js');
        const { fetch } = window;
        let asked = false, turns = 0; const t0 = performance.now(), ms = () => Math.round(performance.now() - t0), seen = [];
        const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
        window.fetch = async (...o) => { asked = true; seen.push('fetch ' + ms()); await wait(500); return fetch.apply(window, o); }; // it has looked at what is here, and waits for the home
        document.querySelector('[data-do="auto"]').click();
        for (const [db, store] of [['domestique-history', 'rides'], ['domestique-lifts', 'lifts'], ['nothing-yet', '']]) { const q = indexedDB.open(db, 1); q.onsuccess = () => { seen.push(db + ' open ' + ms()); if (!store) return q.result.close(); const tx = q.result.transaction(store); tx.objectStore(store).getAllKeys(); tx.oncomplete = () => { seen.push(db + ' read ' + ms()); q.result.close(); }; }; }
        const look = setInterval(async () => { const l = await navigator.locks.query(); seen.push(ms() + ': turns ' + turns + ' held ' + l.held.length + ' pending ' + l.pending.length + ' ' + document.visibilityState + ' ' + document.querySelector('.dv-now')?.textContent); }, 4000);
        while (!asked) { turns += 1; await wait(5); }
        window.fetch = fetch; seen.push('asked ' + ms());
        await records('ride').put({ id: ${id + 7000}, sum: { moving: '2:00' }, events: [], samples: [] });
        clearInterval(look); seen.push('put ' + ms());
        return seen;
      })()`).then((seen) => console.error('SEEN ' + JSON.stringify(seen)));
      await p.waitFor(`document.querySelector('.dv-now').textContent === '1 workout is only on this device' && document.querySelector('[data-do="copy"]')`, 'the ride that can’t go, named');
      check(!/Everything is copied/.test(await p.evaluate('document.body.textContent')), 'a ride is only here, and the page says that everything is copied');
      await shot(p, 'one-only-here');
      await p.evaluate(`import('./src/saved.js').then(({ records }) => records('ride').remove(${id + 7000}))`);
      h.db.exec('DROP TRIGGER full');

      // what was said on a ride goes to the account by itself, with nothing to tap (ADR 0120): here one whose page closed before it could
      await p.evaluate(`localStorage.setItem('ride-coach:talk-log', JSON.stringify([{ kind: 'ride', at: ${id + 8000}, goes: true, dropped: 0, lines: [[60000, 'heard', { text: 'Pretend: the numbers could be bigger', act: 'ignore' }], [64000, 'heard', { text: 'my knee hurts', act: 'ignore' }]] }]))`);
      const notes = () => h.db.prepare('SELECT body FROM notes').all().map((r) => JSON.parse(r.body));
      await p.go(`${base}ride.html?said`);
      for (let i = 0; i < 75 && !notes().length; i++) await sleep(200);
      check(notes().length === 1 && /the numbers could be bigger/.test(notes()[0].text) && !/knee/.test(notes()[0].text), `the account has ${JSON.stringify(notes())}`);

      // a ride thrown away never goes, and one discarded later is emptied online (the owner, Dec 23: that is said once, as the ride ends)
      const online = () => h.db.prepare('SELECT id, gone, length(body) AS bytes FROM rows ORDER BY id').all();
      const put = (more) => p.evaluate(`import('./src/saved.js').then(async ({ records }) => { const r = records('ride'); await r.put(${more}); })`);
      await put(`{ id: ${id + 9000}, discarded: Date.now(), sum: { moving: '0:40' }, events: [], samples: [{ t: ${id + 9000}, watts: 100 }] }`);
      await put(`{ ...(await r.get(${id})), discarded: Date.now() }`);
      for (let i = 0; i < 60 && !online()[0].gone; i++) await sleep(200);
      check(online().length === 2 && online()[0].gone && online()[0].bytes === null, `a discarded ride is still online: ${JSON.stringify(online())}`);

      // the front door in another tab says so when this one signs out, and nobody signed in is shown Google's button
      await p.go(`${base}index.html`);
      await p.waitFor(WAY, 'the front door');
      await p.tap('[data-home] a');
      await p.waitFor(`document.querySelector('[data-do="sure"]')`, 'the way to delete');
      check(!(await p.evaluate(`document.getElementById('google')`)) && (await p.evaluate(TITLE)) === 'You’re signed in', 'signed in, and asked to sign in');
      // the second half of a double tap answers nothing. Both halves on the page's own clock: over the wire a busy machine took longer than
      // TAP_MS between them, which is a second tap that counts (Dec 27)
      const half = await p.evaluate(`(async () => {
        document.querySelector('[data-do="sure"]').click();
        const from = performance.now();
        let b;
        while (!(b = document.querySelector('[data-do="delete"]')) && performance.now() - from < 5000) await new Promise((ok) => setTimeout(ok, 5));
        const ms = performance.now() - from;
        b?.click();
        return b ? ms : null;
      })()`);
      check(half !== null && half < TAP_MS, `the question before it took ${half} ms: too late for a double tap to be tried`);
      await sleep(300);
      check((await p.evaluate(TITLE)) === 'Delete your account?' && online().length === 2, 'a double tap deleted the account');
      await shot(p, 'delete-asked');
      await sleep(TAP_MS);
      await p.tap('[data-do="keep"]');
      await p.waitFor(`${TITLE} === 'You’re signed in'`, 'the account, kept');
      await p.tap('[data-do="sure"]');
      await p.waitFor(`document.querySelector('[data-do="delete"]')`, 'the question again');
      await sleep(TAP_MS + 100);
      await p.tap('[data-do="delete"]');
      await p.waitFor(`${TITLE} === 'Your account is deleted'`, 'the account to be deleted, said in the title');
      await shot(p, 'deleted');
      check(!(await p.evaluate(`document.getElementById('google')`)), 'asked to sign in while being told it is deleted');
      check(h.db.prepare('SELECT count(*) AS n FROM rows').get().n === 0, 'a copy is still there');
      check((await p.evaluate(RIDES)).length === 3 && (await q.evaluate(RIDES)).length === 2, 'a device lost a ride');
      await p.tap('[data-do="again"]');
      // the other device is told why, at the door and on the page, not asked in as a stranger
      await q.go(`${base}index.html`);
      await q.waitFor(`/^Sign in Nothing is copied/.test((${WAY})?.says)`, 'the other device to say it was signed out');
      // meanwhile: signing in again is offered, and a round planned before the delete (4 s, follow.js) didn't take the button away
      await sleep(1500);
      check(await p.evaluate(`Boolean(document.getElementById('google'))`), 'Sign in again shows no way to sign in');
      check(!q.errors.length, `the other device: ${q.errors[0]}`);
      cdp.ws.close();
      return { readings: got.samples.length };
    } finally {
      await browser.stop();
      h.close();
    }
  },
};
