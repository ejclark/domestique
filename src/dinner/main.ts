/**
 * The Dinner page (dinner.html, ADR 0062): two people tap what looks good, pass the phone, and see the dinner they both want, how
 * to make it and what to buy, or a map of places near them. The rules are in logic.ts, the food in data.ts. Picks stay in
 * this browser. Nothing here places an order.
 */
import { CHIPS, CUP, DECK, DECKS, DISHES, BB, MEATS, MOODS, NEVER, TIMES } from './data.ts';
import { dish, ICON } from './art.ts';
import { credit, LID, PHOTO, plate } from './plate.ts';
import { firstPicks, heatOf, listText, rank, shopping, sidesFor } from './logic.ts';
import { craving, nearMe } from './takeout.ts';
import { esc, list, mins, spoon } from './words.ts';
import { dayLabel } from '../format.ts';
import '../theme.ts'; // day or night, the same pick as the other apps
import { setupUpdateNote } from '../update-note.ts';
import { phone } from '../saved.ts';
import { K } from '../saved-keys.ts';
import { redraw } from '../kit/open/open.ts';
import { action } from '../kit/press/button.ts';
import { enterPicks, group, options } from '../kit/pick/pick.ts';
import { tick as ticked } from '../kit/switch/switch.ts';
import { copyBox, field } from '../kit/type/field.ts';
import { say, saidLine } from '../kit/say/said.ts';
import { gone } from '../kit/time/clock.ts';

const $ = id => document.getElementById(id), KEY = K.dinner, TESTKEY = K.dinnerTest;
const player = (name?) => ({ name: name || '', votes: {}, never: [], meat: 'any', sec: 0 });
const fresh = () => ({ v: 1, step: 'start', who: 0, i: 0, solo: false, players: [player(), player()], picks: null, got: [], sides: {}, touched: false, mood: 'any', time: 'plan', bags: {}, places: [], deals: false, way: 'delivery', spot: 0, crave: null, kind: {}, hot: {}, dip: {} as {chip?: string, salsa?: string} });
const PLATES = ['Peach plate', 'Blue plate'], SAY = ['nope', 'maybe', 'yum'];
// S is what's on screen. In a test round it is a practice copy and the real picks wait, untouched, in REAL.
let S = fresh(), last = 0, lock = 0, TEST = false, REAL = null, PRACTICE = null, asked = null;

const nm = i => esc(S.players[i].name || PLATES[i]);
const players = () => S.solo ? [0] : [0, 1];
const active = () => S.solo ? [S.players[0]] : S.players;
const save = () => { try { phone.setItem(TEST ? TESTKEY : KEY, JSON.stringify(S)); } catch {} };
/** A save from an older version gets whatever it lacks. */
const tidy = d => ({ ...fresh(), ...d });
const load = k => { try { const d = JSON.parse(phone.getItem(k)); return good(d) ? tidy(d) : null; } catch { return null; } };
// The planned list lives on S itself, as it always has. Every other mood or time keeps its own small list for tonight.
const planned = () => S.mood === 'any' && S.time === 'plan';
const bag = () => planned() ? S : S.bags[S.mood + S.time] ??= { picks: null, got: [], sides: {}, touched: false };
/** Everything the results page needs: ranked dinners, the chosen ones, their sides and the shopping list. */
function tonight() {
  const ps = active(), quick = S.time === 'quick', R = rank(ps, S.mood, quick, S), rows = [...R.match, ...R.split], B = bag();
  B.picks ??= (planned() ? firstPicks(R.match, ps) : R.match.map(r => r.d.id)).slice(0, 1); // one dinner for tonight; more only if they add them
  B.picks = B.picks.filter(id => rows.some(r => r.d.id === id));
  const chosen = rows.filter(r => B.picks.includes(r.d.id)), offer = r => sidesFor(r.d, ps, quick, S), sides = r => offer(r).filter(x => (B.sides[r.d.id] || []).includes(x.k));
  const extra = chosen.flatMap(sides); // the same side with two dinners is two nights, so it counts twice
  const hero = chosen.find(r => r.d.id === B.hero) || chosen[0];
  return { ps, R, rows, B, chosen, hero, offer, sides, L: shopping([...chosen, ...extra]), many: chosen.length + extra.length > 1 };
}
// Counts playing time only: a pause longer than 20 seconds counts as 20.
const tick = () => { const n = Date.now(); if (last) S.players[S.who].sec += Math.min(20, (n - last) / 1000); last = n; };
const clock = s => { s = Math.round(s); return s < 60 ? `${s} seconds` : gone(s * 1000); };

const CROSS = Object.keys(NEVER).filter(k => k !== 'spicy'); // spicy isn't something to refuse: dinners start mild
const from = d => `From <a href="${/^https/.test(d.src[0]) ? '' : BB}${d.src[0]}" target="_blank" rel="noopener">${d.src[1]} at ${d.src[2] || 'Budget Bytes'}</a>`;
const shows = d => d.pic && PHOTO[d.id] ? `. The photo shows ${d.pic}` : '';
const credits = () => { const L = DISHES.filter(d => PHOTO[d.id]); return L.length ? `<details id="credits" class="cr"><summary>Photo credits</summary><ul>${L.map(d => `<li>${d.name}:${credit(d.id)}</li>`).join('')}</ul><p>All from Wikimedia Commons. Each crop keeps its photo’s licence.</p></details>` : ''; };

const VIEW = {
  start: () => `<div class="screen start">
    <div class="cloth both" aria-hidden="true"><div class="pl a">${dish('santafe', 'chicken salad with beans, corn and avocado')}</div><div class="pl b">${dish('honeychicken', 'glazed chicken over rice')}</div></div>
    <div class="deck"><h1 tabindex="-1">What’s for dinner?</h1>
    <p>Tap what looks good, pass the phone, and find the dinner you both want. About a minute each.</p>
    <div class="names">${[['r', 'Goes first'], ['b', 'Goes second']].map(([c, t], i) => field([t], { id: `n${i}`, maxlength: 16, autocomplete: 'off', placeholder: 'Name (optional)', value: esc(S.players[i].name), row: { class: c } })).join('')}</div>
    ${action('Let’s eat', { does: 'open', class: 'go', 'data-act': 'begin' })}${VIEW.about()}</div></div>`,

  /** Small print, photo credits and the way into a test round, folded away from a first-time player. */
  about: () => `<details id="about" class="cr"><summary>About this page</summary><p>Your picks stay in this phone’s browser. They aren’t saved to an account, and nothing here buys anything. “Find it near me” opens Google Maps, which looks around where you are.</p>${TEST ? '' : action('Test round', { does: 'open', class: 'small', 'data-act': 'test' })}${credits()}</details>`,

  dish() {
    const d = DECKS[S.who][S.i], v = S.players[S.who].votes[d.id];
    return `<div class="screen play p${S.who}"><div class="cloth"><div class="bar">${action('Back', { does: 'open', class: 'back', 'data-act': 'undo', disabled: !S.i })}<b>${nm(S.who)}</b><span>${S.i + 1} of ${DECK.length}</span></div>
      <div class="pl">${dish(d.id, d.name)}</div><div class="dots" aria-hidden="true">${DECK.map((_, k) => `<i class="${k < S.i ? 'on' : k === S.i ? 'now' : ''}"></i>`).join('')}</div></div>
      <div class="deck"><h1 id="dn" aria-live="polite">${d.name}</h1><p>${d.bite}. ${mins(d.min)}${d.meat ? ', has meat' : d.fish ? ', fish' : ', no meat'}.</p>
      <div class="vote">${SAY.map((s, k) => `<button id="v${k}" class="v${k}" data-act="vote" data-n="${k}" aria-pressed="${v === k}">${['Nope', 'Maybe', 'Yum'][k]}</button>`).join('')}</div>${S.i >= 7 && S.i < DECK.length - 1 ? action('That’s plenty, skip ahead', { does: 'open', class: 'plain', 'data-act': 'enough' }) : ''}</div></div>`;
  },

  never() {
    const p = S.players[S.who];
    return `<div class="screen nev p${S.who}"><div class="cloth slim"><div class="bar">${action('Back', { does: 'open', class: 'back', 'data-act': 'undo' })}<b>${nm(S.who)}</b><span>Last bit</span></div><h1 tabindex="-1">Tap what you’d never eat</h1></div>
      <div class="deck"><div class="chips">${options({ name: 'never', many: true, now: p.never }, CROSS.map(k => ({ value: k, id: `x-${k}`, 'data-act': 'never', 'data-k': k, words: `<svg viewBox="0 0 48 48" aria-hidden="true">${ICON[k]}</svg><span>${NEVER[k]}</span>` })))}</div>
      <p class="note">Every dinner starts mild. You can turn up the heat later.</p>
      <fieldset><legend>And meat at dinner?</legend><div class="meat">${few('meat', 'm-', [['any', 'Any night'], ['some', 'Now and then'], ['none', 'Leave it out']], p.meat)}</div></fieldset>
      ${action(p.never.length ? 'Done' : 'Nope, I’m easy', { does: 'open', class: 'go', 'data-act': 'done' })}</div></div>`;
  },

  pass: () => `<div class="screen pass p1"><div class="cloth"><div class="pl empty"><svg viewBox="0 0 320 320" role="img" aria-label="A covered blue plate">${plate}${LID}</svg></div></div>
    <div class="deck"><h1 tabindex="-1">Hand the phone to ${nm(1)}</h1><p>${nm(0)}’s picks stay under the lid until you’re both done.</p>
    ${action(`I’m ${nm(1)}, let’s go`, { does: 'open', class: 'go', 'data-act': 'second' })}${action('Just one of us tonight', { does: 'open', class: 'plain', 'data-act': 'solo' })}</div></div>`,

  /** One side's short recipe. */
  side: x => `<h4>${x.d.name}, ${mins(x.d.min)}</h4><ul>${x.food.map(f => `<li>${f.text}</li>`).join('')}${Object.keys(x.cup).length ? `<li>From the cupboard: ${list(Object.keys(x.cup).map(c => `${spoon(x.cup[c])} ${CUP[c].toLowerCase()}`))}</li>` : ''}</ul><ol>${x.steps.map(t => `<li>${t}</li>`).join('')}</ol>${x.left.length ? `<p class="chg">Left out: ${list(x.left)}.</p>` : ''}${x.swaps.length ? `<p class="chg">My swap: ${x.swaps.join('; ')}.</p>` : ''}${x.d.src ? `<p class="src">${from(x.d)}, in my words.${x.d.chg ? ' ' + x.d.chg : ''}</p>` : '<p class="src">My own suggestion, not from a recipe.</p>'}`,

  /** Takeout places they typed in themselves, folded away. A list from an outside source would join in placesFor, below. */
  places() {
    const all = S.places.map((p, i) => ({ ...p, i })).filter(p => !S.deals || p.deal), fits = all.filter(p => S.mood === 'any' || p.k === S.mood), rest = all.filter(p => !fits.includes(p));
    const row = p => `<li><div><b>${esc(p.n)}</b><small>${esc(p.k === 'any' ? 'Any mood' : MOODS[p.k])}</small>${p.deal ? `<p class="deal">${esc(p.deal.t)}<small>You typed this in on ${esc(p.deal.on)}. Check it still works.</small></p>` : ''}</div><div class="row">${action(p.deal ? 'Change deal' : 'Add a deal', { does: 'open', class: 'small', id: `d-${p.i}`, 'data-act': 'deal', 'data-n': p.i })}${action('Remove', { does: 'delete', class: 'small', 'data-act': 'unplace', 'data-n': p.i, about: ` ${esc(p.n)}` })}</div>
      ${asked === p.i ? `<div class="type">${field(null, { id: 'dealtext', maxlength: 90, autocomplete: 'off', named: `Deal at ${esc(p.n)}`, placeholder: 'The deal, and where you saw it', value: esc(p.deal?.t || '') })}${action('Save', { does: 'save', 'data-act': 'dealsave', 'data-n': p.i })}</div>` : ''}</li>`;
    return `<section class="shop out"><details id="places"><summary>Your own places<small>${S.places.length ? `${S.places.length} saved, add another` : 'Add the ones you like'}</small></summary>${S.places.some(p => p.deal) ? `<div class="row">${options({ name: 'deals', many: true, now: S.deals ? [1] : [] }, [{ value: 1, class: 'small', id: 'dealsonly', 'data-act': 'deals', words: `<span>${S.deals ? mark('✓') : ''}Only with a deal</span>` }])}</div>` : ''}
      ${fits.length ? `<ul>${fits.map(row).join('')}</ul>` : ''}${rest.length ? `<h3>Or something else</h3><ul>${rest.map(row).join('')}</ul>` : ''}
      <h3>Add a place</h3><div class="type">${field(null, { id: 'placetext', maxlength: 40, autocomplete: 'off', named: 'Name of a takeout place', placeholder: S.mood === 'any' ? 'Name of the place' : `A place for ${MOODS[S.mood].toLowerCase()}` })}${action('Add', { does: 'save', 'data-act': 'place' })}</div></details></section>`;
  },

  end() {
    const ps = active(), timed = ps.every(p => p.sec > 0);
    return `<section class="band end"><details id="mine"><summary>Your picks</summary><p>${!timed ? '' : S.solo ? `That took ${clock(ps[0].sec)}. ` : `${nm(0)} took ${clock(ps[0].sec)}, ${nm(1)} took ${clock(ps[1].sec)}. `}They stay in this phone’s browser. Copy them if you want to keep them.</p>
      <div class="row">${action('Copy our picks', { does: 'send', 'data-act': 'picks' })}${action(`Redo ${nm(0)}`, { does: 'delete', 'data-act': 'redo', 'data-n': 0 })}${action(`${S.solo ? 'Add ' : 'Redo '}${nm(1)}`, { does: 'delete', 'data-act': 'redo', 'data-n': 1 })}${action('Start over', { does: 'delete', 'data-act': 'again' })}${TEST ? '' : action('Test round', { does: 'open', 'data-act': 'test' })}</div>${saidLine('', { id: 'copied2', class: 'note' })}${copyBox({ named: 'Your picks as text', id: 'raw2', hidden: true })}${credits()}</details></section></div>`;
  },

  result() {
    const out = S.time === 'out', tools = `<section class="band ask"><details id="moodbox"${S.mood !== 'any' || S.time === 'quick' ? ' open' : ''}><summary>In the mood for something?</summary>
      <div class="moods" ${group({ named: 'Mood' })}>${few('mood', 'o-', Object.entries(MOODS), S.mood)}</div>
      ${out ? '' : `<div class="moods pair" ${group({ named: 'Cooking time' })}>${few('time', 't-', ['plan', 'quick'].map(k => [k, TIMES[k]]), S.time)}</div>`}</details></section>`;
    // One plate, one name, how to get it, one thing to press. Cooking and ordering share this shape.
    const ways = `<div class="ways" ${group({ named: 'How to get it' })}>${few('way', 'w-', [['cook', 'Cook it'], ['delivery', 'Delivered'], ['pickup', 'Pick it up']], out ? S.way : 'cook')}</div>`;
    const plain = (h, p?) => `<div class="res"><header class="cloth both plainhead"><h1 tabindex="-1">${h}</h1><p>${p}</p>${ways}</header>${tools}`, end = VIEW.end();
    const big = (why, pic, name, meta, act, under = '') => `<div class="res"><header class="cloth both hero${reveal ? ' reveal' : ''}"><p class="why">${why}</p><div class="big" style="--rim:var(--red)">${pic}<svg class="cover" viewBox="0 0 320 320" aria-hidden="true">${LID}</svg></div>
      <div class="name"><h1 tabindex="-1">${name}</h1><p>${meta}</p></div>${ways}<div class="two">${act}</div></header>${under}${tools}`;
    if (out) {
      const { list: L, p, d } = whereTo(), food = craving(S.mood, d), pic = d ? dish(d.id, d.name) : `<svg viewBox="0 0 320 320" role="img" aria-label="A covered plate">${plate}${LID}</svg>`, photo = d ? ' The photo is your pick, not their food.' : '';
      const near = `<a class="go" id="near" href="${nearMe(food)}" target="_blank" rel="noopener noreferrer">Find it near me</a>`;
      // One of their own places when it makes this kind of food, and always the map: they may be far from the places they saved.
      return (p ? big(`Want ${food.say}? Try`, pic, esc(p.n), `${p.deal ? `${esc(p.deal.t)} (you typed this ${esc(p.deal.on)}).` : 'From your own places.'}${photo}`, `${near}${L.length > 1 ? action('Somewhere else', { does: 'run', 'data-act': 'where' }) : ''}`)
        : big('Rather not cook?', pic, `${food.name}, ${S.way === 'pickup' ? 'to pick up' : 'delivered'}`, `Opens a map of places around you.${S.way === 'pickup' ? '' : ' Check they deliver.'}${photo}`, near)) + VIEW.places() + end;
    }
    const { R, rows, B, chosen, hero, offer, sides, L, many } = tonight(), main = planned();
    // What the big plate says about the match, in the players' own votes.
    const why = r => r.v.includes(null) ? `${S.mood === 'any' ? 'Worth a try' : { mex: 'Mexican', chi: 'Chinese', ita: 'Pizza or pasta', com: 'Comfort food', bur: 'Burger', lig: 'Lighter' }[S.mood]} tonight` : S.solo ? `${nm(0)} said ${SAY[r.v[0]]} to` : r.v.every(x => x === 2) ? 'You both said yum to' : r.v.every(Boolean) ? 'You’d both eat' : 'One yum, one nope';
    const notes = r => (r.left.length ? `<p class="chg">Left out for ${list(players().filter(i => r.why.some(k => S.players[i].never.includes(k) || S.players[i].meat === 'none' && MEATS.includes(k))).map(nm))}: ${list(r.left)}.</p>` : '') + (r.swaps.length ? `<p class="chg">My swap, not in their recipe: ${r.swaps.join('; ')}.</p>` : '');
    /** Pick-one buttons: what's inside, how hot, which chips. */
    const pickRow = (title, act, id, opts, now) => `<h4>${title}</h4><div ${group({ named: title })}>${options({ name: `${act}-${id}`, now }, opts.map(o => ({ value: o.k, id: `${act}-${id}-${o.k}`, 'data-act': act, 'data-d': id, 'data-k': o.k, words: o.t })))}</div>`;
    const inner = r => {
      const id = r.d.id, heat = heatOf(r.d), hot = !!S.hot[id], no = players().filter(i => S.players[i].never.includes('spicy')).map(nm);
      return `${r.kinds.length > 1 ? `<div class="sides">${pickRow('What’s inside', 'kind', id, r.kinds, r.k)}</div>` : ''}${heat.length ? `<div class="sides">${pickRow('How hot', 'heat', id, [{ k: 'mild', t: 'Mild' }, { k: 'hot', t: 'Turn it up' }], hot ? 'hot' : 'mild')}<p class="chg">${hot ? `Adds ${list(heat)}${r.d.mine ? ', which is my idea' : ', the way the recipe has it'}.${no.length ? ` ${list(no)} said no to spicy earlier.` : ''}` : `Turning it up adds ${list(heat)}.`}</p></div>` : ''}`;
    };
    const dips = r => { const x = sides(r).find(x => x.k === 'chips'); return x ? pickRow('Which chips', 'chip', r.d.id, CHIPS, S.dip.chip || CHIPS[0].k) + pickRow('Which salsa', 'salsa', r.d.id, x.kinds, x.salsa) : ''; };
    /** Sides and recipe, the same on the big dinner and on the small cards. */
    const inside = (r, open?) => {
      const d = r.d, cup = Object.keys(r.cup).map(c => `${spoon(r.cup[c])} ${CUP[c].toLowerCase()}`);
      return `${B.picks.includes(d.id) ? inner(r) : ''}${B.picks.includes(d.id) ? wellWith(d.id, offer(r), B.sides[d.id] || [], dips(r)) : ''}
        ${B.picks.includes(d.id) && sides(r).length ? `<details id="y-${d.id}"><summary>How to make the side${sides(r).length > 1 ? 's' : ''}</summary>${sides(r).map(VIEW.side).join('')}</details>` : ''}
        ${open ? '<div>' : `<details id="r-${d.id}"><summary>How to make it</summary>`}<h4>What goes in</h4><ul>${r.food.map(f => `<li>${f.text}</li>`).join('')}</ul>${cup.length ? `<h4>From the cupboard</h4><ul class="cols">${cup.map(c => `<li>${c}</li>`).join('')}</ul>` : ''}
        <h4>Steps</h4><ol>${r.steps.map(s => `<li>${s}</li>`).join('')}</ol>${d.tip ? `<p><b>Tip:</b> ${d.tip}</p>` : ''}
        <p class="src">${from(d)}, in my words, with their own photos.${d.chg ? ' ' + d.chg : ''}${credit(d.id, d.near)}</p>${open ? '</div>' : '</details>'}`;
    };
    const card = (r, k) => {
      const on = B.picks.includes(r.d.id), d = r.d;
      return `<article class="din${on ? ' on' : ''}" style="--rim:var(--${k % 2 ? 'weave' : 'blue'})"><div class="pic">${dish(d.id, d.name)}</div><div class="txt"><h3>${d.name}</h3><p>${mins(d.min)}, makes ${d.makes}${shows(d)}</p>
        ${r.v.includes(null) ? `<p>${d.bite}.</p>` : S.solo ? '' : `<p class="who">${r.v.map((x, i) => `<span class="w${i}">${nm(i)}: ${SAY[x]}</span>`).join('')}</p>`}${notes(r)}
        ${action(on ? '✓ On the list' : 'Add to the list', { does: on ? 'undo' : 'save', named: `${on ? 'On the list, take it off' : 'Add to the list'}: ${esc(d.name)}`, id: `p-${d.id}`, class: on ? 'pick got' : 'pick', 'data-act': 'pick', 'data-k': d.id })}</div>${inside(r)}</article>`;
    };
    const more = rows.length > 1, also = chosen.filter(r => r !== hero), rest = R.match.filter(r => !B.picks.includes(r.d.id)), splits = R.split.filter(r => !B.picks.includes(r.d.id));
    const none = S.time === 'quick' ? ['Nothing that quick', 'Give it more time, or have it delivered.'] : main ? ['No match yet', 'Go again with a few more maybes.'] : ['No match for that mood', 'Try another one.'];
    const top = !hero ? plain(...((R.match.length ? ['Pick a dinner', 'Everything you’d both eat is just below.'] : rows.length ? ['No match yet', 'One of you loved these, though. Worth a talk?'] : none) as [string, string])) : big(why(hero), dish(hero.d.id, hero.d.name), hero.d.name, `${mins(hero.d.min)}, makes ${hero.d.makes}${shows(hero.d)}`,
      `${action(cooking === hero.d.id ? 'Hide the recipe' : 'See the recipe', { does: 'open', class: 'go', 'data-act': 'cook', 'data-k': hero.d.id, open: cooking === hero.d.id })}${more ? action('Something else', { does: 'run', 'data-act': 'other' }) : ''}`,
      cooking === hero.d.id ? `<section class="band"><article class="din on solo" id="tonight"><h2 tabindex="-1">${hero.d.name}</h2>${notes(hero)}${inside(hero, true)}</article></section>` : '') + `
`;
    const tickRow = x => `<li>${ticked(['', `<span><b>${x.name}</b>${x.used && many ? `<small>${x.used.join(', ')}</small>` : ''}</span><em>${x.qty}</em>`], { on: B.got.includes(x.key), id: `g-${x.key}`, 'data-act': 'got', 'data-k': x.key })}</li>`;
    const all = [...L.aisles.flatMap(g => g.items), ...L.cup];
    return top + `
      ${also.length ? `<section class="band"><h2>Also on your list</h2><div class="grid">${also.map(card).join('')}</div></section>` : ''}
      ${rest.length + splits.length ? `<section class="band"><details class="more" id="more"${hero ? '' : ' open'}><summary>${S.solo ? 'More you’d like' : rest.length ? 'More you both like' : 'One yum, one nope: worth a talk'}</summary>${rest.length ? `<div class="grid">${rest.map(card).join('')}</div>` : ''}${splits.length ? `${rest.length ? '<h2>One yum, one nope</h2>' : ''}<div class="grid">${splits.map(card).join('')}</div>` : ''}</details></section>` : ''}
      ${R.off.length ? `<section class="band"><p class="note">Left out because of a never-food: ${list(R.off.map(o => o.d.name.toLowerCase()))}.</p></section>` : ''}
      ${chosen.length ? `<section class="shop"><details id="groceries"><summary>Get the groceries<small>${chosen.length} dinner${chosen.length > 1 ? 's' : ''}, ${toBuy(L)}</small></summary><p id="left">${toGo(all.filter(x => !B.got.includes(x.key)).length)}</p>${action('Copy the list', { does: 'send', class: 'go', 'data-act': 'copy' })}${saidLine('', { id: 'copied', class: 'note' })}${copyBox({ named: 'The list as text', id: 'raw', hidden: true })}
        ${L.aisles.map(g => `<h3>${g.a}</h3><ul>${g.items.map(tickRow).join('')}</ul>`).join('')}${L.cup.length ? `<h3>Check the cupboard first</h3><ul>${L.cup.map(tickRow).join('')}</ul>` : ''}</details></section>` : ''}` + end;
  },
};

/** A few side by side, one of them picked: [what is kept, its words]. */
const few = (act, id, all, now) => options({ name: act, now }, all.map(([k, t]) => ({ value: k, id: id + k, 'data-act': act, 'data-k': k, words: t })));
/** What goes well with a dinner, each with its sign. @param sides all there are @param got the ones picked @param dips the rows under it */
const wellWith = (id, sides, got, dips) => {
  const all = sides.map(x => ({ value: x.k, id: `z-${id}-${x.k}`, 'data-act': 'side', 'data-d': id, 'data-k': x.k, words: `<span>${mark(got.includes(x.k) ? '✓' : '+')}${x.d.name}</span>` }));
  return all.length ? `<div class="sides"><h4>Goes well with</h4><div>${options({ name: `side-${id}`, many: true, now: got }, all)}</div>${dips}</div>` : '';
};
/** A sign beside the words that is seen and not said: the state is said by itself. */
const mark = s => `<i class="sign" aria-hidden="true">${s} </i>`;
const toBuy = L => { const n = L.aisles.reduce((a, g) => a + g.items.length, 0); return `${n} thing${n === 1 ? '' : 's'} to buy`; };
/** Places to order one kind of food from: today only the ones they typed in, all taken to deliver and to do pickup. */
const placesFor = k => S.places.filter(p => (p.k === k || p.k === 'any') && (!S.deals || p.deal));
/** Tonight's own place: the same kind of food as the dinner they were looking at, or none. */
const whereTo = () => { const d = DISHES.find(d => d.id === S.crave), kinds = S.mood === 'any' ? d?.moods ?? [] : [S.mood], k = kinds.find(k => placesFor(k).length), list = k ? placesFor(k) : []; return { list, p: list[S.spot % (list.length || 1)], d }; };
/** The best match for a mood, whatever the time: what the takeout screen shows them craving. */
const bestFor = mood => { const R = rank(active(), mood, false, S); return (R.match[0] || R.split[0])?.d.id || null; };
const toGo = n => n ? `${n} to go, in store order. Tick them off as you go.` : 'That’s everything.';
let cooking = null; // the dinner whose recipe is showing under the plate
let reveal = false; // true for the one drawing where the lid comes off
/** Draws the current step. keep: stay at this scroll position with focus on the same control. */
function draw(keep?) {
  const y = scrollY;
  document.documentElement.classList.toggle('testing', TEST);
  redraw($('app'), (TEST ? `<div class="test" role="region" aria-label="Test round"><b>Test round</b>${action('Fill it in', { does: 'delete', 'data-act': 'fill' })}${action('Restart', { does: 'delete', 'data-act': 'retest' })}${action('Leave', { does: 'open', 'data-act': 'real' })}</div>` : '') + VIEW[S.step](), { place: Boolean(keep) });
  if (keep) scrollTo(0, y);
  else { scrollTo(0, 0); document.querySelector('h1[tabindex]')?.focus({ preventScroll: true }); }
  save(); reveal = false;
}
// New votes make every list stale; the places they typed in stay.
const clear = () => Object.assign(S, { picks: null, got: [], sides: {}, touched: false, mood: 'any', time: 'plan', bags: {}, hot: {} });
const names = () => [0, 1].forEach(i => { const e = $('n' + i); if (e) S.players[i].name = e.value.trim(); });
const round = i => { S.who = i; S.i = 0; S.step = 'dish'; clear(); last = Date.now(); };
const picksText = () => 'Our dinner picks\n' + active().map((p, i) => `${p.name || PLATES[i]}\n` + [2, 1, 0].map(k => `- ${SAY[k]}: ${DECK.filter(d => p.votes[d.id] === k).map(d => d.name).join(', ') || 'none'}`).join('\n') + `\n- never: ${p.never.map(k => NEVER[k]).join(', ') || 'none'}\n- meat: ${{ any: 'any night', some: 'now and then', none: 'leave it out' }[p.meat]}`).join('\n');
function copy(text, note, raw) {
  const fail = () => { const t = $(raw); if (!t) return; t.hidden = false; t.value = text; t.focus(); t.select(); say($(note), 'Copy was blocked here. The text is selected below, so copy it from there.', { again: true }); };
  try { navigator.clipboard.writeText(text).then(() => { say($(note), 'Copied.', { again: true }); }, fail); } catch { fail(); }
}

const flip = (a, k) => { const i = a.indexOf(k); i < 0 ? a.push(k) : a.splice(i, 1); }, any = a => a[Math.floor(Math.random() * a.length)];
const resume = () => { asked = cooking = null; if (S.step === 'dish') { const i = DECKS[S.who].findIndex(d => S.players[S.who].votes[d.id] == null); if (i >= 0 && i < S.i) S.i = i; } last = S.step === 'dish' || S.step === 'never' ? Date.now() : 0; draw(); };
const ACT = {
  begin() { names(); S.solo = false; S.players = S.players.map(p => player(p.name)); round(0); draw(); },
  vote(b) { if (Date.now() < lock) return; lock = Date.now() + 220; tick(); S.players[S.who].votes[DECKS[S.who][S.i].id] = +b.dataset.n; ++S.i < DECK.length || (S.step = 'never'); draw(S.step === 'dish'); },
  enough() { tick(); S.step = 'never'; draw(); },
  undo() { tick(); if (S.step === 'never') { S.step = 'dish'; const i = DECKS[S.who].findIndex(d => S.players[S.who].votes[d.id] == null); S.i = i < 0 ? DECK.length - 1 : i; } else if (S.i) S.i--; draw(); },
  never(b) { tick(); const a = S.players[S.who].never, i = a.indexOf(b.dataset.k); i < 0 ? a.push(b.dataset.k) : a.splice(i, 1); draw(true); },
  meat(b) { tick(); S.players[S.who].meat = b.dataset.k; draw(true); },
  done() { tick(); last = 0; const other = S.players[1 - S.who]; S.step = S.solo && S.who === 0 || Object.keys(other.votes).length ? 'result' : S.who ? 'result' : 'pass'; reveal = S.step === 'result'; draw(); },
  second() { S.solo = false; S.players[1] = player(S.players[1].name); round(1); draw(); },
  solo() { S.solo = true; S.step = 'result'; reveal = true; draw(); },
  redo(b) { const i = +b.dataset.n; if (i && S.solo) { S.step = 'pass'; clear(); } else { S.players[i] = player(S.players[i].name); round(i); } draw(); },
  again() { const n = S.players.map(p => p.name), pl = S.places; S = fresh(); S.places = pl; S.players = n.map(player); draw(); },
  pick(b) { const B = bag(); flip(B.picks, b.dataset.k); B.touched = true; draw(true); },
  // Swaps the big dinner for the next one on neither list, or walks through the chosen ones when nothing is left.
  other() { const { R, rows, B, hero } = tonight(), pool = R.match.length ? R.match : rows, at = pool.indexOf(hero), turn = [...pool.slice(at + 1), ...pool.slice(0, Math.max(at, 0))], next = turn.find(r => !B.picks.includes(r.d.id));
    if (next) { B.picks = B.picks.map(id => id === hero.d.id ? next.d.id : id); B.hero = next.d.id; } else if (turn.length) B.hero = turn[0].d.id; else return; B.touched = true; draw(); },
  cook(b) { cooking = cooking === b.dataset.k ? null : b.dataset.k; draw(true); const e = $('tonight'); if (!e) return; e.scrollIntoView?.({ behavior: window.matchMedia?.('(prefers-reduced-motion:reduce)')?.matches ? 'auto' : 'smooth' }); (e.firstElementChild as HTMLElement).focus({ preventScroll: true }); },
  kind(b) { S.kind[b.dataset.d] = b.dataset.k; draw(true); },
  heat(b) { S.hot[b.dataset.d] = b.dataset.k === 'hot'; draw(true); },
  chip(b) { S.dip.chip = b.dataset.k; draw(true); },
  salsa(b) { S.dip.salsa = b.dataset.k; draw(true); },
  side(b) { flip(bag().sides[b.dataset.d] ??= [], b.dataset.k); draw(true); },
  mood(b) { S.mood = b.dataset.k; S.spot = 0; if (S.time === 'out') S.crave = bestFor(S.mood); asked = null; draw(true); scrollTo(0, 0); },
  time(b) { S.time = b.dataset.k; asked = null; draw(true); scrollTo(0, 0); },
  way(b) { if (b.dataset.k === 'cook') { if (S.time === 'out') S.time = 'plan'; } else { if (S.time !== 'out') S.crave = tonight().hero?.d.id || null; S.time = 'out'; S.way = b.dataset.k; S.spot = 0; } asked = null; draw(true); },
  where() { S.spot++; draw(true); },
  place() { const e = $('placetext'), n = e.value.trim(); if (!n) return e.focus(); S.places.push({ n, k: S.mood }); draw(true); $('placetext').focus({ preventScroll: true }); },
  unplace(b) { S.places.splice(+b.dataset.n, 1); asked = null; if (!S.places.some(p => p.deal)) S.deals = false; draw(true); },
  deal(b) { asked = asked === +b.dataset.n ? null : +b.dataset.n; draw(true); $('dealtext')?.focus({ preventScroll: true }); },
  dealsave(b) { const p = S.places[+b.dataset.n], t = $('dealtext').value.trim(); if (t) p.deal = { t, on: dayLabel(Date.now()) }; else delete p.deal; asked = null; if (!S.places.some(x => x.deal)) S.deals = false; draw(true); },
  deals() { S.deals = !S.deals; asked = null; draw(true); },
  // A test round swaps in a practice copy. Leaving puts the real picks back exactly as they were; the practice one waits to be resumed.
  test() { names(); save(); REAL = S; S = PRACTICE || load(TESTKEY) || fresh(); TEST = true; resume(); },
  real() { names(); save(); PRACTICE = S; S = REAL; TEST = false; resume(); },
  retest() { S = fresh(); resume(); },
  fill() { S = { ...fresh(), step: 'result', places: S.places, players: S.players.map(p => ({ ...player(p.name), votes: Object.fromEntries(DECK.map(d => [d.id, any([0, 0, 1, 1, 1, 2, 2, 2])])), never: any([[], [any(CROSS)], [any(CROSS)]]), meat: any(['any', 'any', 'some', 'some', 'none']) })) }; reveal = true; resume(); },
  got(b) { flip(bag().got, b.dataset.k); save(); const n = document.querySelectorAll('.shop input:not(:checked)').length; $('left').textContent = toGo(n); },
  copy() { copy(listText(tonight().L), 'copied', 'raw'); },
  picks() { copy(picksText(), 'copied2', 'raw2'); },
};
$('app').addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) ACT[b.dataset.act](b); });
$('app') && enterPicks($('app'));
$('app').addEventListener('input', e => { if (/^n[01]$/.test(e.target.id)) { names(); save(); } });
$('app').addEventListener('keydown', e => { if (e.key !== 'Enter') return; if (e.target.id === 'placetext') ACT.place(); if (e.target.id === 'dealtext') e.target.nextElementSibling.click(); });
const good = d => d && d.v === 1 && VIEW[d.step] && Array.isArray(d.players) && d.players.length === 2;
/** Halfway through the pictures: a newer version waits until they're done (update-note.ts). */
const playing = () => S.step === 'dish' || S.step === 'never';
if ($('app')) {
  // Early, so no plate comes up empty; one that fails gives its dish the drawing back.
  for (const id in PHOTO) { const im = new Image(); im.onerror = () => { delete PHOTO[id]; }; im.src = PHOTO[id].src; }
  S = load(KEY) || S;
  try { resume(); } catch { S = fresh(); resume(); } // a save it can't draw must not lock anyone out
  setupUpdateNote({ isActive: playing, isHeld: () => TEST });
}
