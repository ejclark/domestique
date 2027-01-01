import { test } from 'node:test';
import assert from 'node:assert/strict';

/** A page whose frames come when the test says so, one piece on it, and something above that piece that can grow. */
const win = globalThis as unknown as Record<string, unknown>;
const page = { now: 0, y: 0, above: 400, frames: [] as (() => void)[] };
const piece = { getBoundingClientRect: () => ({ top: page.above - page.y }), getClientRects: () => [1] };
Object.defineProperty(globalThis, 'performance', { configurable: true, value: { now: () => page.now } });
Object.defineProperty(globalThis, 'scrollY', { configurable: true, get: () => page.y });
win.document = { getElementById: () => piece };
win.scrollTo = ({ top }: { top: number }) => { page.y = top; };
win.requestAnimationFrame = (f: () => void) => page.frames.push(f);
const { backTo } = await import('../../src/strength/spot.ts');
const frame = (ms = 16) => { page.now += ms; for (const f of page.frames.splice(0)) f(); };
const off = () => Math.abs(page.above - page.y - 100);
const begin = () => { Object.assign(page, { y: 0, above: 400, frames: [] }); backTo({ y: 300, piece: { id: 'x', at: 100 } }); };

test('Back holds the spot while things come in above it, on a phone that stands still for two seconds too', () => {
  begin(); assert.equal(off(), 0);
  for (let i = 0; i < 10; i += 1) frame(); page.above += 180; frame(); assert.equal(off(), 0, 'pictures that came in late');
  begin(); frame(); frame(2000); page.above += 180; frame(); assert.equal(off(), 0, 'a page that stood still has held nothing meanwhile');
});

test('and lets go after a second or so that could be seen', () => {
  begin(); for (let i = 0; i < 90; i += 1) frame(); page.above += 180; frame(); assert.equal(off(), 180); assert.equal(page.frames.length, 0);
});
