#!/usr/bin/env node
/** For a moment only: how long the pictures at the start of a rest take on a slowed page, before (HEAD~) and with the change, on one machine, turn about. Run by on.mjs. */
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = process.cwd(), was = '/tmp/before', all = { before: [], 'with it': [] };
execFileSync('git', ['worktree', 'add', '-q', '--detach', was, 'HEAD~'], { cwd: root });
const scenario = (label) => ({
  name: label, long: true,
  async run(p, base) {
    await p.send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
    await p.go(`${base}strength.html?day=easy`);
    await p.waitFor(`document.documentElement.dataset.ready === 'strength'`, 'the page');
    const wait = (ms) => p.evaluate(`new Promise((ok) => setTimeout(ok, ${ms}))`), is = (s) => `document.getElementById('live').dataset.screen === '${s}'`;
    if (await p.evaluate(`document.getElementById('buddy-row').dataset.tone !== 'off'`)) await p.tap('#buddy-row');
    await p.tap('#start');
    for (let k = 0; k < 40 && !(await p.evaluate(is('set'))); k += 1) { await wait(400); await p.evaluate(`(() => { const u = document.getElementById('usual'), a = document.getElementById('ask-box'); if (!u.hidden) document.getElementById('usual-light').click(); else if (!a.hidden) a.querySelector('button')?.click(); })()`); }
    await p.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    for (let k = 0; k < 9; k += 1) {
      await wait(900);
      const slow = await p.evaluate(`new Promise((ok) => { document.getElementById('done').click(); const out = []; let last = performance.now(); const from = last; const f = () => { const now = performance.now(); if (now - last > 90) out.push([Math.round(now - from), Math.round(now - last)]); last = now; if (now - from < 4000) requestAnimationFrame(f); else ok(out); }; requestAnimationFrame(f); })`);
      all[label].push(`rest ${k}: ${slow.map(([at, ms]) => `${ms} at ${at}`).join(', ')}`);
      if (!(await p.evaluate(is('rest')))) break;
      await p.evaluate(`document.getElementById('skip').click()`); await p.waitFor(is('set'), 'a set');
    }
    return {};
  },
});
const go = async (dir, label) => { const { e2e } = await import(pathToFileURL(join(dir, 'tools/e2e/run.mjs')).href); const r = await e2e({ scenarios: [scenario(label)] }); for (const x of r.results) if (!x.ok) console.log(label, x.why); };
for (let k = 0; k < 3; k += 1) { await go(was, 'before'); await go(root, 'with it'); }
for (const [k, v] of Object.entries(all)) console.log(`${k}\n  ${v.join('\n  ')}`);
