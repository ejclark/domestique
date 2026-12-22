/**
 * A made-up Strength activity as a watch would write it: file id, then one FIT "set" message (225) per set and rest.
 * Field numbers, types and scales from Garmin's FIT profile; the output was read back with Garmin's own SDK
 * (@garmin/fitsdk) on Dec 22, 2026: same sets, start times, lengths and reps. No real person's data.
 */
import { gzipSync } from 'node:zlib';
import { fitCrc } from '../../src/fit.js';

const EPOCH_MS = 631065600000;
const U32 = 0x86, U16 = 0x84, ENUM = 0x00;
const FILE_ID = [[0, 1, ENUM], [1, 2, U16], [2, 2, U16], [4, 4, U32]];
// timestamp, duration (ms), repetitions, weight (kg x 16), set type, start, category (three guesses), message index
const SET = [[254, 4, U32], [0, 4, U32], [3, 2, U16], [4, 2, U16], [5, 1, ENUM], [6, 4, U32], [7, 6, U16], [10, 2, U16]];

/** @param {{start: number, sec: number, reps: number|null, rest?: boolean}[]} sets start in Unix ms @returns {Uint8Array} */
export function strengthFit(sets) {
  const out = [];
  const put = (n, size) => { for (let i = 0; i < size; i++) out.push(Math.floor(n / 256 ** i) & 0xff); };
  const define = (local, global, fields) => { out.push(0x40 | local, 0, 0); put(global, 2); out.push(fields.length, ...fields.flat()); };
  const at = (ms) => Math.round((ms - EPOCH_MS) / 1000);
  define(0, 0, FILE_ID);
  out.push(0, 4); put(255, 2); put(0, 2); put(at(sets[0]?.start ?? EPOCH_MS), 4);
  define(1, 225, SET);
  sets.forEach((s, i) => {
    out.push(1);
    put(at(s.start + s.sec * 1000), 4);
    put(s.sec * 1000, 4);
    put(s.reps ?? 0xffff, 2);
    put(0xffff, 2);
    out.push(s.rest ? 0 : 1);
    put(at(s.start), 4);
    for (const c of [7, 28, 0xffff]) put(c, 2); // the watch's guesses at the lift: never read
    put(i, 2);
  });
  const head = [14, 0x20, 2132 & 0xff, 2132 >> 8, 0, 0, 0, 0, ...[...'.FIT'].map((c) => c.charCodeAt(0)), 0, 0];
  [0, 1, 2, 3].forEach((i) => { head[4 + i] = (out.length >> (8 * i)) & 0xff; });
  const hc = fitCrc(Uint8Array.from(head.slice(0, 12)));
  head[12] = hc & 0xff; head[13] = hc >> 8;
  const all = Uint8Array.from([...head, ...out]);
  const crc = fitCrc(all);
  return Uint8Array.from([...all, crc & 0xff, crc >> 8]);
}

const buffer = (u8) => u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength);
export const fitBuffer = (sets) => buffer(strengthFit(sets));
/** As intervals.icu hands files out. */
export const gzBuffer = (sets) => buffer(new Uint8Array(gzipSync(strengthFit(sets))));
