/**
 * "I press Sign in here. Where am I once I'm in?" (the owner, Dec 26). On the page it was pressed on, as it was left, and the same spot says Signed in.
 * From each page that has the way to sign in, on whichever device this runs: a real page, the real home and a made-up Google. SHOTS=<folder> keeps pictures.
 * The laptop's own Lifting signs in through a window: lifts-across.mjs.
 */
import { writeFileSync } from 'node:fs';
import { serveHome } from '../home/stand-in.mjs';
import { before } from './home.mjs';

const must = (ok, why) => { if (!ok) throw new Error(why); };
const SPOT = `(() => { const a = document.querySelector('[data-home] a'); const r = a?.getBoundingClientRect(); return r?.height ? { says: a.innerText.replace(/\\s+/g, ' ').trim(), seen: r.top >= 0 && r.bottom <= innerHeight, state: a.dataset.state } : null; })()`;
const PLACES = [
  { name: 'front-door', at: 'index.html', ready: `document.querySelector('#apps a')`, next: '.ap-go' },
  { name: 'lifting', at: 'strength.html', ready: `document.documentElement.dataset.ready === 'strength'`, next: '#start' },
  { name: 'lifting-a-day', at: 'strength.html?day=u4a', ready: `document.documentElement.dataset.ready === 'strength'`, next: '#start' },
  { name: 'past-rides', at: 'ride.html#past', ready: `document.body.dataset.page === 'past'` },
  // a workout's end has no address: it is still there only if the browser kept the page
  { name: 'lift-finished', at: 'strength.html?end', ready: `document.documentElement.dataset.ready === 'strength'`, end: true },
];

export const returnScenario = {
  name: 'signed in, back where it began',
  here: true, // its home is a server on this machine
  async run(p, base, device) {
    const h = await serveHome(new URL(base).origin);
    const shot = async (name) => { if (process.env.SHOTS) writeFileSync(`${process.env.SHOTS}/${name}-${device.id}.png`, Buffer.from((await p.shot({ format: 'png' })).data, 'base64')); };
    const seen = {};
    try {
      await p.send('Page.addScriptToEvaluateOnNewDocument', { source: before({ home: h.url, google: 'trial-client' }, h.card('rider@example.com')) });
      for (const { name, at, ready, next, end } of PLACES) {
        if (end && !device.metrics.mobile) continue; // a wide screen's end page has no way to sign in on it
        await p.go(`${base}devices.html?${name}`);
        await p.evaluate(`localStorage.clear()`);
        await p.go(`${base}${at}`);
        await p.waitFor(ready, at);
        if (end) await p.evaluate(`document.getElementById('pick').hidden = true; document.getElementById('summary').hidden = false; document.getElementById('sum-title').textContent = 'Pretend day, done'`);
        await p.waitFor(`(${SPOT})?.state === 'out'`, `the way to sign in on ${at}`);
        await shot(`${name}-1-out`);
        await p.tap('[data-home] a');
        await p.waitFor(`document.getElementById('google')`, 'Google’s button');
        await p.tap('#google');
        await p.waitFor(`location.href === ${JSON.stringify(`${base}${at}`)} && ${ready} && (${SPOT})?.says.startsWith('Signed in')`, `${at} again, saying he is signed in`);
        const spot = await p.evaluate(SPOT);
        await shot(`${name}-2-in`);
        must(spot.seen, `back on ${at}, and the spot that changed is out of sight: ${JSON.stringify(spot)}`);
        if (next) {
          const seen = await p.evaluate(`(() => { const e = document.querySelector(${JSON.stringify(next)}), r = e.getBoundingClientRect(), a = document.querySelector('[data-home] a').getBoundingClientRect(); const over = [...document.querySelectorAll('main :is(button, h1, a, b)')].filter((x) => { const q = x.getBoundingClientRect(); return !x.closest('[data-home]') && q.width && x.checkVisibility() && q.left < a.right && q.right > a.left && q.top < a.bottom && q.bottom > a.top; }).map((x) => x.textContent.trim().slice(0, 20)); return { start: r.height > 0 && r.top >= 0 && r.bottom <= innerHeight, over }; })()`);
          must(seen.start && !seen.over.length, `${at}: its next step is out of sight, or the way to sign in lies over something: ${JSON.stringify(seen)}`);
        }
        if (end) seen.endKept = await p.evaluate(`!document.getElementById('summary').hidden`);
        must(!(await p.evaluate(`document.getElementById('google')`)), 'still on the sign-in page');
      }
      await p.waitFor(`/^Signed in Synced/.test((${SPOT})?.says)`, 'the copying to end, on the same spot');
      // one who opened the account by itself stays on it
      await p.evaluate(`localStorage.clear()`);
      await p.go(`${base}devices.html`);
      await p.waitFor(`document.getElementById('google')`, 'Google’s button');
      await p.tap('#google');
      await p.waitFor(`document.querySelector('#devices h1')?.textContent === 'You’re signed in' && document.getElementById('dv-said')?.textContent === 'Everything is copied.'`, 'the account, which was opened by itself');
      return seen;
    } finally {
      h.close();
    }
  },
};
