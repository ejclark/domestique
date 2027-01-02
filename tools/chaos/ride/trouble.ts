/**
 * Trouble for the made-up world (tools/rehearse/world.ts), put in the page right after it: sensors that drop, freeze and
 * lie, a phone that locks, a voice that fails, no internet, no storage, a clock that jumps. It replaces the world's own
 * Bluetooth and Claude with ones that can go wrong, and keeps the truth: what each sensor really sent, and when.
 *
 * Runs in the page as text, so it can't import anything.
 */
export function trouble() {
  const w = window.rehearsal;
  const keep = JSON.parse(sessionStorage.getItem('chaos:keep') ?? '{"skew":0,"slept":0}');
  const save = () => sessionStorage.setItem('chaos:keep', JSON.stringify(keep));

  /* ---------- pictures nobody looks at: the charts are drawn on nothing, which halves the time a ride takes ---------- */
  for (const k of ['fill', 'stroke', 'fillRect', 'clearRect', 'strokeRect', 'fillText', 'strokeText', 'arc', 'lineTo', 'moveTo', 'beginPath', 'closePath', 'bezierCurveTo', 'quadraticCurveTo', 'rect', 'roundRect', 'clip', 'save', 'restore']) CanvasRenderingContext2D.prototype[k] = () => {};

  /* ---------- the same chance every time ---------- */
  let seed = 1;
  Math.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

  /* ---------- the clock: a jump the phone makes, or time a sleeping page never saw ---------- */
  const World = window.Date;
  let slept = 0;
  window.Date = class extends World {
    constructor(...a: ConstructorParameters<typeof Date>) { a.length ? super(...a) : super(World.now() + keep.skew + keep.slept); }
    static now() { return World.now() + keep.skew + keep.slept; }
  } as DateConstructor;
  const perf = performance.now;
  performance.now = () => perf() + slept;
  AbortSignal.timeout = (ms) => { // the real one runs on the real clock
    const c = new AbortController();
    setTimeout(() => c.abort(new DOMException('too long', 'TimeoutError')), ms);
    return c.signal;
  };

  /* ---------- the phone closes a page without a word, unless told otherwise ---------- */
  for (const e of ['beforeunload', 'pagehide']) window.addEventListener(e, (ev) => ev.stopImmediatePropagation(), true);
  let hidden = false;
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (hidden ? 'hidden' : 'visible') });
  window.addEventListener('visibilitychange', (ev: Event & { madeUp?: boolean }) => { if (!ev.madeUp) ev.stopImmediatePropagation(); }, true);
  type Lock = EventTarget & { gone?: boolean, release?: () => Promise<void> };
  let lock: Lock = null;
  Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async () => {
    if (hidden) throw new DOMException('hidden', 'NotAllowedError');
    const l: Lock = lock = new EventTarget();
    l.release = async () => { if (l.gone) return; l.gone = true; l.dispatchEvent(new Event('release')); };
    return l;
  } } });
  const hide = (on) => {
    if (hidden === on) return;
    hidden = on;
    if (on) lock?.release();
    const ev: Event & { madeUp?: boolean } = new Event('visibilitychange', { bubbles: true });
    ev.madeUp = true;
    document.dispatchEvent(ev);
  };

  /* ---------- a strap and pedals ---------- */
  const sensors: Loose = {};
  const make = (kind, id, name) => {
    const s: { kind: string, want: number | null, rpm: number, inRange: boolean, how: string, hang: boolean, sent: { at: number, v: number }[], live: boolean, held: [DataView, number][], last: number | null, drop?: () => void, dev?: EventTarget } = { kind, want: null, rpm: 88, inRange: true, how: 'ok', hang: false, sent: [], live: false, held: [], last: null };
    const ch: EventTarget & { startNotifications?: () => Promise<void> } = new EventTarget();
    const dev = new EventTarget();
    let revs = 0;
    let crankAt = 0;
    let turn = 0;
    ch.startNotifications = async () => { s.live = true; };
    const server = { getPrimaryService: async () => ({ getCharacteristic: async (c) => { if (c !== (kind === 'hr' ? 0x2a37 : 0x2a63)) throw new Error('no such characteristic'); return ch; } }) };
    const gatt = { connected: false, disconnect: () => s.drop(), connect: async () => {
      const mine = ++turn;
      await new Promise((ok) => setTimeout(ok, 300));
      if (s.hang) { while (s.hang && mine === turn) await new Promise((ok) => setTimeout(ok, 500)); }
      if (!s.inRange) throw new DOMException('Connection failed for unknown reason.', 'NetworkError');
      gatt.connected = true;
      return server;
    } };
    Object.assign(dev, { id, name, gatt });
    s.drop = () => { const was = gatt.connected; s.live = false; gatt.connected = false; s.held = []; if (was) dev.dispatchEvent(new Event('gattserverdisconnected')); };
    s.dev = dev;
    const give = (v, n) => { if (!s.live) return; s.sent.push({ at: w.now(), v: n }); if (s.sent.length > 400) s.sent.shift(); ch.value = v; ch.dispatchEvent(new Event('characteristicvaluechanged')); };
    setInterval(() => {
      if (!s.live || s.want === null || s.asleep || s.how === 'quiet') return;
      let n = Math.round(s.want);
      if (s.how === 'frozen') n = s.last ?? n;
      else if (s.how === 'zeros') n = 0;
      else if (s.how === 'spikes') n = kind === 'hr' ? 255 : 4000 + (w.sec() % 3) * 900;
      s.last = n;
      let v;
      if (kind === 'hr') {
        v = new DataView(new ArrayBuffer(4));
        v.setUint8(0, 0x10); v.setUint8(1, n); v.setUint16(2, n ? Math.round((60 / n) * 1024) : 0, true);
      } else {
        const rpm = s.how === 'zeros' ? 0 : s.rpm;
        const before = Math.floor(revs);
        revs += rpm / 60;
        if (Math.floor(revs) > before) crankAt = Math.round((perf() - ((revs % 1) * 60000) / rpm) * 1.024);
        v = new DataView(new ArrayBuffer(8));
        v.setUint16(0, 0x20, true); v.setInt16(2, n, true); v.setUint16(4, Math.floor(revs) & 0xffff, true); v.setUint16(6, crankAt & 0xffff, true);
      }
      if (s.how !== 'bursts') return give(v, n);
      s.held.push([v, n]);
      if (s.held.length >= 7) { const all = s.held; s.held = []; for (const h of all) give(...h); }
    }, 1000);
    sensors[kind] = s;
    return dev;
  };
  const devices = { [0x180d]: make('hr', 'strap-made-up', 'Strap'), [0x1818]: make('power', 'pedals-made-up', 'Pedals') };
  Object.defineProperty(navigator, 'bluetooth', { configurable: true, value: { requestDevice: async ({ filters }) => devices[filters[0].services[0]] ?? Promise.reject(new DOMException('cancelled', 'NotFoundError')) } });

  /* ---------- the internet and Claude ---------- */
  const net = { on: true, claude: 'ok', asked: [], n: 0 };
  const page = window.fetch; // the world's: its own origin, and nothing else
  const fake = (url, init) => new Promise<Response>((ok, fail) => {
    init?.signal?.addEventListener('abort', () => fail(init.signal.reason));
    const after = (ms, f) => setTimeout(f, ms);
    if (!net.on) return void after(40, () => fail(new TypeError('Failed to fetch')));
    const row = { at: w.now(), text: String(JSON.parse(init.body).messages.at(-1).content), how: net.claude, n: ++net.n };
    net.asked.push(row);
    const say = (text, status = 200, raw = null) => ok(new Response(raw ?? JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text }], usage: { input_tokens: 900, output_tokens: 40 } }), { status }));
    const good = `Answer ${row.n}. Hold it steady there and breathe.`;
    const how = net.claude;
    if (how === 'hang') return;
    if (how === 'busy') return void after(700, () => say('', 529, '{"type":"error","error":{"type":"overloaded_error","message":"Overloaded"}}'));
    if (how === 'limit') return void after(500, () => say('', 429, '{"type":"error","error":{"message":"rate limit"}}'));
    if (how === 'junk') return void after(900, () => say('', 200, '<html>Sign in to the wifi</html>'));
    if (how === 'empty') return void after(1200, () => say(''));
    if (how === 'long') return void after(1800, () => say(`${good} ${'And keep your shoulders loose while you look a little further down the road. '.repeat(9)}`));
    after(how === 'slow' ? 9000 : 1300, () => say(good));
  });
  window.fetch = (url: (string | URL) & { url?: undefined } | Request, init) => (String(url?.url ?? url).startsWith('https://api.anthropic.com/') ? fake(url, init) : net.on ? page(url, init) : Promise.reject(new TypeError('Failed to fetch')));

  /* ---------- the microphone ---------- */
  const mic = { how: 'ok' };
  const Ear = window.SpeechRecognition;
  let open = null;
  window.SpeechRecognition = window.webkitSpeechRecognition = class extends Ear {
    start() {
      open = this;
      if (mic.how === 'taken' || mic.how === 'nonet') return void setTimeout(() => { this.onerror?.({ error: mic.how === 'taken' ? 'audio-capture' : 'network' }); this.onend?.(); }, 60);
      super.start();
    }
  };
  const cutMic = () => { const r = open; if (r && w.ear.open) { r.onerror?.({ error: mic.how === 'nonet' ? 'network' : 'audio-capture' }); r.finish(); } };
  /** Say it: garbled when the mic mishears; lost when it can't hear. */
  const speak = (text, { mishear = false }: { mishear?: boolean } = {}): {until: number, lost: () => boolean, line?: string} => {
    if (mic.how !== 'ok') return { until: w.now(), lost: () => true };
    const wrong = { power: 'flower', next: 'text', left: 'lift', heart: 'hard', ease: 'cheese', lap: 'nap', coach: 'couch', legs: 'eggs', ride: 'bride' };
    const line = mishear ? text.split(' ').map((x) => wrong[x] ?? x).join(' ') : text;
    const n = w.ear.lost.length;
    const until = w.ear.say(line);
    return { until, line, lost: () => w.ear.lost.length > n };
  };

  /* ---------- the coach's voice ---------- */
  const voice = { how: 'ok', tried: [] };
  const synth = window.speechSynthesis;
  let stuck = null; // a line that never says it is done
  const odd = {
    get speaking() { return Boolean(stuck) || synth.speaking; },
    get pending() { return synth.pending; },
    speak(u) {
      voice.tried.push({ at: w.now(), text: u.text, how: voice.how });
      if (voice.how === 'fails') return void setTimeout(() => u.onerror?.({ error: 'synthesis-failed' }), 100);
      if (voice.how === 'drops') return;
      if (voice.how === 'noend') { stuck = u; w.says.push({ at: w.now(), text: u.text, cut: false, end: w.now() + 2000 }); return void setTimeout(() => u.onstart?.({}), 100); }
      synth.speak(u);
    },
    cancel() { const u = stuck; stuck = null; if (u) setTimeout(() => u.onerror?.({ error: 'interrupted' }), 5); synth.cancel(); },
    resume() {}, pause() {}, getVoices: () => [], addEventListener() {}, removeEventListener() {},
  };
  Object.defineProperty(window, 'speechSynthesis', { value: odd, configurable: true });

  /* ---------- the phone's storage ---------- */
  const store = { full: null, refused: 0 };
  /** The browser's own refusal, with the way there in it: a DOMException carries none. */
  const noRoom = () => { const e = new DOMException('The quota has been exceeded.', 'QuotaExceededError'); const way = new Error().stack.split('\n').slice(3, 7).map((l) => l.trim().replace(/https?:\/\/[^/]+\//, '')).join(' '); Object.defineProperty(e, 'stack', { value: `QuotaExceededError ${way}` }); return e; };
  const set = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k, v) {
    if (store.full && this === localStorage && String(v).length > (localStorage.getItem(k)?.length ?? 0)) { store.refused += 1; throw noRoom(); }
    return set.call(this, k, v);
  };
  const put = IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put = function (...a) {
    if (store.full === 'all') throw noRoom();
    return put.apply(this, a);
  };

  window.chaos = {
    sensors, net, mic, voice, store, hide, speak, cutMic,
    get hidden() { return hidden; },
    /** The page sleeps: the world goes on `sec` seconds and nothing in the page runs. */
    sleep(sec) { slept += sec * 1000; keep.slept += sec * 1000; save(); },
    jump(sec) { keep.skew += sec * 1000; save(); },
    dates: () => Date.now(),
    errors: [],
    /** The size of each file the page handed over. */
    files: [],
  };
  const hand = URL.createObjectURL.bind(URL);
  URL.createObjectURL = (b: Blob) => { window.chaos.files.push(b.size); return hand(b); };
  window.addEventListener('error', (e) => window.chaos.errors.push(String(e.error?.stack ?? e.message)));
  window.addEventListener('unhandledrejection', (e) => window.chaos.errors.push(`promise: ${String(e.reason?.stack ?? e.reason)}`));
}
