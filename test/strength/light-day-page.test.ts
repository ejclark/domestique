/** A weight made lighter on the page itself, on an ordinary day and on one where something hurts: what the next workout begins at. Made-up numbers. */
import { execFile } from 'node:child_process';
import { test, mock } from 'node:test';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { readyWhenTaught, byId, extra, storage } from './page-dom.ts';
import { KEY } from '../../src/strength/store.ts';

globalThis.fetch = async () => { throw new Error('offline'); };
const MON = new Date(2030, 0, 7, 7).getTime(), USUAL = 30, LIGHTER = 20;
mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: MON });
/** Dumbbells up to 30 for today alone, and the bench at the top of its reps for the second time: with their own there is a 35. */
const TODAY = 'other dumbbells today', borrowed = process.env.LIGHT_SCENE === TODAY;
storage.set(KEY, JSON.stringify({ ...(borrowed && { away: { at: MON, kit: { dbWeights: [10, 20, USUAL] } } }), startAt: MON - 20 * 86400000, planAt: MON, days: 4, buddy: false, gearSeen: true, usual: { at: 0, weights: {} }, superset: false, lifts: { 'db-bench': { weight: USUAL, ...(borrowed ? { reps: 12, last: 'again' } : { reps: 10, own: true }), guess: false } }, sessions: [] }));
await import('../../src/strength/main.ts');
const $ = (id: string) => byId[id];
const bench = () => JSON.parse(storage.get(KEY)).lifts['db-bench'];
const advance = (ms: number) => { for (let t = 0; t < ms; t += 250) mock.timers.tick(250); };
const buttons = () => $('ask-box').all().filter((e) => e.tagName === 'BUTTON');
const tap = (label: string) => { advance(750); const b = buttons().find((e) => e.textContent.startsWith(label)); assert.ok(b, `no "${label}" in ${buttons().map((e) => e.textContent)}`); b.click(); };
/** Every set of the bench at the lighter weight, every other as planned, and the workout done. */
function benchLighter() {
  advance(750); readyWhenTaught(mock); advance(3000);
  for (let guard = 0; guard < 80 && $('summary').hidden; guard += 1) {
    while ($('done').hidden && $('summary').hidden) { $('skip').click(); advance(750); }
    if (!$('summary').hidden) break;
    const on = $('exercise').textContent;
    $('done').click(); advance(750);
    if ($('ask').hidden && !$('set-was').hidden) $('set-was').click();
    advance(750);
    if (/bench/i.test(on) && !borrowed) for (let n = 0; n < 8 && Number($('log-weight').textContent) > LIGHTER; n += 1) extra.find((e) => e.dataset.adj === 'weight' && e.dataset.by === '-1').click();
    if (/bench/i.test(on) && borrowed) for (const by of ['1', '-1']) extra.find((e) => e.dataset.adj === 'reps' && e.dataset.by === by)?.click(); // the number is theirs, not the clock's
    if (!$('ask').hidden) $('rir-row').children[2].click();
    advance(750);
  }
}

const legsHurt = () => { tap('Leg'); tap('Any time'); tap('No'); }; // nothing today loads them, so the bench itself is as it was
/** A page each: what the lifting page holds can't be put back to its first day. */
const SCENES = {
  ordinary: () => { $('start').click(); tap('No'); },
  [TODAY]: () => { $('start').click(); tap('No'); },
  told: () => { $('start').click(); legsHurt(); },
  'told, left before a set, and begun again': () => {
    $('start').click(); legsHurt(); advance(750);
    $('leave').click(); advance(1000);
    assert.equal($('pick').hidden, false, 'the plan is back');
    $('start').click(); advance(750);
    assert.equal($('ask-box').hidden, true, 'what was answered a moment ago counts');
  },
};
if (process.env.LIGHT_SCENE) {
  SCENES[process.env.LIGHT_SCENE]();
  benchLighter();
  console.log(`bench ${bench().weight}`);
  process.exit(0);
}
/** What the page has saved for the bench once that workout is over. */
const after = (scene: keyof typeof SCENES) => new Promise<string>((ok) => {
  execFile(process.execPath, [fileURLToPath(import.meta.url)], { env: { ...process.env, LIGHT_SCENE: scene, NODE_TEST_CONTEXT: '' } }, (err, out, said) => ok(/^bench .*$/m.exec(out)?.[0] ?? `${err}${said}`));
});

test('Q: "I went lighter on the bench. What do I start at next time?" The usual weight after an ordinary day; where something hurt, the lighter one stays, also when the workout was begun again', async () => {
  const [ordinary, told, again] = await Promise.all([after('ordinary'), after('told'), after('told, left before a set, and begun again')]);
  assert.deepEqual({ ordinary, told, again }, { ordinary: `bench ${USUAL}`, told: `bench ${LIGHTER}`, again: `bench ${LIGHTER}` });
});

test('Q: "The dumbbells stopped at 30 today, and I had earned a step." Next time they are mine again: 35', async () => {
  assert.equal(await after(TODAY), 'bench 35');
});
