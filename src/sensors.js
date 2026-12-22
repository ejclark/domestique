/**
 * Web Bluetooth connections to the three ride sensors: heart rate strap,
 * power pedals and wheel speed sensor. Each connect() needs a user tap
 * (browser rule). Drops are retried with backoff so a brief signal loss
 * mid-ride doesn't end the session. Where Chrome supports getDevices(), a
 * sensor picked once can be reconnected after a reload without the picker.
 */

import { parseHeartRate, parseCyclingPower, parseCsc } from './ble-parse.js';
import { CONTROL_POINT, runZero } from './zero.js';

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
    const device = await navigator.bluetooth.requestDevice({ filters: [{ services: [this.spec.service] }] });
    await this.use(device);
  }

  /**
   * Connect to a device this page already has permission for.
   * @param {BluetoothDevice} device
   */
  async use(device) {
    this.device = device;
    this.device.addEventListener('gattserverdisconnected', () => this.handleDrop());
    this.wanted = true;
    await this.connect();
  }

  /**
   * Reconnect the device picked last time, without the picker. Resolves
   * false where getDevices() isn't available or the device isn't found.
   * @param {string|null} id the device id saved from an earlier connect
   * @returns {Promise<boolean>}
   */
  async reconnectKnown(id) {
    if (!id || !navigator.bluetooth?.getDevices) return false;
    const device = (await navigator.bluetooth.getDevices()).find((d) => d.id === id);
    if (!device) return false;
    await this.use(device);
    return true;
  }

  /** Connect GATT and start notifications on the measurement characteristic. */
  async connect() {
    this.onStatus('connecting', { name: this.device.name });
    const server = await this.device.gatt.connect();
    const service = await server.getPrimaryService(this.spec.service);
    this.service = service;
    const ch = await service.getCharacteristic(this.spec.characteristic);
    ch.addEventListener('characteristicvaluechanged', (e) => this.onData(this.spec.parse(e.target.value)));
    await ch.startNotifications();
    this.retries = 0;
    this.onStatus('connected', { name: this.device.name, id: this.device.id });
  }

  /**
   * Power pedals only: zero them (Start Offset Compensation, zero.js).
   * @returns {Promise<object|string>} the pedals' answer, 'timeout', 'no-control-point' or 'not-connected'
   */
  async zero() {
    if (this.kind !== 'power' || !this.device?.gatt.connected || !this.service) return 'not-connected';
    let cp;
    try {
      cp = await this.service.getCharacteristic(CONTROL_POINT);
    } catch {
      return 'no-control-point';
    }
    return runZero(cp);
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

/**
 * Silence before a sensor counts as lost. Heart rate straps and power meters
 * notify about once a second (Bluetooth Heart Rate and Cycling Power
 * services), and power is already a 3 s average, so 5 s of nothing is a
 * sensor gone quiet, not one missed packet (a design threshold).
 */
export const SILENT_MS = 5000;

/**
 * Does this notification carry a real reading? A strap off the skin sends 0 bpm.
 * @param {'hr'|'power'|'speed'} kind
 * @param {object} parsed
 */
export function isReading(kind, parsed) {
  if (kind === 'hr') return parsed?.bpm > 0;
  if (kind === 'power') return Number.isFinite(parsed?.watts);
  return Boolean(parsed?.wheel);
}

/**
 * Watches each sensor for silence, whether its link dropped or it is still
 * linked but quiet (the held-out rider's power meter went silent
 * mid-interval and the screen read "All clear"). Only a sensor that has sent
 * a reading this session can be lost.
 */
export class SensorWatch {
  constructor() {
    this.lastAt = {};
    this.gone = new Set();
    this.doubted = new Set();
  }

  /** A reading arrived. @param {string} kind @param {number} now */
  seen(kind, now) {
    this.lastAt[kind] = now;
  }

  /** Its readings can't be right (strap-check.js), so treat it as lost. @param {string} kind @param {boolean} on */
  doubt(kind, on) {
    if (on) this.doubted.add(kind);
    else this.doubted.delete(kind);
  }

  /** Has this sensor been silent SILENT_MS or more, or is it doubted? @param {string} kind @param {number} now */
  lost(kind, now) {
    const at = this.lastAt[kind];
    return at !== undefined && (now - at >= SILENT_MS || this.doubted.has(kind));
  }

  /**
   * What changed since the last check: a sensor lost or back, once each.
   * @param {number} now
   * @returns {{kind: string, change: 'lost'|'back'}[]}
   */
  check(now) {
    const out = [];
    for (const kind of Object.keys(this.lastAt)) {
      const lost = this.lost(kind, now);
      if (lost && !this.gone.has(kind)) {
        this.gone.add(kind);
        out.push({ kind, change: 'lost' });
      } else if (!lost && this.gone.has(kind)) {
        this.gone.delete(kind);
        out.push({ kind, change: 'back' });
      }
    }
    return out;
  }

  /** Sensors lost as of the last check. */
  lostKinds() {
    return [...this.gone];
  }
}
