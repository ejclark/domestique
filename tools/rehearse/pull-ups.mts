#!/usr/bin/env node
/**
 * Workouts of a made-up lifter with a pull-up bar, and the same one without: from the tick in Equipment to the finish, by voice. PRETEND.
 *
 *   node tools/look/ask.mts run tools/rehearse/pull-ups.mts --out "{out}" --size phone,laptop,tv     (needs a browser)
 *
 * Pictures and states.json as tools/critic/states.mts leaves them. It fails when a workout doesn't get to its end, or was not what this lifter did.
 */
import { resolve } from 'node:path';
import { states, lifterSaved } from '../critic/states.mts';
import { DEFAULT_KIT } from '../../src/strength/library.ts';

const NOW = Date.UTC(2027, 1, 4, 6), KEY = 'domestique:strength:v2';
/** Five weeks in, the usual lifts known; o: what else is saved. */
const saved = (o = {}) => { const s = lifterSaved(NOW); return { ...s, [KEY]: { ...s[KEY], buddy: true, ease: false, ...o } }; };
const withBar = { kit: { ...DEFAULT_KIT, pullbar: true } };
const lift = `document.getElementById('exercise').textContent`, live = `document.getElementById('live').dataset`;
const must = async (ok, what) => { if (!await ok) throw new Error(what); };
/** Every set the page saved in this workout: "pull-up 3", in order. */
const SETS = `(async () => { const { records } = await import(new URL('src/saved.js', document.baseURI).href); const all = (await records('lift').all()).sort((a, b) => a.at - b.at); return (all.at(-1)?.log ?? []).filter((l) => l.kind === 'work').map((l) => \`\${l.ex} \${l.lower ? 'slow ' : ''}\${l.reps}\`); })()`;

/** On to the finish: every set done, every rest cut short, what is asked answered. */
async function toTheEnd(h, p) {
  for (let n = 0; n < 400 && !(await h.up('summary')); n += 1) {
    const at = await p.evaluate(`({ screen: ${live}.screen, held: ${live}.held })`);
    if (at.screen === 'set') { await h.run(16); await h.say('done'); } else if (await h.up('ask')) await h.say('two left');
    else if (at.held === 'true' || at.screen === 'ready') await h.say('ready');
    else { await h.tap('skip'); await h.run(2); }
  }
  await must(h.up('summary'), 'the workout never ended');
}
/** Start, nothing hurts, and the two easy minutes, taken or left. */
async function begin(h, p, warm = 'skip', snap = null) {
  const asks = (what) => p.evaluate(`${what}.test(document.getElementById('live').textContent)`);
  await h.tap('start'); await h.run(3);
  if (await asks('/hurting/i')) { await h.press('#ask-box .st-ask-ways button:nth-of-type(1)'); await h.run(6); }
  if (!await asks('/warm-up first/i')) return;
  await snap?.('on-warm-ask', 'You pressed Start.');
  await h.say(warm); await h.run(8); if (warm === 'skip') return;
  await snap?.('on-warm', 'You said go.');
  await must(h.until(`${live}.screen !== 'warm'`, 180), 'the warm-up never ended'); await h.run(2);
}
const count = (sets, ex) => sets.filter((s) => s.startsWith(ex)).length;

const WALKS = [
  { name: 'gear', now: NOW, path: 'strength.html#gear', saved: saved(), async go(h, snap, p) {
    const box = `document.querySelector('#gear-list [data-piece="pullbar"] label')`;
    await must(p.evaluate(`Boolean(${box})`), 'no pull-up bar among the gear');
    await p.evaluate(`(() => { const b = ${box}; b.scrollIntoView({ block: 'center' }); })()`); await h.run(1);
    await snap('gear-off', 'You own a pull-up bar and look for it in your equipment.');
    await p.evaluate(`${box}.querySelector('input').click()`, { userGesture: true }); await h.run(1);
    await snap('gear-on', 'You ticked the pull-up bar.');
    await must(p.evaluate(`/feet on the floor/i.test(${box}.textContent)`), 'no word about checking the bar');
    for (const words of ['From now on', 'Do it']) { await p.evaluate(`[...document.querySelectorAll('#gear-foot button')].find((b) => b.textContent.startsWith('${words}')).click()`, { userGesture: true }); await h.run(1); }
    await p.go(`${await p.evaluate('location.origin + location.pathname')}?look=u4a`); await p.waitFor(`document.documentElement.dataset.ready === 'strength'`, 'the page again', 60000); await p.evaluate('rehearsal.held = true, rehearsal.run(1500)');
    await snap('start', 'You open today\'s workout after ticking the bar.');
    await p.evaluate(`location.hash = '#lift-pull-up'`); await h.run(6);
    await snap('large', 'You tapped the pull-up to see how it goes.');
  } },
  { name: 'bar-on', voice: true, warmUp: true, now: NOW, path: 'strength.html?look=u4a', saved: saved(withBar), async go(h, snap, p) {
    await snap('on-start', 'You open today\'s workout. You own a pull-up bar.');
    await begin(h, p, 'go', snap);
    await snap('on-ready', 'The warm-up is over. The first lift comes now.');
    await h.toLift(/pull-up/i); await h.run(9);
    await snap('on-warm-up', 'You are in the first set.');
    await h.say('done'); await h.run(5);
    await snap('on-rest', 'You finished the warm-up on the bar and rest.');
    for (let n = 0; n < 30 && !(await p.evaluate(`${live}.screen === 'set' && /pull-up/i.test(${lift}) && !/warm/i.test(document.getElementById('live').textContent)`)); n += 1) { if (await p.evaluate(`${live}.screen === 'set'`)) { await h.run(12); await h.say('done'); } else { await h.say('ready'); await h.run(2); } }
    await h.run(9);
    await snap('on-set', 'You are in the first real set of pull-ups.');
    await h.say('done'); await h.run(4);
    if (await h.up('ask')) await h.say('two left');
    await h.toLift(/pull-up/i); await h.run(14); await h.say('done'); await h.run(3); await h.say('I got two'); await h.run(5);
    await snap('on-short', 'You meant to do three and got two.');
    await h.until(`!/bench/i.test(document.getElementById('live').textContent) || ${live}.screen === 'set'`, 60);
    await h.tap('how'); await h.run(3);
    await snap('on-how', 'You asked how a pull-up goes.');
    if (await h.up('how')) await h.tap('how');
    await h.toLift(/pull-up/i); await h.run(8);
    await snap('on-lowers', 'You could not get three, so the next set is slow lowerings.');
    await toTheEnd(h, p); await h.run(8);
    await snap('on-finish', 'You finished the workout.');
    const sets = await p.evaluate(SETS); console.log('bar on:', sets.join(', '));
    await must(count(sets, 'pull-up') === 4 && count(sets, 'pull-up slow') >= 2 && count(sets, 'db-bench') === 4 && count(sets, 'curl') === 2, `saved with the bar: ${sets.join(', ')}`);
  } },
  { name: 'bar-off', voice: true, now: NOW, path: 'strength.html?look=u4a', saved: saved(), async go(h, snap, p) {
    await snap('off-start', 'You open today\'s workout.');
    await begin(h, p); await toTheEnd(h, p); await h.run(8);
    await snap('off-finish', 'You finished the workout.');
    const sets = await p.evaluate(SETS); console.log('bar off:', sets.join(', '));
    await must(!count(sets, 'pull-up') && count(sets, 'db-bench') === 4 && count(sets, 'curl') === 4, `saved without the bar: ${sets.join(', ')}`);
  } },
  { name: 'said', voice: true, now: NOW, path: 'strength.html?look=u4a', saved: saved(), async go(h, snap, p) { // the bar told to the coach before the first set, and the page loaded again halfway, as an update does
    await begin(h, p);
    await h.say('I have a pull-up bar now'); await h.run(10);
    await snap('said-bar', 'You told the coach that you have a pull-up bar now.');
    await h.toLift(/pull-up/i); await h.run(14); await h.say('done'); await h.run(6);
    await must(h.until(`${live}.screen === 'set' && /set 1 of/i.test(document.getElementById('live').textContent) && /pull-up/i.test(${lift})`, 1).then(async (ok) => { for (let n = 0; n < 20 && !ok; n += 1) { if (await p.evaluate(`${live}.screen === 'set'`)) { await h.run(14); await h.say('done'); } else await h.say('ready'); await h.run(2); ok = await p.evaluate(`${live}.screen === 'set' && /set 1 of/i.test(document.getElementById('live').textContent) && /pull-up/i.test(${lift})`); } return ok; }), 'never got to the first set of pull-ups');
    await h.run(14); await h.say('I got two'); await h.run(2);
    if (await p.evaluate(`${live}.screen === 'set'`)) await h.say('yes'); // a laptop may have somebody else in the room: it asks "Set done, 2?"
    await h.run(4);
    const kept = `JSON.parse(localStorage.getItem('domestique:strength:open') ?? 'null')?.session`, was = await p.evaluate(`[${kept}.log.length, ${kept}.steps.filter((x) => x.lower).length]`);
    await p.go(await p.evaluate('location.href')); await p.waitFor(`document.documentElement.dataset.ready === 'strength'`, 'the page again', 60000); await p.evaluate('rehearsal.held = true, rehearsal.run(2000)');
    await snap('said-again', 'The app updated itself in the middle of your workout.');
    if (await h.up('open-go')) await h.tap('open-go');
    await h.run(3);
    await must(p.evaluate(`/pull-up|bench/i.test(document.getElementById('live').textContent)`), 'the workout was gone after the page loaded again'); const is = await p.evaluate(`[${kept}.log.length, ${kept}.steps.filter((x) => x.lower).length]`);
    await must(was[1] === 3 && String(is) === String(was), `sets and slow lowers before the page loaded again: ${was}, after: ${is}`); console.log('sets and slow lowers kept over the reload:', String(is));
    await toTheEnd(h, p); await h.run(8);
    const sets = await p.evaluate(SETS); await must(count(sets, 'pull-up') === 4 && count(sets, 'pull-up slow') === 3, `saved after the page loaded again: ${sets.join(', ')}`);
  } },
];

const a = process.argv.slice(2), opt = (f, d) => (a.includes(f) ? a[a.indexOf(f) + 1] : d);
const r = await states({ out: resolve(opt('--out', 'pull-ups')), sizes: opt('--size', 'phone,laptop,tv').split(','), walks: WALKS.filter((w) => opt('--walk', w.name).split(',').includes(w.name)) });
console.log(JSON.stringify(r, null, 1)); process.exit(r.trouble.length ? 1 : 0);
