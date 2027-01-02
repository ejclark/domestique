#!/usr/bin/env node
/**
 * Fidelity gate: is the live view the sketch? (Eric, Dec 21: "end results
 * must be high fidelity".) Each sketch in test/fixtures/sketches/moments.ts is
 * drawn beside the live view at the sketch's own moment, in headless Chrome
 * with the app's CSS (tools/fidelity/frame.html), both cropped to the band
 * between the view bar and the controls. Then, with no dependencies:
 * - ssim: structural similarity of the two pictures in grey (1 = identical;
 *   8 px windows), what a glance sees: shapes, edges, sizes;
 * - diff: the share of pixels whose colour differs by more than 40 of 255.
 * A sketch passes at ssim >= GATE.ssim and diff <= GATE.diff.
 * Screen: the same check on the real app on a Pixel 6 (412 x 915 at 2.625x),
 * mid-ride, with the sketch's moment drawn into the view, comparing the band
 * y 80 to 705 of the phone screen with the sketch's: placement and scale
 * count, not just the drawing. Passes at GATE.screen. Scripted so it
 * costs no tokens; test/fidelity.test.ts runs it in npm test whenever Chrome
 * is on the machine (CI has it), so a drift from the sketch fails the deploy.
 * With no sketch listed in moments.ts it says so and runs nothing: since Bars
 * left (Dec 23, ADR 0068) no view is held to a sketch.
 *
 *   node tools/fidelity/run.mts            # one line per sketch, then JSON
 *   node tools/fidelity/run.mts --out dir  # also sketch, live and diff-map PNGs
 *   node tools/fidelity/run.mts --json     # JSON only
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { findChrome, serve, launch, Cdp } from '../e2e/run.mts';
import { decodePng, encodePng } from './png.mts';
import { MOMENTS, VIEWS } from '../../test/fixtures/sketches/moments.ts';
import { PIXEL_6 } from '../e2e/devices.mts';
import { AWAKE, harnessSource } from '../pixel-eval/harness.mts';
import { rideSpec, EPOCH } from '../pixel-eval/shoot.mts';
import { storageFor, RIDE, AT } from '../deploy-shots/shots.mts';

export const GATE = { ssim: 0.995, diff: 0.005, screen: 0.99 }; // ratchet: raise as builds get closer, never lower to pass
const W = 412;
const H = 625;

/** Grey value of pixel i of an RGBA picture. */
const grey = (d, i) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];

/**
 * Compare two same-sized RGBA pictures.
 * @returns
 *   rows: the CSS-px bands (25 px, in sketch y) that differ most, worst first
 */
export function compare(a, b, scale = 1): {ssim: number, diff: number, rows: {y: number, share: number}[], map: Uint8Array} {
  const { width, height } = a;
  if (b.width !== width || b.height !== height) throw new Error('pictures differ in size');
  const C1 = (0.01 * 255) ** 2;
  const C2 = (0.03 * 255) ** 2;
  let sum = 0;
  let n = 0;
  const S = 8;
  for (let y = 0; y + S <= height; y += S) {
    for (let x = 0; x + S <= width; x += S) {
      let ma = 0, mb = 0, va = 0, vb = 0, cov = 0;
      for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
        const k = ((y + j) * width + x + i) * 4;
        const p = grey(a.data, k);
        const q = grey(b.data, k);
        ma += p; mb += q; va += p * p; vb += q * q; cov += p * q;
      }
      const N = S * S;
      ma /= N; mb /= N;
      va = va / N - ma * ma; vb = vb / N - mb * mb; cov = cov / N - ma * mb;
      sum += ((2 * ma * mb + C1) * (2 * cov + C2)) / ((ma * ma + mb * mb + C1) * (va + vb + C2));
      n++;
    }
  }
  const map = new Uint8Array(width * height * 4);
  const band = Math.round(25 * scale);
  const bands = new Array(Math.ceil(height / band)).fill(0);
  let off = 0;
  for (let i = 0; i < width * height; i++) {
    const k = i * 4;
    const d = Math.max(Math.abs(a.data[k] - b.data[k]), Math.abs(a.data[k + 1] - b.data[k + 1]), Math.abs(a.data[k + 2] - b.data[k + 2]));
    const g = grey(a.data, k) * 0.25;
    if (d > 40) {
      off++;
      bands[Math.floor(i / width / band)]++;
      map.set([255, 40, 90, 255], k);
    } else map.set([g, g, g, 255], k);
  }
  const rows = bands
    .map((c, i) => ({ y: 80 + i * 25, share: Math.round((c / (band * width)) * 1000) / 1000 }))
    .filter((r) => r.share > 0)
    .sort((p, q) => q.share - p.share)
    .slice(0, 3);
  return { ssim: Math.round((sum / n) * 10000) / 10000, diff: Math.round((off / (width * height)) * 10000) / 10000, rows, map };
}

/**
 * The last sketch row (from the top of the picture, in device pixels) with anything drawn on it. Below it the sketch is
 * empty, and the ride's controls or the coach's strip may stand there (ADR 0037).
 */
export function lastInk({ width, height, data }) {
  const at = (x, y) => (y * width + x) * 4;
  for (let y = height - 1; y >= 0; y--) {
    for (let x = 0; x < width; x++) for (let c = 0; c < 3; c++) if (Math.abs(data[at(x, y) + c] - data[at(0, height - 1) + c]) > 40) return y;
  }
  return -1;
}

/** The top rows of a picture. */
export const topOf = ({ width, data }: { width: number, data: Uint8Array }, rows: number) => ({ width, height: rows, data: data.subarray(0, rows * width * 4) });

/**
 * The sketch's band of the real phone screen against the sketch's: the app mid-ride on a Pixel 6 in the
 * view the sketch is for (VIEWS[s].lens), with the sketch's moment drawn into it.
 */
async function screen(cdp, base, s, out) {
  const p = await cdp.page({ ...PIXEL_6 });
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: harnessSource({ epoch: EPOCH, storage: { ...storageFor('ride', 'night'), 'ride-coach:view': VIEWS[s].lens } }) });
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: AWAKE });
  await p.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }, { name: 'prefers-color-scheme', value: 'dark' }] });
  await p.go(`${base}ride.html`);
  await p.waitFor('Boolean(window.__px?.booted)', 'app boot');
  await p.evaluate(`window.__px.ride(${JSON.stringify(rideSpec({ ...RIDE, at: MOMENTS[s].rest ? AT.rest : AT.focus }))})`);
  const v = VIEWS[s];
  // the sketch's moment, drawn by the same function the app calls each second
  const box = await p.evaluate(`(async () => {
    const mod = await import('./src/${v.module}');
    const m = ${JSON.stringify(MOMENTS[s])};
    const el = document.getElementById('glance');
    el.innerHTML = mod['${v.draw}']({ ...m, words: true });
    document.getElementById('effort-tap').style.visibility = 'hidden'; // the ± every view carries is newer than the sketch, and stands on empty ground
    // the drawing's text in its own font before the picture (fonts load when first used, and swap in late)
    if (document.fonts) { await Promise.all(['400', '600', '700', '800'].map((w) => document.fonts.load(w + ' 20px Inter').catch(() => null))); await document.fonts.ready; }
    const r = el.querySelector('svg').getBoundingClientRect();
    const c = document.querySelector('.controls').getBoundingClientRect();
    return { top: r.top, left: r.left, width: r.width, height: r.height, controls: c.top, end: c.bottom, screen: innerHeight };
  })()`);
  await new Promise((r) => setTimeout(r, 300));
  const k = PIXEL_6.metrics.deviceScaleFactor;
  const live = decodePng(Buffer.from((await p.shot({ format: 'png', clip: { x: 0, y: 80, width: W, height: H, scale: 1 } })).data, 'base64'));
  await p.close();
  const f = await cdp.page({ metrics: { width: 900, height: H, deviceScaleFactor: k, mobile: false }, touch: false, userAgent: 'fidelity', platform: 'Linux' });
  await f.go(`${base}tools/fidelity/frame.html?s=${s}`);
  await f.waitFor('window.__ready === true', `${s} drawn`);
  const sk = decodePng(Buffer.from((await f.shot({ format: 'png', clip: { x: 0, y: 0, width: W, height: H, scale: 1 } })).data, 'base64'));
  await f.close();
  // every mark of the sketch counts, down to its last one; nothing may stand on it, and Stop must be on the screen
  const rows = Math.min(sk.height, lastInk(sk) + 1 + Math.round(2 * k));
  const r = compare(topOf(sk, rows), topOf(live, rows), k);
  const clear = box.controls >= 80 + rows / k && box.end <= box.screen;
  if (out) writeFileSync(join(out, `${s}-screen.png`), encodePng(live));
  const place = { top: Math.round(box.top), left: Math.round(box.left), width: Math.round(box.width), height: Math.round(box.height), controlsTop: Math.round(box.controls), controlsEnd: Math.round(box.end), sketchEnd: Math.round(80 + rows / k) };
  return { pass: clear && r.ssim >= GATE.screen, ssim: r.ssim, diff: r.diff, worstRows: r.rows, place };
}

/** Run the gate on every sketch. */
export async function fidelity({ chrome = findChrome(), out, only }: { chrome?: any; out?: any; only?: any } = {}): Promise<Loose> {
  if (!chrome) return { skipped: 'no Chrome found (install Chrome or set CHROME=/path/to/chrome); nothing was run' };
  const sketches = Object.keys(MOMENTS).filter((k) => !only || k.includes(only));
  if (!sketches.length) return { skipped: 'no live view is held to a sketch now (test/fixtures/sketches/moments.ts); nothing was run' };
  const local = await serve();
  const browser = await launch(chrome);
  const cdp = await Cdp.open(browser.ws);
  const results = [];
  try {
    for (const s of sketches) {
      const p = await cdp.page({ metrics: { width: 900, height: H, deviceScaleFactor: 2, mobile: false }, touch: false, userAgent: 'fidelity', platform: 'Linux' });
      await p.go(`${local.url}tools/fidelity/frame.html?s=${s}`);
      await p.waitFor('window.__ready === true', `${s} drawn`);
      const grab = async (x) => decodePng(Buffer.from((await p.shot({ format: 'png', clip: { x, y: 0, width: W, height: H, scale: 1 } })).data, 'base64'));
      const sk = await grab(0);
      const live = await grab(440);
      const r = compare(sk, live, sk.width / W);
      const pass = r.ssim >= GATE.ssim && r.diff <= GATE.diff;
      const scr = VIEWS[s].lens !== undefined ? await screen(cdp, local.url, s, out) : null;
      results.push({ sketch: s, pass: pass && (!scr || scr.pass), ssim: r.ssim, diff: r.diff, worstRows: r.rows, ...(scr ? { screen: scr } : {}) });
      if (out) {
        mkdirSync(out, { recursive: true });
        writeFileSync(join(out, `${s}-sketch.png`), encodePng(sk));
        writeFileSync(join(out, `${s}-live.png`), encodePng(live));
        writeFileSync(join(out, `${s}-diff.png`), encodePng({ width: sk.width, height: sk.height, data: r.map }));
      }
      await p.close();
    }
  } finally {
    cdp.ws.close();
    await browser.stop();
    local.close();
  }
  return { gate: GATE, pass: results.every((r) => r.pass), results };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const flag = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined);
  const r = await fidelity({ out: flag('--out'), only: flag('--only') });
  if (r.skipped) console.log(`fidelity skipped: ${r.skipped}`);
  else if (!args.includes('--json')) {
    for (const x of r.results) {
      console.log(`${x.pass ? 'pass' : 'FAIL'} ${x.sketch}: ssim ${x.ssim} (gate ${GATE.ssim}), ${(x.diff * 100).toFixed(2)}% pixels off (gate ${GATE.diff * 100}%)${x.worstRows.length ? `; most off at sketch y ${x.worstRows.map((w) => w.y).join(', ')}` : ''}`);
      if (x.screen) console.log(`  on the phone: ssim ${x.screen.ssim} (gate ${GATE.screen}), drawing at top ${x.screen.place.top}, ${x.screen.place.width} x ${x.screen.place.height} (sketch: 80, 412 x 625), controls at ${x.screen.place.controlsTop} (sketch 705)`);
    }
  }
  console.log(JSON.stringify(r));
  process.exitCode = r.skipped || r.pass ? 0 : 1;
}
