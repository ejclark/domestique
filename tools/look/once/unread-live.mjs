#!/usr/bin/env node
/** Look only, not for main: the live Past rides list, with one made-up ride that the browser can't read. node tools/look/ask.mjs run tools/look/once/unread-live.mjs --out "{out}" */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Cdp, findChrome, launch } from '../../e2e/run.mjs';
import { SIZES } from '../../critic/states.mjs';

const SITE = 'https://ejclark.github.io/domestique/';
const out = resolve(process.argv[process.argv.indexOf('--out') + 1]);
mkdirSync(out, { recursive: true });
const browser = await launch(findChrome());
const wait = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
const found = {};
try {
  const cdp = await Cdp.open(browser.ws);
  const p = await cdp.page(SIZES.phone);
  await p.go(`${SITE}ride.html`);
  await p.waitFor("document.readyState === 'complete'", 'the live ride page');
  await wait(1500);
  const day = 86400000, now = Date.now(), ids = [1, 2, 3, 4].map((i) => now - i * day), bad = ids[1];
  await p.evaluate(`(async () => { const { records } = await import(new URL('src/saved.js', location.href)); const db = records('ride');
    for (const [i, id] of ${JSON.stringify(ids)}.entries()) await db.put({ id, sum: { moving: (20 + i * 10) + ':00', plan: null }, samples: [] }); return 1; })()`);
  const list = `JSON.stringify({ rides: [...document.querySelectorAll('#history > li')].map((l) => l.innerText.replace(/\\s+/g, ' ').slice(0, 90)), line: document.getElementById('history-unread')?.hidden === false ? document.getElementById('history-unread').textContent : null, saysEmpty: document.getElementById('history-empty').hidden === false })`;
  const open = async (name) => {
    await p.go(`${SITE}ride.html?look=${name}`);
    await p.waitFor("document.readyState === 'complete'", name);
    await wait(2500);
    found[name] = JSON.parse(await p.evaluate(list));
    await p.evaluate(`document.getElementById('home-note').click()`);
    await wait(1500);
    found[name].where = await p.evaluate('location.hash');
    found[name].seen = await p.evaluate(`(() => { const l = [...document.querySelectorAll('#history > li')].filter((x) => x.checkVisibility()).length; return l + ' on screen, line ' + document.getElementById('history-unread').checkVisibility(); })()`);
    await wait(500);
    writeFileSync(join(out, `${name}.png`), Buffer.from((await p.shot({ format: 'png' })).data, 'base64'));
  };
  await open('all-read');
  // what Chrome does with a row it can't read: the whole list fails, and so does that one by itself
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { const S = IDBObjectStore.prototype, get = S.get, all = S.getAll; const no = () => { throw new DOMException('Failed to read large IndexedDB value', 'DataError'); };
    S.getAll = function (...a) { return /ride/i.test(this.name + this.transaction.db.name) ? no() : all.apply(this, a); };
    S.get = function (k) { return k === ${bad} ? no() : get.call(this, k); }; })()` });
  await open('one-unreadable');
  found.build = await p.evaluate(`(document.body.innerText.match(/\\b[0-9a-f]{7} · [^\\n]{4,30}/) || document.documentElement.outerHTML.match(/\\b[0-9a-f]{7}\\b(?= ·)/) || [''])[0]`);
  found.errors = p.errors;
} finally { await browser.stop(); }
writeFileSync(join(out, 'found.json'), JSON.stringify(found, null, 1));
console.log(JSON.stringify(found, null, 1));
