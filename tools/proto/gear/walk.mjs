/** The page to try, tried: the gear opened, the bench unticked, done, and the plan read back. node tools/look/ask.mjs run tools/proto/gear/walk.mjs --out "{out}" */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Cdp, findChrome, launch, serve } from '../../e2e/run.mjs';
import { deviceOf } from '../../look/shots.mjs';

const a = process.argv, out = resolve(a[a.indexOf('--out') + 1]);
mkdirSync(out, { recursive: true });
const site = await serve(resolve(fileURLToPath(new URL('../../../', import.meta.url)))), browser = await launch(findChrome()), cdp = await Cdp.open(browser.ws);
try {
  for (const size of ['412x785', 'laptop']) {
    const p = await cdp.page(deviceOf(size)), wait = () => new Promise((ok) => { setTimeout(ok, 250); });
    const press = async (t) => { const did = await p.evaluate(`(() => { const b = [...document.querySelectorAll('button, [data-piece="bench"] input')].find((n) => n.checkVisibility() && (n.type === 'checkbox' ? 'bench' : n.textContent.trim()).startsWith(${JSON.stringify(t)})); b?.click(); return Boolean(b); })()`); if (!did) throw new Error(`no ${t} at ${size}`); await wait(); };
    const shot = async (n) => writeFileSync(join(out, `${n}.${size}.png`), Buffer.from((await p.shot({ format: 'png' })).data, 'base64'));
    const plan = () => p.evaluate(`document.getElementById('plan').innerText`);
    await p.go(`${site.url}tools/proto/gear/try.html`);
    await p.waitFor(`document.querySelectorAll('#plan li').length === 5`, 'the plan'); await wait(); await shot('t0');
    await press('Your gear'); await shot('t1'); await press('bench'); await press('Until I change it'); await shot('t2');
    await press('Do it, until I change it'); await press('Back to the program'); await shot('t3');
    if (await p.evaluate(`!document.getElementById('gear').hidden`)) throw new Error('the gear stays open');
    if (!/^Dumbbell floor press/.test(await plan())) throw new Error(`the plan stayed: ${await plan()}`);
    await press('Your gear'); await press('Undo'); await press('Close');
    if (!/^Dumbbell bench press/.test(await plan())) throw new Error('undo left it out');
    if (p.errors.length) throw new Error(JSON.stringify(p.errors));
    console.log(size, 'ok');
  }
} finally { await browser.stop(); site.close(); }
