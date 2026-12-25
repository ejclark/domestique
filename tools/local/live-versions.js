/**
 * The versions of a live scene: what a change is, the step back, and the settled rules asked before it is drawn. Put into the page by
 * live.mjs; live-page.js (the app's screen) and live-gym.js (the 3D lifter) say what a change does there.
 *
 *   tv.do({ tweak: {…} })                 tried, measured and, when it breaks a rule that held before, taken back before a picture is drawn
 *   tv.do({ tweak: {…}, anyway: true })   shown although a rule says no       tv.do({ flip: true })    the version before, and again: back
 *   tv.do({ undo: true })                 one tweak fewer                     tv.do({ again: true })   from the moment's start
 *   tv.do({ left: 41 })                   on to that much rest left, so a new scene goes on where the last one was (every answer says `left`)
 *   tv.do({ watch: true })                look at every moment of two loops: what is missing, extra or through him (3D; live-check.mjs reads it)
 *   tv.do({ list: true })                 every name that can change          { tweak: { clock: null } } takes one name's changes off
 */
window.liveVersions = ({ first, unknown, wear, look, fromStart, names, more: facts, move, watch }) => {
  let versions = [first];
  let at = 0;
  let before = 0;
  let verdict = null;
  if (window.name.startsWith('{"versions"')) { ({ versions, at, before } = JSON.parse(window.name)); window.name = ''; }
  const put = (v) => { at = v; wear(versions[at]); };
  const kindOf = (s) => (/^too faint/.test(s) ? s.replace(/ \(.*$/, '') : s.replace(/[\d.]+%?/g, '#').replace(/:.*$/, ''));
  const linesIn = (l) => Number(/^\d+(?= lines)/.exec(l.find((s) => / lines of text/.test(s)) ?? '')?.[0] ?? 0);
  /** The big screen takes at most 2,000 letters from a frame. */
  const tell = (more = {}) => {
    let s = { tweaks: versions[at], version: at, of: versions.length - 1, rules: verdict, ...facts(), ...more };
    if (JSON.stringify(s).length > 1900) s = { ...s, rules: (s.rules ?? []).map((x) => x.slice(0, 60)), tweaks: Object.keys(s.tweaks) };
    parent.postMessage({ tv: 'mock', state: s }, '*');
  };
  function tweak(o, anyway) {
    const no = unknown(o);
    if (no.length) return { refused: no.map((k) => `nothing here is called ${k}`) };
    const was = at;
    const then = look();
    const held = new Set(then.map(kindOf));
    const next = { ...versions[was] };
    for (const [k, x] of Object.entries(o)) { if (x === null) delete next[k]; else next[k] = typeof x === 'object' ? { ...next[k], ...x } : x; }
    versions.splice(was + 1);
    versions.push(next);
    put(versions.length - 1);
    const now = look();
    const news = now.filter((b) => !held.has(kindOf(b)) || (/ lines of text/.test(b) && linesIn(now) > linesIn(then)));
    if (news.length && !anyway) { versions.pop(); put(was); verdict = look(); return { refused: news }; }
    before = was;
    verdict = now;
    return {};
  }
  addEventListener('message', (e) => {
    const d = e.source === parent && e.data?.tv === 'do' ? e.data.do : null;
    if (typeof d?.left === 'number' && move) { move(d).then(() => tell()); return; }
    if (d?.watch && watch) { watch(d.watch === true ? {} : d.watch).then((w) => tell({ watch: w }), (err) => tell({ refused: [err.message] })); return; }
    if (!d || !(d.tweak || d.flip || d.undo || d.again || d.list)) return;
    let more = {};
    const was = fromStart(versions[at]);
    try {
      if (d.tweak) more = tweak(d.tweak, d.anyway);
      if (d.flip) { const to = before; before = at; put(to); verdict = look(); }
      if (d.undo && at > 0) { versions.splice(at); put(at - 1); before = Math.max(0, at - 1); verdict = look(); }
      if (d.again || fromStart(versions[at]) !== was) { window.name = JSON.stringify({ versions, at, before }); more.again = true; location.reload(); } // what was made from it is made again
    } catch (err) { more = { refused: [err.message] }; }
    if (d.list) more = { ...more, ...names() };
    tell(more);
  });
  return { now: () => versions[at], wear: () => put(at), ready: (more) => { verdict = look(); tell({ ready: true, ...more }); } };
};
