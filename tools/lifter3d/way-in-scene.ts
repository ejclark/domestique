// Getting into a lift, before any rep (src/lifter3d/way-in/). ?lift=split-squat&view=side&lb=25&words=0[&plain][&outfit=tank]  picture(seconds)  ?play
import { makeWay } from '/src/lifter3d/way-in/scene.js';
import { STANCE } from '/src/lifter3d/lifts/split-squat.js';
import { smooth, clamp } from '/src/lifter3d/maths.js';
const q = new URLSearchParams(location.search), W = innerWidth, H = innerHeight, id = q.get('lift') ?? 'split-squat', $ = (s) => document.querySelector(s);
if (q.has('low')) STANCE.low = q.get('low').split(',').map(Number); // another bottom, tried before it is written down
const { way, stage, marks, step, put } = await makeWay($('#c'), id, { width: W, height: H, quality: q.get('quality') ?? 'film', ratio: 1, wait: Infinity, lb: +(q.get('lb') ?? 25), view: q.get('view') ?? 'side', outfit: q.get('outfit') ?? 'plain', ...(q.has('room') && { room: q.get('room').split(',').map(Number) }) }), side = marks?.side ?? 0;
const SAY = id !== 'split-squat' ? [] : [{ text: 'this is your step', from: step.knelt.from + 0.85, to: step.reach.to }, { text: 'same feet, knee just off the floor', from: step.low.from - 0.3, to: way.total + 1 }];
const top = $('#m'), x = top.getContext('2d'); top.width = W; top.height = H;
if (q.has('plain')) stage.scene.traverse((o) => { for (const t of o.userData.turning ?? []) t.visible = false; }); // no number on the dumbbells: whoever watches has their own
declare const shot: Window['shot'];
window.shot = (T) => {
  put(way.at(T), { lined: step.knelt ? T - step.knelt.from : 0 }); x.clearRect(0, 0, W, H);
  if (q.get('words') !== '0') for (const s of SAY) { const show = smooth(s.from, s.from + 0.3, T) * (1 - smooth(s.to - 0.3, s.to, T)); if (show < 0.01) continue; const [a, b] = stage.project([(marks.front + marks.back) / 2, 0, side + 0.2]), size = H / 24; x.globalAlpha = clamp(show); x.font = `700 ${size}px system-ui, "Liberation Sans", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'top'; x.lineJoin = 'round'; x.lineWidth = size * 0.28; x.strokeStyle = '#04070e'; x.strokeText(s.text, a * W, b * H + size * 0.3); x.fillStyle = '#9be9f6'; x.fillText(s.text, a * W, b * H + size * 0.3); x.globalAlpha = 1; }
  return true;
};
const flat = document.createElement('canvas'); flat.width = W; flat.height = H; window.picture = (T) => { shot(T); const f = flat.getContext('2d'); f.drawImage($('#c'), 0, 0, W, H); f.drawImage(top, 0, 0); return flat.toDataURL('image/jpeg', 0.93); };
window.total = way.total; window.way = way; shot(0); window.ready = true;
if (q.has('play')) { const from = performance.now(), go = (n) => { shot(((n - from) / 1000) % (way.total + 0.8)); requestAnimationFrame(go); }; requestAnimationFrame(go); }
