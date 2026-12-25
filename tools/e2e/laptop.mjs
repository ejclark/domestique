/** Lifting from the owner's laptop (ADR 0075): a change comes in at a rest, the workout goes on where it was, and the lift is on the disk. Claude is made up. */
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createKeeper } from '../local/keep.mjs';
import { createLocal } from '../local/serve.mjs';

const text = (id) => `document.getElementById('${id}').textContent`;
const screen = (is) => `!document.getElementById('live').hidden && document.getElementById('live').dataset.screen === '${is}'`;
const must = (ok, why) => { if (!ok) throw new Error(why); };

export const laptopScenario = {
  name: 'lifting from the laptop',
  async run(p) {
    const dir = mkdtempSync(join(tmpdir(), 'e2e-lifts-'));
    let port, local;
    for (let left = 5; ; left -= 1) { // below the ports Linux hands out by itself, and another if one is taken: 36368 was, once
      port = 20000 + Math.floor(Math.random() * 10000);
      local = createLocal({ port, keeper: createKeeper(dir), ask: async () => ({ error: 'busy' }) });
      try { await local.listen(); break; } catch (e) { if (e.code !== 'EADDRINUSE' || !left) throw e; }
    }
    try {
      await p.go(`http://localhost:${port}/strength.html?day=easy`);
      await p.waitFor(`document.documentElement.dataset.ready === 'strength'`, 'the lifting page');
      must(/Gym buddy on/.test(await p.evaluate(text('buddy-title'))) && !/chat/.test(await p.evaluate(text('buddy-title'))), 'the coach says it has nobody to think with');
      await p.tap('#buddy-row'); // by taps from here: there is no microphone
      await p.tap('#start');
      await p.waitFor(`!document.getElementById('usual').hidden`, 'what do you usually lift, before the first workout');
      await p.tap('#usual-light');
      await p.waitFor(`!document.getElementById('ask-box').hidden`, 'whether anything hurts');
      await p.evaluate('new Promise((ok) => setTimeout(ok, 700))');
      await p.tap('#ask-box button'); // "No"
      await p.waitFor(screen('set'), 'the first set');
      const lift = await p.evaluate(text('exercise'));
      await p.evaluate('globalThis.before = true');
      local.touch(['strength.css']);
      await p.waitFor(`document.querySelector('link[href*="strength.css?v="]')`, 'the new look, mid-set');
      local.touch(['src/strength/main.js']);
      await p.waitFor(`document.getElementById('local-note')`, 'word that a change waits');
      await p.evaluate('new Promise((ok) => setTimeout(ok, 1500))');
      must(await p.evaluate('globalThis.before === true'), 'the page went away in the middle of a set');
      await p.tap('#done');
      await p.waitFor(`globalThis.before !== true && ${screen('rest')}`, 'the rest again, in the new page, with no question asked'); // "Leave site?" would stop it here
      must(await p.evaluate(`document.querySelectorAll('#track [data-at="done"]').length`) === 1, 'the set just done is gone');
      must((await p.evaluate(text('next'))).toLowerCase().includes(lift.split(' ').at(-1).toLowerCase()), 'it came back to another lift'); // a rest has the short name
      await p.evaluate(`document.getElementById('finish').click(); document.getElementById('finish').click()`);
      await p.waitFor(`!document.getElementById('summary').hidden`, 'the summary');
      for (let i = 0; i < 40 && !readdirSync(dir).some((f) => f.startsWith('lift ')); i += 1) await new Promise((ok) => setTimeout(ok, 250));
      const file = readdirSync(dir).find((f) => f.startsWith('lift '));
      must(file && JSON.parse(readFileSync(join(dir, file), 'utf8')).log.length === 1, 'the lift is not on the disk, whole');
      return { back: await p.evaluate(text('sum-title')), file };
    } finally {
      local.server.closeAllConnections();
      local.server.close();
      rmSync(dir, { recursive: true, force: true });
    }
  },
};
