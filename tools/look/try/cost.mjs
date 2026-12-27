#!/usr/bin/env node
/**
 * For a moment only: what a second of the flat figure's rest costs the page, before (HEAD~) and with the change (HEAD), on one machine, turn about. Run by on.mjs, in its checkout.
 */
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [cut = ''] = process.argv.slice(2), root = process.cwd(), was = '/tmp/before';
execFileSync('git', ['worktree', 'add', '-q', '--detach', was, 'HEAD~'], { cwd: root });
const KEYS = ['ScriptDuration', 'RecalcStyleDuration', 'LayoutDuration', 'TaskDuration', 'RecalcStyleCount', 'LayoutCount'];
const scenario = (label, css) => ({
  name: label, long: true,
  async run(p, base) {
    await p.send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
    await p.go(`${base}strength.html?day=easy`);
    await p.waitFor(`document.documentElement.dataset.ready === 'strength'`, 'the page');
    if (css) await p.evaluate(css);
    const wait = (ms) => p.evaluate(`new Promise((ok) => setTimeout(ok, ${ms}))`), is = (s) => `document.getElementById('live').dataset.screen === '${s}'`;
    if (await p.evaluate(`document.getElementById('buddy-row').dataset.tone !== 'off'`)) await p.tap('#buddy-row');
    await p.tap('#start');
    for (let k = 0; k < 40 && !(await p.evaluate(is('set'))); k += 1) { await wait(400); await p.evaluate(`(() => { const u = document.getElementById('usual'), a = document.getElementById('ask-box'); if (!u.hidden) document.getElementById('usual-light').click(); else if (!a.hidden) a.querySelector('button')?.click(); })()`); }
    await p.send('Performance.enable'); await p.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const read = async () => Object.fromEntries((await p.send('Performance.getMetrics')).metrics.filter((m) => KEYS.includes(m.name)).map((m) => [m.name, m.value]));
    const out = {};
    const cost = async (what, ms) => {
      const a = await read(); const n = await p.evaluate(`new Promise((ok) => { let n = 0, s = null; const h = document.getElementById('demo-fig'), t = performance.now(); const f = () => { if (h.filmed !== s) { s = h.filmed; n += 1; } if (performance.now() - t < ${ms}) requestAnimationFrame(f); else ok(n); }; f(); })`); const b = await read();
      out[what] = [`${n} pictures`, ...KEYS.map((k) => `${k.replace('Duration', '')} ${k.endsWith('Count') ? ((b[k] - a[k]) / n).toFixed(1) : (((b[k] - a[k]) * 1000) / n).toFixed(1)}`)].join(', ');
    };
    await cost('set', 8000);
    for (let k = 0; k < 3; k += 1) { await wait(600); await p.evaluate(`document.getElementById('done').click()`); await p.waitFor(is('rest'), 'a rest'); if (k < 2) { await wait(900); await p.evaluate(`document.getElementById('skip').click()`); await p.waitFor(is('set'), 'a set'); } }
    await cost('rest, first', 6000); await cost('rest, next', 10000); await cost('rest, later', 10000);
    return out;
  },
});
const go = async (dir, label, css) => { const { e2e } = await import(pathToFileURL(join(dir, 'tools/e2e/run.mjs')).href); const r = await e2e({ scenarios: [scenario(label, css)] }); for (const x of r.results) console.log(label, x.ok ? JSON.stringify(x.detail, null, 1) : x.why); };
const off = (f) => `document.querySelector('link[href^="${f}"]').disabled = true`;
for (let k = 0; k < 2; k += 1) { await go(was, 'before'); await go(root, 'with it'); }
if (cut) for (const f of cut.split(',')) await go(root, `without ${f}`, off(f));
