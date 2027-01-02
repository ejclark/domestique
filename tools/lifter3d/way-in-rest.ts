// The rest before a first set, as the running workout draws it: he gets into the lift, then the slow rounds (src/lifter3d/rounds.ts). Loaded by way-in.html?rest
import { makeLive } from '/src/lifter3d/live.js';
const q = new URLSearchParams(location.search), id = q.get('lift') ?? 'db-bench', $ = (s) => document.querySelector(s), room = q.get('room')?.split(',').map(Number) ?? [0.05, 0.05, 0.06, 0.06];
const live = await makeLive($('#c'), [id], { marks: $('#m'), quality: q.get('quality') ?? 'laptop', wait: Infinity, outfit: q.get('outfit') ?? 'tank' }), clock = live.rounds(id, { getsOn: true });
declare const picture: Window['picture'];
const flat = document.createElement('canvas');
window.picture = (T) => {
  const m = clock.at(T); live.draw({ ex: id, lb: +(q.get('lb') ?? 25), k: m.k, back: m.back, round: m }, { width: innerWidth, height: innerHeight, room, by: 0 });
  const x = flat.getContext('2d'); flat.width = innerWidth; flat.height = innerHeight; for (const c of [$('#c'), $('#m')]) if (c.width && c.style.visibility !== 'hidden') x.drawImage(c, 0, 0, innerWidth, innerHeight); return flat.toDataURL('image/jpeg', 0.93);
};
window.total = +(q.get('sec') ?? clock.gets); window.clock = clock; picture(0); window.ready = true;
if (q.has('play')) { const from = performance.now(), go = (n) => { picture(((n - from) / 1000) % window.total); requestAnimationFrame(go); }; requestAnimationFrame(go); }
