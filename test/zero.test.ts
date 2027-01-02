/** Tests for zeroing the power pedals: reading the answer, timing out, a write that fails. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readZeroReply, runZero, zeroLine, CONTROL_POINT, START_OFFSET_COMPENSATION, ZERO_WAIT_MS } from '../src/zero.ts';

const dv = (bytes) => new DataView(new Uint8Array(bytes).buffer);

/** A stand-in for the pedals' control point: answers each write with the bytes given. */
function pedals(answer, { failWrite = false, legacy = false }: { failWrite?: boolean; legacy?: boolean } = {}) {
  const t = new EventTarget();
  const cp: Parameters<typeof runZero>[0] & { written: number[][], indicating: boolean } = {
    written: [],
    indicating: false,
    startNotifications: async () => { cp.indicating = true; },
    addEventListener: (...a: Parameters<EventTarget['addEventListener']>) => t.addEventListener(...a),
    removeEventListener: (...a: Parameters<EventTarget['removeEventListener']>) => t.removeEventListener(...a),
  };
  const write = async (b) => {
    assert.equal(cp.indicating, true); // indications are on before the request goes out
    cp.written.push([...b]);
    if (failWrite) throw new Error('GATT write failed');
    answer.forEach((bytes, i) => setTimeout(() => fire(bytes), 5 + i));
  };
  const fire = (bytes) => {
    const e = new Event('characteristicvaluechanged');
    Object.defineProperty(e, 'target', { value: { value: dv(bytes) } });
    t.dispatchEvent(e);
  };
  if (legacy) cp.writeValue = write;
  else cp.writeValueWithResponse = write;
  return cp;
}

test('zero: the control point and op code are the Cycling Power Service ones, with a 10 s wait', () => {
  assert.equal(CONTROL_POINT, 0x2a66);
  assert.equal(START_OFFSET_COMPENSATION, 0x0c);
  assert.equal(ZERO_WAIT_MS, 10000);
});

test('zero: each result code reads as its own outcome; the offset is signed and only read on success', () => {
  assert.deepEqual(readZeroReply(dv([0x20, 0x0c, 0x01, 0xff, 0xff])), { result: 'ok', offset: -1 });
  assert.deepEqual(readZeroReply(dv([0x20, 0x0c, 0x01])), { result: 'ok', offset: null });
  assert.deepEqual(readZeroReply(dv([0x20, 0x0c, 0x01, 0x05])), { result: 'ok', offset: null }); // half an offset
  assert.deepEqual(readZeroReply(dv([0x20, 0x0c, 0x02, 0x01, 0x00])), { result: 'unsupported', offset: null });
  assert.deepEqual(readZeroReply(dv([0x20, 0x0c, 0x03])), { result: 'bad-param', offset: null });
  assert.deepEqual(readZeroReply(dv([0x20, 0x0c, 0x04])), { result: 'failed', offset: null });
  assert.deepEqual(readZeroReply(dv([0x20, 0x0c, 0x09])), { result: 'other', offset: null });
  assert.equal(readZeroReply(dv([0x21, 0x0c, 0x01])), null);
  assert.equal(readZeroReply(dv([0x20, 0x0c])), null);
});

test('zero: the rider hears one plain line for each outcome', () => {
  assert.equal(zeroLine({ result: 'bad-param' }), "Zeroing didn't finish. Unclip, let the cranks hang still, and try again.");
  assert.equal(zeroLine({ result: 'other' }), "Zeroing didn't finish. Unclip, let the cranks hang still, and try again.");
  assert.equal(zeroLine('no-control-point'), "These pedals don't zero from here. Use their own app.");
  assert.equal(zeroLine('not-connected'), 'Connect the power pedals first.');
});

test('zero: writes 0x0C once with indications on, ignores answers to other requests, takes its own', async () => {
  const cp = pedals([[0x20, 0x04, 0x01], [0x20, 0x0c, 0x01, 0x10, 0x00]]);
  assert.deepEqual(await runZero(cp, 1000), { result: 'ok', offset: 16 });
  assert.deepEqual(cp.written, [[0x0c]]);
});

test('zero: pedals that only take a plain write still work', async () => {
  assert.deepEqual(await runZero(pedals([[0x20, 0x0c, 0x01]], { legacy: true }), 1000), { result: 'ok', offset: null });
});

test('zero: no answer is a timeout; a failed write is a failure, not a hang', async () => {
  assert.equal(await runZero(pedals([]), 30), 'timeout');
  const r = await runZero(pedals([], { failWrite: true }), 1000) as { result: string, error?: string };
  assert.equal(r.result, 'failed');
  assert.match(r.error, /GATT write failed/);
});
