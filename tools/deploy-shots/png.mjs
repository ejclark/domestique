/**
 * Just enough PNG to compare two screenshots pixel by pixel, with no
 * packages: decode Chrome's 8-bit RGB/RGBA, non-interlaced PNGs to RGBA and
 * report how many pixels differ and the box around them. deploy-shots keeps
 * a before/after pair only when this says the pixels differ, and names the
 * changed rows in NOTE.md so the owner knows where to look.
 */
import { inflateSync } from 'node:zlib';

const SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

/**
 * Decode a PNG to RGBA.
 * @param {Buffer} buf
 * @returns {{width: number, height: number, data: Buffer}} data: 4 bytes a pixel, row by row
 */
export function decodePng(buf) {
  if (!buf.subarray(0, 8).equals(SIG)) throw new Error('not a PNG');
  let off = 8;
  let width = 0;
  let height = 0;
  let depth = 0;
  let type = 0;
  let interlace = 0;
  const idat = [];
  while (off < buf.length) {
    const len = buf.readUInt32BE(off);
    const kind = buf.toString('latin1', off + 4, off + 8);
    const body = buf.subarray(off + 8, off + 8 + len);
    if (kind === 'IHDR') {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      depth = body[8];
      type = body[9];
      interlace = body[12];
    } else if (kind === 'IDAT') idat.push(body);
    else if (kind === 'IEND') break;
    off += 12 + len;
  }
  if (depth !== 8 || (type !== 2 && type !== 6) || interlace) throw new Error(`unsupported PNG (depth ${depth}, type ${type}, interlace ${interlace})`);
  const bpp = type === 6 ? 4 : 3;
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * bpp;
  const cur = Buffer.alloc(stride);
  const prev = Buffer.alloc(stride);
  const data = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) {
    const row = y * (stride + 1);
    const filter = raw[row];
    for (let x = 0; x < stride; x++) {
      const v = raw[row + 1 + x];
      const a = x >= bpp ? cur[x - bpp] : 0;
      const b = prev[x];
      const c = x >= bpp ? prev[x - bpp] : 0;
      let p;
      if (filter === 0) p = v;
      else if (filter === 1) p = v + a;
      else if (filter === 2) p = v + b;
      else if (filter === 3) p = v + ((a + b) >> 1);
      else if (filter === 4) {
        const q = a + b - c;
        const pa = Math.abs(q - a);
        const pb = Math.abs(q - b);
        const pc = Math.abs(q - c);
        p = v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c);
      } else throw new Error(`bad PNG filter ${filter}`);
      cur[x] = p & 255;
    }
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4;
      data[o] = cur[x * bpp];
      data[o + 1] = cur[x * bpp + 1];
      data[o + 2] = cur[x * bpp + 2];
      data[o + 3] = bpp === 4 ? cur[x * bpp + 3] : 255;
    }
    cur.copy(prev);
  }
  return { width, height, data };
}

/**
 * How two screenshots differ.
 * @param {Buffer} a PNG @param {Buffer} b PNG
 * @returns {{same: boolean, changed: number, total: number, box: {x0: number, y0: number, x1: number, y1: number}|null, height: number, width: number, sizeChanged: boolean}}
 *   box in image pixels (inclusive); height/width of the after image
 */
export function comparePng(a, b) {
  if (a.equals(b)) {
    const { width, height } = header(b);
    return { same: true, changed: 0, total: width * height, box: null, width, height, sizeChanged: false };
  }
  const A = decodePng(a);
  const B = decodePng(b);
  const width = Math.max(A.width, B.width);
  const height = Math.max(A.height, B.height);
  let changed = 0;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -1;
  let y1 = -1;
  const px = (img, x, y) => (x < img.width && y < img.height ? img.data.readUInt32BE((y * img.width + x) * 4) : -1);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (px(A, x, y) === px(B, x, y)) continue;
      changed++;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  const sizeChanged = A.width !== B.width || A.height !== B.height;
  return { same: changed === 0, changed, total: width * height, box: changed ? { x0, y0, x1, y1 } : null, width: B.width, height: B.height, sizeChanged };
}

/** Width and height from the IHDR chunk. @param {Buffer} buf */
function header(buf) {
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}
