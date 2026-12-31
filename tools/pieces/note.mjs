/** What the walks of one run meet, written down as they go, and what it comes to at the end. A walk says only where it stands. */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CATALOG } from '../../src/part-catalog.js';
import { THINGS } from './look.js';
import { mainNames } from './names.mjs';
import { ON_PURPOSE } from './on-purpose.js';
import { sorted, stops, summary } from './sort.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));

/** @param {{main?: ReturnType<typeof mainNames>, log?: (line: string) => void}} [o] main: other names than those of the main on GitHub */
export function notebook({ main, log = console.log } = {}) {
  const looks = []; let ms = 0, lost = 0;
  return {
    looks,
    /** @param {{evaluate: (code: string) => Promise<object[]>}} p an open page @param {string} where in words */
    async look(p, where) { const t = Date.now(); looks.push({ where, things: await p.evaluate(THINGS) }); ms += Date.now() - t; },
    /** Where a walk ended: a page that is gone, on its way elsewhere or doesn't answer is counted, never a failure. */
    async last(p, where) { let late; try { await Promise.race([this.look(p, where), new Promise((_, no) => { late = setTimeout(no, 5000, new Error('no answer')); })]); } catch { lost += 1; } finally { clearTimeout(late); } },
    /** All of it, sorted. @returns {{list: ReturnType<typeof sorted>, stops: string[], ms: number}} */
    judge() {
      const t = Date.now(), list = sorted(looks, { catalog: CATALOG, purpose: ON_PURPOSE, main: main ?? mainNames(ROOT) }), no = stops(list, looks);
      ms += Date.now() - t;
      log(`${summary(list, looks)}. ${no.length ? `${no.length} to settle` : 'Nothing new'}. ${(ms / 1000).toFixed(1)} s${lost ? `; ${lost} walks ended on a page that was gone` : ''}`);
      if (process.env.SHOTS) writeFileSync(join(process.env.SHOTS, 'pieces.json'), JSON.stringify({ list, looks }));
      return { list, stops: no, ms };
    },
  };
}
