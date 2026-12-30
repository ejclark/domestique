/**
 * One way to save (ADR 0065): every app goes through src/saved.js, every name is on the list in src/saved-keys.js, and a
 * key can never be sent anywhere by accident. Made-up data only.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { K, SAVED, kindOf, mayTravel } from '../src/saved-keys.js';
import { changedAt, changeTime, idbRows, memoryRows, phone, records, tab } from '../src/saved.js';
import { memoryStorage } from '../src/strength/store.js';

const ROOT = new URL('../', import.meta.url);
const read = (f) => readFileSync(new URL(f, ROOT), 'utf8');
const pages = readdirSync(ROOT).filter((f) => f.endsWith('.html'));
const code = readdirSync(new URL('src/', ROOT), { recursive: true }).filter((f) => f.endsWith('.js')).map((f) => `src/${f}`);
/** The code without its comments, which may say what they like. */
const bare = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/(^|\s)\/\/ .*$/gm, '');

const STORAGE = /\b(localStorage|sessionStorage|indexedDB|openDatabase|cookieStore)\b|document\.cookie|\bcaches\s*\.|\.getDirectory\(/;
/** Not saved names: what the page's parts call out to each other. */
/** Pages with a guard of their own that runs before any module, and so before saved.js. */
const GUARDED = ['ride.html', 'strength.html'];
const EVENTS = new Set(['domestique:booted', 'domestique:read', 'domestique:show', 'domestique:numbers', 'domestique:kept', 'domestique:came', 'domestique:round', 'domestique:set']);
/** What a file does around the door, in words; none is what we want. */
function around(src) {
  const s = bare(src);
  const names = [...s.matchAll(/['"`]((?:ride-coach|domestique):[^'"`]*)/g)].map((m) => m[1]).filter((n) => !EVENTS.has(n));
  return [...(STORAGE.exec(s)?.slice(0, 1) ?? []), ...names];
}

test('no file saves or reads around src/saved.js, or spells a saved name itself', () => {
  for (const f of [...code, ...pages]) {
    if (f === 'src/saved.js' || f === 'src/saved-keys.js') continue;
    const s = GUARDED.includes(f) ? read(f).replace(/<script id="boot-guard">[\s\S]*?<\/script>/, '') : read(f); // it runs before any module
    assert.deepEqual(around(s), [], `${f}: use phone, tab or records() from src/saved.js, and a name from its list`);
    if (!f.includes('/vendor/') && /\bK\.\w/.test(bare(s))) assert.match(s, /import \{[^}]*\bK\b[^}]*\} from '[./]+saved\.js'/, `${f}: a merge left its import of K behind`);
  }
});

test('Settings has the switch for words on the glance views, off by default, saved on this phone', () => {
  assert.match(read('ride.html'), /<input id="glance-words" type="checkbox">/, 'unchecked by default');
  assert.match(read('src/app.js'), /phone\.setItem\(WORDS_KEY, wordsBox\.checked \? 'on' : 'off'\)/);
});

test('the check sees each way round', () => {
  for (const s of ["localStorage.setItem('a', 1)", 'globalThis.sessionStorage', 'indexedDB.open(x)', "document.cookie = 'a=b'", "put('ride-coach:new', 1)", 'get(`domestique:x:${id}`)']) assert.notDeepEqual(around(s), [], s);
  assert.deepEqual(around("// localStorage\n/* 'ride-coach:x' */ addEventListener('domestique:booted', go);"), []);
  for (const f of GUARDED) assert.match(read(f), new RegExp(`id="boot-guard">[\\s\\S]*'${K.bootRetry}'`), 'the page guard’s own name is on the list');
});

test('the names a phone already holds never change, and none is there twice', () => {
  const held = 'domestique:bests domestique:boot-retry domestique:dinner domestique:dinner-test domestique:entry domestique:parts-picks domestique:parts-views domestique:steady domestique:strength:buddy domestique:strength:open domestique:strength:v2 domestique:swap domestique:tour domestique:updated-to domestique:views-added domestique:week domestique:weight ride-coach:auto-lap ride-coach:best-mph ride-coach:buzz ride-coach:cal-mph ride-coach:cal-watts ride-coach:checks ride-coach:claude ride-coach:closes ride-coach:coach ride-coach:comeback ride-coach:cue-sec ride-coach:current-log ride-coach:device: ride-coach:dragged ride-coach:feedback ride-coach:glance-words ride-coach:icu ride-coach:icu-last ride-coach:invite ride-coach:lab ride-coach:lab-mode ride-coach:level: ride-coach:open-mic ride-coach:plan ride-coach:quiz ride-coach:ride-home ride-coach:rider-name ride-coach:send-as-i-ride ride-coach:send-notes ride-coach:show-restore ride-coach:talk-log ride-coach:theme ride-coach:unfiled: ride-coach:view ride-coach:view-first ride-coach:voice-errors'.split(' ');
  const names = SAVED.map((s) => s.name);
  assert.deepEqual(held.filter((n) => !names.includes(n)), []);
  assert.equal(new Set(names).size, names.length);
  for (const s of SAVED) assert.ok(['record', 'open', 'setting', 'device', 'key', 'scratch'].includes(s.kind) && s.what, s.id);
});

test('a key, an invite, a report of what was said, or a name nobody listed may never go online', () => {
  for (const n of [K.claude, K.icu, K.invite]) assert.equal(kindOf(n), 'key', n);
  for (const n of [K.claude, K.icu, K.invite, K.talkLog, K.buddyLog, K.rideLog, K.unfiled + '2026-01-01', K.device + 'hr', K.device, 'ride-coach:claude2', 'ride-coach:icu ', '']) assert.equal(mayTravel(n), false, n);
  for (const s of SAVED) if (/\bkey\b|invite|heard/.test(s.what)) assert.equal(mayTravel(s.name), false, s.id);
  for (const n of [K.bests, K.weight, K.dinner, K.level + 'vo2']) assert.equal(mayTravel(n), true, n);
});

test('phone and tab are the browser’s own storage, looked up when used, and quiet where there is none', () => {
  const was = [globalThis.localStorage, globalThis.sessionStorage];
  try {
    globalThis.localStorage = undefined;
    assert.equal(phone.getItem(K.bests), null);
    assert.equal(phone.length, 0);
    assert.throws(() => phone.setItem(K.bests, '1'), /no localStorage/, 'a save that didn’t happen says so');
    const m = new Map([[K.unfiled + 'a', '1'], [K.bests, '2']]);
    globalThis.localStorage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k), key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; } };
    assert.deepEqual([phone.length, phone.key(0), phone.getItem(K.bests)], [2, K.unfiled + 'a', '2'], 'finding a kept ride rests on length and key');
    phone.removeItem(K.bests);
    assert.equal(m.size, 1);
    globalThis.sessionStorage = memoryStorage();
    tab.setItem(K.tour, 'x');
    assert.equal(globalThis.sessionStorage.getItem(K.tour), 'x');
  } finally {
    [globalThis.localStorage, globalThis.sessionStorage] = was;
  }
});

test('a database is always opened at version 1, the one an older page asks for, and let go after each use', async () => {
  const asked = [];
  let closed = 0;
  const tx = { objectStore: () => ({ getAll: () => ({ result: [{ id: 1 }] }) }) };
  const db = { transaction: () => { setTimeout(() => tx.oncomplete()); return tx; }, close: () => { closed += 1; } };
  const idb = { open: (...a) => { asked.push(a); const req = { result: db }; setTimeout(() => req.onsuccess()); return req; } };
  assert.deepEqual(await idbRows({ db: 'domestique-history', store: 'rides' }, idb).all(), [{ id: 1 }]);
  assert.deepEqual([asked, closed], [[['domestique-history', 1]], 1]);
});

test('a row says when it last changed, always later than before; one from an older page says so by its id or its discard', async () => {
  let now = 5000;
  const lifts = records('lift', { rows: memoryRows(), now: () => now });
  assert.equal((await lifts.put({ id: 1000, name: 'Day A' })).changed, 5000);
  now = 10; // the phone's clock was set back
  await lifts.put(await lifts.get(1000));
  assert.equal((await lifts.get(1000)).changed, 5001);
  assert.deepEqual([changedAt({ id: 7 }), changedAt({ id: 7, discarded: 9 }), changedAt({ id: 7, changed: 8, discarded: 9 }), changedAt({ id: 'me', changed: 8 }), changedAt({ id: 'me' })], [7, 9, 9, 8, 0]);
  assert.equal(changeTime(20, 10), 21);
  assert.throws(() => records('ridee'), /no such record/);
});

test('a store that stays silent on the first ask is asked once more, and a late first answer is closed, not used twice', async () => {
  let asks = 0, closed = 0, late;
  const db = { close: () => { closed += 1; }, transaction: () => { const tx = { objectStore: () => ({ getAll: () => ({ result: [{ id: 1 }] }) }) }; setTimeout(() => tx.oncomplete(), 0); return tx; } };
  const idb = { open: () => { const req = { result: db }; asks += 1; if (asks === 1) late = req; else setTimeout(() => req.onsuccess(), 0); return req; } };
  assert.deepEqual(await idbRows({ db: 'x', store: 'y' }, idb).all(), [{ id: 1 }]);
  assert.deepEqual([asks, closed], [2, 1]);
  late.onsuccess();
  assert.equal(closed, 2, 'the late one is let go of, so it blocks nobody');
});
