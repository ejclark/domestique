// What to avoid between sets: the lifter keeps his place until right beside wrong can be seen there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pairOver } from '../../src/strength/pair-over.ts';
import { madeUp } from '../../tools/types/made-up.mts';

/** A place on the page, and the pictures it was given. */
const place = () => ({ hidden: true, kids: [], replaceChildren(...n) { this.kids = n; }, get firstElementChild() { return this.kids[0] ?? null; } });
const made: { loads(): void }[] & { kept?: boolean } = []; // kept: the phone has the pictures already
globalThis.document = madeUp({ createElement: () => { const on: Loose = {}, node = { setAttribute() {}, still: { naturalWidth: made.kept ? 540 : 0, addEventListener: (k, fn) => { on[k] = fn; } }, loads: () => on.load() }; made.push(node); return node; } });

test('Q: "Where did he go?" In a gym with no signal he stays and acts the mistake out; two dark panes never take his place', () => {
  const host = place();
  pairOver(host, 'db-bench'); assert.equal(host.hidden, true, 'no picture yet: he is still there');
  made.at(-1).loads(); assert.equal(host.hidden, false, 'there it is');
  pairOver(host, null); assert.equal(host.hidden, true); assert.equal(host.kids.length, 0, 'nothing kept behind him');
});
test('a picture that comes after the line has gone on shows nothing', () => {
  const host = place(); pairOver(host, 'db-bench'); const late = made.at(-1);
  pairOver(host, null); late.loads(); assert.equal(host.hidden, true);
  pairOver(host, 'rdl'); late.loads(); assert.equal(host.hidden, true, 'another lift is not shown by the first one\'s picture'); pairOver(host, null);
});
test('a picture the phone already has shows at once', () => {
  made.kept = true; const host = place(); pairOver(host, 'db-bench'); assert.equal(host.hidden, false); pairOver(host, null);
});
