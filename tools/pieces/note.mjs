/** What the walks of one run have met so far. A walk says where it stands and hands over its page; judge.mjs sorts it. */
import { writeFileSync } from 'node:fs';
import { THINGS } from './look.js';

/** @typedef {{where: string, things: object[]}} Look */
/** One walk's looks. @returns {{looks: Look[], ms: number, look: (p: object, where: string) => Promise<void>}} */
export function notebook() {
  const book = { looks: [], ms: 0,
    async look(p, where) { const t = Date.now(); book.looks.push({ where, things: await p.evaluate(THINGS) }); book.ms += Date.now() - t; },
    /** Beside the pictures, when they are kept. */
    keep(name) { if (process.env.SHOTS) writeFileSync(`${process.env.SHOTS}/pieces-${name}.json`, JSON.stringify(book)); } };
  return book;
}
