/**
 * The TV's side of the Chromecast test (cast-tv.html, ADR 0132): the 3D lifter drawn live, then a recording of the same lift, each timed for
 * 15 seconds, then both side by side. It starts by itself and needs nothing pressed: a TV has no finger. The page's own first script
 * (cast-tv.html) tells Google's software that the page is up, before any of this has loaded.
 */
import { deviceOf, isSoft, rows, SLOW_MS, smoothness, verdict } from './cast-measure.js';
import { CREDIT } from './lifter3d/who.js';

/** One rep at a workout's tempo, seconds, and what he holds. The recording (tools/cast/clip.mjs) is made with the same. */
export const LIFT = { ex: 'curl', lb: 25, tempo: { down: 2.5, up: 1.5, hold: 0.5 } }, REP = 5;
/** Shares of the picture left free: the numbers stand on the left. */
export const ROOM = [0.46, 0.08, 0.07, 0.07];
/** How long each is timed, and what comes before: the first pictures after a start are never even. ms */
const RUN = 15000, SETTLE = 1000;
/** Longer than this and it is as good as broken, ms. */
const START = 90000;

const $ = (id) => document.getElementById(id), show = (id, text) => { $(id).textContent = text; };
const seen = { card: '', no3d: false, live: null, clip: null, ready: { live: null, clip: null }, man: '', why: '' };
window.castTest = seen; // for the look on a computer (tools/cast/try.mjs)
const later = (ms) => new Promise((ok) => setTimeout(ok, ms)), within = (what, ms, say) => Promise.race([what, later(ms).then(() => { throw new Error(say); })]);

/** The graphics chip's own name, or '' and no 3D. Asked on a canvas of its own, let go again: a Chromecast may have room for one. */
function cardOf() {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return '';
  const info = gl.getExtension('WEBGL_debug_renderer_info'), name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return name || 'no name given';
}

function numbers(at, ready) {
  const r = rows(smoothness(at), ready);
  for (const k of ['fps', 'longest', 'ready']) show(k, r[k]);
}

/** The 3D lifter on the page, ready to draw. Lighter settings, as for a phone: a Chromecast is no laptop. */
async function lifter(quality, tried = true) {
  const { makeLive } = await import('./lifter3d/live.js');
  const live = await makeLive($('live'), [LIFT.ex], { quality, marks: $('marks'), font: getComputedStyle(document.body).fontFamily, wait: 20000 }), size = { width: innerWidth, height: innerHeight };
  live.calm(false); // as many pictures as it can: how much it has to spare is what we came for
  if (tried) await live.tryOut({ ...size, dots: 1, most: SLOW_MS }); // the workout page's own rule: too slow with the film man, and the plainer one is tried
  const draw = (sec, by) => live.draw({ ...LIFT, sec: sec % REP, draws: true }, { ...size, room: ROOM, by });
  return { live, draw };
}

async function runLive() {
  const from = performance.now(), { live, draw } = await within(lifter('phone'), START, 'it took longer than 90 seconds');
  let gone = false; $('live').addEventListener('webglcontextlost', () => { gone = true; });
  draw(0, 0); seen.ready.live = performance.now() - from; seen.man = live.filmed() ? 'full lifter' : 'plain lifter';
  document.body.dataset.on = 'live';
  const at = []; let first = null, was = null, told = 0;
  await new Promise((ok, no) => {
    const turn = (now) => {
      first ??= now; const t = now - first;
      if (gone) return no(new Error('the graphics chip let go'));
      try { draw(t / 1000, was === null ? 0 : now - was); } catch (e) { return no(e); }
      was = now; if (t >= SETTLE) at.push(now);
      if (now - told > 500) { told = now; numbers(at, seen.ready.live); left(1, SETTLE + RUN - t); }
      return t < SETTLE + RUN ? requestAnimationFrame(turn) : ok();
    };
    requestAnimationFrame(turn);
  }).finally(() => { live.stop(); });
  seen.live = smoothness(at);
}

/** The recording, plain: Google's page says a Cast device can't zoom, turn or lay one video over another. */
async function runClip() {
  const v = document.createElement('video'); Object.assign(v, { muted: true, playsInline: true, src: 'src/lifter3d/cast/curl.mp4' });
  $('film').append(v); const from = performance.now(), at = []; let told = 0;
  await within(new Promise((ok, no) => { v.onplaying = ok; v.onerror = () => no(new Error(v.error?.message || 'the clip would not play')); v.play().catch(no); }), START, 'the clip never started');
  seen.ready.clip = performance.now() - from; document.body.dataset.on = 'clip';
  if (!v.requestVideoFrameCallback) seen.why = 'This Chrome doesn’t tell when a clip’s pictures come up';
  else v.requestVideoFrameCallback(function next(now, { expectedDisplayTime, mediaTime }) { if (mediaTime * 1000 >= SETTLE) at.push(expectedDisplayTime); v.requestVideoFrameCallback(next); });
  await new Promise((ok) => {
    const t = setInterval(() => { numbers(at, seen.ready.clip); left(2, (v.duration - v.currentTime) * 1000); if (performance.now() - told > 1000 * v.duration * 3) end(); }, 500), end = () => { clearInterval(t); ok(); };
    told = performance.now(); v.onended = end;
  });
  seen.clip = smoothness(at); v.remove();
}
const left = (n, ms) => show('left', `${n} of 2 · ${Math.max(0, Math.ceil(ms / 1000))} s left`);

function results() {
  const { head } = verdict({ live: seen.live, clip: seen.clip, no3d: seen.no3d, soft: isSoft(seen.card) }); show('head', head); show('live-man', seen.man);
  for (const k of ['live', 'clip']) for (const [name, text] of Object.entries(rows(seen[k], seen.ready[k]))) show(`${k}-${name}`, text);
  if (seen.why) show('why', seen.why); document.body.dataset.on = 'done'; document.documentElement.dataset.done = 'yes';
}

function device() {
  show('device', deviceOf(navigator.userAgent)); show('size', `Page drawn at ${innerWidth} × ${innerHeight}`);
  show('card', seen.card ? `Graphics: ${seen.card}` : 'Graphics: no 3D in this browser');
  show('credit', CREDIT.map((c) => `${c.what}: ${c.from}, ${c.by}, ${c.license}, changed`).join('. '));
}

async function main() {
  const params = new URLSearchParams(location.search);
  seen.card = cardOf(); seen.no3d = !seen.card; device(); document.documentElement.dataset.ready = 'cast-tv';
  if (params.has('film')) { // one moment at a time, for tools/cast/clip.mjs
    const { live, draw } = await lifter('laptop', false); document.body.dataset.on = 'film'; draw(0, 0); window.still = (sec) => draw(sec, 0); window.man = live.filmed(); window.filming = true;
  } else {
    if (!seen.no3d) await runLive().catch((e) => { seen.why = `3D stopped: ${e.message}`; });
    await runClip().catch((e) => { seen.why = [seen.why, `Clip: ${e.message}`].filter(Boolean).join('. '); });
    results();
  }
}
main(); // inside a function, for a Chromecast's older Chrome
