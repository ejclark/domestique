/**
 * Put in front of the app's own screen when it runs inside the big screen (live.mjs builds the page, docs/picks/README.md says how to
 * drive it). It gives the app a storage and a clock of its own, taps its way to one moment of a workout, lets it run on from there,
 * and changes named things on it while it runs. Text, put into the page; it imports nothing.
 *
 *   tv.do({ tweak: { clock: { size: 0.8 }, line: { text: 'Chest tall' }, 'film.LOOK_SEC': 2.5 } })
 *   tv.do({ tweak: … , anyway: true })   although a settled rule says no      tv.do({ flip: true })    the version before, and again: back
 *   line: { only: 3 } shows the third line alone; line: { text: '…' } says our own instead
 *   tv.do({ undo: true })                one tweak fewer                      tv.do({ again: true })   from the moment's start
 *
 * A tweak is tried, measured and, when it breaks a settled rule that held before, taken back before a single picture is drawn.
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
  const versions = [spec.tweaks ?? {}];
  let at = 0;
  let before = 0;
  /** Timings by the names people use; any other name is one of the app's own numbers (film.LOOK_SEC). pace: the lifter's speed, 1 as the app has it. */
  const TIMES = { step: 'film.LOOK_SEC', slow: 'film.SLOW_SEC', stand: 'film.STAND_SEC', wayin: 'getin.STEP_S' };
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
  function words() {
    const now = versions[at];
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
  function wear(v) {
    at = v;
    const now = versions[at];
    const one = Object.entries(now).filter(([, o]) => o?.only && o.text === undefined).map(([n, o]) => `${PARTS[n] ?? n} { & > :not(:nth-child(${Number(o.only)})) { display: none !important; } }`); // one line of a list
    sheet.textContent = Object.entries(now).filter(([, o]) => o && typeof o === 'object').map(([n, o]) => (n === 'colors' ? `:root, :root[data-theme] { ${Object.entries(o).flatMap(([k, c]) => colorsOf(k).map((x) => `--${x}: ${c} !important`)).join('; ')} }` : `${PARTS[n] ?? n} { ${rule(o)} }`)).join('\n') + one.join('\n');
    const set = Object.fromEntries(Object.entries(now).filter(([, x]) => typeof x === 'number').map(([k, x]) => [timeOf(k), x]));
    window.livePace = set.pace ?? 1;
    for (const [k, n] of Object.entries(NUM())) { n.first ??= n.get(); n.set(set[k] ?? n.first); }
    words();
  }

  /* ---------- the settled rules, in the same instant ---------- */
  let tall = 0; // the most of the screen the lifter took, standing, at the app's own size: low in a squat is still the same lifter
  const look = () => {
    document.body.getBoundingClientRect();
    for (const a of document.getAnimations()) if (a instanceof CSSTransition) a.finish();
    const v = window.liveRules.measure();
    const by = ((versions[at].lifter?.scale ?? 1) * (versions[at].lifter?.size ?? 1)) ** 2;
    tall = Math.max(tall, v.figure / by);
    return window.liveRules.broken({ ...v, figure: v.figure && Math.round(tall * by * 10) / 10 });
  };
  const kindOf = (s) => (/^too faint/.test(s) ? s.replace(/ \(.*$/, '') : s.replace(/[\d.]+%?/g, '#').replace(/:.*$/, ''));
  const linesIn = (l) => Number(/^\d+(?= lines)/.exec(l.find((s) => / lines of text/.test(s)) ?? '')?.[0] ?? 0);
  let verdict = null;

  const list = () => versions[at];
  const state = (more = {}) => ({ tweaks: list(), version: at, of: versions.length - 1, rules: verdict, screen: { ...$('live')?.dataset }.screen, ...more });
  /** The big screen takes at most 2,000 letters from a frame. */
  const tell = (more) => { let s = state(more); if (JSON.stringify(s).length > 1900) s = { ...s, rules: (s.rules ?? []).map((x) => x.slice(0, 60)), tweaks: Object.keys(s.tweaks) }; parent.postMessage({ tv: 'mock', state: s }, '*'); };

  /** The numbers change what a film was made from: it is made again, from the moment's start. */
  const numbersOf = (v) => JSON.stringify(Object.entries(versions[v]).filter(([k, x]) => typeof x === 'number' && k !== 'pace'));
  function tweak(o, anyway) {
    const strange = Object.keys(o).filter((k) => typeof o[k] === 'number' && k !== 'pace' && !(timeOf(k) in NUM()));
    const none = (k) => { try { return !document.querySelector(PARTS[k] ?? k); } catch { return true; } };
    const nobody = Object.keys(o).filter((k) => o[k] && typeof o[k] === 'object' && k !== 'colors' && none(k));
    const noColor = Object.keys(o.colors ?? {}).filter((k) => !getComputedStyle(document.documentElement).getPropertyValue(`--${colorsOf(k)[0]}`));
    if (strange.length || nobody.length || noColor.length) return { refused: [...strange, ...nobody, ...noColor].map((k) => `nothing here is called ${k}`)  };
    const was = at;
    const then = look();
    const held = new Set(then.map(kindOf));
    const next = { ...versions[was] };
    for (const [k, x] of Object.entries(o)) { if (x === null) delete next[k]; else next[k] = typeof x === 'object' ? { ...next[k], ...x } : x; }
    versions.splice(was + 1);
    versions.push(next);
    wear(versions.length - 1);
    const now = look();
    const news = now.filter((b) => !held.has(kindOf(b)) || (/ lines of text/.test(b) && linesIn(now) > linesIn(then)));
    if (news.length && !anyway) { versions.pop(); wear(was); verdict = look(); return { refused: news }; } // nobody saw it: no picture was drawn in between
    before = was;
    verdict = now;
    return numbersOf(was) === numbersOf(at) ? {} : { restart: true };
  }
  addEventListener('message', (e) => {
    const d = e.source === parent && e.data?.tv === 'do' ? e.data.do : null;
    if (!d) return;
    let more = {};
    try {
      if (d.tweak) more = tweak(d.tweak, d.anyway);
      if (d.flip) { const n = numbersOf(at); const to = before; before = at; wear(to); verdict = look(); more = { restart: n !== numbersOf(at) }; }
      if (d.undo && at > 0) { const n = numbersOf(at); versions.splice(at); wear(at - 1); before = Math.max(0, at - 1); verdict = look(); more = { restart: n !== numbersOf(at) }; }
      if (d.again || more.restart) { delete more.restart; begin(); more.again = true; }
    } catch (err) { more = { refused: [err.message] }; }
    if (d.list) more = { ...more, names: Object.keys(PARTS), colors: Object.keys(COLORS), times: { pace: window.livePace, ...Object.fromEntries(Object.entries(TIMES).filter(([, n]) => n in NUM()).map(([k, n]) => [k, NUM()[n].get()])) } };
    if (d.tweak || d.flip || d.undo || d.again || d.list) tell(more);
  });

  /* ---------- running on ---------- */
  let last = null;
  let busy = true;
  let run = 0; // which start this is
  function tick() {
    const n = real.now();
    const by = last === null ? 0 : n - last;
    last = n;
    if (!busy && by > 0) { busy = true; const mine = run; window.rehearsal.run(Math.min(by, 100)).then(() => { if (mine === run) busy = false; }); }
    real.frame(tick);
  }
  /** Fresh numbers need a fresh page of the app: the frame loads itself again, wearing the same version. */
  function begin() { window.name = JSON.stringify({ versions, at, before }); location.reload(); }

  window.liveStart = async (load) => {
    const t = real.now();
    window.rehearsal.held = true;
    document.head.append(sheet);
    if (window.name.startsWith('{"versions"')) { const s = JSON.parse(window.name); window.name = ''; versions.splice(0, 1, ...s.versions); before = s.before; at = s.at; }
    await load();
    for (let i = 0; document.documentElement.dataset.ready !== 'strength' && i < 200; i += 1) await window.rehearsal.run(20);
    wear(at);
    await arrive(spec.at);
    new MutationObserver(words).observe(document.body, { subtree: true, childList: true, characterData: true });
    words();
    document.documentElement.classList.remove('live-wait');
    verdict = look();
    busy = false;
    real.frame(tick);
    tell({ ready: true, tookMs: Math.round(real.now() - t) });
  };
})();
