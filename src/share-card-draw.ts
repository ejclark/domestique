/**
 * Draws the share card (share-card.ts) on a 1080 x 1350 canvas, the 4:5
 * portrait size social feeds show whole, and hands the picture to the phone's
 * share sheet, or to a download where the browser can't share files.
 * Colors are fixed to the night brand, so the picture looks the same however
 * the app is themed when it's made.
 */
import { ZONE_COLORS, HR_COLORS } from './ring.ts';
import { BARS } from './share-card.ts';

export const W = 1080;
export const H = 1350;
const BG = '#040a16';
const TEXT = '#dbe4f2';
const MUTED = '#6f81a3';
const LIME = '#c6ff3d';
const CYAN = '#22d3ee';
const NUM = '"Space Grotesk", ui-sans-serif, system-ui, sans-serif';
const WORDS = 'Manrope, ui-sans-serif, system-ui, sans-serif';

/** The Echelon mark, still: the rider in front lit lime, three behind in cyan. */
function mark(ctx, x, y, s) {
  const pts = [[59, 17], [89, 17], [78, 29], [48, 29]];
  ([[0, 0, LIME, 1], [-14, 17, CYAN, 1], [-28, 34, CYAN, 0.62], [-42, 51, CYAN, 0.34]] satisfies [number, number, string, number][]).forEach(([dx, dy, fill, a]) => {
    ctx.globalAlpha = a;
    ctx.fillStyle = fill;
    ctx.beginPath();
    pts.forEach(([px, py], i) => ctx[i ? 'lineTo' : 'moveTo'](x + (px + dx - 6) * s, y + (py + dy - 14) * s));
    ctx.closePath();
    ctx.fill();
  });
  ctx.globalAlpha = 1;
}

/** Wrap text into lines that fit the width. */
function wrap(ctx, text, width) {
  const lines = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > width && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** Paint the card. */
export function drawCard(ctx: CanvasRenderingContext2D, m: ReturnType<typeof import('./share-card.ts').shareModel>) {
  const pad = 80;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';

  // brand line: mark, name, date
  mark(ctx, pad, 70, 1.2);
  ctx.fillStyle = TEXT;
  ctx.font = `700 40px ${WORDS}`;
  ctx.fillText('Domestique', pad + 120, 128);
  ctx.fillStyle = MUTED;
  ctx.font = `500 32px ${WORDS}`;
  ctx.textAlign = 'right';
  ctx.fillText(m.date, W - pad, 128);
  ctx.textAlign = 'left';

  // the verdict, then what it trained
  ctx.fillStyle = TEXT;
  ctx.font = `700 68px ${WORDS}`;
  let y = 270;
  for (const line of wrap(ctx, m.title, W - 2 * pad).slice(0, 2)) {
    ctx.fillText(line, pad, y);
    y += 80;
  }
  if (m.verdict) {
    ctx.fillStyle = TEXT;
    ctx.font = `500 36px ${WORDS}`;
    ctx.fillText(m.verdict, pad, y + 6);
    y += 52;
  }
  if (m.trained) {
    ctx.fillStyle = CYAN;
    ctx.font = `500 36px ${WORDS}`;
    ctx.fillText(m.trained, pad, y + 6);
  }

  // the ride's shape: one slanted bar per slice, height its average, color its zone
  const base = 1010;
  const tall = 470;
  const step = (W - 2 * pad) / BARS;
  const colors = m.by === 'power' ? ZONE_COLORS : HR_COLORS;
  const lean = 10;
  m.bars.forEach((b, i) => {
    if (b.zone < 0 || b.h <= 0) return;
    const x = pad + i * step;
    const top = base - Math.max(6, b.h * tall);
    ctx.fillStyle = colors[b.zone];
    ctx.beginPath();
    ctx.moveTo(x + lean, top);
    ctx.lineTo(x + step - 3 + lean, top);
    ctx.lineTo(x + step - 3, base);
    ctx.lineTo(x, base);
    ctx.closePath();
    ctx.fill();
  });
  ctx.fillStyle = MUTED;
  ctx.font = `500 26px ${WORDS}`;
  ctx.fillText(`${m.by === 'power' ? 'Power' : 'Heart rate'}, start to finish, colored by zone`, pad, base + 46);

  // the numbers
  const col = (W - 2 * pad) / m.stats.length;
  m.stats.forEach(([k, v], i) => {
    const x = pad + i * col;
    ctx.fillStyle = TEXT;
    ctx.font = `600 64px ${NUM}`;
    ctx.fillText(v, x, 1170);
    ctx.fillStyle = MUTED;
    ctx.font = `500 28px ${WORDS}`;
    ctx.fillText(k, x, 1212);
  });

  ctx.fillStyle = MUTED;
  ctx.font = `500 26px ${WORDS}`;
  ctx.fillText('Rides beside you. Speaks when it counts.', pad, H - 60);
}

/** A PNG of the card. */
export async function cardBlob(m): Promise<Blob> {
  await document.fonts?.ready;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  drawCard(canvas.getContext('2d'), m);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('no image'))), 'image/png'));
}
