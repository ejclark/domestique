/**
 * Put in front of the app's own screen when it runs inside the big screen (live.mjs builds the page, docs/picks/README.md says how to
 * drive it). It gives the app a storage and a clock of its own, taps its way to one moment of a workout, lets it run on from there,
 * and says what a change is there (live-versions.js has the calls). Text, put into the page; it imports nothing.
 *
 *   { clock: { size: 0.8 }, line: { only: 3 }, name: { text: 'Squat' }, colors: { green: '#…' }, pace: 0.8, step: 3 }
 *   lines: true  the dotted lines to hold, each in its turn; 'stay': all the time; false
 *   a part takes text color size scale x y fade hide gone css; line: { only: 3 } shows the third line alone
 */
(() => {
  /* ---------- a closed frame has no storage, no address and no locks: the app gets its own ---------- */
  const shelf = () => { const m = new Map(); return { getItem: (k) => m.get(String(k)) ?? null, setItem: (k, v) => void m.set(String(k), String(v)), removeItem: (k) => void m.delete(String(k)), clear: () => m.clear(), key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; } }; };
  const own = (o, k, value) => { try { Object.defineProperty(o, k, { configurable: true, value }); } catch { /* the app finds what the browser has */ } };
  own(window, 'localStorage', shelf());
  own(window, 'sessionStorage', shelf());
  own(window, 'indexedDB', undefined);
  own(navigator, 'serviceWorker', { register: async () => ({}), addEventListener() {}, getRegistration: async () => undefined });
  own(navigator, 'locks', { request: async (n, a, b) => (b ?? a)({ name: n }) });
  history.replaceState = history.pushState = () => {};
  // not a sound: it comes up on a TV with somebody talking in front of it
  for (const k of ['AudioContext', 'webkitAudioContext', 'OfflineAudioContext', 'speechSynthesis']) own(window, k, undefined);
  own(HTMLMediaElement.prototype, 'play', () => Promise.resolve());
  own(navigator, 'vibrate', () => true);
  const real = { now: performance.now.bind(performance), frame: requestAnimationFrame.bind(window) }; // the big screen's own clock: it can slow it and stop it (frame.js)

  const $ = (id) => document.getElementById(id);
  const spec = window.liveSpec;
  const up = (id) => { const e = $(id); return Boolean(e) && !e.closest('[hidden]') && e.getClientRects().length > 0; };
  const text = (id) => $(id)?.textContent ?? '';

  /* ---------- to the moment ---------- */
  const seconds = (s) => { const m = /(\d+):(\d\d)/.exec(s); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
  const here = (m, s) => s.screen === m.screen && (m.screen === 'set' ? text('exercise') : text('next')).toLowerCase().includes(m.lift.toLowerCase()) && (!m.set || (m.screen === 'set' ? text('label') : text('next')).includes(`et ${m.set} of`));
  async function arrive(m) {
    const R = window.rehearsal;
    $('start').click();
    await R.run(500);
    if (up('ask-box')) { $('ask-box').querySelector('button').click(); await R.run(500); }
    if (up('usual-light')) { $('usual-light').click(); await R.run(500); }
    for (let i = 0; i < 400; i += 1) {
      const s = $('live').dataset;
      if ($('live').hidden) throw new Error('the workout ended before that moment');
      if (here(m, s)) break;
      if (up('ask-box')) { $('ask-box').querySelector('button').click(); await R.run(200); }
      if (s.screen === 'rest') {
        if (up('ask')) $('rir-row').children[2]?.click();
        R.sleep(m.restSec * 1000);
        $('skip').click();
      } else { R.sleep(m.setSec * 1000); $('done').click(); }
      await R.run(150);
      if (i === 399) throw new Error('that moment never came');
    }
    if (m.screen === 'rest') { const left = seconds(text('clock')); if (m.left != null && left > m.left) await R.run((left - m.left) * 1000); }
    else for (let i = 0; m.rep != null && i < 400 && !(['follow', 'finished'].includes($('live').dataset.count) && Number(/^\d+/.exec(text('target'))?.[0]) >= m.rep); i += 1) await R.run(250);
  }

  /* ---------- the versions ---------- */
  /** The screen's parts by the names people use. Any other name is taken as the app's own selector. */
  const PARTS = { clock: '#clock', clockline: '#rest-line', lifter: '#demo-fig', stage: '#stage', line: '#steps', name: '.st-next-name, #exercise', next: '#next', count: '#target', reps: '#next .st-n, #target .st-n', weight: '.st-load-mark', doneby: '.st-time', track: '#track', mic: '#buddy-mic', label: '#label', ...spec.parts };
  /** Colors by the names people use; any other name is one of the app's own (theme.css). */
  const COLORS = { green: ['mark-lime', 'ok'], blue: ['mark-cyan'], white: ['strong'], grey: ['muted'], amber: ['warn'], background: ['bg'] };
  const colorsOf = (k) => COLORS[k] ?? [k.replace(/^--/, '')];
  const sheet = document.createElement('style');
  let last = null; // the clock's last look
  let busy = true; // the app is being moved on
  let V = null; // the versions, once they are there
  const NOW = () => V?.now() ?? {};
  /** Timings by the names people use; any other name is one of the app's own numbers (film.LOOK_SEC). pace: the lifter's speed, 1 as the app has it. */
  const TIMES = { step: 'film.LOOK_SEC', slow: 'film.SLOW_SEC', stand: 'film.STAND_SEC', wayin: 'getin.STEP_S' };
  /** Parts of the drawing that can be left out: what live.mjs put a switch in for. The stroke behind the weight is off unless asked for. */
  const SWITCHES = { trail: false, headband: true };
  /** The two lines to hold: each in its turn as the rep goes (the weight's path on the way, the level line near the bottom), or both all the time. */
  const TURN = (t) => (t < 0.7 ? [[0, Math.min((0.7 - t) / 0.15, 1)]] : [[1, Math.min((t - 0.7) / 0.15, 1)]]);
  const LINES = { true: TURN, stay: () => [[0, 1], [1, 1]] };
  const timeOf = (k) => TIMES[k] ?? k;
  const px = (n) => (typeof n === 'number' ? `${n}%` : String(n));
  const rule = (o) => [
    o.color && `color: ${o.color} !important; -webkit-text-fill-color: ${o.color} !important`,
    o.fill && `fill: ${o.fill} !important`, o.background && `background: ${o.background} !important`,
    o.size && `zoom: ${o.size} !important`, o.scale && `scale: ${o.scale} !important`,
    (o.x || o.y) && `translate: ${px(o.x ?? 0)} ${px(o.y ?? 0)} !important`,
    o.fade !== undefined && `opacity: ${o.fade} !important`, o.hide && 'visibility: hidden !important', o.gone && 'display: none !important', o.css,
  ].filter(Boolean).join('; ');
  const said = new Map(); // what the app wrote, for the parts we say otherwise: part's name -> element -> its own pieces
  const ours = new WeakMap(); // element -> the piece we put there
  /** A list says it as its first line; anything else as plain words. */
  function piece(e, words) {
    const li = e.firstElementChild;
    if (!li || !/^[OU]L$/.test(e.tagName)) return document.createTextNode(words);
    const one = li.cloneNode(true);
    const walk = document.createTreeWalker(one, NodeFilter.SHOW_TEXT);
    let last = null;
    while (walk.nextNode()) last = walk.currentNode;
    if (last) last.data = words; else one.textContent = words;
    return one;
  }
  function words(now = NOW()) {
    for (const [n, was] of [...said]) if (now[n]?.text === undefined || was.words !== now[n].text) { said.delete(n); for (const [e, own] of was.of) if (e.isConnected && ours.has(e)) { ours.delete(e); e.replaceChildren(...own); } }
    for (const [n, o] of Object.entries(now)) {
      if (o?.text === undefined) continue;
      for (const e of document.querySelectorAll(PARTS[n] ?? n)) {
        if (!e.textContent || (ours.has(e) && ours.get(e) === e.firstChild && e.childNodes.length === 1)) continue;
        if (!said.has(n)) said.set(n, { words: o.text, of: new Map() });
        said.get(n).of.set(e, [...e.childNodes]);
        const p = piece(e, o.text);
        ours.set(e, p);
        e.replaceChildren(p);
      }
    }
  }
  const NUM = () => globalThis.liveNumbers ?? {};
  function wear(now) {
    const one = Object.entries(now).filter(([, o]) => o?.only && o.text === undefined).map(([n, o]) => `${PARTS[n] ?? n} { & > :not(:nth-child(${Number(o.only)})) { display: none !important; } }`); // one line of a list
    sheet.textContent = Object.entries(now).filter(([, o]) => o && typeof o === 'object').map(([n, o]) => (n === 'colors' ? `:root, :root[data-theme] { ${Object.entries(o).flatMap(([k, c]) => colorsOf(k).map((x) => `--${x}: ${c} !important`)).join('; ')} }` : `${PARTS[n] ?? n} { ${rule(o)} }`)).join('\n') + one.join('\n');
    const set = Object.fromEntries(Object.entries(now).filter(([, x]) => typeof x === 'number').map(([k, x]) => [timeOf(k), x]));
    window.livePace = set.pace ?? 1;
    window.liveLines = LINES[now.lines] ?? null;
    window.liveOff = Object.fromEntries(Object.entries(SWITCHES).map(([k, on]) => [k, !(now[k] ?? on)]));
    for (const [k, n] of Object.entries(NUM())) { n.first ??= n.get(); n.set(set[k] ?? n.first); }
    words(now);
  }

  /* ---------- the settled rules, in the same instant ---------- */
  let tall = 0; // the most of the screen the lifter took, standing, at the app's own size: low in a squat is still the same lifter
  const look = (lifter = NOW().lifter) => {
    document.body.getBoundingClientRect();
    for (const a of document.getAnimations()) if (a instanceof CSSTransition) a.finish();
    const v = window.liveRules.measure();
    const by = ((lifter?.scale ?? 1) * (lifter?.size ?? 1)) ** 2;
    tall = Math.max(tall, v.figure / by);
    return window.liveRules.broken({ ...v, figure: v.figure && Math.round(tall * by * 10) / 10 });
  };
  /** Every name in a change that nothing here answers to. */
  function unknown(o) {
    const none = (k) => { try { return !document.querySelector(PARTS[k] ?? k); } catch { return true; } };
    return [
      ...Object.keys(o).filter((k) => k !== 'lines' || !(String(o[k]) in { ...LINES, false: 1 })).filter((k) => (k === 'lines' ? true : typeof o[k] === 'boolean' ? !(k in SWITCHES) : typeof o[k] === 'number' ? k !== 'pace' && !(timeOf(k) in NUM()) : o[k] && k !== 'colors' && none(k))),
      ...Object.keys(o.colors ?? {}).filter((k) => !getComputedStyle(document.documentElement).getPropertyValue(`--${colorsOf(k)[0]}`)),
    ];
  }
  const versions = () => window.liveVersions({
    first: spec.tweaks ?? {}, unknown, wear, look: () => look(),
    fromStart: (now) => JSON.stringify(Object.entries(now).filter(([k, x]) => typeof x === 'number' && k !== 'pace')), // these numbers change what the film was made from
    names: () => ({ names: Object.keys(PARTS), colors: Object.keys(COLORS), switches: [...Object.keys(SWITCHES), "lines: true false 'stay'"], times: { pace: window.livePace, ...Object.fromEntries(Object.entries(TIMES).filter(([, n]) => n in NUM()).map(([k, n]) => [k, NUM()[n].get()])) } }),
    more: () => ({ screen: $('live')?.dataset.screen, left: $('live')?.dataset.screen === 'rest' ? seconds(text('clock')) : null }),
    move: async ({ left }) => { const n = seconds(text('clock')); if (n !== null && n > left) { busy = true; await window.rehearsal.run((n - left) * 1000); busy = false; last = null; } },
  });

  /* ---------- running on ---------- */
  function tick() {
    const n = real.now();
    const by = last === null ? 0 : n - last;
    last = n;
    if (!busy && by > 0) { busy = true; window.rehearsal.run(Math.min(by, 100)).then(() => { busy = false; }); }
    real.frame(tick);
  }
  window.liveStart = async (load) => {
    const t = real.now();
    window.rehearsal.held = true;
    document.head.append(sheet);
    V = versions();
    await load();
    for (let i = 0; document.documentElement.dataset.ready !== 'strength' && i < 200; i += 1) await window.rehearsal.run(20);
    V.wear();
    await arrive(spec.at);
    new MutationObserver(() => words()).observe(document.body, { subtree: true, childList: true, characterData: true });
    words();
    document.documentElement.classList.remove('live-wait');
    busy = false;
    real.frame(tick);
    V.ready({ tookMs: Math.round(real.now() - t) });
  };
})();
