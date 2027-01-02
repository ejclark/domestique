/**
 * Dinner (dinner.html, ADR 0062). The questions of two people with one phone: "What do we both want?", "Is there anything in
 * it I never eat?", "How do I make it, and what do I buy?", "Can we just get it near here?" And the owner's (Dec 22): places
 * around him, shown to someone hours away, are a bug.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { CHIPS, CUP, DECK, DECKS, DISHES, KINDS, MOODS, NEVER, SHOP, SIDES } from '../../src/dinner/data.ts';
import { firstPicks, fit, heatOf, listText, offLimits, rank, shopping, sidesFor, version } from '../../src/dinner/logic.ts';
import { craving, nearMe } from '../../src/dinner/takeout.ts';
import { credit, PHOTO } from '../../src/dinner/plate.ts';
import { mins, spoon } from '../../src/dinner/words.ts';

const root = (f) => new URL(`../../${f}`, import.meta.url);
const read = (f) => readFileSync(root(f), 'utf8');
/** Everything the page is made of, as text. */
const SOURCES = ['dinner.html', 'dinner.css', ...readdirSync(root('src/dinner')).filter((f) => f.endsWith('.ts')).map((f) => `src/dinner/${f}`)];
/** Someone who said the same to every picture. */
const player = (vote, never = [], meat = 'any', deck = DECK) => ({ votes: Object.fromEntries(deck.map((d) => [d.id, vote])), never, meat });
const ids = (r) => r.match.map((m) => m.d.id);

/** What each never-food is called in the shop, and the words a recipe would use for it. */
const BANNED = { mushrooms: ['mushroom'], onions: ['yonion', 'ronion', 'gonion', 'salsa', 'salsamango', 'salsapeach', 'salsamed', 'salsahot'], peppers: ['pepper'], broccoli: ['broccoli'], spinach: ['spinach'], corn: ['corn'], olives: ['olives'], pineapple: ['pineapple', 'pine20'], cilantro: ['cilantro'], eggs: ['egg'], cheese: ['cheddar', 'jack', 'mozz', 'parm', 'cream', 'american'], chicken: ['chicken', 'broth', 'gchicken', 'rotis'], beef: ['beef', 'leanbeef'], pork: ['sausage', 'pepperoni'], turkey: ['turkey'], beans: ['bbeans', 'refried', 'kidney', 'chickpea'], fish: ['salmon'], tomatoes: ['chiletom', 'tomcan', 'tomcan28', 'pico', 'picom', 'salsa', 'salsamango', 'salsapeach', 'salsamed', 'salsahot'], spicy: ['chiletom', 'pico', 'jalap', 'pjalap'] };
const WORDS = { onions: /onion(?! powder)/i, cilantro: /cilantro/i, spicy: /sriracha|cayenne|red pepper|jalape/i, cheese: /cheese(?! pizza)|parmesan/i, eggs: /\begg/i, chicken: /chicken/i, turkey: /turkey/i, beef: /beef/i, mushrooms: /mushroom/i, broccoli: /broccoli/i, spinach: /spinach/i };

test('what do we both want: both yums first, one nope keeps a dinner out, and the first picks mix kinds and meat', () => {
  assert.equal(DECK.length, 10);
  assert.deepEqual(DECKS[1].map((d) => d.id).sort(), DECK.map((d) => d.id).sort(), 'the second player sees the same dinners');
  const a = player(2); const b = player(1);
  a.votes.pizza = 0; b.votes.mac = 2;
  const r = rank([a, b]);
  assert.equal(ids(r)[0], 'mac');
  assert.ok(!ids(r).includes('pizza'));
  const few = firstPicks(rank([player(2), player(2, [], 'some')]).match, [player(2), player(2, [], 'some')]);
  assert.equal(few.length, 3);
  assert.ok(rank([player(2), player(2)]).match.filter((m) => few.includes(m.d.id) && m.meat).length <= 1);
});

test('a mood asks for one kind of food; 40 minutes or less keeps out what takes longer', () => {
  const two = [player(2), player(2)];
  assert.deepEqual(ids(rank(two)).sort(), DECK.map((d) => d.id).sort(), 'the plain game shows what was voted on');
  assert.deepEqual(ids(rank(two, 'bur')), ['burger', 'bbburger']);
  assert.deepEqual(ids(rank(two, 'mex')).sort(), ['fajitas', 'quesadilla', 'santafe', 'tacos']);
  for (const m in MOODS) {
    assert.ok(ids(rank(two, m)).length >= 2, m);
    for (const x of rank(two, m, true).match) assert.ok(x.d.min <= 40 && !x.d.ahead, x.d.id);
  }
});

test('is there anything in it I never eat: no pair of never-foods, in any filling, mild or hot, leaves one in the food or the steps', () => {
  let checked = 0;
  for (const d of [...DISHES, ...Object.entries(SIDES).map(([id, s]) => ({ ...s, id }))]) for (const { k } of KINDS[d.id] ?? [{}]) for (const a in NEVER) for (const b in NEVER) for (const hot of [false, true]) {
    const v = version(d, offLimits([player(2, [a, b])], hot), k);
    if (!v) continue;
    checked += 1;
    const where = `${d.id}/${v.k ?? ''} without ${a} and ${b}`;
    for (const f of v.food) assert.ok(SHOP[f.key] && f.text, where);
    for (const x of hot ? [a, b].filter((n) => n !== 'spicy') : [a, b, 'spicy']) {
      assert.deepEqual(v.food.filter((f) => BANNED[x].includes(f.key)), [], where);
      for (const s of v.steps) assert.ok(!WORDS[x]?.test(s) || (x === 'onions' && /whichever/.test(s)), `${where}: ${s}`);
    }
    for (const s of v.steps) assert.doesNotMatch(s, /[{}|]/, where);
  }
  assert.ok(checked > 10000, `${checked} versions`);
  for (const m of rank([player(2), player(2, [], 'none')]).match) assert.equal(m.meat, false, m.d.id);
});

test('every dinner starts mild, and turning it up changes something', () => {
  for (const d of DISHES) {
    const mild = version(d, offLimits([player(2)])); const hot = version(d, offLimits([player(2)], true));
    if (heatOf(d).length) assert.notDeepEqual([mild.food, mild.cup], [hot.food, hot.cup], d.id);
  }
  for (const n in NEVER) assert.ok(n === 'spicy' || DISHES.some((d) => d.food.some((f) => [].concat(f[3] ?? []).includes(n))), `crossing out ${n} does nothing`);
});

test('what do I buy: amounts add up over dinners and sides, rounded up to what a store sells', () => {
  const two = [player(2), player(2)];
  const taco = rank(two, 'mex').match.find((r) => r.d.id === 'tacos');
  const sides = sidesFor(taco.d, two, false, { dip: { chip: 'lime', salsa: 'mango' } });
  const text = listText(shopping([taco, ...sides]));
  for (const line of ['- Limes: 2', '- Corn tortillas, small: 1 pack (12 or more)', '- Mango salsa, mild: 1 jar', '- Tortilla chips, lime: 1 bag', '- Chili powder: 1 1/2 tsp']) assert.ok(text.includes(line), `${line}\n${text}`);
  assert.ok(sidesFor(taco.d, two, true).every((s) => s.d.min <= 15), 'a quick dinner gets quick sides');
  for (const s of Object.values<{ name: string; cup?: object }>(SIDES)) for (const c in s.cup ?? {}) assert.ok(CUP[c], c);
  for (const x of KINDS.chips) assert.equal(sidesFor(taco.d, two, false, { dip: { salsa: x.k } }).find((s) => s.k === 'chips').salsa, x.k);
  assert.ok(CHIPS.every((c) => SHOP[c.key]));
  assert.deepEqual([0.0625, 0.5, 1.5, 3, 4.5, 16, 27].map(spoon), ['a pinch', '1/2 tsp', '1 1/2 tsp', '1 Tbsp', '1 1/2 Tbsp', '1/3 cup', '2/3 cup']);
  assert.equal(mins(100), '1 hr 40 min');
  assert.deepEqual(fit(DISHES.find((d) => d.id === 'potatoes'), new Set(['cheese'])), null, 'no such thing without cheese');
});

test('can we just get it near here: a map search for that food, wherever they are', () => {
  const of = (id) => DISHES.find((d) => d.id === id);
  assert.equal(nearMe(craving('any', of('tacos'))), 'https://www.google.com/maps/search/?api=1&amp;query=Mexican+food+near+me');
  assert.equal(craving('any', of('santafe')).name, 'Mexican', 'a lighter dinner goes by its kitchen');
  assert.equal(craving('bur', of('tacos')).name, 'Burgers', 'the mood they picked wins');
  assert.equal(craving('any').name, 'Takeout');
  for (const m in MOODS) assert.match(nearMe(craving(m)), /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&amp;query=[A-Za-z+]+\+near\+me$/, m);
});

test('no place, town or address is in the page: every link leads to a recipe, a photo’s page, its licence or that map', () => {
  const allowed = ['www.budgetbytes.com', 'www.isabeleats.com', 'commons.wikimedia.org', 'creativecommons.org', 'www.google.com', 'developers.google.com', 'fonts.googleapis.com'];
  for (const f of SOURCES) {
    const text = read(f);
    for (const [, host] of text.matchAll(/https?:\/\/([^/'"`\s]+)/g)) assert.ok(allowed.includes(host), `${f} links to ${host}`);
    for (const [link] of text.matchAll(/https:\/\/www\.google\.com[^`'"\s]*/g)) assert.equal(link, 'https://www.google.com/maps/search/?${new', f);
    assert.doesNotMatch(text, /\b\d+\w* [A-Z][a-z]+ (St|Ave|Rd|Dr|Blvd|Ln)\b|\b(St|Ave|Rd|Dr|Blvd)\b[,'"]|\b[A-Z][a-z]+, [A-Z]{2}\b|\b[1-9]\d{4}\b(?!\d*\))|geolocation/, `${f} looks like it holds an address`);
  }
  assert.match(read('src/dinner/main.ts'), /places: \[\]/, 'the list of places starts empty');
});

test('each photo is here, and names who took it, its licence and what was done to it', () => {
  assert.deepEqual(readdirSync(root('src/dinner/photos')).sort(), Object.keys(PHOTO).map((k) => `${k}.jpg`).sort());
  for (const d of DISHES) {
    const p = PHOTO[d.id];
    assert.ok(existsSync(root(p.src)), d.id);
    assert.match(p.license, /^CC(0| BY(-SA)? [234]\.0)$/, d.id);
    for (const part of [p.by, p.license, p.licurl, p.url, 'cropped']) assert.ok(credit(d.id).includes(part), `${d.id}: ${part}`);
  }
  for (const part of [PHOTO.honeychicken.by, PHOTO.honeychicken.licurl, 'changed']) assert.ok(read('index.html').includes(part), `the front door shows it relit, so it says so: ${part}`);
});

test('picks stay on the phone: the page keeps two notes of its own and sends nothing', () => {
  const main = read('src/dinner/main.ts');
  assert.deepEqual([...main.matchAll(/\bK\.(\w+)/g)].map((m) => m[1]), ['dinner', 'dinnerTest']);
  for (const f of SOURCES) assert.doesNotMatch(read(f), /fetch\(|XMLHttpRequest|sendBeacon|window\.claude/, f);
});

test('its colours stand in one place, so day and night can change them all', () => {
  const css = read('dinner.css');
  assert.doesNotMatch(css.slice(css.indexOf(':root[data-theme=day]')), /#[0-9a-f]{3,8}\b(?![-\w])|\b(?:rgba?|hsla?)\(/i);
});
