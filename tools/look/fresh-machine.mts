#!/usr/bin/env node
/**
 * Does one command take a machine without Node from a clean clone to an app a person can use? Runs on GitHub's machine, Linux or a Mac:
 *   node tools/look/ask.mts run tools/look/fresh-machine.mts --out "{out}" [--machine mac]
 * A home folder of its own and only the system's own programs on the path; the clone is fetched, mise is installed (Homebrew on a Mac, its official npm package on Linux), and
 * `mise run start` does the rest. Then a real Chrome does one real thing in Lifting (a set, still there after a refresh) and one in a demo ride.
 */
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Cdp, findChrome, launch } from '../e2e/run.mts';
import { deviceOf } from './shots.mts';

const MISE = '2026.12.23';
const SITE = 'http://127.0.0.1:8000/';
const out = resolve(process.argv[process.argv.indexOf('--out') + 1]);
mkdirSync(out, { recursive: true });
const sha = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
const home = mkdtempSync(join(tmpdir(), 'fresh-'));
const env = { HOME: home, PATH: `${home}/.local/mise/bin:/usr/bin:/bin:/usr/sbin:/sbin`, LANG: 'en_US.UTF-8' };
const pause = (ms: number) => new Promise((ok) => { setTimeout(ok, ms); });

function step(name: string, script: string) {
  const began = Date.now();
  const said = execFileSync('/bin/bash', ['-c', script], { env, cwd: home, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();
  console.log(`${name}: ${((Date.now() - began) / 1000).toFixed(1)} s${said ? `\n  ${said}` : ''}`);
}

step('what it has', 'for x in node npm mise git curl; do echo "$x: $(command -v $x || echo none)"; done; uname -sm');
step('1 clone', `git clone -q --filter=blob:none https://github.com/ejclark/domestique.git && cd domestique && git checkout -q ${sha}`);
const arch = `${process.platform}-${process.arch}`;
// a Mac gets it as the README says; elsewhere it comes from its official npm package
step('2 get mise', process.platform === 'darwin' ? 'mkdir -p ~/.local/mise/bin && /opt/homebrew/bin/brew install --quiet mise >&2 && ln -s /opt/homebrew/bin/mise ~/.local/mise/bin/mise && mise --version' : `mkdir -p ~/.local/mise && curl -fsSL https://registry.npmjs.org/@jdxcode/mise-${arch}/-/mise-${arch}-${MISE}.tgz | tar xz -C ~/.local/mise --strip-components=1`);

const began = Date.now();
const app = spawn('/bin/bash', ['-c', 'cd domestique && exec mise run start'], { env, cwd: home, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
for (const s of [app.stdout, app.stderr]) s.on('data', (d) => process.stdout.write(`  | ${d}`));
let up = false;
while (!up && Date.now() - began < 120_000) { up = await fetch(SITE).then((r) => r.ok, () => false); await pause(100); }
console.log(`3 mise run start, until the page answers: ${up ? `${((Date.now() - began) / 1000).toFixed(1)} s` : 'never'}`);

const MAC = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const browser = await launch(process.platform === 'darwin' ? MAC : findChrome()) as { ws: string, stop: () => Promise<void> };
const cdp = await Cdp.open(browser.ws) as Cdp;
type Page = Awaited<ReturnType<Cdp['page']>>;
let bad = !up;
// with a workout under way Chrome asks "Leave site?" before a refresh, and answers nothing else until somebody says yes
(cdp as Cdp & { listeners: unknown[] }).listeners.push((m: { method: string, sessionId: string }) => { if (m.method === 'Page.javascriptDialogOpening') cdp.send('Page.handleJavaScriptDialog', { accept: true }, m.sessionId).catch(() => {}); });
setTimeout(() => { console.log('FAIL: no end after 4 minutes'); process.exit(1); }, 240_000).unref();
/** One walk on a page of its own; what it shows is kept in words and in pictures. */
async function walk(name: string, go: (p: Page, look: (at: string) => Promise<void>) => Promise<string>) {
  const p = await cdp.page(deviceOf('laptop'), { warmUp: true });
  const look = async (at: string) => {
    writeFileSync(join(out, `${name}-${at}.png`), Buffer.from((await p.shot({ format: 'png' }) as { data: string }).data, 'base64'));
    console.log(`[${name}, ${at}] ${(await p.evaluate("location.pathname + location.search + ' ' + document.body.innerText.replace(/\\s+/g, ' ').slice(0, 700)"))}`);
  };
  try { console.log(`PASS ${name}: ${await go(p, look)}`); } catch (e) { bad = true; console.log(`FAIL ${name}: ${e.message}`); await look('failed').catch(() => {}); }
  for (const e of [...p.errors, ...p.lost]) console.log(`  ${name}, not right: ${e}`);
  await p.close();
}
const seen = (id: string) => `document.getElementById('${id}')?.checkVisibility()`;

await walk('lifting', async (p, look) => {
  await p.go(SITE);
  await p.waitFor(`document.querySelector('a[href="strength.html"]')`, 'the front door');
  await pause(1500); await look('1-front-door');
  await p.tap('a[href="strength.html"]');
  await p.waitFor(`document.documentElement.dataset.ready === 'strength' && ${seen('start')} && !document.getElementById('start').disabled`, 'Lifting, ready to start');
  await pause(1500); await look('2-first-screen');
  await p.tap('#start');
  await pause(4000); await look('3-started');
  // as a lifter without a microphone: whatever the big button says, until one set of work is written down
  const sets = `(JSON.parse(localStorage.getItem('domestique:strength:open') ?? '{}').session?.log ?? []).length`;
  const pressed: string[] = [];
  for (let i = 0; i < 45 && !(await p.evaluate(sets)); i += 1) {
    const did = await p.evaluate(`(() => { const on = (x) => x?.checkVisibility() && !x.disabled; const b = [...document.querySelectorAll('button')].find((x) => on(x) && /^(No|Skip|Not sure, start light)$/.test(x.innerText.trim())) ?? ['done', 'skip'].map((id) => document.getElementById(id)).find(on); b?.click(); return b?.innerText.trim() ?? ''; })()`, { userGesture: true });
    if (did) pressed.push(did);
    await pause(2000);
  }
  await look('4-after-a-set');
  const n = await p.evaluate(sets);
  await p.send('Page.reload', {});
  await pause(4000); await look('5-after-a-refresh');
  if (!n || (await p.evaluate(sets)) < n) throw new Error(`sets written down: ${n}, after a refresh ${await p.evaluate(sets)}; pressed ${pressed.join(', ')}`);
  return `${n} set written down and still there after a refresh; pressed ${pressed.join(', ')}`;
});

await walk('ride', async (p, look) => {
  await p.go(SITE);
  await p.waitFor(`document.querySelector('.ap-big .ap-demo')`, 'the front door');
  await p.tap('.ap-big .ap-demo');
  await p.waitFor(`document.body.dataset.riding === 'true'`, 'the demo ride');
  const all = `document.body.innerText.replace(/\\s+/g, ' ')`;
  await pause(12000); const a = await p.evaluate(all); await look('1-riding');
  await pause(12000); const b = await p.evaluate(all); await look('2-riding-on');
  if (a === b) throw new Error('nothing moved in 12 s');
  return 'the demo ride runs and its numbers move';
});

await walk('sign-in', async (p, look) => {
  await p.go(SITE);
  await p.waitFor(`document.querySelector('[data-home] a')`, 'the way to sign in');
  await p.tap('[data-home] a');
  await pause(4000); await look('1-after-the-press');
  if (!(await p.evaluate(`/can’t sign in on this copy/.test(document.body.innerText) && !document.getElementById('dv-google')`))) throw new Error('it does not say where signing in works');
  return 'it says that Google signs nobody in here, and where to';
});

await walk('own-ride', async (p, look) => {
  await p.go(`${SITE}ride.html`);
  await p.waitFor(seen('setup-bike'), 'the ride page');
  await p.tap('#setup-bike');
  await pause(2500); await look('1-set-up');
  return 'see what it says';
});

await browser.stop();
try { process.kill(-app.pid, 'SIGTERM'); } catch { /* ended by itself */ }
process.exit(bad ? 1 : 0);
