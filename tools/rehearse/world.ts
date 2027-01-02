/**
 * A made-up world for a whole rehearsal, put in the page before it loads ("The pilot rehearsal" in docs/e2e.md): a clock
 * the test turns by hand, so 90 minutes take seconds; a phone voice that takes as long as real speech; a microphone
 * that drops what is said while it restarts, as Chrome on Android does; a strap and pedals on Bluetooth; and a stand-in
 * for Claude. Nothing leaves the page.
 *
 * This runs in the page as text, so it can't import anything. Options come in as `opts`:
 *   echo: the microphone also hears the coach (phone speaker, no headset); getDevices: Chrome gives known sensors back;
 *   home: the address of a made-up home online that may be asked (tools/home/stand-in.mts);
 *   killed: the phone closes the page without a word, so nothing it saves on the way out gets saved
 */
export function world(opts: Record<string, string> = {}) {
  if (opts.killed) for (const e of ['beforeunload', 'pagehide', 'visibilitychange']) window.addEventListener(e, (ev) => ev.stopImmediatePropagation(), true);
  /* ---------- the clock ---------- */
  const Real = { Date: window.Date, setTimeout: window.setTimeout.bind(window), setInterval: window.setInterval.bind(window), clearInterval: window.clearInterval.bind(window) };
  let t = Math.max(Real.Date.now(), Number(sessionStorage.getItem('rehearsal:clock') ?? 0)); // a page opened again is later, not earlier
  const t0 = t;
  let id = 1;
  const due = new Map();
  let frames = [];
  let last = null; // the timer that ran last: a run that never ends names it
  const add = (fn, ms, every, src = fn) => {
    due.set(id, { fn, src, at: t + Math.max(every ? 1 : 0, Number(ms) || 0), every: every ? Math.max(1, Number(ms) || 0) : 0 });
    return id++;
  };
  window.setTimeout = ((fn, ms, ...a) => add(() => fn(...a), ms, false, fn)) as typeof window.setTimeout;
  window.setInterval = ((fn, ms, ...a) => add(() => fn(...a), ms, true, fn)) as typeof window.setInterval;
  window.clearTimeout = window.clearInterval = (h) => void due.delete(h);
  window.requestAnimationFrame = (fn) => { frames.push(fn); return frames.length; };
  performance.now = () => t - t0;
  window.Date = (class extends Real.Date {
    constructor(...a: [at?: number | string]) { a.length ? super(...a) : super(t); }
    static now() { return t; }
  }) as DateConstructor;
  const chan = new MessageChannel();
  const waits = [];
  chan.port1.onmessage = () => waits.shift()?.();
  const breathe = () => new Promise((ok) => { waits.push(ok); chan.port2.postMessage(0); });
  const err = (e) => window.rehearsal.errors.push(String(e?.stack ?? e));
  /** One moment forward: to the next timer, at most `upTo`. */
  const step = (upTo) => {
    let next = null;
    for (const [k, d] of due) if (d.at <= upTo && (!next || d.at < next[1].at)) next = [k, d];
    if (!next) { t = Math.max(t, upTo); return false; }
    const [k, d] = next;
    t = Math.max(t, d.at); last = d.src;
    if (d.every) d.at = t + d.every;
    else due.delete(k);
    try { d.fn(); } catch (e) { err(e); }
    return true;
  };
  const paint = () => {
    const now = frames;
    frames = [];
    for (const f of now) try { f(t - t0); } catch (e) { err(e); }
  };
  let turning = false;
  const run = async (ms) => {
    turning = true;
    const end = t + ms;
    await window.steady?.step();
    while (t < end) {
      const upTo = Math.min(end, t + 125);
      let n = 0;
      while (step(upTo)) if ((n += 1) > 20000) throw new Error('a timer asks for no time again and again, last ' + String(last).slice(0, 300));
      paint();
      window.steady?.now();
      await breathe();
      await window.steady?.step(); // a walk that has to be the same every time (tools/critic/steady.ts)
    }
    turning = false;
    sessionStorage.setItem('rehearsal:clock', String(t));
  };
  /** The phone's screen went off: time passes and nothing on the page runs until it is back. */
  const sleep = (ms) => { t += ms; };
  // while nobody turns it (the page loading, a screenshot) it runs at the usual speed
  Real.setInterval(() => {
    if (turning || window.rehearsal.held) return;
    const upTo = t + 20;
    while (step(upTo));
    // the time a ride spent waiting here counts after the page loads again; a page that never started counts for nothing, near enough as the ride does
    if (document.body?.dataset.riding === 'true') sessionStorage.setItem('rehearsal:clock', String(t));
    paint();
  }, 20);

  /* ---------- the coach's voice ---------- */
  const says = []; // { at, text, cut }
  class Utterance {
  declare text: any; constructor(text) { this.text = text; } }
  let line = null;
  const queue = [];
  const wordsMs = (text) => 250 + text.split(/\s+/).length * 370;
  const speakNext = () => {
    if (line || !queue.length) return;
    const u = queue.shift();
    const row = { at: t, text: u.text, cut: false, end: null };
    line = { u, row };
    line.on = window.setTimeout(() => {
      says.push(row);
      u.onstart?.({});
      line.off = window.setTimeout(() => {
        row.end = t;
        line = null;
        if (opts.echo) window.rehearsal.ear.noise(u.text);
        u.onend?.({});
        speakNext();
      }, wordsMs(u.text));
    }, 120);
  };
  const synth = {
    get speaking() { return Boolean(line); },
    get pending() { return queue.length > 0; },
    speak(u) { queue.push(u); speakNext(); },
    cancel() {
      const was = line;
      queue.length = 0;
      line = null;
      if (!was) return;
      window.clearTimeout(was.on);
      window.clearTimeout(was.off);
      Object.assign(was.row, { cut: true, end: t });
      window.setTimeout(() => was.u.onerror?.({ error: 'interrupted' }), 5);
    },
    resume() {}, pause() {}, getVoices: () => [],
    addEventListener() {}, removeEventListener() {},
  };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
  window.SpeechSynthesisUtterance = Utterance as typeof window.SpeechSynthesisUtterance;

  /* ---------- the microphone ---------- */
  let rec = null; // the open session
  const lost = []; // said while the microphone was between sessions
  class Recognition { declare onaudioend: () => void; declare onstart: () => void; declare onend: () => void; declare onerror: (e?: object) => void;
    declare quiet: number;
    start() {
      if (opts.mic === 'blocked') return void window.setTimeout(() => { this.onerror?.({ error: 'not-allowed' }); this.onend?.(); }, 50);
      window.setTimeout(() => {
        rec = this;
        this.onstart?.();
        this.quiet = window.setTimeout(() => this.finish('no-speech'), 8000); // Chrome closes a silent session
      }, 250);
    }
    finish(error?) {
      if (rec !== this) return;
      rec = null;
      window.clearTimeout(this.quiet);
      if (error) this.onerror?.({ error });
      this.onend?.();
    }
    stop() {
      if (!ear.slow || rec !== this) return this.finish();
      rec = null; // a slow connection: the microphone is closed, and the end comes when all is written (ADR 0133)
      window.clearTimeout(this.quiet);
      this.onaudioend?.();
      window.setTimeout(() => this.onend?.(), ear.slow);
    }
    abort() { this.finish('aborted'); }
  }
  window.SpeechRecognition = window.webkitSpeechRecognition = Recognition;
  const send = (r, text, isFinal) => r.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: text, confidence: isFinal ? 0.9 : 0 }], { isFinal })] });
  const ear = {
    level: 0.01, // the raw sound of the room; 0: the microphone is muted, and Chrome says nothing of it
    slow: 0, // ms a closed session goes on writing; 0: it ends at once
    get open() { return Boolean(rec); },
    lost,
    /** Say something out loud, a word at a time. @returns when it is over, by the clock */
    say(text) {
      const w = text.split(' ');
      let got = [];
      let on = null;
      w.forEach((word, i) => window.setTimeout(() => {
        if (!rec) return void lost.push(word);
        if (on !== rec) { on = rec; got = []; on.onsoundstart?.(); on.onspeechstart?.(); }
        got.push(word);
        window.clearTimeout(on.quiet);
        send(on, got.join(' '), false);
        if (i === w.length - 1) {
          const r = on;
          window.setTimeout(() => { if (rec === r) { send(r, got.join(' '), true); window.setTimeout(() => (ear.slow ? r.stop() : r.finish()), 700); } }, 450);
        }
      }, i * 330));
      heard.push({ at: t, text });
      return t + w.length * 330 + 450;
    },
    noise(text) { if (rec) send(rec, text, true); },
    /** Words still coming in, the line not over. */
    coming(text) { if (rec) send(rec, text, false); },
    /** The microphone is taken away, for good: blocked, or another app has it. */
    die() { opts.mic = 'blocked'; rec?.finish('not-allowed'); },
  };
  const heard = [];
  // its level (src/strength/mic-level.ts): a real sound clock doesn't run by the clock wound here. Asked for, since a page that may listen also carries a lift on by itself
  if (opts.meter) {
    Object.defineProperty(navigator, 'permissions', { value: { query: async () => ({ state: 'granted' }) }, configurable: true });
    Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: async () => { const track = { muted: false, readyState: 'live', stop() {} }; return { getAudioTracks: () => [track], getTracks: () => [track] }; } }, configurable: true });
    {
      window.AudioContext.prototype.createMediaStreamSource = () => ({ connect(): undefined {} }) as Partial<MediaStreamAudioSourceNode> as MediaStreamAudioSourceNode;
      window.AudioContext.prototype.createAnalyser = () => ({ fftSize: 8, getFloatTimeDomainData: ((d) => d.fill(ear.level)) as (d: Float32Array) => void }) as AnalyserNode;
    }
  }

  /* ---------- Claude and the outside ---------- */
  const claude: { calls: object[]; reply: (body: object) => string | object } = { calls: [], reply: () => ({ say: 'Nice and steady.' }) };
  const realFetch = window.fetch.bind(window);
  window.fetch = (url, init) => {
    const u = String((url as Request)?.url ?? url);
    if (!/^https?:/.test(u) || u.startsWith(location.origin) || (opts.home && u.startsWith(opts.home))) return realFetch(url, init);
    if (!u.startsWith('https://api.anthropic.com/')) {
      window.rehearsal.outside.push(u);
      return Promise.reject(new TypeError('offline in a rehearsal'));
    }
    const body = JSON.parse(init.body as string);
    claude.calls.push({ at: t, body });
    const text = claude.reply(body);
    return new Promise((ok) => window.setTimeout(() => ok(new Response(JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: typeof text === 'string' ? text : JSON.stringify(text) }], usage: { input_tokens: 900, output_tokens: 40 } }), { status: 200 })), 1800));
  };

  /* ---------- a strap and pedals ---------- */
  const ble = { hr: null, watts: null, rpm: 0, on: true };
  const make = (kind, service, name) => {
    const ch = new EventTarget();
    let live = false;
    let revs = 0;
    let crankAt = 0;
    const dev = new EventTarget() as EventTarget & { gatt: { connected: boolean }; drop(): void };
    Object.assign(ch, { startNotifications: async () => { live = true; } });
    const server = { getPrimaryService: async () => ({ getCharacteristic: async (c) => { if (c !== (kind === 'hr' ? 0x2a37 : 0x2a63)) throw new Error('no such characteristic'); return ch; } }) };
    Object.assign(dev, { id: `${kind}-made-up`, name, gatt: { connected: false, connect: async () => { if (!ble.on) throw new Error('out of range'); dev.gatt.connected = true; return server; }, disconnect: () => dev.drop() } });
    dev.drop = () => { live = false; dev.gatt.connected = false; dev.dispatchEvent(new Event('gattserverdisconnected')); };
    window.setInterval(() => {
      if (!live) return;
      let v;
      if (kind === 'hr') {
        if (ble.hr === null) return;
        v = new DataView(new ArrayBuffer(4));
        v.setUint8(0, 0x10);
        v.setUint8(1, ble.hr);
        v.setUint16(2, Math.round((60 / ble.hr) * 1024), true);
      } else {
        if (ble.watts === null) return;
        const before = Math.floor(revs);
        revs += ble.rpm / 60;
        if (Math.floor(revs) > before) crankAt = Math.round((t - t0 - ((revs % 1) * 60000) / ble.rpm) * 1.024); // when that turn ended
        v = new DataView(new ArrayBuffer(8));
        v.setUint16(0, 0x20, true);
        v.setInt16(2, Math.round(ble.watts), true);
        v.setUint16(4, Math.floor(revs) & 0xffff, true);
        v.setUint16(6, crankAt & 0xffff, true);
      }
      ch.value = v;
      ch.dispatchEvent(new Event('characteristicvaluechanged'));
    }, 1000);
    return dev;
  };
  const devices = { [0x180d]: make('hr', 0x180d, 'Strap'), [0x1818]: make('power', 0x1818, 'Pedals') };
  Object.defineProperty(navigator, 'bluetooth', { configurable: true, value: {
    requestDevice: async ({ filters }) => {
      const d = devices[filters[0].services[0]];
      if (!d) throw new Error('User cancelled the requestDevice() chooser.');
      window.rehearsal.picked.push(d.name);
      return d;
    },
    ...(opts.getDevices ? { getDevices: async () => Object.values(devices) } : {}),
  } });

  /* ---------- the clipboard, and the lock ---------- */
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (s) => { window.rehearsal.copied = s; } } });
  navigator.vibrate = () => true;

  window.rehearsal = { run, sleep, says, heard, ear, claude, ble, devices, errors: [], outside: [], picked: [], copied: null, held: false, now: () => t, sec: () => Math.round((t - t0) / 1000) };
}

/** The world as text for Page.addScriptToEvaluateOnNewDocument. */
export const worldSource = (opts: Loose = {}) => `if (location.protocol.startsWith('http')) (${world.toString()})(${JSON.stringify(opts)});`;
