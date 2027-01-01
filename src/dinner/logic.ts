/** Which dinners suit both players, what each is made of, and one shopping list. Pure: test/acceptance/dinner.test.ts. */
import { AISLES, CHIPS, CUP, DECK, DISHES, HEAT, KINDS, MEATS, NEVER, QUICK, QUICKSIDE, SHOP, SIDES, SWAP_IS } from './data.ts';
import { spoon } from './words.ts';


/** Everything either player won't eat, meat included when one says to leave it out. Heat is off until turned up for this dinner. */
export const offLimits = (players, hot = false) => { const s = new Set(players.flatMap(p => [...p.never, ...(p.meat === 'none' ? MEATS : [])])); hot ? s.delete('spicy') : s.add('spicy'); return s; };

/** A step with its left-out foods gone. {onions:text} stays unless onions are off, {onions:text|other} says something else then, {a,b:text} needs both, {!a,b:text} shows when only one is off. */
const say = (t, off) => t.replace(/\{(!?)([a-z,]+):([^|}]*)(?:\|([^}]*))?\}/g, (m, some, keys, yes, no = '') => { const gone = keys.split(',').filter(k => off.has(k)).length, n = keys.split(',').length; return some ? (gone && gone < n ? yes : '') : gone ? no : yes; }).trim();

/** One dish with the never-foods taken out or swapped. Returns null when it can't be made without them. */
export function fit(d, off) {
  const food = [], left = [], swaps = [], why = new Set(); let tops = 0;
  if (d.both && d.both.every(m => off.has(m))) return null;
  for (const [key, amt, text, no, act, top, mild] of d.food) {
    const hit = [].concat(no || []).filter(n => off.has(n));
    if (hit.length) {
      if (act === 'core') return null;
      if (act) { if (off.has(SWAP_IS[act[0]])) return null; food.push({ key: act[0], amt: act[1], text: act[2] }); swaps.push(act[2]); }
      else if (!top && hit[0] !== 'spicy') hit.forEach(h => why.add(h)), left.push(key === 'pico' ? SHOP[key][0].toLowerCase() : NEVER[hit[0]].toLowerCase());
    } else if (mild && off.has('spicy')) food.push({ key: mild[0], amt: mild[1], text: mild[2] });
    else if (!top || tops++ < 2) food.push({ key, amt, text });
  }
  const cup = { ...d.cup };
  if (off.has('spicy') && d.hotcup) for (const k of d.hotcup) delete cup[k];
  return { d, food, cup, steps: d.steps.map(t => say(t, off)).filter(Boolean), left: [...new Set(left)], why: [...why], swaps, meat: food.some(f => ['chicken', 'gchicken', 'rotis', 'turkey', 'beef', 'leanbeef', 'sausage', 'pepperoni'].includes(f.key)) };
}

/** What makes a dinner hot, in words. Empty when it has nothing to turn up. */
export const heatOf = d => [...(d.hotcup || []).map(k => CUP[k].toLowerCase()), ...d.food.filter(f => f[6] || [].concat(f[3] || []).includes('spicy')).map(f => HEAT[f[0]])];

/** One dinner with what they want inside it. Returns the finished dinner with every filling that works for both, or null.
 *  A filling someone never eats isn't offered, and if the chosen one is off the first that works takes over. */
export function version(d, off, want?, quick = false) {
  const all = (KINDS[d.id] || [{}]).filter(x => !x.has || !off.has(x.has)).map(x => { const { k, t, has, drop, ...own } = x, f = fit({ ...d, ...own }, drop ? new Set([...off, drop]) : off); return f && !(quick && (f.d.min > QUICK || f.d.ahead)) && { ...f, k, t }; }).filter(Boolean);
  const f = all.find(x => x.k === want) || all[0];
  return f ? { ...f, kinds: all.map(({ k, t }) => ({ k, t })) } : null;
}

/** Rank dinners: both said yum first, then yum and maybe. A single "nope" keeps a dish out of the matches.
 *  mood narrows to one kind of food; quick keeps what cooks in 40 minutes with nothing made ahead.
 *  taste holds, by dinner, the filling they chose and whether they turned up the heat. */
export function rank(players, mood = 'any', quick = false, { kind = {}, hot = {} }: { kind?: any; hot?: any } = {}) {
  const out = { match: [], split: [], off: [] };
  DISHES.forEach((d, i) => {
    if (mood !== 'any' && !d.moods.includes(mood)) return;
    // null = never shown to that person. A mood may still offer it, since asking for the mood is a kind of vote.
    const v = players.map(p => p.votes[d.id] ?? null), w = v.map(x => x ?? 1);
    if (mood === 'any' && v.includes(null)) return;
    const off = offLimits(players, hot[d.id]), f = version(d, off, kind[d.id], quick);
    if (!f && quick && version(d, off)) return; // fine to eat, just too slow
    if (!f) return w.some(Boolean) && out.off.push({ d, v });
    const row = { ...f, v, i, score: w.reduce((a, b) => a + b, 0) };
    w.every(x => x > 0) ? out.match.push(row) : w.some(x => x > 1) && out.split.push(row);
  });
  const seat = r => { const n = DECK.findIndex(d => d.id === r.d.id); return n < 0 ? r.i : n; }, order = (a, b) => b.score - a.score || seat(a) - seat(b);
  out.match.sort(order); out.split.sort(order);
  return out;
}

/** The first three to cook: the best match, then different kinds of food where the matches allow. Meat now and then means at most one of them has it. */
export function firstPicks(match, players) {
  const few = players.some(p => p.meat === 'some'), picks = [], kinds = []; let meat = 0;
  for (const again of [false, true]) for (const m of match) { if (picks.length === 3) break; if (picks.includes(m.d.id) || few && m.meat && meat || !again && kinds.includes(m.d.moods[0])) continue; picks.push(m.d.id); kinds.push(m.d.moods[0]); meat += m.meat ? 1 : 0; }
  return picks;
}

/** Sides that go with a dinner, with never-foods already handled. */
export const sidesFor = (d, players, quick = false, { hot = {}, dip = {} }: { hot?: any; dip?: any } = {}) => d.sides.filter(k => !quick || SIDES[k].min <= QUICKSIDE).map(side => {
  const f = version({ ...SIDES[side], id: side }, offLimits(players, hot[d.id]), dip.salsa); if (!f) return null;
  const c = side === 'chips' && (CHIPS.find(c => c.k === dip.chip) || CHIPS[0]);
  return { ...f, salsa: f.k, k: side, food: c ? f.food.map(x => x.key === 'chips' ? { ...x, key: c.key, text: c.text } : x) : f.food };
}).filter(Boolean);

/** One list for all chosen dinners: amounts added up, rounded up to what a store sells, in store order. */
export function shopping(rows) {
  const sum: Loose = {}, cup: Loose = {};
  for (const r of rows) {
    for (const f of r.food) { const s = sum[f.key] ??= { amt: 0, used: [] }; s.amt += f.amt; if (!s.used.includes(r.d.name)) s.used.push(r.d.name); }
    for (const k in r.cup) cup[k] = (cup[k] || 0) + r.cup[k];
  }
  const items = Object.keys(SHOP).filter(k => sum[k]).map(k => { const [name, aisle, pack, label] = SHOP[k], n = Math.ceil(sum[k].amt / pack - 1e-9); return { key: k, name, aisle, qty: label(pack < 1 ? n * pack : n), used: sum[k].used }; });
  return { aisles: AISLES.map((a, i) => ({ a, items: items.filter(x => x.aisle === i) })).filter(x => x.items.length), cup: Object.keys(CUP).filter(k => cup[k]).map(k => ({ key: 'c-' + k, name: CUP[k], qty: spoon(cup[k]) })) };
}
export const listText = L => L.aisles.map(g => `${g.a}\n` + g.items.map(x => `- ${x.name}: ${x.qty}`).join('\n')).join('\n\n') + (L.cup.length ? '\n\nCheck the cupboard\n' + L.cup.map(x => `- ${x.name}: ${x.qty}`).join('\n') : '');
