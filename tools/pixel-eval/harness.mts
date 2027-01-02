/**
 * The in-page side of the pixel riders: a script that runs in the page
 * before any app code (DevTools Page.addScriptToEvaluateOnNewDocument), so
 * the real app, untouched, can be put into a task's ride state in a few
 * seconds and photographed.
 *
 * It installs four stand-ins, all on the page's own globals:
 * - a clock: Date, performance.now, setTimeout/setInterval and
 *   requestAnimationFrame run on virtual time. Before a ride it follows real
 *   time (so the app boots as usual); `__px.hold()` (which `__px.ride()`
 *   calls first) then parks it at a fixed instant with every timer re-set
 *   from there, and only `advance()` moves it: 11 virtual minutes in a few
 *   real seconds, timers in due order, a frame every 100 ms.
 * - Web Bluetooth: a heart rate strap and power pedals the page already has
 *   permission for (getDevices), so the app's own reconnect-on-boot links
 *   them and every reading takes the real sensor path (ble-parse.ts, the 3 s
 *   power average, crank cadence).
 * - speech: lines the voice coach speaks are kept (and heard by the rider)
 *   instead of played.
 * - localStorage seeds: profile, coaching mode, workout, theme, view and the
 *   two remembered sensors, set before the app reads them.
 *
 * The readings come from the replay harness's riders (tools/replay/riders.mts),
 * the same personas and seeds the text screens use (tools/ux-eval/screens.mts),
 * aiming at the plan's own targets (src/plan.ts). Both are imported from the
 * local server when the ride starts, so this works only against a checkout
 * served locally (tools/pixel-eval/shoot.mts), not the live site.
 *
 * `install` must stay self-contained: shoot.mts sends its source text.
 */

/**
 * Install the stand-ins on a window.
 * @param win the page's global (window), or a fake one in tests
 * @param opts
 *   epoch: virtual ms at load; storage: localStorage seeds (http/https pages only);
 *   base: where tools/ and src/ are served (default the page's base URL);
 *   pump: follow real time until a ride starts (default true)
 * @returns the controller, also at win.__px
 */
export function install(win: any, opts: {epoch: number, storage?: Record<string, string>, base?: string, pump?: boolean; holdAt?: number}): Loose {
  const RealDate = win.Date;
  const realSetTimeout = win.setTimeout.bind(win);
  const realSetInterval = win.setInterval.bind(win);
  const realClearInterval = win.clearInterval.bind(win);
  const epoch = opts.epoch;
  let now = epoch;
  let seq = 0;
  let nextId = 1;
  const timers = new Map();
  const frames = [];
  const heard = [];
  const hearers = [];
  const errors = [];
  const rethrow = (err) => {
    errors.push(String(err?.message ?? err));
    realSetTimeout(() => { throw err; }, 0); // surfaces as a page error, as it would have
  };

  // the clock
  const addTimer = (fn, ms, args, repeat) => {
    const id = nextId++;
    const wait = Math.max(0, Number(ms) || 0);
    timers.set(id, { fn, args, due: now + wait, wait, every: repeat ? Math.max(1, wait) : 0, seq: seq++ });
    return id;
  };
  win.setTimeout = (fn, ms, ...args) => addTimer(fn, ms, args, false);
  win.setInterval = (fn, ms, ...args) => addTimer(fn, ms, args, true);
  win.clearTimeout = (id) => { timers.delete(id); };
  win.clearInterval = (id) => { timers.delete(id); };
  let frameId = 1;
  win.requestAnimationFrame = (fn) => {
    const id = frameId++;
    frames.push({ id, fn });
    return id;
  };
  win.cancelAnimationFrame = (id) => {
    const i = frames.findIndex((f) => f.id === id);
    if (i >= 0) frames.splice(i, 1);
  };
  function FakeDate(...a) {
    if (!new.target) return new RealDate(now).toString();
    return a.length ? new RealDate(...a) : new RealDate(now);
  }
  FakeDate.prototype = RealDate.prototype;
  FakeDate.now = () => now;
  FakeDate.parse = RealDate.parse;
  FakeDate.UTC = RealDate.UTC;
  win.Date = FakeDate;
  if (win.performance) Object.defineProperty(win.performance, 'now', { value: () => now - epoch, configurable: true });

  /** Run every timer due by `until`, earliest first (ties in the order they were set). */
  function runDue(until) {
    for (let guard = 0; guard < 100000; guard++) {
      let id = null;
      let t = null;
      for (const [k, v] of timers) if (v.due <= until && (!t || v.due < t.due || (v.due === t.due && v.seq < t.seq))) [id, t] = [k, v];
      if (!t) break;
      now = Math.max(now, t.due);
      if (t.every) {
        t.due += t.every;
        t.seq = seq++;
      } else timers.delete(id);
      try {
        if (typeof t.fn === 'function') t.fn(...t.args);
      } catch (err) {
        rethrow(err);
      }
    }
    now = Math.max(now, until);
  }
  function flushFrames() {
    const list = frames.splice(0);
    for (const f of list) {
      try {
        f.fn(now - epoch);
      } catch (err) {
        rethrow(err);
      }
    }
  }
  /** One real macrotask, so promise chains, fetches and storage callbacks catch up. */
  const yieldTask = () => new Promise<void>((r) => {
    const ch = new win.MessageChannel();
    ch.port1.onmessage = () => {
      ch.port1.close();
      r();
    };
    ch.port2.postMessage(0);
  });
  /** Move virtual time on by `ms`, in steps of `step` with a frame and a real yield each. */
  async function advance(ms, step = 100) {
    const target = now + ms;
    while (now < target) {
      runDue(Math.min(target, now + step));
      flushFrames();
      await yieldTask();
    }
  }
  let driving = false;
  const pump = opts.pump === false ? null : realSetInterval(() => {
    if (driving) return;
    runDue(now + 50);
    flushFrames();
  }, 50);
  /** Virtual ms after load that hold() moves the clock to, past any boot (P-225). */
  const holdAt = epoch + (opts.holdAt ?? 30000);
  let held = false;
  /**
   * Stop following real time and put the clock somewhere this machine's speed
   * can't move it (P-225). While the page boots, the clock follows real time,
   * so how far it got and the phase of every timer set while booting (the
   * preflight's 500 ms repaint, say) depend on how fast the machine was: a
   * screen drawn from them could differ between two runs of one commit. So
   * the clock moves to a fixed instant (holdAt, or the next whole second past
   * a slow boot) and every pending timer is set again from there, as if set
   * then. From here on time moves only by advance(). Idempotent; with
   * pump: false the clock never followed real time and only stops.
   * @returns virtual ms since load
   */
  function hold(): number {
    if (held) return now - epoch;
    held = true;
    driving = true;
    if (pump) {
      realClearInterval(pump);
      now = Math.max(holdAt, Math.ceil(now / 1000) * 1000);
      for (const t of timers.values()) t.due = now + (t.every || t.wait);
    }
    return now - epoch;
  }

  // speech
  const synth = new win.EventTarget();
  Object.assign(synth, {
    speaking: false,
    pending: false,
    paused: false,
    speak(u) {
      const text = String(u?.text ?? '');
      heard.push({ t: now, text });
      for (const h of hearers) h(text);
      u?.onstart?.({});
      win.setTimeout(() => u?.onend?.({}), 400 + 60 * text.length);
    },
    cancel() {},
    pause() {},
    resume() {},
    getVoices: () => [],
  });
  Object.defineProperty(win, 'speechSynthesis', { value: synth, configurable: true });

  // Web Bluetooth: two sensors this page may already use
  const chars: Loose = {};
  class FakeChar extends win.EventTarget {
    declare value: any;
    constructor() {
      super();
      this.value = null;
    }
    async startNotifications() { return this; }
    async stopNotifications() { return this; }
    /** Send one notification. */
    emit(bytes: Uint8Array) {
      this.value = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      this.dispatchEvent(new win.Event('characteristicvaluechanged'));
    }
  }
  const device = (id, name, service, charUuid) => {
    const ch = new FakeChar();
    chars[id] = ch;
    const dev = new win.EventTarget();
    const gatt = {
      connected: false,
      device: dev,
      async connect() { gatt.connected = true; return gatt; },
      disconnect() { gatt.connected = false; },
      async getPrimaryService(uuid) {
        if (uuid !== service) throw new Error(`no service ${uuid}`);
        return {
          uuid,
          async getCharacteristic(c) {
            if (c !== charUuid) throw new Error(`no characteristic ${c}`);
            return ch;
          },
        };
      },
    };
    Object.assign(dev, { id, name, gatt });
    return dev;
  };
  const devices = [device('px-hr', 'Pixel strap', 0x180d, 0x2a37), device('px-power', 'Pixel pedals', 0x1818, 0x2a63), device('px-wheel', 'Pixel wheel', 0x1816, 0x2a5b)];
  const bluetooth = {
    getDevices: async () => devices,
    requestDevice: async () => { throw new Error('No picker in the pixel harness'); },
    getAvailability: async () => true,
  };
  if (win.navigator) Object.defineProperty(win.navigator, 'bluetooth', { value: bluetooth, configurable: true });

  /** Heart Rate Measurement: flags 0, bpm as one byte. */
  const hrPacket = (bpm) => new Uint8Array([0, Math.max(0, Math.min(255, Math.round(bpm ?? 0)))]);
  /** Cycling Power Measurement: balance (left known) and crank data, flags 0x23. */
  const powerPacket = (watts, leftPct, revs, time) => {
    const b = new Uint8Array(9);
    const dv = new DataView(b.buffer);
    dv.setUint16(0, 0x23, true);
    dv.setInt16(2, Math.round(watts ?? 0), true);
    dv.setUint8(4, Math.round((leftPct ?? 50) * 2));
    dv.setUint16(5, revs & 0xffff, true);
    dv.setUint16(7, time & 0xffff, true);
    return b;
  };

  /** Wheel revolution data for a steady speed on a 2155 mm wheel: the count at this second, and when it was reached. */
  const wheelPacket = (mph) => {
    const turns = ((now - epoch) / 1000) * ((mph * 1609.344) / 3600 / 2.155);
    const b = new Uint8Array(7);
    const dv = new DataView(b.buffer);
    dv.setUint8(0, 1);
    dv.setUint32(1, Math.floor(turns), true);
    dv.setUint16(5, Math.round((((now - epoch) / 1000) * (Math.floor(turns) / turns)) * 1024) & 0xffff, true);
    return b;
  };

  // storage seeds, before any app module reads them
  const proto = win.location?.protocol ?? '';
  if (opts.storage && /^https?:$/.test(proto)) for (const [k, v] of Object.entries(opts.storage)) win.localStorage.setItem(k, v);

  const px = {
    booted: false,
    heard,
    errors,
    readings: [],
    get now() { return now; },
    advance,
    hold,
    encode: { hrPacket, powerPacket },
    chars,
    /**
     * Before a ride: the sensors in `live` send a reading each second for `secs` seconds on the held
     * clock, the rest stay paired but silent, so the start screen's preflight reaches "live" or "quiet"
     * (preflight.ts QUIET_MS). Then the page scrolls to the top and settles.
     * */
    async sensors({ live = [], secs = 9 }: {live?: Array<'hr'|'power'>, secs?: number} = {}) {
      hold();
      for (let i = 0; i < secs; i++) {
        if (live.includes('hr')) chars['px-hr'].emit(hrPacket(96 + i));
        if (live.includes('power')) chars['px-power'].emit(powerPacket(0, 50, i, i * 1024));
        await advance(1000, 100);
      }
      win.scrollTo?.({ top: 0, behavior: 'instant' });
      await advance(300, 16);
      return { secs };
    },
    /**
     * Ride from Start to `at` seconds as a replay rider, then settle a few
     * frames (inside the same second) so the screen is drawn.
     * @param spec
     *   band: the coached band (bpm or W) a free ride aims at, as the text screens do; quiet: sensors that stay silent; rpm: this cadence whatever the persona's (0: pedals that give none); mph: a wheel sensor at this speed
     * */
    async ride(spec: {at: number, persona?: string, seed?: number, plan?: string, mode?: 'hr'|'power',   ftp: number, maxHr: number, lthr?: number, heart?: {hrShift?: number, from?: number, driftPct?: number}, band: [number, number], settleMs?: number, quiet?: string[], rpm?: number, mph?: number}): Promise<{clock: string|null, heard: Array<{ago: number, text: string}>, readings: number; rideMs?: number}> {
      const { at, persona = 'steady', seed = 7, plan = 'steady', mode = 'power', ftp, maxHr, lthr = null, heart = {}, band, settleMs = 400, quiet = [], rpm = null, mph = null } = spec;
      const base = opts.base ?? win.document.baseURI, script = (f) => new URL(String(base).startsWith('file:') ? f : f.replace(/ts$/, 'js'), base).href; // in the page a script has its browser's name
      hold(); // before the imports: their real-time load must not move the clock
      const [{ Rider }, P] = await Promise.all([
        import(script('tools/replay/riders.mts')),
        import(script('src/plan.ts')),
      ]);
      const rider = new Rider(persona, { seed, ftp, maxHr, lthr, ...heart }); // the same body and heart as the text screens
      hearers.push((text) => rider.hear(text));
      const steps = P.PLANS[plan]?.steps ?? [];
      const pl = steps.length ? new P.Plan(steps) : null;
      const mid = (band[0] + band[1]) / 2;
      const free = { watts: mode === 'power' ? mid : rider.wattsFor(mid), kind: 'steady', ms: 0 };
      let revs = 0;
      let frac = 0;
      let lastRev = now;
      const emit = () => {
        let target: typeof free & { rep?: number, reps?: number, left?: number } = free;
        const s = pl && !pl.done ? pl.current() : null;
        if (s) {
          const b = P.bandOf(s, 'power', ftp);
          target = { watts: (b[0] + b[1]) / 2, kind: s.kind, rep: s.rep ?? 0, reps: pl.reps(), left: pl.left(), ms: s.ms };
        }
        const r = rider.next(target);
        if (r.hr != null) r.hr = Math.min(r.hr, maxHr - 1); // as the text screens: a real heart stays under max
        if (rpm !== null) r.rpm = rpm;
        if (r.rpm > 0) {
          const perSec = r.rpm / 60;
          frac += perSec;
          const whole = Math.floor(frac);
          if (whole > 0) {
            frac -= whole;
            revs += whole;
            lastRev = now - (frac / perSec) * 1000;
          }
        }
        // a sensor in `quiet` stays paired but silent (a strap-only ride: the pedals never send)
        if (!quiet.includes('hr')) chars['px-hr'].emit(hrPacket(r.hr));
        if (!quiet.includes('power')) chars['px-power'].emit(powerPacket(r.watts, r.leftPct, revs, Math.round(((lastRev - epoch) / 1000) * 1024)));
        if (mph) chars['px-wheel'].emit(wheelPacket(mph));
        if (pl) pl.tick(1000, r.watts > 0);
        px.readings.push({ t: now, hr: r.hr, watts: r.watts, rpm: r.rpm });
      };
      emit(); // a first reading as the ride starts, as the app's own demo does
      win.document.getElementById('start').click();
      const startAt = now;
      // readings land half a second off the app's 1 s tick, like a real sensor, one per second
      win.setTimeout(() => {
        emit();
        win.setInterval(emit, 1000);
      }, 1500);
      await advance(at * 1000);
      await advance(settleMs, 16);
      const clock = win.document.getElementById('clock')?.textContent ?? null;
      const recent = heard.filter((h) => now - h.t <= 45000).map((h) => ({ ago: Math.round((now - h.t) / 1000), text: h.text }));
      return { clock, heard: recent, readings: px.readings.length, rideMs: now - startAt };
    },
  };
  win.addEventListener?.('domestique:booted', () => { px.booted = true; });
  win.__px = px;
  return px;
}

/**
 * The script text to inject: install() called on the page's window.
 * @param opts install's options
 */
export const harnessSource = (opts: Loose) => `(${install.toString()})(window, ${JSON.stringify(opts)});`;

/** A phone keeps its screen on when asked; headless Chrome refuses, and the app then says so in red. */
export const AWAKE = `Object.defineProperty(navigator, 'wakeLock', { value: { request: async () => Object.assign(new EventTarget(), { released: false, release: async () => {} }) } })`;
