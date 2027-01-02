/**
 * By hand, before a release while somebody's workout stands paused: begun on the live version (or on the commit their page is on), left alone after five working sets until it
 * pauses by itself, the release comes, a night goes by, and the page is loaded again. It opens as the live version would, with every set, every weight to come and its place, and goes on.
 *   node tools/look/ask.mts run tools/e2e/from-live-paused.mts [commit]
 */
import { rmSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { lifter } from '../rehearse/lifter.ts';
import { liveCheckout } from './from-live.mts';
import { check, clean, stage } from './swap.mts';

const SETS = 5;
const READY = `document.documentElement?.dataset.ready === 'strength' && window.rehearsal`;
/** All that is kept of it: the sets as they were logged, those to come, the place and the pause. */
const KEPT = `(() => { const o = JSON.parse(localStorage.getItem('domestique:strength:open') ?? 'null'), s = o?.session; return s && { day: o.dayId, at: s.i, phase: s.phase, paused: s.stillFrom !== null, log: s.log, steps: s.steps, dropped: s.dropped, chosen: s.chosen }; })()`;
const SEEN = `({ live: !document.getElementById('live').hidden, ways: ['open-go', 'left-go', 'still-go'].filter((id) => document.getElementById(id)?.getClientRects().length), front: document.getElementById('live').hidden ? document.body.innerText.replace(/\\s+/g, ' ').slice(0, 260) : '', paused: !document.getElementById('still').hidden, says: ['still-title', 'still-sub', 'still-where', 'still-go'].map((id) => document.getElementById(id).textContent), entry: document.querySelector('script[type=module][src]')?.getAttribute('src') })`;

export const pausedScenario = (serve) => ({
  name: 'a workout paused on the live version, a release, and a night',
  long: true,
  async run(p) {
    const live = await liveCheckout(), s = await stage(p, serve, live.dir, { killed: true });
    const lift = async (sets, what) => {
      p.doing = what;
      const did = await p.evaluate(`(${lifter})({ stopAt: ${sets}, maxMin: 30 })`);
      check(did.sets === sets && !did.timedOut, `${what}: ${did.sets} sets done, of ${sets}`);
      await p.evaluate('rehearsal.run(1500)');
    };
    const open = async (what) => {
      p.doing = what;
      await p.evaluate('window.old = true');
      await p.send('Page.reload');
      await p.waitFor(`!window.old && ${READY}`, what);
      for (let i = 0; i < 8 && (await p.evaluate(`document.getElementById('live').hidden && document.getElementById('still').hidden`)); i++) await p.evaluate('rehearsal.run(500)');
      return { kept: await p.evaluate(KEPT), seen: await p.evaluate(SEEN) };
    };
    const same = (was, is, what) => { for (const k of Object.keys(was)) check(JSON.stringify(was[k]) === JSON.stringify(is?.[k]), `${what}, ${k}: it was ${JSON.stringify(was[k])} and is ${JSON.stringify(is?.[k])}`); };
    try {
      await p.go(`${s.url}strength.html`);
      await p.waitFor(READY, 'the live lifting page');
      await p.evaluate(`localStorage.setItem('domestique:strength:v2', JSON.stringify({ usual: { at: Date.now(), weights: {} } }))`);
      await p.waitFor('navigator.serviceWorker.controller', 'the service worker');
      await p.go(`${s.url}strength.html?go`);
      await p.waitFor(`location.search === '?go' && ${READY}`, 'the live lifting page again');
      await p.tap('#start');
      await lift(SETS, 'on the live version');
      for (let i = 0; i < 40 && !(await p.evaluate(SEEN)).paused; i++) await p.evaluate('rehearsal.run(30000)');
      const was = await p.evaluate(KEPT), before = await p.evaluate(SEEN);
      check(before.paused && was.paused && was.log.filter((r) => r.kind === 'work').length === SETS, `not paused after ${SETS} sets: ${JSON.stringify([before, was.at, was.log.length])}`);
      for (let h = 0; h < 10; h++) await p.evaluate('rehearsal.run(600000)');
      same(was, await p.evaluate(KEPT), 'the old page, left open');
      const old = await open('the live version, loaded again'); // what the same night does with no release
      same(was, old.kept, 'the live version, loaded again');
      await s.release('bbbbbbb');
      const after = await open('the new version');
      same(was, after.kept, 'the new version');
      check(after.seen.entry !== before.entry, `still the old page: ${after.seen.entry}`);
      check(JSON.stringify([old.seen.ways, old.seen.front]) === JSON.stringify([after.seen.ways, after.seen.front]), `it opens another way than before: ${JSON.stringify([old.seen, after.seen])}`);
      check(after.seen.ways.length, `no way on with it: ${JSON.stringify(after.seen)}`);
      await p.evaluate('rehearsal.run(1500)');
      await p.tap(`#${after.seen.ways[0]}`);
      await p.evaluate('rehearsal.run(1500)');
      const on = await p.evaluate(KEPT);
      same({ log: was.log, steps: was.steps, at: was.at, dropped: was.dropped, chosen: was.chosen }, on, 'carried on');
      await lift(SETS + 2, 'on the new version');
      const then = await p.evaluate(KEPT);
      same({ log: was.log }, { log: then.log.slice(0, was.log.length) }, 'two sets later');
      await clean(p);
      return { live: live.sha, sets: was.log.length, toCome: was.steps.length - was.at - 1, paused: before.says, opens: after.seen.front, by: after.seen.ways, then: then.log.length };
    } finally {
      s.close();
      rmSync(live.dir, { recursive: true, force: true });
    }
  },
});

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  if (/^[0-9a-f]{7,40}$/.test(process.argv[2] ?? '')) process.env.LIVE_SHA = process.argv[2];
  import('./run.mts').then(async ({ e2e, serve }) => { // not awaited, as in from-live.mts
    const { results, ok } = await e2e({ scenarios: [pausedScenario(serve)] });
    for (const r of results ?? []) console.log(`${r.ok ? 'pass' : 'FAIL'}  ${r.name}  ${r.ms} ms  ${r.ok ? JSON.stringify(r.detail) : r.why}`);
    process.exit(ok && results?.length ? 0 : 1);
  });
}
