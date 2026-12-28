/** The front door (index.html, ADR 0057): draws the list, offers what was left open, and lets the bike coach's gauge play. Keeps nothing on the phone. */
import { APPS } from './list.js';
import { drawApps, drawOpen } from './draw.js';
import { leftOpen, movedTo } from './door.js';
import { gaugeSvg, MOMENTS } from './gauge.js';
import { setupUpdateNote } from '../update-note.js';
import { phone } from '../saved.js';
import { wearsSaved } from '../strength/wears.js';
import { framed } from '../strength/stills.js';

const BEAT = 2800;

/** The next moment, moved into the drawing that is there, so the needle swings instead of jumping. */
export function swing(svg, i) {
  const next = svg.cloneNode(false);
  next.innerHTML = gaugeSvg(i).replace(/^<svg[^>]*>|<\/svg>$/g, '');
  svg.querySelector('.cl-needle').style.transform = next.querySelector('.cl-needle').style.transform;
  svg.querySelector('.cl-rider').dataset.onAim = next.querySelector('.cl-rider').dataset.onAim;
  const zones = next.querySelectorAll('.cl-zone');
  svg.querySelectorAll('.cl-zone').forEach((z, k) => { z.dataset.on = zones[k].dataset.on; });
  svg.querySelector('.ap-word').textContent = next.querySelector('.ap-word').textContent;
  svg.dataset.on = next.querySelector('.cl-rider').dataset.onAim;
}

const moved = globalThis.document?.getElementById?.('apps') && movedTo(location);
if (moved) location.replace(moved);
else if (globalThis.document?.getElementById?.('apps')) {
  const open = () => { document.getElementById('open').innerHTML = drawOpen(leftOpen(phone)); };
  open();
  addEventListener('pageshow', open); // back from the ride page, which may have finished it
  wearsSaved(phone); framed(document); document.getElementById('apps').innerHTML = drawApps(APPS);
  const svg = document.querySelector('.ap-gauge');
  let i = 0;
  if (svg && !matchMedia('(prefers-reduced-motion: reduce)').matches) setInterval(() => document.hidden || swing(svg, i = (i + 1) % MOMENTS.length), BEAT);
  setupUpdateNote();
}
