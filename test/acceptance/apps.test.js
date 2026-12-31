/**
 * The front door (apps.html, ADR 0057). A visitor's questions: "What is this?", "What can I try?", "How do they fit
 * together?", "How do I get back?" And Eric's (Dec 22): "as other apps come online ... those apps will show up as well".
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { APPS } from '../../src/apps/list.js';
import { appsText, drawApps, drawOpen, isApp } from '../../src/apps/draw.js';
import { exampleDay, exampleHtml, tourSystems } from '../../src/apps/example.js';
import { barHtml, endHtml, maySpeak, readFrom, see, seen, nameHtml } from '../../src/apps/from.js';
import { leftOpen, movedTo, RIDE_PAGES } from '../../src/apps/door.js';
import { PAGES } from '../../src/start-pages.js';
import { RideLog } from '../../src/ride-log.js';
import { OPEN_KEY } from '../../src/strength/open-lift.js';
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
  const html = drawApps(APPS);
  assert.equal(APPS[0].id, 'ride');
  const build = read('.github/workflows/build-site.sh');
  for (const href of APPS.filter((a) => a.open).flatMap((a) => [a.go, a.own].filter(Boolean)).map((d) => d.href)) {
    const page = href.replace(/[?#].*/, '');
    assert.ok(existsSync(root(page)) && build.includes(page), page);
    assert.match(read(page), /src="src\/apps\/from\.js"/, `${page} can't show the way back`);
  }
  assert.doesNotMatch(html, /undefined|NaN|null/);
});

test('I came to ride: the big button and the tile around it open my own ride; the demo is a small link under it', () => {
  const html = drawApps(APPS);
  const [lead, demo] = html.match(/<div class="ap-tile ap-big">(<a .*?<\/a>)(<a .*?<\/a>)<\/div>/).slice(1);
  assert.match(lead, /^<a href="ride\.html">.*<b>Bike coach<\/b>.*<span class="ap-go">Ride<\/span><\/a>$/, 'picture, words and button, one door');
  assert.match(demo, /^<a class="ap-demo" href="ride\.html\?play=ride"><u>New here\? Try a 2-minute demo<\/u><small>No bike/);
  // any big app, not this one alone: what is yours leads, and an app with one door has one button
  for (const a of APPS.filter((x) => x.own)) assert.doesNotMatch(a.own.href, /[?#]/, `${a.id}: its own door starts no demo`);
  const solo = drawApps([{ ...APPS[0], own: undefined, go: { label: 'Open', href: 'tabs.html' } }]);
  assert.match(solo, /<a href="tabs\.html">.*<span class="ap-go">Open<\/span><\/a><\/div>/);
  assert.doesNotMatch(solo, /ap-demo/);
  // drawn quieter too: no fill, no border, smaller type
  const css = read('apps.css');
  const rule = (sel) => css.match(new RegExp(`\\${sel} \\{([^}]*)\\}`))[1];
  assert.doesNotMatch(rule('.ap-demo'), /background|border:/);
  const size = (r) => Number(r.match(/font: \d+ (\d+)px/)[1]);
  assert.ok(size(rule('.ap-demo')) < size(rule('.ap-go')));
});

test('where is my own day: its tile opens it, and the example is one small link under the tiles', () => {
  const html = drawApps(APPS);
  assert.match(html, /<a class="ap-tile ap-pair" data-app="today" href="today\.html" aria-label="Today\. See them work together/, 'the page’s title promises it');
  assert.match(html, /<\/div><a class="ap-demo ap-example" href="today\.html\?from=tour"><u>See an example day<\/u><\/a>$/);
  assert.equal(html.match(/today\.html\?from=tour/g).length, 1, 'one door to the example day');
  assert.equal(html.match(/href="today\.html"/g).length, 1, 'one door to your own');
  assert.equal(html.match(/class="ap-go"/g).length, 1, 'still one green button on the page');
  for (const own of [{ label: 'Mine', href: 'https://example.com' }, {}, undefined]) assert.ok(!isApp({ ...APPS.at(-1), own }), 'a pair needs both doors, on this site');
});

test('a tile is a picture and a name: what the app does is still said aloud, and still shown where no picture is', () => {
  for (const a of APPS.filter((x) => !x.big)) {
    const tile = drawApps([a]).match(/<a class="ap-tile.*?<\/a>/)[0];
    assert.ok(tile.includes(`aria-label="${a.name}. ${a.line}"`), a.id);
    assert.match(tile, /<img [^>]*alt=""/, 'the picture itself says nothing');
    assert.doesNotMatch(tile, /ap-line/);
    assert.ok(drawApps([{ ...a, pic: undefined }]).includes(`<span class="ap-line">${a.line}</span>`), a.id);
  }
});

test('no page is a room without a door: every app page has its plain address on the front door', () => {
  const plain = APPS.filter((a) => a.open).map((a) => (a.own ?? a.go).href);
  const pages = readdirSync(root('.')).filter((f) => f.endsWith('.html') && read(f).includes('src="src/apps/from.js"'));
  assert.ok(pages.length >= 4);
  assert.deepEqual(pages.filter((f) => !plain.includes(f)), []);
});

test('an app that isn’t ready is listed without a link', () => {
  const soon = [...APPS, { id: 'soon', name: 'Soon', line: '', open: false }];
  const html = drawApps(soon);
  assert.match(html, /<div class="ap-tile ap-shut"><b>Soon<\/b><span class="ap-line">Not open yet/);
  assert.doesNotMatch(html, /claude\.ai|http/);
  assert.match(appsText(soon), /^Bike coach · .+\nLifting · .+\nDinner · .+ · dinner\.html\nToday · .+ · today\.html, today\.html\?from=tour\nSoon · not open yet$/);
});

test('an app nobody planned joins with one entry; a broken one is left out and the rest still show', () => {
  const guitar = { id: 'tabs', name: 'Guitar <tabs>', line: 'Slows a song down', open: true, go: { label: 'Open', href: 'tabs.html?from=apps' }, pic: () => '<svg id="g"></svg>' };
  const bad = [{ id: 'x' }, { id: 'y', name: 'No door', open: true }, { id: 'z', name: 'Elsewhere', open: true, go: { label: 'Go', href: 'https://example.com' } }, { id: 'j', name: 'J', open: true, go: { label: 'Go', href: 'javascript:1' } }];
  const html = drawApps([...APPS, ...bad, guitar, { ...guitar, id: 'boom', name: 'Broken picture', pic: () => { throw new Error('x'); } }]);
  assert.ok(html.includes('Guitar &lt;tabs&gt;') && html.includes('<svg id="g">') && html.includes('Broken picture'));
  for (const b of bad) assert.ok(!isApp(b) && !(b.name && html.includes(`<b>${b.name}<`)), b.id);
  assert.equal(html.match(/class="ap-tile/g).length, APPS.length + 2);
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
  const src = read('src/apps/example.js');
  assert.doesNotMatch(src, /localStorage|indexedDB/);
  assert.doesNotMatch(read('src/apps/main.js') + read('src/apps/door.js'), /setItem|removeItem/, 'the list reads what was left open and changes nothing');
  const session = memoryStorage();
  see('ride', session); see('ride', session); see('lift', session);
  assert.deepEqual(seen(session), ['ride', 'lift']);
  session.setItem('domestique:tour', '{oops');
  assert.deepEqual(seen(session), []);
});

test('how do I get back: the mark at the top left of every app is the home button; the tour leads back to its day', () => {
  assert.deepEqual(readFrom('?play=ride'), { from: 'apps', play: true });
  for (const s of ['', '?day=a', '?from=elsewhere', '?from=constructor']) assert.deepEqual(readFrom(s), { from: 'apps', play: false }, s);
  assert.equal(readFrom('?from=tour').from, 'tour');
  assert.match(nameHtml('Domestique · Lifting'), /^<span class="fr-name"><a class="fr-home" href="\.\/" aria-label="Home, all apps" title="Home, all apps"><svg.*<\/a>Lifting<\/span>$/);
  assert.match(barHtml('tour'), /href="today\.html\?from=tour".*The example day/);
  assert.match(endHtml('tour'), /href="today\.html\?from=tour"/);
  assert.equal(endHtml('apps').match(/fr-go/g).length, 1, 'one filled button');
  for (const page of ['ride.html', 'strength.html', 'today.html', 'dinner.html']) assert.match(read(page), /src="src\/apps\/from\.js"/, page);
});

test('sound: Chrome counts the tap before, a refusal or a silent Safari asks for one more', async () => {
  const g = (ev) => ({ SpeechSynthesisUtterance: class {}, speechSynthesis: { speak: (u) => ev && setTimeout(() => u[ev[0]](ev[1]), 1) } });
  assert.equal(await maySpeak(g(['onstart']), 40), true);
  assert.equal(await maySpeak(g(['onerror', { error: 'not-allowed' }]), 40), false);
  assert.equal(await maySpeak(g(['onerror', { error: 'synthesis-failed' }]), 40), true);
  assert.equal(await maySpeak(g(null), 40), false);
  assert.equal(await maySpeak({}), true);
});

/** The front door's own code: its page and what draws it. */
const frontDoor = ['index.html', ...['main', 'door', 'draw', 'list'].map((f) => `src/apps/${f}.js`)].map(read).join('\n');
/** Every place where code leaves for another page by itself. */
const jumps = (code) => [...code.matchAll(/\blocation(\.href)?\s*=(?!=)[^;\n]*|\blocation\.(replace|assign)\([^)]*\)|http-equiv=.refresh/g)].map(([what]) => what);

test('the base address is the list for everyone; only an address that names a part of the ride page goes on to it', () => {
  for (const a of [{}, { search: '?fbclid=abc&utm_source=x' }, { hash: '#' }, { hash: '#constructor' }]) assert.equal(movedTo(a), null, JSON.stringify(a));
  assert.equal(movedTo({ hash: '#past' }), 'ride.html#past');
  assert.equal(movedTo({ search: '?mock=icu', hash: '#prefs' }), 'ride.html?mock=icu#prefs');
  assert.equal(movedTo({ search: '?from=apps&play=ride' }), 'ride.html?from=apps&play=ride', 'a page still open from before the move');
  assert.deepEqual([...RIDE_PAGES].sort(), Object.keys(PAGES).filter((k) => !PAGES[k].from).sort(), 'an experiment\u2019s page came after the move, so no old address names it');
  assert.doesNotMatch(read('src/apps/door.js') + read('ride.html'), /toFrontDoor|entryOf|apps\/door/, 'nothing guesses who is asking');
  assert.deepEqual(jumps(frontDoor), ['location.replace(moved)'], 'the base address opens the list and stays there: no app opened for anyone, by habit, memory or a setting. Offer it at the top instead (leftOpen)');
  for (const bad of ["location.href = last;", "globalThis.location.assign(`${id}.html`)", "location = 'ride.html'", '<meta http-equiv="refresh" content="0; url=ride.html">']) assert.equal(jumps(frontDoor + bad).length, 2, bad);
});

test('a ride or workout left open is one tap away, whoever opens the list, and is not lost by opening it', () => {
  const s = memoryStorage();
  assert.equal(drawOpen(leftOpen(s)), '');
  const log = JSON.stringify({ startedAt: '2026-12-22T15:00:00Z', open: true, samples: [{ t: 1, watts: 180 }], events: [] });
  s.setItem(RideLog.KEY, log); s.setItem(OPEN_KEY, '{"session":{}}');
  assert.deepEqual(leftOpen(s), [{ label: 'Back to your ride', href: 'ride.html' }]);
  assert.equal(s.getItem(RideLog.KEY), log);
  RideLog.mark(s, { open: false });
  assert.deepEqual(leftOpen(s), [], 'a kept ride is finished');
  s.setItem(OPEN_KEY, JSON.stringify({ savedAt: 1, workout: { items: [] }, session: { i: 0, steps: [{}], log: [] } }));
  assert.match(drawOpen(leftOpen(s)), /href="strength\.html">Back to your workout/);
  assert.deepEqual(leftOpen({ getItem() { throw new Error('blocked'); } }), []);
});

test('each app has its own address, on its page and on the home screen icon', () => {
  const short = JSON.parse(read('manifest.webmanifest')).shortcuts.map((x) => [x.name, x.url]);
  assert.deepEqual(short, APPS.filter((a) => a.open).map((a) => [a.name, (a.own ?? a.go).href]));
  for (const [, url] of short) assert.match(url, /^[a-z]+\.html$/, 'plain, so it can be bookmarked');
});
