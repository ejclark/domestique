/** The front door (index.html, ADR 0057): draws the list and offers what was left open. Keeps nothing on the phone. */
import { APPS } from './list.js';
import { drawApps, drawOpen } from './draw.js';
import { leftOpen, movedTo } from './door.js';
import { setupUpdateNote } from '../update-note.js';
import { phone } from '../saved.js';

const moved = globalThis.document?.getElementById?.('apps') && movedTo(location);
if (moved) location.replace(moved);
else if (globalThis.document?.getElementById?.('apps')) {
  const open = () => { document.getElementById('open').innerHTML = drawOpen(leftOpen(phone)); };
  open();
  addEventListener('pageshow', open); // back from the ride page, which may have finished it
  document.getElementById('apps').innerHTML = drawApps(APPS);
  setupUpdateNote();
}
