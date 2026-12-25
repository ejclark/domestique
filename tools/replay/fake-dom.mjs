/**
 * Just enough of a browser for the app's own modules to run in Node.
 *
 * The replay harness drives the real Coach, Director and Workout, and the
 * Workout draws its panel as it goes. Every element lookup here returns an
 * inert element that accepts any property, call or drawing command and does
 * nothing, so the coaching logic runs exactly as on the phone while the
 * drawing goes nowhere.
 */

/** An element that takes anything: unknown properties read as no-op functions. */
function inert() {
  const store = {
    dataset: {},
    style: { setProperty() {}, removeProperty() {} },
    children: [],
    hidden: false,
    textContent: '',
    innerHTML: '',
    value: '',
    clientWidth: 0, // no size, like a hidden one: the plan strip then skips drawing, which was 85% of a replay's time
    clientHeight: 0,
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
  };
  const call = () => proxy;
  const proxy = new Proxy(store, {
    get(t, k) {
      if (k in t) return t[k];
      if (typeof k === 'symbol' || k === 'then' || k === 'toJSON') return undefined;
      return call;
    },
    set(t, k, v) {
      t[k] = v;
      return true;
    },
  });
  return proxy;
}

/**
 * Put a fake document, window bits and navigator on globalThis, once.
 * @returns {() => void} puts back whatever was there before
 */
export function installFakeDom() {
  const before = { document: globalThis.document, navigator: globalThis.navigator, localStorage: globalThis.localStorage };
  const els = new Map();
  globalThis.document = {
    hidden: false,
    body: inert(),
    documentElement: inert(),
    getElementById: (id) => (els.has(id) ? els.get(id) : els.set(id, inert()).get(id)),
    querySelector: () => inert(),
    querySelectorAll: () => [],
    createElement: () => inert(),
    createElementNS: () => inert(),
    addEventListener() {},
  };
  // vibrate is counted by the harness itself, so the phone's buzz is a no-op here
  Object.defineProperty(globalThis, 'navigator', { value: { vibrate: () => true }, configurable: true, writable: true });
  globalThis.localStorage = undefined;
  return () => {
    globalThis.document = before.document;
    Object.defineProperty(globalThis, 'navigator', { value: before.navigator, configurable: true, writable: true });
    globalThis.localStorage = before.localStorage;
  };
}

/** A Storage-shaped map for settings the Workout reads and writes. */
export function memoryStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  };
}
