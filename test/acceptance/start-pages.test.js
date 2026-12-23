/**
 * The start screen is one path, preflight, workout, go, and everything else is a page behind the menu (ADR 0055;
 * Eric, Dec 22: "refining focus down to the things at hand that need action or selection").
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PAGES, pageOf, menuHtml } from '../../src/start-pages.js';

const html = readFileSync(new URL('../../ride.html', import.meta.url), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
const at = (s) => html.indexOf(s);

test('Q1 "What do I do, in order?" Preflight, then the workout, then Start, and nothing between that is neither', () => {
  assert.ok(at('id="preflight"') < at('id="workouts"') && at('id="workouts"') < at('id="start"'));
  const path = html.slice(at('id="preflight"'), at('<main class="ride">'));
  for (const id of ['history', 'curve"', 'why"', 'icu"', 'ftp"', 'summary"', 'diag-copy']) assert.ok(!path.includes(`id="${id}`), `${id} is on the path`);
});

test('Q2 "Am I fit for it, and what will it ask?" Readiness, the workout and its target sit in one block', () => {
  const block = html.slice(at('id="workouts"'), html.indexOf('</section>', at('id="workouts"')));
  const order = ['id="ready-today"', 'id="wk-cards"', 'id="wk-target"'].map((s) => block.indexOf(s));
  assert.ok(order.every((i) => i > 0) && order[0] < order[1] && order[1] < order[2], String(order));
});

test('Q3 "Where did the rest go?" Every page has one question, a home in the page, and a row in the menu or a link of its own', () => {
  for (const [key, p] of Object.entries(PAGES)) {
    assert.match(p.question, /\?$/, key);
    if (key !== 'demo') assert.match(html, new RegExp(`data-in="[^"]*\\b${key}\\b`), `${key} has nothing on it`);
    assert.equal(menuHtml().includes(`href="#${key}"`), !['menu', 'ride'].includes(key) && !p.from, key);
    if (p.from) assert.ok(PAGES[p.from[0]] && html.includes(`id="${p.from[1]}"`), `${key} has no way back`);
  }
  // every section at the foot belongs to a page, or it would show nowhere (start-pages.css hides what has none)
  const tail = html.slice(at('start-tail'));
  for (const [tag] of tail.matchAll(/\n    <(?:details|section|nav|footer)\b[^>]*>/g)) assert.match(tag, /data-in="/, tag);
});

test('Q4 an address opens its page, and anything else is the start screen', () => {
  assert.equal(pageOf('#prefs'), 'prefs');
  for (const h of ['', '#', '#nope', '#constructor', null, undefined]) assert.equal(pageOf(h), '', String(h));
});

test('Q5 "Does the menu hide something my ride needs?" No: the sensors, a guessed number and Start are all outside it', () => {
  const tail = html.slice(at('start-tail'));
  for (const id of ['connect-hr', 'connect-power', 'voice-check', 'pf-guess', 'wk-more', 'start']) assert.ok(!tail.includes(`id="${id}"`), `${id} is behind the menu`);
});

test('Q6 "Demo or Build & test?" Watching a pretend ride is only in Demo; the tools for building are only in Build & test', () => {
  const build = html.slice(at('data-in="build"'), at('data-in="prefs"'));
  assert.doesNotMatch(build, /id="demo"|id="show-ride"/);
  assert.match(build, /Sample summary/);
  assert.match(build, /id="diag-copy"/);
});
