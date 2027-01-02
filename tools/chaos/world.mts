/**
 * The room around the page, on a clock nobody waits for: the browser's timers, a voice that takes as long as real speech,
 * a microphone that hears word by word and closes itself, the laptop's coach, storage, the network, and a laptop that can
 * sleep. Everything a fault can break is a switch here (faults.mts), and everything the rules need is written down.
 *
 * `t` is true time and only goes forward. The page sees `t + skew`, so its clock can be wrong.
 */
import { createDocument } from './dom.mts';
import { loadPage } from './page.mts';
import { dice } from './dice.mts';

export const STEP = 250;
const START = Date.UTC(2026, 0, 5, 23, 30); // a made-up Monday
const WORD_MS = 330;
const FINAL_MS = 450;
const speechLength = (text) => 250 + text.split(/\s+/).length * 370;
const breathe = () => new Promise((ok) => { setImmediate(ok); });

export class World {
  declare echo: any; declare coach: any; declare storage: any; declare roll: any; declare t: number; declare skew: number;
  declare tabs: any[]; declare says: any[]; declare errors: any[]; declare heard: any[]; declare asks: any[];
  declare kept: number; declare on: any; declare coachMs: number; declare coachSays: any; declare asleep: boolean;
  declare line: any; declare queue: any[]; declare saysHook: any;
  /** @param o echo: the microphone hears the coach from the speakers */
  constructor({ echo = false, coach = () => ({ say: 'Nice and steady.' }), storage = new Map(), roll = dice(0) }: {echo?: boolean, coach?: (turn: Loose) => Loose, storage?: Map<string, string>; roll?: any } = {}) {
    Object.assign(this, { echo, coach, storage, roll });
    this.t = START;
    this.skew = 0;
    this.tabs = [];
    this.says = []; // { at, text, cut, end, tab }
    this.errors = []; // { at, text }
    this.heard = []; // lines a page's microphone was given whole: { at, text, tab }
    this.asks = [];
    this.kept = 0; // writes to storage, so a reader knows when to look
    this.on = { mic: true, net: true, coach: true, voice: true, room: true };
    this.coachMs = 2600;
    this.coachSays = null; // an answer in place of the usual: { error } or raw text
    this.asleep = false;
    this.line = null;
    this.queue = [];
    this.saysHook = () => {};
  }

  now() { return this.t + this.skew; }

  /** Open the page in a tab. */
  async open() {
    const tab = new Tab(this);
    this.tabs.push(tab);
    await tab.load();
    await breathe();
    return tab;
  }

  close(tab) {
    tab.closed = true;
    this.tabs = this.tabs.filter((x) => x !== tab);
    this.queue = this.queue.filter((u) => u.tab !== tab);
    if (this.line?.u.tab === tab) this.hush(false);
  }

  /** One quarter second on, everywhere. */
  async step() {
    this.t += STEP;
    if (this.asleep) return;
    this.speech();
    for (const tab of [...this.tabs]) tab.run();
    await breathe();
  }

  /* ---------- the voice: one a computer, whatever the tab ---------- */

  speech() {
    const l = this.line;
    if (l && !l.row.started && this.t >= l.at) {
      if (!this.on.voice) return void this.drop(l, 'synthesis-failed');
      Object.assign(l.row, { started: true, at: this.t });
      this.says.push(l.row);
      this.saysHook(l.row);
      l.end = this.t + speechLength(l.row.text);
      l.u.call('onstart', {});
    }
    if (l?.row.started && this.t >= l.end) {
      l.row.end = this.t;
      this.line = null;
      if (this.echo) this.spill(l.row.text);
      l.u.call('onend', {});
    }
    if (!this.line && this.queue.length) {
      const u = this.queue.shift();
      this.line = { u, at: this.t + 120, row: { text: u.text, tab: u.tab, at: this.t, started: false, cut: false, end: null } };
    }
  }

  drop(l, error) {
    this.line = null;
    l.u.call('onerror', { error });
  }

  hush(tell = true) {
    const l = this.line;
    this.line = null;
    if (!l) return;
    if (l.row.started) Object.assign(l.row, { cut: true, end: this.t });
    if (tell) l.u.tab.later(() => l.u.call('onerror', { error: 'interrupted' }), 5);
  }

  /** The speakers, back in at the microphone: the whole line, or a piece of its end when the recogniser cut it up. */
  spill(text) {
    const w = text.split(' ');
    const whole = this.roll.chance(`spill${this.t}`, 0.5);
    const from = whole ? 0 : this.roll.whole(`spillAt${this.t}`, Math.max(0, w.length - 7), w.length - 1);
    const piece = w.slice(from, whole || this.roll.chance(`spillEnd${this.t}`, 0.5) ? undefined : from + 2).join(' ').replace(/[“”]/g, '');
    for (const tab of this.tabs) if (this.on.mic && this.on.net) tab.rec?.give(piece, true);
  }

  get speaking() { return Boolean(this.line?.row.started); }

  /* ---------- the microphone ---------- */

  /**
   * Somebody says something in the room: word by word into every open microphone.
   * @param text what the recogniser makes of it @returns over: when the last of it has landed; row.got: which tabs were given all of it
   */
  hear(text: string): {over: number, row: Loose} {
    const words = text.split(' ');
    const row = { at: this.t, text, got: new Set(), lost: 0 };
    const cut = new Map(); // tab -> { rec, words }
    words.forEach((w, i) => {
      for (const tab of this.tabs) {
        tab.later(() => {
          const { rec } = tab;
          if (!rec?.live || !this.on.mic || !this.on.net) return void (row.lost += 1);
          const c = cut.get(tab)?.rec === rec ? cut.get(tab) : { rec, words: [], from: i };
          cut.set(tab, c);
          c.words.push(w);
          rec.give(c.words.join(' '), false);
          if (i === words.length - 1) tab.later(() => {
            if (tab.rec !== rec) return;
            rec.give(c.words.join(' '), true);
            if (c.from === 0) row.got.add(tab);
          }, FINAL_MS);
        }, i * WORD_MS);
      }
    });
    this.heard.push(row);
    return { over: this.t + words.length * WORD_MS + FINAL_MS, row };
  }
}

/** One browser tab with the page in it. */
export class Tab { declare setLabel: string; declare search: string; declare opening: object|null;
  declare world: any; declare hidden: boolean; declare session: Map<any, any>; declare closed: boolean; declare loads: number;
  declare timers: Map<any, any>; declare nextId: number; declare frames: any[]; declare rec: any; declare loadedAt: any;
  declare page: any; declare byId: any; declare document: any; declare win: any; declare alive: any; declare hiddenAt: any;
  constructor(world) {
    this.world = world;
    this.hidden = false;
    this.session = new Map(); // sessionStorage: a reload keeps it
    this.closed = false;
    this.loads = 0;
  }

  /** Draw what waits for the next frame, the moving figure too: only before a picture, since no rule looks at it. */
  paint() { for (const fn of this.frames.splice(0)) fn(1e9); }

  /** (Re)load the page: every timer, line and microphone of the old one is gone. */
  async load() {
    const { world } = this;
    this.timers = new Map();
    this.nextId = 1;
    this.frames = [];
    this.rec = null;
    this.loads += 1;
    this.loadedAt = world.t;
    world.queue = world.queue.filter((u) => u.tab !== this);
    if (world.line?.u.tab === this) world.hush(false);
    const page = createDocument({ mark: 'made-up' });
    this.page = page;
    this.byId = page.byId;
    this.document = page.document;
    this.document.visibilityState = this.hidden ? 'hidden' : 'visible';
    this.win = {};
    const mine = this.loads;
    this.alive = () => !this.closed && this.loads === mine;
    await loadPage(this.globals(this.alive));
  }

  /** A timer that dies with the page it was set from. */
  later(fn, ms) { return this.add(fn, ms, 0); }

  add(fn, ms, every) {
    const id = this.nextId++;
    this.timers.set(id, { fn, at: this.world.t + Math.max(0, Number(ms) || 0), every: every ? Math.max(4, Number(ms) || 0) : 0 });
    return id;
  }

  /** Everything due by now, in order. A hidden tab's timers run once a second, after five minutes once a minute, as Chrome does. */
  run() {
    const { t } = this.world;
    if (this.hidden && t % (t - this.hiddenAt > 300000 ? 60000 : 1000) >= STEP) return;
    for (let guard = 0; guard < 500; guard++) {
      let next = null;
      for (const e of this.timers) if (e[1].at <= t && (!next || e[1].at < next[1].at)) next = e;
      if (!next) break;
      const [id, d] = next;
      if (d.every) d.at = Math.max(d.at + d.every, t - d.every + 1); // a timer that fell behind fires once, not for every turn it missed
      else this.timers.delete(id);
      this.try(d.fn);
    }
    if (!this.hidden && t % 5000 < STEP) this.paint();
  }

  /** The moving figure, now and then: enough to know that it draws. */
  paint() {
    const now = this.frames;
    this.frames = [];
    for (const f of now) this.try(() => f(this.world.t - this.loadedAt));
  }

  try(fn) {
    try { fn(); } catch (e) { this.world.errors.push({ at: this.world.t, text: String(e?.message ?? e), stack: String(e?.stack ?? '') }); }
  }

  hide(on) {
    if (this.hidden === on) return;
    this.hidden = on;
    this.hiddenAt = this.world.t;
    this.document.visibilityState = on ? 'hidden' : 'visible';
    this.try(() => this.page.fire('visibilitychange'));
    if (!on) this.run(); // its timers catch up at once
  }

  /** A press on something that can be seen. */
  press(el): boolean {
    if (!el || !el.shown || this.world.asleep || this.hidden) return false;
    this.try(() => el.click());
    return true;
  }

  globals(alive) {
    const tab = this;
    const { world } = this;
    const fetch = (url, init) => world_fetch(world, tab, String(url), init, alive);
    class PageDate extends Date {
      constructor(...a: ConstructorParameters<typeof Date>) { a.length ? super(...a) : super(world.now()); }
      static now() { return world.now(); }
    }
    class Utterance {
    declare text: any; declare tab: any; constructor(text) { this.text = text; this.tab = tab; } call(k, e) { if (alive()) tab.try(() => this[k]?.(e)); } }
    class Recognition { declare onresult: (e?: object) => void; declare onend: () => void; declare onerror: (e?: object) => void; declare onstart: () => void;
      declare live: boolean; declare quietBy: any; declare gone: boolean;
      start() {
        if (tab.rec || tab.opening) throw new Error('InvalidStateError: recognition has already started');
        tab.opening = this;
        tab.later(() => {
          tab.opening = null;
          if (this.gone) return;
          if (!world.on.mic) return this.over('audio-capture');
          if (!world.on.net) return this.over('network');
          tab.rec = this;
          this.live = true;
          this.quietBy = world.t + 8000;
          this.onstart?.();
          this.watch();
        }, 250);
      }
      /** Chrome closes a session that hears nothing, and one whose microphone or line went away. */
      watch() {
        tab.later(() => {
          if (!this.live) return;
          if (!world.on.mic) return this.over('audio-capture');
          if (!world.on.net) return this.over('network');
          if (world.t >= this.quietBy) return this.over('no-speech');
          this.watch();
        }, 500);
      }
      over(error) {
        this.live = false;
        if (tab.rec === this) tab.rec = null;
        if (error) this.onerror?.({ error });
        this.onend?.();
      }
      abort() { this.gone = true; if (tab.opening === this) tab.opening = null; if (this.live) this.over('aborted'); }
      stop() { this.abort(); }
      give(text, isFinal) {
        this.quietBy = world.t + 8000;
        tab.try(() => this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: text, confidence: isFinal ? 0.9 : 0 }], { isFinal })] }));
      }
    }
    tab.opening = null;
    const store = (map, count) => ({
      getItem: (k) => map.get(k) ?? null,
      setItem: (k, v) => {
        if (count && world.full) throw new Error('QuotaExceededError');
        map.set(k, String(v));
        if (count) world.kept += 1;
      },
      removeItem: (k) => { map.delete(k); if (count) world.kept += 1; },
      key: (i) => [...map.keys()][i] ?? null,
      get length() { return map.size; },
    });
    const win: Record<string, unknown> = {
      document: tab.document, console: { log() {}, warn() {}, error() {}, info() {} },
      Date: PageDate, performance: { now: () => world.t - tab.loadedAt },
      setTimeout: (fn, ms, ...a) => tab.add(() => fn(...a), ms, 0), setInterval: (fn, ms, ...a) => tab.add(() => fn(...a), ms, 1),
      clearTimeout: (id) => void tab.timers.delete(id), clearInterval: (id) => void tab.timers.delete(id),
      requestAnimationFrame: (fn) => tab.frames.push(fn), cancelAnimationFrame: () => { tab.frames = []; },
      matchMedia: (q) => ({ matches: /landscape/.test(q), addEventListener() {} }),
      localStorage: store(world.storage, true), sessionStorage: store(tab.session, false),
      navigator: { userAgent: 'made-up laptop', onLine: true, vibrate: () => true, wakeLock: { request: async () => ({ addEventListener() {}, release() {} }) } },
      location: { hostname: 'localhost', origin: 'http://localhost:8765', href: 'http://localhost:8765/strength.html', search: tab.search ?? world.search ?? '', reload() {} },
      speechSynthesis: {
        get speaking() { return Boolean(world.line); }, get pending() { return world.queue.length > 0; },
        speak: (u) => void world.queue.push(u),
        cancel: () => { world.queue = world.queue.filter((u) => u.tab !== tab); if (world.line?.u.tab === tab) world.hush(); },
        resume() {}, pause() {}, getVoices: () => [], addEventListener() {}, removeEventListener() {},
      },
      SpeechSynthesisUtterance: Utterance, SpeechRecognition: Recognition, webkitSpeechRecognition: Recognition,
      fetch, structuredClone, URL, URLSearchParams, Event, EventTarget, CustomEvent, Response, Headers, TextEncoder, TextDecoder,
      AbortSignal: { timeout: (ms) => ({ ms }) },
      scrollTo() {}, addEventListener: (t, fn) => (this.win[t] ??= []).push(fn), removeEventListener() {}, dispatchEvent: () => true,
    };
    win.window = win.self = win;
    return win;
  }
}

/** The laptop's own server: the coach's answers, and nothing else. */
function world_fetch(world, tab, url, init, alive) {
  const settle = (ms, fn) => new Promise((ok, fail) => { tab.later(() => { if (alive()) fn(ok, fail); }, ms); });
  if (!url.endsWith('/local/coach')) return settle(20, (ok) => ok({ ok: false, status: 404, json: async () => null, text: async () => '' }));
  const turn = JSON.parse(init.body);
  const ask: { at: number, said: string, back: number | null, failed?: boolean } = { at: world.t, said: turn.said, back: null };
  world.asks.push(ask);
  ask.failed = Boolean(!world.on.coach || world.coachSays);
  if (!world.on.coach) return settle(30, (_, fail) => fail(new TypeError('Failed to fetch')));
  const body = world.coachSays ?? { text: JSON.stringify({ say: '', sets: [], weight: 'same', act: 'none', feedback: false, ...world.coach(turn), ...world.coachAlso }) };
  const limit = init.signal?.ms ?? Infinity;
  if (world.coachMs > limit) return settle(limit, (_, fail) => fail(Object.assign(new Error('timed out'), { name: 'TimeoutError' })));
  return settle(world.coachMs, (ok) => { ask.back = world.t; ok({ ok: true, status: 200, json: async () => body }); });
}
