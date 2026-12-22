/**
 * The front door (apps.html, ADR 0057). A visitor's questions: "What is this?", "What can I try?", "How do they fit
 * together?", "How do I get back?" And Eric's (Dec 22): "as other apps come online ... those apps will show up as well".
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { APPS, TOUR } from '../../src/apps/list.js';
import { appsText, drawApps, isApp } from '../../src/apps/draw.js';
import { gaugeSvg, MOMENTS } from '../../src/apps/gauge.js';
import { exampleDay, exampleHtml, tourSystems } from '../../src/apps/example.js';
import { barHtml, endHtml, maySpeak, readFrom, see, seen } from '../../src/apps/from.js';
import { toFrontDoor } from '../../src/apps/door.js';
import { readDay } from '../../src/today/main.js';
import { SYSTEMS } from '../../src/today/systems.js';
import { dayOf, reasons } from '../../src/today/day.js';
import { drawDay } from '../../src/today/draw.js';
import { memoryStorage } from '../../src/strength/store.js';

const root = (f) => new URL(`../../${f}`, import.meta.url);
const read = (f) => readFileSync(root(f), 'utf8');
const NOW = new Date(2026, 11, 22, 9, 41).getTime();
/** The example day as the page builds it, with these stops opened. */
const tour = async (stops = [], nowMs = NOW) => {
  const ex = exampleDay({ nowMs, stops });
  const ctx = readDay({ storage: ex.storage, rides: await ex.history.list(), wellness: JSON.parse(ex.storage.getItem('ride-coach:icu-last')).read.wellness, nowMs: ex.clock() });
  return { ex, ctx, day: dayOf(ctx, tourSystems(SYSTEMS)) };
};

test('what can I try: cycling first and biggest, each open app one tap away, and every door leads to a page we ship', () => {
  const html = drawApps(APPS, TOUR);
  assert.equal(APPS[0].id, 'ride');
  assert.match(html, /^<div class="ap-list"><div class="ap-tile ap-big"><a href="\.\/\?from=apps&amp;play=ride">/);
  const build = read('.github/workflows/build-site.sh');
  for (const href of [...APPS.filter((a) => a.open).map((a) => a.go.href), TOUR.href]) {
    const page = href.replace(/[?#].*/, '').replace('./', 'index.html');
    assert.ok(existsSync(root(page)) && build.includes(page), page);
    assert.ok(readFrom(new URL(href, 'https://x.y/').search).from, `${href} has no way back`);
    assert.match(read(page), /src="src\/apps\/from\.js"/, `${page} can't show the way back`);
  }
  assert.doesNotMatch(html, /undefined|NaN|null/);
});

test('an app that isn’t ready is listed without a link', () => {
  const html = drawApps(APPS, TOUR);
  assert.match(html, /<div class="ap-tile ap-shut"><b>Dinner<\/b><span class="ap-line">Not open yet/);
  assert.doesNotMatch(html, /claude\.ai|http/);
  assert.match(appsText(APPS, TOUR), /^Bike coach · .+\nLifting · .+\nDinner · not open yet\n/);
});

test('an app nobody planned joins with one entry; a broken one is left out and the rest still show', () => {
  const guitar = { id: 'tabs', name: 'Guitar <tabs>', line: 'Slows a song down', open: true, go: { label: 'Open', href: 'tabs.html?from=apps' }, pic: () => '<svg id="g"></svg>' };
  const bad = [{ id: 'x' }, { id: 'y', name: 'No door', open: true }, { id: 'z', name: 'Elsewhere', open: true, go: { label: 'Go', href: 'https://example.com' } }, { id: 'j', name: 'J', open: true, go: { label: 'Go', href: 'javascript:1' } }];
  const html = drawApps([...APPS, ...bad, guitar, { ...guitar, id: 'boom', name: 'Broken picture', pic: () => { throw new Error('x'); } }], TOUR);
  assert.ok(html.includes('Guitar &lt;tabs&gt;') && html.includes('<svg id="g">') && html.includes('Broken picture'));
  for (const b of bad) assert.ok(!isApp(b) && !(b.name && html.includes(`<b>${b.name}<`)), b.id);
  assert.equal(html.match(/class="ap-tile/g).length, APPS.length + 2);
});

test('the gauge says it in words, with no watts or zones to puzzle over', () => {
  for (let i = 0; i < MOMENTS.length; i++) {
    const words = gaugeSvg(i).match(/class="ap-word"[^>]*>([^<]*)</)[1];
    assert.equal(words, MOMENTS[i][1]);
    assert.doesNotMatch(words, /\d/);
    assert.equal(/data-on="true" viewBox/.test(gaugeSvg(i)), words === 'Right on it');
  }
  assert.match(read('apps.css'), /\.ap-gauge \.cl-zl \{ display: none; \}/);
});

test('how do they fit together: a visitor sees a whole day at once, whatever the hour or weekday, and is asked for nothing', async () => {
  for (let d = 20; d < 27; d++) {
    for (const h of [0, 9, 23]) {
      const { ctx, day } = await tour([], new Date(2026, 11, d, h, 30).getTime());
      assert.deepEqual(day.items.map((x) => x.id), ['sleep', 'ride', 'lift'], `Dec ${d}, ${h}:30`);
      assert.equal(day.lead.id, 'ride');
      const html = drawDay(day, { now: ctx.now, date: '', set: ctx.week.set, tomorrow: [] });
      assert.doesNotMatch(html, /usual week\?/);
      assert.match(html, /Try the ride/);
    }
  }
});

test('one system changes another: sleep and the lift speak up on the ride, and yesterday’s ride on the lift', async () => {
  const { ctx, day } = await tour();
  const why = (id) => reasons(day.items.find((x) => x.id === id), day.items, ctx.now).map((w) => w.text).join('\n');
  assert.match(why('ride'), /^Slept 7 h 40 min/);
  assert.match(why('ride'), /before lift at 7:00 PM/);
  assert.match(why('lift'), /You rode 30 min yesterday/);
  // and it shows without a tap: four of four simulated visitors read "they know about each other" and saw nothing that said how
  const o = { now: ctx.now, date: '', set: true, tomorrow: [] };
  const html = drawDay(day, { ...o, links: true });
  for (const line of ['Slept 7 h 40 min, hard session is fine', 'before lift at 7:00 PM', 'You rode 30 min yesterday']) assert.ok(html.includes(line), line);
  assert.doesNotMatch(html.replace(/<[^>]*>/g, ' '), /VO2|\d W\b/, 'a stranger’s words');
  assert.doesNotMatch(drawDay(day, o), /td-from/, 'a rider’s own day stays as it was');
});

test('the tour leads on: a ride tried comes back ticked and the lift moves up; then the day is done', async () => {
  const one = await tour(['ride']);
  assert.equal(one.day.items.find((x) => x.id === 'ride').done, true);
  assert.equal(one.day.lead.id, 'lift');
  assert.deepEqual(one.day.lead.go, { label: 'Try the lift', href: 'strength.html?from=tour' });
  assert.equal((await tour(['ride', 'lift'])).day.lead, null);
  assert.notEqual(exampleHtml(), exampleHtml(['ride']));
});

test('the example never touches the visitor’s own phone', async () => {
  const src = read('src/apps/example.js') + read('src/apps/main.js');
  assert.doesNotMatch(src, /localStorage|indexedDB/);
  const session = memoryStorage();
  see('ride', session); see('ride', session); see('lift', session);
  assert.deepEqual(seen(session), ['ride', 'lift']);
  session.setItem('domestique:tour', '{oops');
  assert.deepEqual(seen(session), []);
});

test('how do I get back: only a page opened from the front door shows the way, and to where it was opened from', () => {
  assert.deepEqual(readFrom('?from=apps&play=ride'), { from: 'apps', play: true });
  for (const s of ['', '?day=a', '?from=elsewhere', '?from=constructor']) assert.equal(readFrom(s).from, null, s);
  assert.match(barHtml('apps'), /href="apps\.html".*All apps/);
  assert.match(endHtml('tour'), /href="today\.html\?from=tour"/);
  assert.equal(endHtml('apps').match(/fr-go/g).length, 1, 'one filled button');
});

test('sound: Chrome counts the tap before, a refusal or a silent Safari asks for one more', async () => {
  const g = (ev) => ({ SpeechSynthesisUtterance: class {}, speechSynthesis: { speak: (u) => ev && setTimeout(() => u[ev[0]](ev[1]), 1) } });
  assert.equal(await maySpeak(g(['onstart']), 40), true);
  assert.equal(await maySpeak(g(['onerror', { error: 'not-allowed' }]), 40), false);
  assert.equal(await maySpeak(g(['onerror', { error: 'synthesis-failed' }]), 40), true);
  assert.equal(await maySpeak(g(null), 40), false);
  assert.equal(await maySpeak({}), true);
});

test('one link: a phone it doesn’t know gets the front door; a rider lands where they ride; an address asked for is left alone', () => {
  const phone = (o = {}) => { const s = memoryStorage(); for (const [k, v] of Object.entries(o)) s.setItem(k, v); return s; };
  assert.equal(toFrontDoor({ storage: phone() }), true);
  assert.equal(toFrontDoor({ storage: phone({ 'ride-coach:device:hr': 'strap' }) }), false, 'a strap paired once');
  assert.equal(toFrontDoor({ storage: phone({ 'ride-coach:coach': JSON.stringify({ mode: 'power', anchors: { power: 231 } }) }) }), false, 'an FTP of their own');
  assert.equal(toFrontDoor({ storage: phone({ 'domestique:entry': 'setup' }) }), false, 'setup begun');
  for (const k of ['ride-coach:current-log', 'ride-coach:claude']) assert.equal(toFrontDoor({ storage: phone({ [k]: 'x' }) }), false, k);
  assert.equal(toFrontDoor({ storage: phone(), search: '?from=apps' }), false);
  assert.equal(toFrontDoor({ storage: phone(), hash: '#past' }), false);
  assert.equal(toFrontDoor({ storage: phone(), path: '/domestique/index.html' }), false);
  // a shared link picks up tracking tags on the way; a link from another page of this site was a choice (Today's "Ride page")
  assert.equal(toFrontDoor({ storage: phone(), search: '?fbclid=abc&utm_source=x' }), true);
  assert.equal(toFrontDoor({ storage: phone(), search: '?fbclid=abc&mock=icu' }), false);
  const site = 'https://x.y/domestique/';
  assert.equal(toFrontDoor({ storage: phone(), site, referrer: `${site}today.html` }), false);
  assert.equal(toFrontDoor({ storage: phone(), site, referrer: 'https://x.y/other/' }), true);
  assert.equal(toFrontDoor({ storage: { getItem() { throw new Error('blocked'); } } }), false);
});
