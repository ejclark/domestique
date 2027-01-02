/** A new icon has to hold up small and beside its family (docs/palette.md, "A new icon"). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ICONS } from '../../tools/palette/marks.mts';
import { faults, measure } from '../../tools/palette/icon-look.mts';
import { skeleton } from '../../tools/palette/skeleton.mts';
import { nibOf, sweep } from '../../tools/palette/hand.ts';

test('Q: "Can I still tell what it is from across the room?" Every icon keeps its gaps, its weight and its margin', () => {
  for (const [k, icon] of Object.entries(ICONS)) assert.deepEqual(faults(measure(icon)), [], k);
});

test('Q: "Would it catch a bad one?" Two strokes that melt together, a hair line and one that runs into the edge are each named', () => {
  const drawn = (wide: number, ...s: Parameters<typeof sweep>[0][]) => ({ polys: s.flatMap((p) => sweep(p, nibOf(wide))) });
  assert.match(faults(measure(drawn(3.8, [[4, 7.2], [20, 7.2]], [[4, 12], [20, 12]], [[4, 16.8], [20, 16.8]]))).join(), /gaps fill up/);
  assert.match(faults(measure(drawn(1, [[4, 4], [20, 20]]))).join(), /thin/);
  assert.match(faults(measure(drawn(3.8, [[1.8, 12], [22.2, 12]], [[12, 4], [12, 20]]))).join(), /edge/);
});

test('Q: "Are those the right bones?" Lines, circles and arcs written the short way come out where they were drawn', () => {
  assert.deepEqual(skeleton('<path d="M4 12h16" /><line x1="1" x2="2" y1="3" y2="4" />'), [[[4, 12], [20, 12]], [[1, 3], [2, 4]]]);
  const half = skeleton('<path d="M4 12a8 8 0 0116 0" />')[0]; assert.deepEqual([half[0], half.at(-1)], [[4, 12], [20, 12]]); assert.ok(Math.min(...half.map((p: number[]) => p[1])) < 4.4, 'over the top');
  const two = skeleton('<path d="M4 12a4 4 0 0 1 8 0 4 4 0 0 1 8 0" />')[0]; assert.deepEqual(two.at(-1), [20, 12]); assert.ok(two.every(([, y]: number[]) => y <= 12.01));
});
