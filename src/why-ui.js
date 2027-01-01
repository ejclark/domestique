/** Fills the "Why Domestique" page from sources.ts. The tagline and the menu open it (start-pages.ts). */
import { whyHtml } from './why.js';
import { SOURCES } from './sources.js';

export function setupWhy(doc = document) {
  const body = doc.getElementById('why-body');
  if (body) body.innerHTML = whyHtml(SOURCES);
}
