/** Reps from the watch on the page: from the switch, through a workout, to the card and Save, with a stand-in intervals.icu. */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { byId, startWell, storage } from './page-dom.ts';
import { ICU_KEY } from '../../src/icu.ts';
import { KEY } from '../../src/strength/store.ts';
import { gzBuffer } from './watch-fit.ts';
import { madeUp } from '../../tools/types/made-up.mts';

const said = [];
globalThis.speechSynthesis = madeUp({ speaking: false, pending: false, getVoices: () => [], resume() {}, cancel() {}, speak(u: Spoken) { said.push(u.text); u.onstart?.(); u.onend?.(); } });
globalThis.SpeechSynthesisUtterance = madeUp(class {
declare text: any; constructor(t) { this.text = t; } });
let acts = [];
let file = null;
globalThis.fetch = madeUp(async (url) => (String(url).includes('intervals.icu') ? { ok: true, status: 200, json: async () => acts, arrayBuffer: async () => file } : { ok: false }));
storage.set(ICU_KEY, JSON.stringify({ athlete: '0', key: 'made-up' }));
const T0 = Date.parse('2026-12-21T13:30:00Z');
mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: T0 });
const SKEY = 'domestique:strength:v2';
storage.set(SKEY, JSON.stringify({ ...JSON.parse(storage.get(SKEY) ?? '{}'), usual: { at: 0, weights: {} } })); // asked before (usual-ui.ts)
await import('../../src/strength/main.ts');

const $ = (id) => byId[id];
const settle = async () => { for (let i = 0; i < 20; i++) await new Promise((ok) => setImmediate(ok)); };
const advance = async (ms) => { for (let t = 0; t < ms; t += 250) mock.timers.tick(250); await settle(); };
/** The file is unzipped off the main thread, in real time: wait for the card, not for a number of turns. */
const until = async (host, words) => { for (const end = performance.now() + 10000; !words.test(host.textContent) && performance.now() < end;) await new Promise((ok) => setImmediate(ok)); };
const tap = (host, words) => host.all().find((e) => e.tagName === 'BUTTON' && words.test(e.textContent)).click();
const kept = () => JSON.parse(storage.get(KEY));

test('with intervals.icu on this phone the watch is on, and Start says so once', async () => {
  assert.equal($('watch').checked, true);
  assert.equal($('watch-pick').hidden, true, 'nothing on the start screen until there is something to bring in');
  startWell(mock);
  await advance(3000);
  assert.match(said.join(' '), /Start Strength on your watch\./);
});

test('the workout ends, the card waits, then fills itself; an odd set is fixed in a tap and saved', async () => {
  const ends = [];
  for (let k = 0; k < 200 && $('summary').hidden; k++) {
    if (!$('done').hidden) { await advance(30000); ends.push(Date.now()); $('done').click(); }
    await advance(1000);
    if ($('live').dataset.screen === 'rest') $('skip').click();
    else if (!$('ask').hidden) $('rir-row').children[2].click();
    await advance(1000);
  }
  assert.equal($('summary').hidden, false);
  assert.match(said.at(-1), /^Stop and save on your watch\. Good work\. (Next up|Next time|\w+day|Tomorrow) is /);
  assert.match($('watch-sum').textContent, /Its reps show up here by themselves/);
  const { log } = kept().watched;
  const work = log.findIndex((r) => r.kind === 'work');
  acts = [{ id: 'i1', type: 'Workout', source: 'GARMIN_CONNECT', start_date: new Date(T0).toISOString(), elapsed_time: (Date.now() - T0) / 1000 }];
  file = gzBuffer(log.map((r, i) => ({ start: r.t - 25000, sec: 22, reps: i === work ? 3 : r.reps })));
  await advance(240000);
  await until($('watch-sum'), /to check/);
  assert.match($('watch-sum').textContent, /1 set to check/);
  assert.match($('watch-sum').textContent, /The watch counted 3\. Planned/);
  const reps = kept().sessions[0].reps;
  tap($('watch-sum'), /^Use 3$/);
  assert.equal(kept().sessions[0].reps, reps, 'nothing is kept before Save');
  tap($('watch-sum'), /^Save these reps$/);
  assert.equal(kept().sessions[0].reps, reps - log[work].reps + 3);
  assert.equal(kept().watched, null);
  assert.match($('watch-sum').textContent, /^Reps saved/);
});

test('switched off, it never mentions the watch', async () => {
  $('again').click();
  $('watch').checked = false;
  $('watch').change();
  said.length = 0;
  startWell(mock);
  await advance(3000);
  assert.doesNotMatch(said.join(' '), /watch/i);
});
