/** Demo has one button to watch the picked workout, no Simulate switch (Eric, Dec 20: "One button"). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { syncSim } from '../../src/entry-intent.js';

const fakeDoc = (sim) => {
  const body = { dataset: { sim: String(sim) } };
  const sw = { clicks: 0, click() { this.clicks++; body.dataset.sim = String(body.dataset.sim !== 'true'); } };
  return { body, sw, getElementById: (id) => (id === 'sim' ? sw : null) };
};

test('Q1 Demo turns simulating on, Ride turns it off, Build & test leaves it', () => {
  const d = fakeDoc(false); syncSim(d, 'demo'); assert.equal(d.body.dataset.sim, 'true');
  syncSim(d, 'demo'); assert.equal(d.sw.clicks, 1, 'already on: no second toggle');
  syncSim(d, 'test'); assert.equal(d.body.dataset.sim, 'true');
  syncSim(d, 'ride'); assert.equal(d.body.dataset.sim, 'false');
});

test('Q2 Demo hides the switch and banner, and shows the watch button', () => {
  const css = readFileSync(new URL('../../entry.css', import.meta.url), 'utf8');
  assert.match(css, /\[data-intent="demo"\] :is\(#fork \.sim-row, \.sim-note\) \{ display: none/);
  const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
  assert.match(html, /id="sim-go"/);
});
