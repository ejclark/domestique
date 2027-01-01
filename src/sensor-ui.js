/**
 * Sensor buttons: wire each Connect button to a SensorLink, remember the
 * picked device, and reconnect known devices without the picker where
 * Chrome allows it.
 */

import { SensorLink, SensorWatch, impossible, isReading } from './sensors.js';
import { zeroLine } from './zero.js';
import { phone } from './saved.js';
import { K } from './saved-keys.js';
import { say } from './kit/say/said.js';

const $ = (id) => document.getElementById(id);
const deviceKey = (kind) => K.device + kind;

/**
 * @param {{note: (type: string, detail?: object) => void, onWheel: (on: boolean) => void,
 *   onStatus?: (kind: string, status: string, detail: object) => void, isLive?: (kind: string) => boolean}} hooks
 *   onStatus feeds the preflight list. A tap on a live sensor does nothing, so a brush
 *   against the screen can't drop it; a tap on a stuck or silent one opens the picker again
 * @returns {{setup: (kind: string, onData: Function) => void, reconnectKnown: () => Promise<void>, watch: SensorWatch}}
 *   watch knows when each sensor last sent a reading, so a quiet one is told, not hidden
 */
export function sensorUi({ note, onWheel, onStatus = () => {}, isLive = () => false }) {
  const links = {};
  const watch = new SensorWatch();

  /** The speed sensor is optional (speed is estimated without one), so its row sits in Settings until one is paired; then it is hardware to check. */
  const placeSpeed = () => {
    if (phone.getItem(deviceKey('speed'))) $('pf-guess-row')?.before($('connect-speed'));
  };

  /** Wire one sensor's Connect button; remembers the device for reconnects. */
  function setup(kind, onData) {
    const btn = $(`connect-${kind}`);
    let wild = false; // a run of impossible readings is one line in the log
    const link = new SensorLink(kind, {
      onData: (d) => {
        if (impossible(kind, d)) {
          if (!wild) note(`${kind}-impossible`, { sent: d.bpm ?? d.watts });
          wild = true;
          return;
        }
        wild = false;
        if (isReading(kind, d)) watch.seen(kind, Date.now());
        onData(d);
      },
      onStatus: (status, detail) => {
        if (kind === 'speed') onWheel(status === 'connected');
        if (kind === 'power' && $('zero-box')) $('zero-box').hidden = status !== 'connected';
        if (status === 'connected' && detail.id) phone.setItem(deviceKey(kind), detail.id);
        if (kind === 'speed') placeSpeed();
        const news = btn.dataset.status !== status; // a sensor looked for every 15 s is one line in the log, not hundreds
        btn.dataset.status = status;
        onStatus(kind, status, detail);
        if (news) note(`${kind}-${status}`, detail);
      },
    });
    btn.addEventListener('click', async () => {
      if (isLive(kind)) return;
      try {
        await link.pick(); // stuck or silent: it starts over
      } catch (err) {
        note(`${kind}-error`, { text: err.message });
      }
    });
    links[kind] = link;
    if (kind === 'speed') placeSpeed();
    if (kind === 'power') setupZero(link);
  }

  /** The Zero pedals button: one tap, the pedals' answer in one line, logged with the raw offset. */
  function setupZero(link) {
    const btn = $('zero-pedals');
    const out = $('zero-result');
    if (!btn || !out) return;
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      say(out, 'Zeroing… keep the cranks still.');
      const r = await link.zero().catch((err) => ({ result: 'failed', error: String(err) }));
      say(out, zeroLine(r));
      out.dataset.result = typeof r === 'string' ? r : r.result;
      note('power-zero', typeof r === 'string' ? { result: r } : r);
      btn.disabled = false;
    });
  }

  /** Reconnect every sensor picked before, where Chrome allows it without the picker. */
  async function reconnectKnown() {
    await Promise.all(
      Object.entries(links).map(async ([kind, link]) => {
        if (link.wanted) return;
        try {
          await link.reconnectKnown(phone.getItem(deviceKey(kind)));
        } catch (err) {
          note(`${kind}-reconnect-failed`, { text: err.message });
        }
      }),
    );
  }

  return { setup, reconnectKnown, watch };
}
