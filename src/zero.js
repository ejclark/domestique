/**
 * Zero the power pedals before a ride (research backlog T5): the Bluetooth
 * Cycling Power Control Point's Start Offset Compensation. The rider unclips
 * and lets the cranks hang still; the pedals measure what "no force" reads
 * now (temperature shifts it) and use that as zero. Pedal makers ask for this
 * before each ride (sources.js 'power-zero').
 *
 * Wire format (sources.js 'cps-control-point'): write one byte, op code 0x0C,
 * to characteristic 0x2A66 with indications on. The pedals indicate
 * [0x20 response, 0x0C the request, result, then on success a raw offset].
 * Result 1 is success, 2 op code not supported, 3 invalid parameter,
 * 4 operation failed. The offset's unit is the maker's own, so it is logged
 * and never shown as watts.
 */

export const CONTROL_POINT = 0x2a66;
export const START_OFFSET_COMPENSATION = 0x0c;
const RESPONSE = 0x20;
const RESULT = { 1: 'ok', 2: 'unsupported', 3: 'bad-param', 4: 'failed' };
/** How long to wait for the pedals' answer. */
export const ZERO_WAIT_MS = 10000;

/** The bytes to write. */
export const zeroRequest = () => new Uint8Array([START_OFFSET_COMPENSATION]);

/**
 * Read an indication from the control point.
 * @param {DataView} v
 * @returns {{result: string, offset: number|null}|null} null when it answers some other request
 */
export function readZeroReply(v) {
  if (v.byteLength < 3 || v.getUint8(0) !== RESPONSE || v.getUint8(1) !== START_OFFSET_COMPENSATION) return null;
  const result = RESULT[v.getUint8(2)] ?? 'other';
  const offset = result === 'ok' && v.byteLength >= 5 ? v.getInt16(3, true) : null;
  return { result, offset };
}

/**
 * What the rider sees and hears.
 * @param {{result: string}|'timeout'|'no-control-point'|'not-connected'} r
 */
export function zeroLine(r) {
  if (r === 'timeout') return "The pedals didn't answer. Turn the cranks to wake them, then try again.";
  if (r === 'no-control-point' || r?.result === 'unsupported') return "These pedals don't zero from here. Use their own app.";
  if (r === 'not-connected') return 'Connect the power pedals first.';
  if (r?.result === 'ok') return 'Pedals zeroed. Clip in and ride.';
  return "Zeroing didn't finish. Unclip, let the cranks hang still, and try again.";
}

/**
 * Run the zero on a control point characteristic: indications on, listen,
 * write the request, take the first answer to it, or give up after ms.
 * @param {{startNotifications: () => Promise<any>, addEventListener: Function, removeEventListener: Function,
 *   writeValueWithResponse?: (b: Uint8Array) => Promise<void>, writeValue?: (b: Uint8Array) => Promise<void>}} cp
 * @param {number} [ms]
 * @returns {Promise<{result: string, offset?: number|null, error?: string}|'timeout'>}
 */
export async function runZero(cp, ms = ZERO_WAIT_MS) {
  await cp.startNotifications();
  return new Promise((resolve) => {
    let timer = null;
    const done = (r) => {
      clearTimeout(timer);
      cp.removeEventListener('characteristicvaluechanged', onValue);
      resolve(r);
    };
    const onValue = (e) => {
      const r = readZeroReply(e.target.value);
      if (r) done(r);
    };
    cp.addEventListener('characteristicvaluechanged', onValue);
    timer = setTimeout(() => done('timeout'), ms);
    const write = cp.writeValueWithResponse ? cp.writeValueWithResponse(zeroRequest()) : cp.writeValue(zeroRequest());
    Promise.resolve(write).catch((err) => done({ result: 'failed', offset: null, error: String(err) }));
  });
}
