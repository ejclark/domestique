/**
 * Web Bluetooth connections to the three ride sensors: heart rate strap,
 * power pedals and wheel speed sensor. Each connect() needs a user tap
 * (browser rule). Drops are retried with backoff so a brief signal loss
 * mid-ride doesn't end the session.
 */

import { parseHeartRate, parseCyclingPower, parseCsc } from './ble-parse.js';

/** GATT service and measurement characteristic per sensor kind. */
export const SENSORS = {
  hr: { label: 'Heart rate', service: 0x180d, characteristic: 0x2a37, parse: parseHeartRate },
  power: { label: 'Power', service: 0x1818, characteristic: 0x2a63, parse: parseCyclingPower },
  speed: { label: 'Speed', service: 0x1816, characteristic: 0x2a5b, parse: parseCsc },
};

/** One sensor connection with auto-reconnect. */
export class SensorLink {
  /**
   * @param {'hr'|'power'|'speed'} kind
   * @param {{onData: Function, onStatus: Function}} handlers
   *   onData(parsed) per notification; onStatus(status, detail) on state changes
   */
  constructor(kind, { onData, onStatus }) {
    this.kind = kind;
    this.spec = SENSORS[kind];
    this.onData = onData;
    this.onStatus = onStatus;
    this.device = null;
    this.retries = 0;
    this.wanted = false;
  }

  /** Show the device picker and connect. Must run inside a tap handler. */
  async pick() {
    this.device = await navigator.bluetooth.requestDevice({ filters: [{ services: [this.spec.service] }] });
    this.device.addEventListener('gattserverdisconnected', () => this.handleDrop());
    this.wanted = true;
    await this.connect();
  }

  /** Connect GATT and start notifications on the measurement characteristic. */
  async connect() {
    this.onStatus('connecting', { name: this.device.name });
    const server = await this.device.gatt.connect();
    const service = await server.getPrimaryService(this.spec.service);
    const ch = await service.getCharacteristic(this.spec.characteristic);
    ch.addEventListener('characteristicvaluechanged', (e) => this.onData(this.spec.parse(e.target.value)));
    await ch.startNotifications();
    this.retries = 0;
    this.onStatus('connected', { name: this.device.name });
  }

  /** Retry with backoff (1s, 2s, 4s… capped at 15s) while the sensor is wanted. */
  async handleDrop() {
    if (!this.wanted) return;
    this.onStatus('dropped', { name: this.device.name });
    while (this.wanted && !this.device.gatt.connected) {
      const wait = Math.min(15000, 1000 * 2 ** this.retries++);
      await new Promise((r) => setTimeout(r, wait));
      try {
        await this.connect();
      } catch (err) {
        this.onStatus('retrying', { name: this.device.name, message: String(err) });
      }
    }
  }

  /** Disconnect and stop retrying. */
  disconnect() {
    this.wanted = false;
    if (this.device?.gatt.connected) this.device.gatt.disconnect();
    this.onStatus('off', {});
  }
}
