/** Lifting from the owner's laptop (ADR 0075): a practice takes a change at a rest and goes on where it was; a real lift ends on the version it began with, and is on the disk. Claude is made up. */
import { appendFileSync, cpSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createKeeper } from '../local/keep.mts';
import { createLocal } from '../local/serve.mts';

/** A lift's file once it is whole: keep.mts writes it as `.part` first, and a check that took that one read half a lift. */
const LIFT = /^lift .*\.json$/;
const text = (id) => `document.getElementById('${id}').textContent`;
const screen = (is) => `!document.getElementById('live').hidden && document.getElementById('live').dataset.screen === '${is}'`;
const must = (ok, why) => { if (!ok) throw new Error(why); };

/** The app from the laptop's own server, the first set of the easy day on the screen. */
async function begun(p, o: {keeper: Parameters<typeof createLocal>[0]['keeper'], practice?: boolean; root?: string}) {
  let port, local;
  for (let left = 5; ; left -= 1) { // below the ports Linux hands out by itself, and another if one is taken: 36368 was, once
    port = 20000 + Math.floor(Math.random() * 10000);
    local = createLocal({ port, ask: async () => ({ error: 'busy' }), ...o });
    try { await local.listen(); break; } catch (e) { if (e.code !== 'EADDRINUSE' || !left) throw e; }
  }
  await p.go(`http://localhost:${port}/strength.html?look=easy`);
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
  await p.evaluate('globalThis.before = true');
  return local;
}
const off = (local) => { local.server.closeAllConnections(); local.server.close(); };
const pause = (p, ms) => p.evaluate(`new Promise((ok) => setTimeout(ok, ${ms}))`);

export const laptopScenario = {
  name: 'lifting from the laptop',
  async run(p) {
    const dir = mkdtempSync(join(tmpdir(), 'e2e-lifts-'));
    let local;
    try {
      local = await begun(p, { keeper: createKeeper(dir), practice: true });
      const lift = await p.evaluate(text('exercise'));
      local.touch(['strength.css']);
      await p.waitFor(`document.querySelector('link[href*="strength.css?v="]')`, 'the new look, mid-set');
      local.touch(['src/strength/main.ts']);
      await p.waitFor(`document.getElementById('local-note')`, 'word that a change waits');
      await pause(p, 1000);
      must(await p.evaluate('globalThis.before === true'), 'the page went away in the middle of a set');
      await p.tap('#done');
      await p.waitFor(`globalThis.before !== true && ${screen('rest')}`, 'the rest again, in the new page, with no question asked'); // "Leave site?" would stop it here
      must(await p.evaluate(`document.querySelectorAll('#track [data-at="done"]').length`) === 1, 'the set just done is gone');
      must((await p.evaluate(text('next'))).toLowerCase().includes(lift.split(' ').at(-1).toLowerCase()), 'it came back to another lift'); // a rest has the short name
      await p.evaluate('globalThis.localReload = true'); // no "leave the workout?" on the way to the real one
      off(local);

      local = await begun(p, { keeper: createKeeper(dir) });
      local.touch(['strength.css']);
      local.touch(['src/strength/main.ts']);
      await pause(p, 2000); // a Done right after Go is taken for a slip
      await p.tap('#done');
      await p.waitFor(screen('rest'), 'a rest in a real lift');
      await pause(p, 1500);
      must(await p.evaluate(`globalThis.before === true && !document.querySelector('link[href*="strength.css?v="]')`), 'a new version came into a real lift');
      await p.evaluate(`document.getElementById('finish').click(); document.getElementById('finish').click()`);
      await p.waitFor(`!document.getElementById('summary').hidden`, 'the summary');
      for (let i = 0; i < 40 && !readdirSync(dir).some((f) => LIFT.test(f)); i += 1) await new Promise((ok) => setTimeout(ok, 250));
      const file = readdirSync(dir).find((f) => LIFT.test(f));
      must(file && JSON.parse(readFileSync(join(dir, file), 'utf8')).log.length === 1, 'the lift is not on the disk, whole');
      const back = await p.evaluate(text('sum-title'));
      await p.evaluate(`document.getElementById('again').click()`);
      await p.waitFor(`globalThis.before !== true && document.documentElement.dataset.ready === 'strength'`, 'the new version, on the start screen');
      return { back, file };
    } finally {
      off(local);
      rmSync(dir, { recursive: true, force: true });
    }
  },
};

/** A real lift goes on under a new look: in at a rest, out by one press, and out by itself when it hides what he needs. */
export const looksScenario = {
  name: 'new looks in a real lift, and the old ones back',
  async run(p) {
    const dir = mkdtempSync(join(tmpdir(), 'e2e-looks-'));
    const root = join(dir, 'app');
    const repo = fileURLToPath(new URL('../../', import.meta.url));
    for (const f of readdirSync(repo)) if (/\.(html|css|[jt]s|json|webmanifest)$/.test(f) || ['src', 'icons'].includes(f)) cpSync(join(repo, f), join(root, f), { recursive: true });
    const keep = join(dir, 'lifts');
    const css = (words) => appendFileSync(join(root, 'strength.css'), `\n${words}\n`);
    const edge = `getComputedStyle(document.getElementById('clock')).outlineStyle`;
    const sets = `document.querySelectorAll('#track [data-at="done"]').length`;
    let local;
    try {
      local = await begun(p, { root, keeper: createKeeper(keep) });
      css('#clock { outline: 4px dashed; }');
      local.touch(['strength.css']);
      await pause(p, 2500);
      must(await p.evaluate(edge) === 'none', 'a new look came in during a set');
      await p.tap('#done');
      await p.waitFor(screen('rest'), 'a rest in a real lift');
      await p.waitFor(`${edge} === 'dashed' && document.getElementById('old-look')`, 'the new look at the rest, and the way back beside it');
      must(await p.evaluate(`globalThis.before === true && ${sets} === 1`), 'the workout was touched');
      await p.tap('#old-look');
      must(await p.evaluate(`${edge} === 'none' && !document.getElementById('old-look') && !document.getElementById('clock').hidden`), 'one press did not bring the old look back');
      css('#clock { outline: 4px dotted; }');
      local.touch(['strength.css']);
      await pause(p, 2500);
      must(await p.evaluate(edge) === 'none', 'turned down once, and it came again');
      await p.evaluate(`document.getElementById('finish').click(); document.getElementById('finish').click()`);
      await p.waitFor(`!document.getElementById('summary').hidden`, 'the summary');
      await p.evaluate(`document.getElementById('again').click()`);
      await p.waitFor(`${edge} === 'dotted'`, 'the newest look on the start screen');
      for (let i = 0; i < 40 && !readdirSync(keep).some((f) => LIFT.test(f)); i += 1) await new Promise((ok) => setTimeout(ok, 250));
      const file = readdirSync(keep).find((f) => LIFT.test(f));
      must(file && JSON.parse(readFileSync(join(keep, file), 'utf8')).log.length === 1, 'the lift is not on the disk, whole');
      off(local);

      local = await begun(p, { root, keeper: createKeeper(keep) });
      await pause(p, 2000); // a Done right after Go is taken for a slip
      css('#clock, #next { display: none !important; }');
      await p.tap('#done');
      await p.waitFor(screen('rest'), 'a rest in the next lift');
      await pause(p, 1000);
      local.touch(['strength.css']);
      await p.waitFor(`document.getElementById('local-note')`, 'word that a bad look was taken back');
      must(await p.evaluate(`globalThis.before === true && ${sets} === 1 && getComputedStyle(document.getElementById('clock')).display !== 'none' && !document.getElementById('old-look')`), 'a look that hides the clock stayed');
      return { file };
    } finally {
      if (local) off(local);
      rmSync(dir, { recursive: true, force: true });
    }
  },
};
