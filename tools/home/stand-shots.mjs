/**
 * Pictures of "am I signed in here?": the page You and the front door, signed out and signed in, on a phone and a laptop, with a made-up rider.
 *   node tools/home/stand-shots.mjs --out <dir> [--root <another checkout>]
 * Google's button is drawn by hand after its guide ("Sign in with Google button UX", read Oct 28, 2026): from 200 px wide it names an account that was here before.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { findChrome, launch, serve, Cdp } from '../e2e/run.mjs';
import { MAC_LAPTOP, PIXEL_6 } from '../e2e/devices.mjs';
import { serveHome } from './stand-in.mjs';

const { out, root } = parseArgs({ options: { out: { type: 'string', default: 'stand-shots' }, root: { type: 'string' } } }).values;
const ME = 'rider@example.com'; // one of the two the made-up home lets in
mkdirSync(out, { recursive: true });
const site = await serve(root);
const home = await serveHome(new URL(site.url).origin);
const browser = await launch(findChrome());

const google = `globalThis.domestiqueHome = ${JSON.stringify({ home: home.url, google: 'trial-client' })};
  globalThis.google = { accounts: { id: { initialize: (o) => { globalThis.gotCard = o.callback; }, renderButton: (at, o) => {
    const b = document.createElement('div');
    const named = o.size === 'large' && o.type !== 'icon' && o.width >= 200;
    b.id = 'google';
    b.style.cssText = 'box-sizing:border-box;display:flex;align-items:center;gap:10px;width:' + o.width + 'px;height:40px;padding:0 12px;border:1px solid #dadce0;border-radius:4px;background:#fff;color:#1f1f1f;font:500 14px Arial,sans-serif;white-space:nowrap';
    const g = '<b style="color:#4285f4;font:700 18px Arial">G</b>';
    b.innerHTML = named ? '<span style="display:grid;place-items:center;width:24px;height:24px;border-radius:50%;background:#7b5ea7;color:#fff;font:600 13px Arial">A</span><span style="flex:1;line-height:1.15">Sign in as Alex<br><small style="font:400 11px Arial;color:#5f6368">${ME}</small></span>' + g : g + '<span>Sign in with Google</span>';
    b.onclick = () => gotCard({ credential: ${JSON.stringify(home.card(ME))} }); at.append(b); } } } };`;

try {
  const cdp = await Cdp.open(browser.ws);
  for (const [size, device] of [['phone', PIXEL_6], ['laptop', MAC_LAPTOP]]) {
    const p = await cdp.page(device);
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: google });
    const shot = async (name) => writeFileSync(`${out}/${name}-${size}.png`, Buffer.from((await p.shot({ format: 'png' })).data, 'base64'));
    const door = async (name) => {
      await p.go(`${site.url}index.html?${name}`);
      await p.waitFor(`document.querySelector('#apps a') && document.querySelector('[data-home] a')`, 'the front door');
      await new Promise((ok) => { setTimeout(ok, 700); });
      await shot(`door-${name}`);
    };
    await p.go(`${site.url}devices.html`);
    const T = Date.now() - 3 * 86400000;
    await p.evaluate(`import('./src/saved.js').then(async ({ records }) => {
      for (const id of [${T}, ${T + 86400000}, ${T + 2 * 86400000}]) await records('ride').put({ id, sum: { moving: '20:00' }, events: [], samples: Array.from({ length: 60 }, (_, i) => ({ t: id + i * 1000, watts: 150, hr: 130, rpm: 85, mph: 18 })) });
      await records('lift').put({ id: ${T + 7}, at: ${T + 7}, dayId: 'f3a', name: 'Pretend day', coached: true, minutes: 40, setsDone: 12, reps: 90, lifts: [], items: [], weights: {}, log: [] }); })`);
    await door('out');
    await p.go(`${site.url}devices.html?out`);
    await p.waitFor(`document.getElementById('google')`, 'Google’s button');
    await shot('you-out');
    await p.tap('#google');
    await p.waitFor(`/^You’re signed in/.test(document.querySelector('#devices h1')?.textContent) && /^(Done|Everything)/.test(document.getElementById('dv-said')?.textContent)`, 'signed in');
    await p.go(`${site.url}devices.html?in`);
    await p.waitFor(`/checked/.test(document.querySelector('.dv-now')?.textContent)`, 'the page, signed in');
    await shot('you-in');
    await door('in');
  }
  cdp.ws.close();
  console.log(JSON.stringify({ ok: true, out }));
} finally {
  await browser.stop();
  home.close();
  site.close?.();
}
