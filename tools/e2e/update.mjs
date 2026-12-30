/**
 * A new version going live under an open page (ADR 0051), with the deploy's own build script: the site is built, opened,
 * then built again as a later commit in the same place, which is what a push does to a phone that has the app open.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { clear } from './swap.mjs';

const repo = fileURLToPath(new URL('../..', import.meta.url));
const COME_BACK = `document.dispatchEvent(new Event('visibilitychange'))`;
const note = `document.getElementById('update-note')`;
const inSight = `(() => { const r = ${note}.getBoundingClientRect(); return r.height >= 48 && r.top >= 0 && r.bottom <= innerHeight; })()`;

/** @param {(root: string) => Promise<{url: string, close: () => void}>} serve @param {(p: object) => Promise<void>} leaveRideOpen */
export const updateScenario = (serve, leaveRideOpen) => ({
  name: 'a new version',
  long: true,
  async run(p) {
    const out = mkdtempSync(join(tmpdir(), 'domestique-update-'));
    const release = (sha) => { clear(out); execFileSync('bash', [join(repo, '.github/workflows/build-site.sh'), repo, out, sha], { stdio: 'pipe' }); };
    release('aaaaaaa');
    const site = await serve(out);
    /** The page says which build it runs; a mark on the window is gone once it has reloaded. */
    const runs = (sha, what) => p.waitFor(`document.readyState === 'complete' && document.querySelector('[data-build]')?.textContent.startsWith('Build ${sha} \u00b7')`, `${what} to run ${sha}`);
    const stays = async (what) => {
      await p.evaluate('window.same = true');
      await p.evaluate(COME_BACK);
      await new Promise((r) => setTimeout(r, 1200));
      if (!(await p.evaluate(`window.same === true && !${note}.checkVisibility()`))) throw new Error(`${what} was interrupted by a new version`);
    };
    try {
      // a practice ride: left alone, then offered where the rider is looking, then taken on coming back
      await p.go(`${site.url}ride.html`);
      await runs('aaaaaaa', 'the start screen');
      await p.evaluate(`document.getElementById('demo').click()`);
      await p.waitFor(`document.body.dataset.riding === 'true'`, 'the practice ride');
      release('bbbbbbb');
      await stays('a practice ride');
      await p.evaluate(`document.getElementById('start').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, button: 0, isPrimary: true }))`);
      await p.waitFor(`document.body.dataset.riding === 'false'`, 'the ride to stop');
      await p.waitFor(`${note}.checkVisibility()`, 'the offer once the ride is over', 5000);
      await new Promise((r) => setTimeout(r, 1000)); // the page has scrolled to the summary
      if (!(await p.evaluate(inSight))) throw new Error('the offer is off the screen after a ride');
      await p.evaluate(COME_BACK);
      await runs('bbbbbbb', 'the app, on coming back');
      // a ride left open is still there, with Resume, on the new version
      await leaveRideOpen(p);
      await p.go(`${site.url}ride.html?open`);
      const waiting = `document.querySelector('#finish .fin-main')?.textContent === 'Resume'`;
      await p.waitFor(waiting, 'the open ride');
      release('ccccccc');
      await p.evaluate(COME_BACK);
      await runs('ccccccc', 'the app with a ride open');
      await p.waitFor(waiting, 'the open ride, after the update');
      // the lifting page, and a lift
      await p.go(`${site.url}strength.html`);
      await runs('ccccccc', 'the lifting page');
      release('ddddddd');
      await p.evaluate(COME_BACK);
      await runs('ddddddd', 'the lifting page, on coming back');
      await p.evaluate(`document.getElementById('show').click()`);
      await p.waitFor(`!document.getElementById('live').hidden`, 'the made-up lift');
      release('eeeeeee');
      await stays('a lift');
      // Today
      await p.go(`${site.url}today.html`);
      await runs('eeeeeee', 'the Today page');
      release('fffffff');
      await p.evaluate(COME_BACK);
      await runs('fffffff', 'the Today page, on coming back');
      return { note: 'ride, open ride, lift, Today' };
    } finally {
      site.close();
      rmSync(out, { recursive: true, force: true });
    }
  },
});
