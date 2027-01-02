#!/usr/bin/env node
/**
 * Layout check: no clipped or overlapping text on a Pixel 6 (coordinator review, Dec 22: "bpm" ran off the
 * Overview's edge and "rpm" across its divider). Opens a page in headless Chrome at the Pixel 6's room with
 * Chrome's bars showing (412 x 780 CSS px at 2.625x), holds still (no transitions), and for every SVG view
 * (svg.cl) reports:
 * - clipped: a text box outside its SVG or the window;
 * - overlap: two texts whose ink crosses (cap height to baseline, plus descenders), or side by side with under 4 px between;
 * - crossed: a text box that a rule, marker line, rider dot or fold mark crosses;
 * - scroll: the page taller than the window (focus views are one screen).
 * Boxes are the browser's own text boxes, so a font change is measured, not guessed. Scripted: costs no tokens.
 *
 *   node tools/layout/check.mts                   # the clusters prototype (every view, four moments) and the app's views
 *   node tools/layout/check.mts --json
 */
import { pathToFileURL } from 'node:url';
import { findChrome, serve, launch, Cdp } from '../e2e/run.mts';
import { harnessSource } from '../pixel-eval/harness.mts';
import { rideSpec, EPOCH } from '../pixel-eval/shoot.mts';
import { storageFor, RIDE, AT } from '../deploy-shots/shots.mts';

export const ROOM = { width: 412, height: 780, deviceScaleFactor: 2.625, mobile: true };

/** In-page probe: returns the problems on the page as plain objects. */
export const PROBE = `(() => {
  const out = [];
  const box = (el) => { const r = el.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
  /* texts side by side need a 4 px gap (a word run into the next reads as one); stacked ones may touch */
  const cross = (a, b, m = 2, mx = -4) => Math.min(a.r, b.r) - Math.max(a.l, b.l) > mx && Math.min(a.b, b.b) - Math.max(a.t, b.t) > m;
  const name = (el) => (el.textContent || el.getAttribute('class') || '').trim().slice(0, 24);
  const W = innerWidth, H = innerHeight;
  for (const svg of document.querySelectorAll('svg.cl')) {
    const s = box(svg);
    // a scroller round the drawing cuts at its own edge, whatever the drawing's box says (Dec 22: a gauge label lost its last digit)
    for (let e = svg.parentElement; e && e !== document.body; e = e.parentElement) if (getComputedStyle(e).overflowX !== 'visible') { const c = box(e); s.l = Math.max(s.l, c.l); s.r = Math.min(s.r, c.r); }
    const texts = [...svg.querySelectorAll('text')].filter((t) => t.textContent.trim() && getComputedStyle(t).opacity !== '0');
    // a text's ink, not its line box: from the cap height above its baseline to just under it (lower if a letter
    // hangs below), across the width the browser lays out; line boxes add leading that no eye sees
    const ink = (t) => {
      const r = box(t);
      const m = t.getScreenCTM();
      const y = Number(t.getAttribute('y'));
      const segs = [t, ...t.querySelectorAll('tspan')].map((e) => ({ fs: parseFloat(getComputedStyle(e).fontSize), txt: e === t ? [...t.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('') : e.textContent }));
      const top = Math.max(...segs.filter((g) => g.txt.trim()).map((g) => g.fs)) * 0.74;
      const bot = Math.max(...segs.filter((g) => g.txt.trim()).map((g) => g.fs * (/[gjpqy,]/.test(g.txt) ? 0.22 : 0.02)));
      return { l: r.l, r: r.r, t: m.f + m.d * (y - top), b: m.f + m.d * (y + bot) };
    };
    const boxes = texts.map(ink);
    texts.forEach((t, i) => {
      const b = boxes[i];
      if (b.l < s.l - 1 || b.r > s.r + 1 || b.t < s.t - 1 || b.b > s.b + 1 || b.l < -1 || b.r > W + 1 || b.b > H + 1) out.push({ kind: 'clipped', text: name(t), box: b });
      for (let j = i + 1; j < texts.length; j++) if (cross(b, boxes[j])) out.push({ kind: 'overlap', text: name(t), with: name(texts[j]) });
    });
    // a gauge's number stands on the middle of its gauge, whatever stands near it (Eric, Dec 22: it sat aside, pushed by "bpm")
    const big = svg.querySelector('.cl-big'), fan = svg.querySelector('.cl-track');
    if (big && fan) {
      const g = box(fan), n = document.createRange(); n.selectNodeContents(big.firstChild ?? big); // the digits alone: with a unit in the text the whole is centred and the number isn't
      const r = n.getBoundingClientRect(), k = (g.r - g.l) / 328, off = ((r.left + r.right) / 2 + k - (g.l + g.r) / 2) / k; // the trailing letter-spacing, as gaugeNumber says
      if (Math.abs(off) > 1.5) out.push({ kind: 'off centre', text: name(big), by: Math.round(off) });
    }
    const marks = [...svg.querySelectorAll('.ov-rule, .cl-link, .cl-rider, .ov-zm, .cl-chev, .rd-mark path')].filter((m) => { const st = getComputedStyle(m); return st.opacity !== '0' && st.display !== 'none' && getComputedStyle(m.parentElement).opacity !== '0'; })
      .concat([...svg.querySelectorAll('.cl-needle path')].filter((m) => box(m).b - box(m).t < 20)); // a needle lying flat; upright, its box is mostly empty
    for (const mk of marks) { const r0 = box(mk); const mb = { l: r0.l - 2, r: r0.r + 2, t: r0.t - 2, b: r0.b + 2 }; /* a hairline has no width of its own */ texts.forEach((t, i) => { if (cross(mb, boxes[i], 1, 1)) out.push({ kind: 'crossed', text: name(t), by: mk.getAttribute('class') ?? 'the needle' }); }); }
  }
  if (document.documentElement.scrollHeight > H + 1) out.push({ kind: 'scroll', height: document.documentElement.scrollHeight, room: H });
  return out;
})()`;

/** Check each page; returns {pass, results: [{page, problems}]}. */
export async function layout({ chrome = findChrome(), pages }: { chrome?: any; pages?: any } = {}) {
  if (!chrome) return { skipped: 'no Chrome found (install Chrome or set CHROME=/path/to/chrome); nothing was run' };
  const local = await serve();
  const browser = await launch(chrome);
  const cdp = await Cdp.open(browser.ws);
  const results = [];
  try {
    const paths = pages ?? defaultPages();
    let next = 0;
    // three pages at a time, results in the list's order: the check is in the gate, so its wait is everyone's
    await Promise.all(Array.from({ length: Math.min(3, paths.length) }, async () => {
      while (next < paths.length) {
        const i = next++;
        const path = paths[i];
        const open = () => cdp.page({ metrics: ROOM, touch: true, userAgent: 'layout-check', platform: 'Linux' });
        let p = await open();
        if (typeof path === 'object') {
          let problems;
          try { problems = await appView(p, local.url, path); } catch (e) {
            if (!/NetworkError|app boot/.test(e.message)) throw e; // the web font didn't arrive (Dec 25, one run in five), or its sheet never answered and the page waits for it: once more on a new page, or the text would be measured in another font. A page that can't start fails again
            await p.close();
            problems = await appView((p = await open()), local.url, path);
          }
          results[i] = { page: `app ${path.view} (${path.mode}${path.at === AT.rest ? ', rest' : path.at ? ', start' : ''})`, problems };
          await p.close();
          continue;
        }
        await p.go(`${local.url}${path}`);
        await p.waitFor(`document.querySelector('svg.cl') !== null && document.fonts.status === 'loaded'`, `${path} drawn`);
        await p.evaluate(`Promise.all(['400','600','700','800'].map((w) => document.fonts.load(w + ' 20px Inter'))).then(() => document.fonts.ready).then(() => { const s = document.createElement('style'); s.textContent = '*{transition:none!important;animation:none!important}'; document.head.append(s); window.__proto?.draw?.(); return true; })`);
        results[i] = { page: path, problems: await p.evaluate(PROBE) };
        await p.close();
      }
    }));
  } finally {
    cdp.ws.close();
    await browser.stop();
    local.close();
  }
  return { room: ROOM, pass: results.every((r) => r.problems.length === 0), results };
}

/**
 * A view in the real app mid-ride (the pixel harness's VO2 ride, on Overview until its pill is tapped), with today's controls: the probe,
 * plus the view's bottom above the controls and the controls on screen (coordinator, Dec 22: check the views fit
 * with the target bar and the Pause and Stop row, not only the prototype's empty page).
 */
async function appView(p, base, { view, mode, at = AT.focus }) {
  const storage = { ...storageFor(mode === 'hr' ? 'hr' : 'ride', 'night'), ...(view === 'riders' ? { 'ride-coach:lab': '{"partner":true}' } : {}) };
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: harnessSource({ epoch: EPOCH, storage }) });
  await p.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await p.go(`${base}ride.html`);
  await p.waitFor('Boolean(window.__px?.booted)', 'app boot');
  await p.evaluate(`window.__px.ride(${JSON.stringify(rideSpec({ ...RIDE, mode, at }))})`);
  await p.evaluate(`document.querySelector('[data-view-pill="${view}"]').click(); Promise.all(['400','600','700','800'].map((w) => document.fonts.load(w + ' 20px Inter'))).then(() => document.fonts.ready)`);
  await p.evaluate('window.__px.advance(3000, 100)');
  const problems = await p.evaluate(PROBE);
  const place = await p.evaluate(`(() => { const v = document.getElementById('cluster-view').getBoundingClientRect(); const c = document.querySelector('.controls').getBoundingClientRect(); return { view: v.bottom, top: v.top, controls: c.top, controlsBottom: c.bottom, room: innerHeight, shown: v.height > 0 }; })()`);
  const strip = await p.evaluate(`(() => { const t = document.getElementById('talk-bar')?.getBoundingClientRect(); const v = document.getElementById('cluster-view').getBoundingClientRect(); return t && t.height > 0 && t.top < v.bottom - 1 && t.bottom > v.top + 1; })()`);
  if (strip) problems.push({ kind: 'covered', text: 'the coach strip covers the view' });
  if (!place.shown) problems.push({ kind: 'missing', text: view });
  if (place.view > place.controls + 1) problems.push({ kind: 'covered', text: `view ends at ${Math.round(place.view)}, controls start at ${Math.round(place.controls)}` });
  const under = await p.evaluate(`(() => { const t = document.getElementById('talk-bar')?.getBoundingClientRect(); const b = document.getElementById('pause').getBoundingClientRect(); return t && t.height > 0 && b.bottom > t.top + 1 ? Math.round(b.bottom - t.top) : 0; })()`);
  if (under) problems.push({ kind: 'covered', text: `Pause is ${under} px under the coach strip` });
  if (place.controlsBottom > place.room + 1) problems.push({ kind: 'clipped', text: `controls end at ${Math.round(place.controlsBottom)} of ${place.room}` });
  return problems;
}

/** The app's cluster views, coached by power and by heart rate; Dial also in a rest, its target at the gauge's other end, and just after
 * the start, when a resting heart lays the needle flat beside the words (Dec 22: it ran into them on a practice ride). */
export function appPages() {
  return [...['overview', 'pwr', 'heart', 'dial', 'riders'].flatMap((view) => ['power', 'hr'].map((mode) => ({ view, mode }))), ...['power', 'hr'].map((mode) => ({ view: 'dial', mode, at: AT.rest })), { view: 'dial', mode: 'hr', at: 3 }];
}

/** Every view of the clusters prototype, folded and open, at a free-ride, an on-aim and an off-aim moment. */
export function defaultPages() {
  const out = [];
  for (const view of ['overview', 'power', 'hr']) for (const at of [60, 150, 220, 300]) out.push(`tools/proto/clusters.html?view=${view}&at=${at}&speed=0`);
  return [...out, ...appPages()];
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const r = await layout();
  if (r.skipped) console.log(`layout skipped: ${r.skipped}`);
  else if (process.argv.includes('--json')) console.log(JSON.stringify(r));
  else {
    for (const x of r.results) console.log(`${x.problems.length ? 'FAIL' : 'ok  '} ${x.page}${x.problems.map((q) => `\n     ${q.kind}: ${q.text ?? ''}${q.with ? ` x ${q.with}` : ''}${q.by ? ` by ${q.by}` : ''}${q.height ? ` ${q.height} > ${q.room}` : ''}`).join('')}`);
    process.exitCode = r.pass ? 0 : 1;
  }
}
