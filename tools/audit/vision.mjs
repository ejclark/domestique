/**
 * The measuring tools behind the page audit (run.mjs, page.mjs): how big a piece
 * of text looks from the saddle, how well two colors separate for each
 * kind of color vision, and WCAG contrast. Pure functions, tested in
 * test/audit.test.js.
 */

import { PIXEL_6 } from '../e2e/devices.mjs';

/**
 * Millimetres per CSS px on the owner's phone, the primary test device:
 * Pixel 6, 1080 px across at about 411 ppi, 2.625 device px per CSS px
 * (sources in tools/e2e/devices.mjs). Was a Pixel 7a (429 ppi) until Dec 19;
 * the 6's coarser panel draws the same CSS px about 4% larger.
 */
export const MM_PER_CSS_PX = (25.4 / PIXEL_6.ppi) * PIXEL_6.metrics.deviceScaleFactor;

/**
 * Visual angle of a line of text's capital letters, in minutes of arc.
 * ISO 9241-303 asks at least 16 for text that must be read, 20 to 22
 * preferred; 10 is a fair floor for labels you only check now and then.
 * @param {number} fontPx CSS font size
 * @param {number} distanceMm eye to screen
 * @param {number} [capRatio] cap height over font size (Space Grotesk ~0.7)
 */
export function arcmin(fontPx, distanceMm, capRatio = 0.7) {
  const capMm = fontPx * capRatio * MM_PER_CSS_PX;
  return (2 * Math.atan(capMm / 2 / distanceMm) * 180 * 60) / Math.PI;
}

/** Smallest font in CSS px whose capitals reach `minutes` at `distanceMm`. */
export function fontFor(minutes, distanceMm, capRatio = 0.7) {
  const capMm = 2 * distanceMm * Math.tan((minutes * Math.PI) / (180 * 60 * 2));
  return capMm / capRatio / MM_PER_CSS_PX;
}

/** '#rrggbb' to [r, g, b] in 0..1. */
export function hexRgb(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
}

const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const gam = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

/** WCAG relative luminance of a '#rrggbb' color. */
export function luminance(hex) {
  const [r, g, b] = hexRgb(hex).map(lin);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two '#rrggbb' colors (1 to 21). */
export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Machado et al. (2009) full-severity simulation matrices, on linear RGB. */
export const CVD = {
  normal: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  tritan: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
};

/** A '#rrggbb' color as someone with this kind of color vision sees it. */
export function simulate(hex, kind) {
  const c = hexRgb(hex).map(lin);
  const m = CVD[kind];
  const out = m.map((row) => Math.min(1, Math.max(0, row[0] * c[0] + row[1] * c[1] + row[2] * c[2])));
  return '#' + out.map((v) => Math.round(gam(v) * 255).toString(16).padStart(2, '0')).join('');
}

/** CIE L*a*b* (D65) of a '#rrggbb' color. */
export function lab(hex) {
  const [r, g, b] = hexRgb(hex).map(lin);
  const xyz = [
    (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047,
    0.2126 * r + 0.7152 * g + 0.0722 * b,
    (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883,
  ].map((t) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116));
  return [116 * xyz[1] - 16, 500 * (xyz[0] - xyz[1]), 200 * (xyz[1] - xyz[2])];
}

/** Color difference ΔE (CIE76). About 10 or more tells two swatches apart at a glance. */
export function deltaE(a, b) {
  const [l1, a1, b1] = lab(a);
  const [l2, a2, b2] = lab(b);
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
}
