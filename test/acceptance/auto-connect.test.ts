/** "I put on my heart rate monitor and it just detects it and wires it up" (Eric, Dec 22): a known sensor needs no tap, awake or not. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { SensorLink } from '../../src/sensors.ts';
import { checkState, rowView, readiness } from '../../src/preflight.ts';

/** A strap that answers from the nth try on. */
function strap(id, answersAt = 1) {
  const dev: EventTarget & Loose = new EventTarget();
  const ch = Object.assign(new EventTarget(), { startNotifications: async () => {} });
  dev.tries = 0;
  dev.gatt = { connected: false, disconnect() { this.connected = false; },
    async connect() {
      dev.tries += 1;
      if (dev.tries < answersAt) throw new Error('out of range');
      dev.gatt.connected = true;
      return { getPrimaryService: async () => ({ getCharacteristic: async () => ch }) };
    } };
  return Object.assign(dev, { id, name: 'Strap', ch });
}
function link(devices) {
  Object.defineProperty(globalThis.navigator, 'bluetooth', { value: devices && { getDevices: async () => devices }, configurable: true });
  const seen = [];
  const l = new SensorLink('hr', { onData() {}, onStatus: (s) => seen.push(s) });
  const waits = [];
  l.wait = async (ms) => { waits.push(ms); await new Promise((r) => setImmediate(r)); };
  l.watched = () => true;
  return { l, seen, waits };
}
const settle = async (n = 60) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };

test('awake when the app opens: connected with no tap', async () => {
  const d = strap('a');
  const { l, seen } = link([strap('b'), d]);
  assert.equal(await l.reconnectKnown('a'), true);
  assert.deepEqual(seen, ['connecting', 'connected']);
});

test('still in the drawer: the app does not wait for it, and it connects by itself once it answers', async () => {
  const d = strap('a', 7);
  const { l, seen, waits } = link([d]);
  assert.equal(await l.reconnectKnown('a'), true, 'resolves after the first try, so nothing else is held up');
  assert.equal(d.gatt.connected, false);
  await settle();
  assert.equal(seen.at(-1), 'connected');
  assert.deepEqual(waits, [1000, 2000, 4000, 8000, 15000, 15000], 'eager first, then every 15 s');
});

test('nobody is looking at the page: it holds its tries; back on the page, it goes on', async () => {
  const d = strap('a', 2);
  const { l } = link([d]);
  let watched = false;
  l.watched = () => watched;
  await l.reconnectKnown('a');
  await settle();
  assert.equal(d.tries, 1);
  watched = true;
  await settle();
  assert.equal(d.gatt.connected, true);
});

test('a tap for another strap, or turning it off, ends the search for the old one', async () => {
  const d = strap('a', Infinity);
  const { l } = link([d]);
  await l.reconnectKnown('a');
  l.disconnect();
  await settle();
  const n = d.tries;
  await settle();
  assert.equal(d.tries, n);
  const other = strap('b');
  await l.use(other);
  assert.equal(l.device, other);
  await settle();
  assert.equal(d.tries, n);
});

test('a dropped link is looked for once, however often the same strap was picked', async () => {
  const d = strap('a');
  const { l, seen } = link([d]);
  await l.use(d);
  await l.use(d);
  d.gatt.connected = false;
  d.dispatchEvent(new Event('gattserverdisconnected'));
  await settle();
  assert.equal(seen.filter((s) => s === 'dropped').length, 1);
  assert.equal(d.gatt.connected, true);
});

test('the list closed without a pick: the search for the known strap goes on', async () => {
  const d = strap('a', 4);
  const { l, seen } = link([d]);
  navigator.bluetooth.requestDevice = async () => { throw new Error('cancelled'); };
  await l.reconnectKnown('a');
  await assert.rejects(l.pick(), /cancelled/);
  await settle();
  assert.equal(seen.at(-1), 'connected');
});

test('the same strap tapped while it is still connecting is heard once, not twice', async () => {
  const d = strap('a');
  const slow = d.gatt.connect.bind(d.gatt);
  d.gatt.connect = async () => { await settle(5); return slow(); };
  const { l, seen } = link([d]);
  let got = 0;
  l.spec = { ...l.spec, parse: (v) => v };
  l.onData = () => { got += 1; };
  const first = l.reconnectKnown('a');
  await settle(2);
  navigator.bluetooth.requestDevice = async () => d;
  await l.pick();
  await first;
  await settle();
  d.ch.dispatchEvent(new Event('characteristicvaluechanged'));
  assert.equal(got, 1);
  assert.equal(d.gatt.connected, true);
  assert.equal(seen.filter((s) => s === 'connected').length, 1);
});

test('another strap picked while the old one connects: the old one is let go and never heard', async () => {
  const [a, b] = [strap('a'), strap('b')];
  const slow = a.gatt.connect.bind(a.gatt);
  a.gatt.connect = async () => { await settle(9); return slow(); };
  const { l } = link([a, b]);
  const first = l.reconnectKnown('a');
  await settle(2);
  await l.use(b);
  await first;
  await settle();
  assert.deepEqual([a.gatt.connected, b.gatt.connected, l.device], [false, true, b]);
});

test('linked, but its readings failed to start: it lets go and tries again', async () => {
  const d = strap('a');
  let fails = 2;
  d.ch.startNotifications = async () => { if (fails-- > 0) throw new Error('GATT error'); };
  const { l, seen } = link([d]);
  await l.reconnectKnown('a');
  assert.equal(seen.includes('connected'), false);
  await settle();
  assert.equal(seen.at(-1), 'connected');
});

test('Chrome remembers no sensors (the usual phone): today’s tap stays', async () => {
  for (const devices of [undefined, []]) assert.equal(await link(devices).l.reconnectKnown('a'), false);
  assert.equal(await link([strap('a')]).l.reconnectKnown(null), false);
});

test('while it looks, the row and the button say nothing needs tapping', () => {
  const now = 0;
  assert.equal(checkState({ status: 'retrying', now }), 'looking');
  assert.match(rowView('hr', 'looking').hint, /connects by itself/);
  assert.match(readiness({ hr: 'looking', power: 'live' }).start, /connects by itself/);
});
