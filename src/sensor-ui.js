/**
 * Sensor buttons: wire each Connect button to a SensorLink, remember the
 * picked device, and reconnect known devices without the picker where
 * Chrome allows it.
 */

import { SensorLink } from './sensors.js';

const $ = (id) => document.getElementById(id);
const deviceKey = (kind) => `ride-coach:device:${kind}`;

/**
 * @param {{note: (type: string, detail?: object) => void, onWheel: (on: boolean) => void}} hooks
 * @returns {{setup: (kind: string, onData: Function) => void, reconnectKnown: () => Promise<void>}}
 */
export function sensorUi({ note, onWheel }) {
  const links = {};

  /** Wire one sensor's Connect button; remembers the device for reconnects. */
  function setup(kind, onData) {
    const btn = $(`connect-${kind}`);
    const link = new SensorLink(kind, {
      onData,
      onStatus: (status, detail) => {
        if (kind === 'speed') onWheel(status === 'connected');
        if (status === 'connected' && detail.id) localStorage.setItem(deviceKey(kind), detail.id);
        btn.dataset.status = status;
        $(`dot-${kind}`).dataset.status = status;
        btn.querySelector('.state').textContent = status === 'connected' ? detail.name ?? 'on' : status;
        note(`${kind}-${status}`, detail);
      },
    });
    btn.addEventListener('click', async () => {
      if (link.wanted) return link.disconnect();
      try {
        await link.pick();
      } catch (err) {
        note(`${kind}-error`, { text: err.message });
      }
    });
    links[kind] = link;
  }

  /** Reconnect every sensor picked before, where Chrome allows it without the picker. */
  async function reconnectKnown() {
    await Promise.all(
      Object.entries(links).map(async ([kind, link]) => {
        if (link.wanted) return;
        try {
          await link.reconnectKnown(localStorage.getItem(deviceKey(kind)));
        } catch (err) {
          note(`${kind}-reconnect-failed`, { text: err.message });
        }
      }),
    );
  }

  return { setup, reconnectKnown };
}
