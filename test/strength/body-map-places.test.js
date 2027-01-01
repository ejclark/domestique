// Is what is lit where that muscle is? Eric has caught the wrong muscle lit again and again (process-audit M45 to M48); no word changes when it happens.
import test from 'node:test';
import assert from 'node:assert/strict';
import { worksSvg } from '../../src/strength/body-map.js';
import { EXERCISES } from '../../src/strength/library.js';

/** Where a muscle lies on the drawing's 200 by 366 body, by anatomy and not by the code: the side it is seen from, and the height its middle has to have. */
const AT = {
  chest: ['front', 74, 106], core: ['front', 108, 165], quads: ['front', 165, 260], biceps: ['front', 98, 140], shoulders: ['front', 70, 102],
  back: ['behind', 52, 150], 'rear-delts': ['behind', 70, 102], triceps: ['behind', 98, 140], glutes: ['behind', 160, 206], hamstrings: ['behind', 195, 262], calves: ['behind', 270, 345],
};
/** The middle height of what is lit, on the front and from behind. */
const lit = (muscle) => worksSvg([muscle]).split('</svg>').slice(0, 2).map((svg) => {
  const ys = [...svg.matchAll(/<g data-tone="works">(.*?)<\/g>/g)].flatMap(([, g]) => [...g.matchAll(/[MLQC ](-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g)].map((m) => Number(m[2])));
  return ys.length ? (Math.min(...ys) + Math.max(...ys)) / 2 : null;
});

test('every muscle lights where the body has it, on the side it is seen from', () => {
  for (const m of new Set(Object.values(EXERCISES).flatMap((x) => [...x.muscles, ...(x.also ?? [])]))) {
    assert.ok(AT[m], `${m}: say where it is, by anatomy`);
    const [side, top, foot] = AT[m], [front, behind] = lit(m), here = side === 'front' ? front : behind;
    assert.ok(here !== null && here >= top && here <= foot, `${m} lights at ${here} ${side}, and lies between ${top} and ${foot}`);
    assert.equal(side === 'front' ? behind : front, null, `${m} is lit on the other side as well`);
  }
});
