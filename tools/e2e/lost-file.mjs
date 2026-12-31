/**
 * Every file the lifting page opens with, lost once on purpose: the page has to come up by itself and Start has to start. Then one that stays lost:
 * one line, a button that loads again, never round and round. Found on Dec 27: a script refused by the host left "Start" on the screen, and it did nothing.
 * The page opens with some 280 files, and losing each takes a machine four minutes. The gate loses a dozen, of every kind: a sheet, each script the page
 * names, and modules from near and far down. All of them, after a change to the guard or to how the page loads (a quarter is a good minute):
 *   node tools/look/ask.mjs run tools/e2e/lost-files.mjs --part 1/4        and 2/4, 3/4, 4/4 beside it
 */
import { launch, Cdp, findChrome } from './run.mjs';
import { pickDevices } from './devices.mjs';

const AT_ONCE = 4;
const READY = `document.documentElement?.dataset.ready === 'strength'`;
const START = `(() => { const s = document.getElementById('start'), l = document.getElementById('boot-failed'); return { word: s?.textContent, off: s?.disabled, line: Boolean(l && !l.hidden && l.getClientRects().length), pick: !document.getElementById('pick').hidden }; })()`;
/** A tap on Start leads somewhere: the start screen goes, for the workout or for the one question before the first. */
const LEFT = `document.getElementById('pick').hidden || document.getElementById('start').getClientRects().length === 0`;
const must = (ok, why) => { if (!ok) throw new Error(why); };

/** Which files are lost: the gate's dozen, or a part of all. @param {string[]} files in the order the page asked for them @param {string} html @param {{n: number, of: number}|null} part */
export function pick(files, html, part = null) {
  if (part) return files.filter((_, i) => i % part.of === part.n - 1);
  const name = (u) => new URL(u).pathname.slice(1), named = files.filter((u) => u.endsWith('.js') && html.includes(`src="${name(u)}"`)), sheets = files.filter((u) => /\.css/.test(u)), rest = files.filter((u) => /\.js/.test(u) && !named.includes(u));
  return [sheets[0], sheets.at(-1), ...named, ...Array.from({ length: 7 }, (_, i) => rest[Math.round((i * (rest.length - 1)) / 6)])];
}

/** Has the page asked for the file yet? A lift's answers load behind the ready page, a moment after it, so the look waits a little: it still has to be asked for. @param {() => number} hits */
export async function asked(hits, ms = 5000) {
  for (const end = Date.now() + ms; !hits() && Date.now() < end;) await new Promise((ok) => { setTimeout(ok, 50); });
  return hits() > 0;
}

/** A page that loses `url`: the first `times` it is asked for. */
async function losing(cdp, device, url, times) {
  const p = await cdp.page(device);
  let hit = 0, loads = 0;
  cdp.listeners.push(({ method, params }) => {
    if (method === 'Fetch.requestPaused' && params.request.url === url && params.frameId === p.frame) {
      hit += 1;
      p.send(hit <= times() ? 'Fetch.failRequest' : 'Fetch.continueRequest', { requestId: params.requestId, ...(hit <= times() && { errorReason: 'ConnectionFailed' }) }).catch(() => {});
    }
  });
  p.frame = (await p.send('Page.getFrameTree')).frameTree.frame.id;
  await p.send('Network.setBypassServiceWorker', { bypass: true }); // the worker keeps copies: here the network is all there is
  await p.send('Fetch.enable', { patterns: [{ urlPattern: url }] });
  return Object.assign(p, { hits: () => hit, reloads: () => { loads = p.requests.filter((u) => /\/strength\.html/.test(u)).length; return loads - 1; } });
}

export const lostFileScenario = {
  name: 'any file of the lifting page lost once: it comes up, and Start starts',
  here: true, // it breaks files on purpose, for a page served here
  alone: true, // a page gets 15 s to come up, and here each asks for 350 files twice: beside the heaviest checks 3 of 12 took longer, twice, with nothing wrong (Dec 28; by itself none of all 351 did)
  async run(first, base, _device, part = null) {
    const page = `${base}strength.html`, [device] = pickDevices();
    await first.send('Network.setBypassServiceWorker', { bypass: true });
    await first.go(page);
    await first.waitFor(READY, 'the lifting page');
    const files = [...new Set(first.requests.filter((u) => u.startsWith(base) && /\.(js|css)(\?|$)/.test(u)))];
    must(files.length > 60, `only ${files.length} files seen: the list is wrong`);
    const browser = await launch(findChrome()), cdp = await Cdp.open(browser.ws), bad = [], mine = pick(files, await first.evaluate(`fetch('strength.html').then((r) => r.text())`), part), left = [...mine];
    let again = 0;
    const short = (u) => u.slice(base.length);
    try {
      await Promise.all(Array.from({ length: AT_ONCE }, async () => {
        for (let url = left.shift(); url; url = left.shift()) {
          const p = await losing(cdp, device, url, () => 1);
          try {
            await p.go(page);
            await p.waitFor(READY, 'the page');
            must(await asked(p.hits), 'it was never asked for');
            const s = await p.evaluate(START);
            must(p.reloads() <= 1, `loaded again ${p.reloads()} times`);
            must(!s.off && /^Start/.test(s.word) && !s.line, `Start says ${JSON.stringify(s)}`);
            await p.tap('#start');
            await p.waitFor(LEFT, 'something to happen after a tap on Start', 5000);
            again += p.reloads();
          } catch (e) { bad.push(`${short(url)}: ${e.message}`); } finally { await p.close(); }
        }
      }));
      must(!bad.length, `${bad.length} of ${mine.length}, lost once, leave the page broken: ${bad.slice(0, 4).join('; ')}`);
      // one that stays lost, then comes back
      const own = ['src/strength/main.js', 'src/strength/session.js'], html = await first.evaluate(`fetch('strength.html').then((r) => r.text())`), [main] = [...html.matchAll(/<script type="module" src="([^"?]+)/g)].map((m) => m[1]);
      for (const name of main === own[0] ? own : [main, html.match(/<link rel="modulepreload" href="([^"]+)"/)[1]]) { // bundled, they have other names: the page's own first script, and one it can't start without
        const url = files.find((u) => short(u).split('?')[0] === name); must(url, `no ${name} among the files`);
        let times = Infinity;
        const p = await losing(cdp, device, url, () => times);
        await p.go(page);
        await p.waitFor(`document.getElementById('boot-failed')?.getClientRects().length > 0`, `the line, with ${name} gone`);
        await new Promise((ok) => { setTimeout(ok, 1000); });
        const s = await p.evaluate(START);
        must(p.reloads() === 1, `${name} gone for good: loaded again ${p.reloads()} times`);
        must(s.word === 'Load again' && !s.off, `${name} gone for good: Start says ${JSON.stringify(s)}`);
        const dead = await p.evaluate(`[...document.querySelectorAll('main button, main summary')].filter((b) => b.id !== 'start' && b.getClientRects().length).map((b) => b.id || b.textContent)`);
        must(!dead.length, `${name} gone for good: these still stand there and do nothing: ${dead.join(', ')}`);
        if (process.env.SHOTS) await import('node:fs').then(async (fs) => fs.writeFileSync(`${process.env.SHOTS}/lost-${name.split('/').pop()}.png`, Buffer.from((await p.shot({ format: 'png' })).data, 'base64')));
        times = 0;
        await p.tap('#start');
        await p.waitFor(READY, `the page, once ${name} is back`);
        must((await p.evaluate(START)).word.startsWith('Start'), 'Start is not back');
        await p.close();
      }
    } finally { cdp.ws.close(); await browser.stop(); }
    return { files: files.length, lost: mine.length, loadedAgain: again };
  },
};
