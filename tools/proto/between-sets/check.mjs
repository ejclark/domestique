#!/usr/bin/env node
/**
 * The try-out between two sets, looked at in a real browser: at every moment and size, is anything covered, cut off or too small, and
 * how many words are up at once? Then the sound: it is off before the first tap and runs after it. All pretend numbers.
 *   node tools/look/ask.mjs run tools/proto/between-sets/check.mjs --out "{out}" [--v road,acts,tank]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Cdp, findChrome, launch, serve } from '../../e2e/run.mjs';
import { deviceOf } from '../../look/shots.mjs';

const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const out = arg('out', '/tmp/between-sets'), looks = arg('v', 'road,tank').split(','), sizes = arg('size', '412x700,360x600,1512x780,1920x1080').split(',');
/** Where to stand: which set comes next, seconds into its rest, and what is done there. */
const MOMENTS = [
  ['start', 0, 1], ['gear-change', 1, 3], ['get-in-place', 1, 18], ['how-many-more', 2, 4], ['answered', 2, 8, "tryout.do_('left', 1)"], ['long-talk', 2, 21], ['beeps', 2, 23.6],
  ['pace', 3, 17, "tryout.do_('left', 0)"], ['hold-gear', 3, 48], ['waiting', 3, 12, "tryout.do_('left', 2); tryout.do_('wait')"], ['weight-changed', 3, 14, "tryout.do_('left', 2); document.getElementById('heavier').click()"],
  ['real-talk', 3, 13, "tryout.do_('left', 2); tryout.heard('I want to say something long about this one because the bench was in the way and I had to move it twice before I could start', false, '7')"],
  ['other-arm', 4, 2], ['deaf', 5, 4, "tryout.do_('left', 2)"], ['set-go', 2, 25.4], ['set-mid', 2, 33], ['set-over', 2, 41], ['last-open', 6, 60],
];
const LOOK = `(() => { const W = innerWidth, H = innerHeight, bad = [], seen = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && !e.closest('[hidden]') ? r : null; };
  const leaves = [...document.querySelectorAll('#app *')].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim())); let words = 0, small = 99; const text = [];
  for (const e of leaves) { const r = seen(e); if (!r) continue; const t = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data).join(' ').trim(); if (!t) continue; words += t.split(/\\s+/).length; text.push(t); const px = parseFloat(getComputedStyle(e).fontSize); small = Math.min(small, px);
    if (r.left < -1 || r.right > W + 1 || r.bottom > H + 1 || r.top < -1) bad.push('off the screen: ' + t);
    if ((e.scrollWidth > e.clientWidth + 2 || (e.scrollHeight > e.clientHeight + 6 && getComputedStyle(e).overflowY !== 'visible')) && getComputedStyle(e).display !== 'inline' && !e.closest('#you, #coach')) bad.push('cut off: ' + t);
    for (const [fx, fy] of [[.5, .5], [.12, .5], [.88, .5]]) { const x = r.left + r.width * fx, y = r.top + r.height * fy; if (x < 0 || y < 0 || x > W || y > H) continue; const hit = document.elementFromPoint(x, y); if (hit && hit !== e && !e.contains(hit) && !hit.contains(e) && !hit.closest('#road,#man,#tank')) { bad.push('covered: ' + t + ' by ' + (hit.id || hit.tagName)); break; } } }
  for (const b of document.querySelectorAll('#app button')) { const r = seen(b); if (r && (r.height < 44 || r.width < 44)) bad.push('small button: ' + b.textContent); }
  return { words, small, bad: [...new Set(bad)], text: text.join(' | '), wide: document.documentElement.scrollWidth > W + 1 }; })()`;
mkdirSync(out, { recursive: true });
const site = await serve(fileURLToPath(new URL('../../../', import.meta.url))), browser = await launch(findChrome()), cdp = await Cdp.open(browser.ws);
const rows = []; let failed = 0; const at = `${site.url}tools/proto/between-sets/index.html`; const nap = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
try {
  await Promise.all(sizes.map(async (size) => {
    const p = await cdp.page(deviceOf(size)); await p.go(at); await p.waitFor('window.tryout', 'the page'); await nap(1200);
    if (looks[0] === 'road') writeFileSync(join(out, `home.${size}.png`), Buffer.from((await p.shot({ format: 'png' })).data, 'base64'));
    for (const v of looks) for (const [name, from, sec, js] of MOMENTS) {
      await p.evaluate(`tryout.start(false, ${from}); tryout.hold(); tryout.v('${v}'); ${js ? `tryout.step(${sec} - 1); ${js}; tryout.step(1)` : `tryout.step(${sec})`}`, { userGesture: true }); await nap(90);
      const r = await p.evaluate(LOOK); rows.push({ v, size, name, ...r }); if (r.bad.length || r.wide) failed += 1;
      if (['412x700', '1512x780'].includes(size)) writeFileSync(join(out, `${v}-${name}.${size}.png`), Buffer.from((await p.shot({ format: 'png' })).data, 'base64'));
    }
    for (const id of ['off', 'end']) { await p.evaluate(id === 'off' ? "tryout.start(false, 3); tryout.step(3); document.getElementById('off').click()" : "document.getElementById('close').click(); tryout.hold(); document.getElementById('end').hidden = false"); await nap(60); writeFileSync(join(out, `sheet-${id}.${size}.png`), Buffer.from((await p.shot({ format: 'png' })).data, 'base64')); }
    if (p.errors.length) { failed += 1; console.log(size, 'errors', p.errors); }
    await p.close();
  }));
  // the sound, with a phone's rule: none before a tap. Then one moment in real time
  const p = await cdp.page(deviceOf('412x700')); await p.go(at); await p.waitFor('window.tryout', 'the page');
  const before = await p.evaluate('tryout.ac?.state ?? "none"'); const b = await p.evaluate("(() => { const r = document.querySelector('[data-from=\"4\"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()");
  await p.evaluate("document.querySelector('[data-from=\"4\"]').scrollIntoView()"); const c = await p.evaluate("(() => { const r = document.querySelector('[data-from=\"4\"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()");
  await p.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: c[0], y: c[1] }] }); await p.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await nap(1500); const t1 = await p.evaluate('[tryout.ac?.state, tryout.ac?.currentTime, tryout.f.phase, tryout.f.left]'); await nap(9000); const t2 = await p.evaluate('[tryout.ac?.state, tryout.ac?.currentTime, tryout.f.phase, tryout.f.i, tryout.f.n]');
  console.log('sound before a tap:', before, '| after one tap:', JSON.stringify(t1), '| ten seconds on:', JSON.stringify(t2), b.length ? '' : '');
  if (t1[0] !== 'running' || t2[2] !== 'set') failed += 1;
} finally { await browser.stop(); await site.close?.(); }
writeFileSync(join(out, 'rows.json'), JSON.stringify(rows, null, 1));
for (const v of looks) { const m = rows.filter((r) => r.v === v); console.log(`${v}: words up at once, middle ${m.map((r) => r.words).sort((x, y) => x - y)[m.length >> 1]}, most ${Math.max(...m.map((r) => r.words))}; smallest letters ${Math.min(...m.map((r) => r.small))} px; screens with something covered or cut ${m.filter((r) => r.bad.length).length} of ${m.length}`); }
const seen = new Set(); for (const r of rows) for (const x of r.bad) { const k = `${r.v} ${x}`; if (!seen.has(k)) { seen.add(k); console.log(`  ${r.v} ${r.size} ${r.name}: ${x}`); } }
process.exitCode = failed ? 1 : 0;
