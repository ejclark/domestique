/** The big screen on the laptop's own server (docs/picks/README.md): shown by hand at once, held still when things come by themselves, his words kept over a reload, and nothing from outside. */
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createLocal } from '../local/serve.mjs';
import { pack } from '../local/tv.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const must = (ok, why) => { if (!ok) throw new Error(why); };
const pause = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
const MOCK = '<script>mock({ length: 2, knobs: { size: { of: ["Small", "Big"] } }, draw(t, k, el) { el.textContent = `${k.size} ${t.toFixed(1)}`; } })</script>';

export const bigScreenScenario = {
  name: 'the big screen',
  async run(p) {
    const root = mkdtempSync(join(tmpdir(), 'e2e-screen-')); // its own copy, so a round can arrive while it is open
    const picks = join(root, 'docs/picks');
    for (const f of ['index.html', 'screen.js', 'tv.js', 'frame.js', 'map/index.html', 'map/map.json']) { mkdirSync(dirname(join(picks, f)), { recursive: true }); cpSync(join(ROOT, 'docs/picks', f), join(picks, f)); }
    const round = (n, card) => { mkdirSync(join(picks, String(n)), { recursive: true }); writeFileSync(join(picks, `${n}/card.json`), JSON.stringify(card)); };
    round(1, [{ ask: 'Round one' }]);
    let port, local;
    for (let left = 5; ; left -= 1) {
      port = 20000 + Math.floor(Math.random() * 10000);
      local = createLocal({ port, root, practice: true, keeper: null, ask: null });
      try { await local.listen(); break; } catch (e) { if (e.code !== 'EADDRINUSE' || !left) throw e; }
    }
    const on = () => p.evaluate(`document.getElementById('q').textContent`);
    const next = () => p.evaluate(`document.getElementById('next').textContent`);
    const open = async () => { await p.go(`http://localhost:${port}/docs/picks/index.html`); await p.waitFor(`document.documentElement.dataset.ready === 'tv'`, 'the big screen'); };
    try {
      await open();
      must(await on() === 'Round one', 'the newest round is not up');

      const up = JSON.parse(await p.evaluate(`tv.show({ ask: 'Handed over', html: '<svg viewBox="0 0 9 9"><circle r="4" cx="4" cy="4"/></svg>' }, { guess: 'made-up guess', critics: 'made-up critic' }).then((r) => JSON.stringify(r))`));
      must(up.painted && up.ms < 1000 && await on() === 'Handed over', `a card by hand took ${up.ms} ms`);

      round(2, { ask: 'Came by itself' });
      await p.waitFor(`/Came by itself/.test(document.getElementById('next').textContent)`, 'the strip saying what came');
      must(await on() === 'Handed over', 'something that came by itself took the screen');
      await p.evaluate('tv.hold()');
      round(3, { ask: 'Now, it says', now: true });
      await pause(2500);
      must(await on() === 'Handed over' && !/2 more|Now, it/.test(await next()), 'held, and it still changed');
      await p.evaluate('tv.hold(false)');

      const line = JSON.parse(await p.evaluate(`tv.said('um, made up  words').then(JSON.stringify)`));
      must(line.words === 'um, made up  words' && line.on.version === up.version && line.guess && line.critics, 'his words, or what was on, are not as they were');
      must(/already seen/.test(await p.evaluate(`(() => { try { tv.before('h1', { guess: 'late' }); return ''; } catch (e) { return e.message; } })()`)), 'a guess made afterwards was taken');

      // the same thing again, better: the new one is its own, and what he says of the old one keeps the old one's guess
      const again = JSON.parse(await p.evaluate(`(async () => {
        await tv.show({ ask: 'First try', html: '<p>one' }, { id: 'twice', guess: 'one' });
        await tv.queue({ ask: 'Second try', html: '<p>two' }, { id: 'twice', guess: 'two' });
        const a = await tv.said('about the first'); await tv.show('twice'); const b = await tv.said('about the second');
        const c = await tv.said('the one before', { at: new Date(Date.parse(b.on.since) - 1).toISOString() });
        await tv.show('Not a thing').catch(() => {});
        return JSON.stringify([a, b, c].map((r) => [r.on.ask, r.guess.said]).concat([[tv.state().ask]]));
      })()`));
      must(JSON.stringify(again) === JSON.stringify([['First try', 'one'], ['Second try', 'two'], ['First try', 'one'], ['Second try']]), `two of one name got mixed up: ${JSON.stringify(again)}`);

      // asked for and overtaken: the last word wins; and a name with odd signs in it survives a reload
      await p.evaluate(`Promise.all([tv.show('1'), tv.show('map'), tv.show({ ask: 'Last asked', html: '<p>x' }, { id: '50% more' })])`);
      must(await on() === 'Last asked', 'an earlier call came in over a later one');
      await open();
      must(await on() === 'Last asked', 'a name with a % in it was lost over a reload');
      // far more than it keeps: what is on and what waits is still there after a reload
      await p.evaluate(`(async () => { await tv.queue({ ask: 'Waiting long', html: '<p>w' }); for (let i = 0; i < 60; i += 1) await tv.queue({ ask: 'q' + i, html: '<p>q' }).then(() => tv.drop('h' + 0)); })()`);
      await open();
      must(await on() === 'Last asked' && JSON.parse(await p.evaluate('JSON.stringify(tv.state().next)')).length >= 60, `things in line were lost over a reload: ${await on()}, ${await p.evaluate('tv.state().next.length')} left`);
      await p.evaluate(`tv.state().next.filter((x) => !/^\\d/.test(x)).forEach((x) => tv.drop(x))`);

      const file = pack({ ask: 'From a file', files: ['m.html'], opts: { now: true, id: 'filed' } }, () => MOCK);
      await p.evaluate(`(() => { const d = new DataTransfer(); d.items.add(new File([${JSON.stringify(file)}], 'filed.tv.json')); const i = document.getElementById('hand'); i.files = d.files; i.dispatchEvent(new Event('change')); })()`);
      await p.waitFor(`document.getElementById('q').textContent === 'From a file'`, 'the file handed over');
      await p.waitFor(`tv.state().mock?.size === 'Small'`, 'the mock-up running');
      const slow = JSON.parse(await p.evaluate(`tv.do({ speed: 0.5, size: 'Big', play: false, t: 1.5 }).then(JSON.stringify)`));
      must(slow.speed === 0.5 && slow.size === 'Big' && slow.playing === false && slow.t === 1.5, `the mock-up did not follow: ${JSON.stringify(slow)}`);
      const knobs = await p.evaluate(`(async () => { const t = new Date().toISOString(); await tv.show({ ask: 'After it', html: '<p>x' }); await new Promise((ok) => setTimeout(ok, 200)); return (await tv.said('that one', { at: t })).on.mock.size + document.getElementById('pace').textContent; })()`);
      must(knobs === 'Big', `where the mock-up stood went to the wrong thing: ${knobs}`);

      must(/another address/.test(await p.evaluate(`tv.show({ ask: 'x', picture: 'https://example.com/a.png' }).then(() => '', (e) => e.message)`)), 'an address from outside was taken');
      await p.evaluate(`tv.show({ ask: 'Reaching out', html: '<body><script>const r = []; const i = new Image(); i.onload = () => r.push("loaded"); i.onerror = () => r.push("stopped"); i.src = "https://example.com/a.png"; fetch("https://example.com").then(() => r.push("fetched"), () => r.push("stopped")); try { r.push(parent.tv ? "read" : ""); } catch { r.push("stopped"); } setTimeout(() => parent.postMessage({ tv: "mock", state: { r } }, "*"), 300)</script>' })`);
      await p.waitFor(`tv.state().mock?.r?.length === 3`, 'what a page inside could reach');
      must(await p.evaluate(`tv.state().mock.r.every((x) => x === 'stopped')`), 'a page inside reached out of its frame');

      await open(); // loaded again
      const s = JSON.parse(await p.evaluate('JSON.stringify(tv.state())'));
      must(s.ask === 'Reaching out' && s.unsaved === 5 && s.next.join() === '2-1,3-1', `a reload lost its place: ${JSON.stringify(s)}`);
      await p.evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))`);
      await p.waitFor(`document.getElementById('q').textContent === 'Came by itself'`, 'the next in line, by a key');
      return { ms: up.ms };
    } finally {
      local.server.closeAllConnections();
      local.server.close();
      rmSync(root, { recursive: true, force: true });
    }
  },
};
