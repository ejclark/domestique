/**
 * Wires the "Why Domestique" screen: fills it from sources.js and makes the
 * start screen's tagline open it (C4: "link it from the tagline").
 */
import { whyHtml } from './why.js';
import { SOURCES } from './sources.js';

export function setupWhy(doc = document) {
  const body = doc.getElementById('why-body');
  const why = doc.getElementById('why');
  if (!body || !why) return;
  body.innerHTML = whyHtml(SOURCES);
  doc.getElementById('why-link')?.addEventListener('click', (e) => {
    e.preventDefault();
    const more = why.parentElement?.closest('details');
    if (more) more.open = true;
    why.open = true;
    why.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}
