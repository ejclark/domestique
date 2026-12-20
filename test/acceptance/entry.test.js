/**
 * The start screen by intent (ADR 0026; Eric, Dec 20: "a huge scroll with way
 * to much content overload ... workout ride vs application development";
 * "The simulation mode should be reached to demo"; demo is for showing
 * peers and for testing).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ENTRY_CHARTERS, INTENTS, intentOf } from '../../src/entry-intent.js';

const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../../entry.css', import.meta.url), 'utf8');

test('Q1 "What am I here to do?" Three answers, each with one question, Ride by default', () => {
  assert.deepEqual(INTENTS, ['ride', 'demo', 'test']);
  const picks = [...html.matchAll(/data-intent-pick="([a-z]+)"[^>]*>([^<]+)</g)].map((m) => [m[1], m[2].replace('&amp;', '&')]);
  assert.deepEqual(picks, INTENTS.map((k) => [k, ENTRY_CHARTERS[k].label]));
  for (const k of INTENTS) assert.match(ENTRY_CHARTERS[k].question, /\?$/);
  assert.equal(intentOf(null), 'ride');
  assert.equal(intentOf('demo'), 'demo');
  assert.equal(intentOf('nonsense'), 'ride');
});

test('Q2 sensors belong to a ride (and hardware checks), not the demo; the demos live under Demo only', () => {
  assert.match(css, /\[data-intent="demo"\] :is\(#preflight, #ready-today, \.go-numbers, #comeback\) \{ display: none/);
  assert.match(css, /\[data-intent="ride"\] :is\(#fork, #show-note, \.sim-note\) \{ display: none/);
  assert.match(css, /\[data-intent="test"\] :is\(#show-note, #ready-today, #why\) \{ display: none/);
  assert.match(css, /\[data-intent="test"\] #fork \.show-go \{ display: none; \}/, 'Build & test keeps Simulate (testing a setting), not the guided demo');
  for (const [sel, who] of [['More', 'test'], ['Event log', 'test'], ['Settings', 'ride test']]) {
    assert.match(html, new RegExp(`data-for="${who}">\\s*<summary>${sel}</summary>`), `${sel} belongs to ${who}`);
  }
  assert.match(html, /<details class="settings lab" data-for="test">/);
  assert.match(html, /<details id="why" class="settings why">/, 'why Domestique shows in Ride and Demo (it helps sell the demo); Build & test hides it by id');
});

test('Q3 the first visit keeps its own question, and the workout list folds to the picked card', () => {
  assert.match(css, /body\[data-entry="choose"\] \.intent \{ display: none|body\[data-riding="true"\] \.intent, body\[data-entry="choose"\] \.intent \{ display: none/);
  assert.match(css, /body:not\(\[data-wk="open"\]\) \.wk-cards \.wk-card:not\(\[data-on="true"\]\)/);
  assert.match(html, /<button id="wk-more" class="wk-more" type="button" aria-expanded="false">Change workout<\/button>/);
});
