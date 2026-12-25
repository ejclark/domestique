#!/usr/bin/env node
/** How light a square of a picture is, in L* (0 black, 100 white), and its hue: node tools/lifter3d/lab.mjs pic.png x y size [x y size ...] */
import { execFileSync } from 'node:child_process';
const [file, ...at] = process.argv.slice(2);
for (let i = 0; i < at.length; i += 3) {
  const [x, y, s] = at.slice(i, i + 3), b = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-vf', `crop=${s}:${s}:${x}:${y},scale=1:1:flags=area`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']);
  const [r, g, u] = [...b].map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)), f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const X = f((0.4124 * r + 0.3576 * g + 0.1805 * u) / 0.9505), Y = f(0.2126 * r + 0.7152 * g + 0.0722 * u), Z = f((0.0193 * r + 0.1192 * g + 0.9505 * u) / 1.089), A = 500 * (X - Y), B = 200 * (Y - Z);
  console.log(`${x},${y}  L ${(116 * Y - 16).toFixed(1)}  a ${A.toFixed(1)}  b ${B.toFixed(1)}  hue ${((Math.atan2(B, A) * 180) / Math.PI).toFixed(0)}`);
}
