#!/usr/bin/env node
/**
 * Signing in on the owner's own laptop (ADR 0104), with the real public window and the real Google, up to the box where he would type his
 * address: nobody signs in. The laptop's server runs as he starts it, at its real port. Every page that can lead to a sign-in is opened
 * by both names of this machine; none may show Google's own button there, because Google refuses it (origin_mismatch, Dec 27).
 *
 *   node tools/look/ask.mjs run tools/rehearse/laptop-sign-in.mjs --out "{out}"                       # needs a browser and the internet
 *   … --server 31bdc9ca185b5a1aad34be48e5d49f286512aeb4    # this version's pages, still handed out by the server of that one: Terminal not started again
 */
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Cdp, findChrome, launch } from '../e2e/run.mjs';
import { MAC_LAPTOP } from '../e2e/devices.mjs';

const repo = fileURLToPath(new URL('../..', import.meta.url));
const opt = (k) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : undefined);
const out = opt('--out') ?? '.';
mkdirSync(out, { recursive: true });
const lines = [];
const say = (t) => { lines.push(t); console.log(t); };
const wrong = [];
const sleep = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
const PORT = 8765;
const PAGES = ['strength.html', 'strength.html#done', 'devices.html', 'devices.html#laptop', 'index.html', 'apps.html', 'ride.html', 'today.html'];

/** This version, with another one's server. */
function mixed(sha) {
  const dir = mkdtempSync(join(tmpdir(), 'laptop-mixed-'));
  const git = (...a) => execFileSync('git', ['-C', repo, ...a], { maxBuffer: 1 << 28 });
  try { git('cat-file', '-e', `${sha}^{commit}`); } catch { git('fetch', '-q', '--depth', '1', 'origin', sha); }
  execFileSync('tar', ['-x', '-C', dir], { input: git('archive', '--format=tar', 'HEAD') });
  writeFileSync(join(dir, 'tools/local/serve.mjs'), git('show', `${sha}:tools/local/serve.mjs`));
  return dir;
}

const root = opt('--server') ? mixed(opt('--server')) : repo;
const server = spawn('npm', ['run', 'gym', '--', '--no-claude'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'], detached: true, env: { ...process.env, HOME: mkdtempSync(join(tmpdir(), 'laptop-home-')) } });
let told = '';
for (const s of [server.stdout, server.stderr]) s.on('data', (d) => { told += d; });
for (let i = 0; i < 100 && !told.includes('Lifting is at'); i += 1) await sleep(200);
say(`npm run gym says: ${told.match(/Lifting is at \S+/)?.[0] ?? told.slice(-300)}${opt('--server') ? ` (server of ${opt('--server').slice(0, 8)}, pages of this version)` : ''}`);

/** What of signing in can be seen on the page: links and buttons, and anything of Google's. */
const SEEN = `(() => {
  const shown = (e) => e.checkVisibility() && e.getClientRects().length > 0;
  const text = (e) => e.innerText.replace(/\\s+/g, ' ').trim();
  return { at: location.href, title: document.querySelector('h1')?.innerText ?? '', ways: [...document.querySelectorAll('a, button')].filter((e) => shown(e) && /sign in|google|your account/i.test(text(e))).map((e) => text(e) + ' -> ' + (e.dataset.do ? 'button ' + e.dataset.do : e.getAttribute('href'))),
    google: [...document.querySelectorAll('script[src*="google"], iframe[src*="google"], #dv-google > *')].length, said: document.getElementById('devices')?.innerText.replace(/\\s+/g, ' ').slice(0, 260) ?? '' };
})()`;

const browser = await launch(findChrome());
try {
  const cdp = await Cdp.open(browser.ws);
  const shot = async (session, name) => writeFileSync(join(out, `${name}.png`), Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'png' }, session)).data, 'base64'));
  const save = async (p, name) => writeFileSync(join(out, `${name}.png`), Buffer.from((await p.shot({ format: 'png' })).data, 'base64'));
  let n = 0;
  for (const host of ['localhost', '127.0.0.1']) for (const page of PAGES) {
    const p = await cdp.page(MAC_LAPTOP);
    await p.go(`http://${host}:${PORT}/${page}`);
    await sleep(3000);
    const s = await p.evaluate(SEEN);
    const asked = p.requests.filter((u) => /accounts\.google\.com/.test(u));
    const own = s.google > 0 || asked.length > 0;
    if (own) wrong.push(`${host}/${page} shows Google's own button`);
    say(`${own ? 'WRONG' : 'ok   '} http://${host}:${PORT}/${page} -> ${s.at.replace(`http://`, '')} | "${s.title}" | ways in: ${s.ways.join(' ; ') || 'none'} | Google's own button: ${own ? 'YES' : 'no'}${s.said ? ` | says: ${s.said}` : ''}`);
    if (page.startsWith('devices') || page === 'strength.html') await save(p, `${String(n += 1).padStart(2, '0')}-${host}-${page.replace(/\W+/g, '-')}`);
    await p.close();
  }

  const targets = async (context) => (await cdp.send('Target.getTargets')).targetInfos.filter((t) => t.type === 'page' && t.browserContextId === context);
  const attach = async (t) => (await cdp.send('Target.attachToTarget', { targetId: t.targetId, flatten: true })).sessionId;
  const read = async (session, expression) => (await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, session)).result.value;
  const words = `(document.body?.innerText ?? '').replace(/\\s+/g, ' ').trim().slice(0, 500)`;
  const press = async (session, x, y) => { for (const type of ['mousePressed', 'mouseReleased']) await cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }, session); };

  if (!opt('--server')) {
    const p = await cdp.page(MAC_LAPTOP);
    await p.go(`http://localhost:${PORT}/strength.html`);
    await p.waitFor(`document.querySelector('[data-home] a')`, 'Sign in on the first screen');
    await p.tap('[data-home] a');
    await p.waitFor(`document.querySelector('[data-do="window"]')`, 'Sign in with Google');
    const before = (await targets(p.context)).map((t) => t.targetId);
    await p.tap('[data-do="window"]');
    let small;
    for (let i = 0; i < 60 && !small; i += 1) { await sleep(250); small = (await targets(p.context)).find((t) => !before.includes(t.targetId) && t.url.startsWith('http')); }
    if (!small) throw new Error('no window opened');
    const inside = await attach(small);
    await sleep(6000);
    say(`the window: ${small.url}`);
    say(`  it says: ${await read(inside, words)}`);
    const button = await read(inside, `(() => { const f = document.querySelector('#dv-google iframe'); if (!f) return null; const r = f.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height }; })()`);
    say(`  Google's button in it: ${button ? `${Math.round(button.w)} x ${Math.round(button.h)}` : 'NO'}`);
    if (!button) wrong.push('the window has no button of Google’s');
    await shot(inside, '30-the-window');
    say(`  Lifting says meanwhile: ${await p.evaluate(`document.getElementById('dv-said')?.textContent`)}`);
    if (button) {
      const had = (await targets(p.context)).map((t) => t.targetId);
      await press(inside, button.x, button.y);
      let google;
      for (let i = 0; i < 60 && !google; i += 1) { await sleep(250); google = (await targets(p.context)).find((t) => !had.includes(t.targetId)); }
      if (google) {
        const g = await attach(google);
        await sleep(6000);
        const now = (await targets(p.context)).find((t) => t.targetId === google.targetId);
        const text = await read(g, words);
        say(`  Google's own window: ${new URL(now.url).origin}${new URL(now.url).pathname}`);
        say(`  it says: ${text}`);
        if (/origin_mismatch|Error 400|Access blocked/i.test(text)) wrong.push('Google refuses the window');
        await shot(g, '31-google');
        await cdp.send('Target.closeTarget', { targetId: google.targetId });
      } else { say('  Google opened no window'); wrong.push('Google opened no window'); }
    }
    await cdp.send('Target.closeTarget', { targetId: small.targetId });
    await sleep(1500);
    say(`closed with nothing, Lifting says: ${await p.evaluate(`document.getElementById('dv-said')?.textContent`)}`);
    await save(p, '32-closed');
    await p.evaluate(`window.open = () => null`);
    await p.tap('[data-do="window"]');
    await sleep(500);
    say(`window blocked, Lifting says: ${await p.evaluate(`document.getElementById('dv-said')?.textContent`)}`);
    await save(p, '33-blocked');
  }
} catch (e) { wrong.push(String(e.message ?? e)); } finally {
  await browser.stop();
  try { process.kill(-server.pid, 'SIGTERM'); } catch { /* gone already */ }
}
say(wrong.length ? `WRONG: ${wrong.join('; ')}` : 'All as it should be.');
writeFileSync(join(out, 'report.txt'), `${lines.join('\n')}\n`);
process.exit(wrong.length ? 1 : 0);
