/**
 * The dinner game, played whole by two people on one phone (dinner.html, ADR 0062): ten pictures each, one never-food, the
 * hand-over, the match, its recipe and list, kept over a reload; then ordering it in, and playing alone.
 */
const text = (sel) => `(document.querySelector(${JSON.stringify(sel)})?.textContent ?? '').trim()`;
const check = (ok, why) => { if (!ok) throw new Error(why); };

/** In-page: what is wrong with the screen that is up, or ''. `one`: the whole of it must fit the phone, buttons included. */
const problem = (one) => `(() => {
  const wide = document.documentElement.scrollWidth - innerWidth;
  if (wide > 0) return wide + ' px too wide';
  const seen = [...document.querySelectorAll('#app button, #app a.go, #app summary, .fr-bar a')].filter((e) => e.checkVisibility() && !e.disabled);
  const small = seen.find((e) => { const r = e.getBoundingClientRect(); return r.height < 44 || r.width < 44; });
  if (small) return 'too small to tap: ' + small.textContent.trim().slice(0, 30) + ' ' + Math.round(small.getBoundingClientRect().height);
  const cut = seen.find((e) => e.scrollWidth > e.clientWidth + 1);
  if (cut) return 'its words run out of it: ' + cut.textContent.trim().slice(0, 30);
  if (!${one}) return '';
  if (document.documentElement.scrollHeight > innerHeight + 1) return 'taller than the phone by ' + (document.documentElement.scrollHeight - innerHeight) + ' px';
  const low = seen.find((e) => e.getBoundingClientRect().bottom > innerHeight + 1);
  return low ? 'off the screen: ' + low.textContent.trim().slice(0, 30) : '';
})()`;

export const dinnerScenario = {
  name: 'dinner game',
  async run(p, base, device) {
    const phone = device?.metrics.mobile ?? true;
    const look = async (where, one = false) => {
      const bad = await p.evaluate(problem(one && phone));
      check(!bad, `${where}: ${bad}`);
    };
    /** Ten pictures, a vote each: yum to these, maybe to the rest. */
    const play = async (yum) => {
      for (let i = 1; i <= 10; i++) {
        await p.waitFor(`/^${i} of 10$/.test(${text('.bar span')})`, `picture ${i}`);
        const name = await p.evaluate(text('#dn'));
        if (i === 1 || i === 9) await look(`picture ${i}`, true); // from the ninth there is a way to skip ahead
        await new Promise((r) => setTimeout(r, 240)); // a second tap within 220 ms is taken for a slip
        await p.tap(yum.test(name) ? '#v2' : '#v1');
      }
      await p.waitFor(`document.querySelector('.nev')`, 'the never-foods');
      await look('the never-foods');
    };
    await p.go(`${base}dinner.html`);
    await p.waitFor(`document.querySelector('[data-act="begin"]') && document.querySelector('.fr-bar a')`, 'the first screen');
    await p.waitFor(`document.fonts.status === 'loaded'`, 'its lettering');
    await look('the first screen', true);
    const lost = await p.evaluate(`Promise.all([...new Set([...document.querySelectorAll('image')].map((i) => i.getAttribute('href')))].map((src) => new Promise((ok) => { const im = new Image(); im.onload = () => ok(''); im.onerror = () => ok(src); im.src = src; }))).then((all) => all.filter(Boolean).join())`);
    check(!lost, `photos that didn't load: ${lost}`);
    await p.tap('[data-act="begin"]');
    await play(/fajitas|pizza/i);
    await p.tap('#x-onions');
    await p.tap('[data-act="done"]');
    await p.waitFor(`document.querySelector('.pass')`, 'the hand-over');
    await look('the hand-over', true);
    await p.go(`${base}dinner.html`); // the page closed at the worst moment
    await p.waitFor(`document.querySelector('.pass')`, 'the hand-over, still there');
    await p.tap('[data-act="second"]');
    await play(/fajitas|salmon/i);
    await p.tap('[data-act="done"]');
    await p.waitFor(`${text('.why')} === 'You both said yum to' && /fajitas/i.test(${text('.hero h1')})`, 'the dinner both said yum to');
    await look('the match');
    await p.tap('[data-act="cook"]');
    const recipe = await p.waitFor(text('#tonight'), 'the recipe');
    check(/Left out for Peach plate: onions/.test(recipe) && !/yellow onion/i.test(recipe), 'the onions one of them never eats are still in it');
    await p.tap('#heat-fajitas-hot');
    await p.evaluate(`document.querySelectorAll('details').forEach((d) => { d.open = true; })`);
    await look('everything unfolded');
    await p.tap('#g-pepper');
    const list = await p.evaluate(`document.querySelectorAll('.shop input').length`);
    check(list > 5 && /ayenne/.test(await p.evaluate(text('.shop'))), 'the shopping list is short, or missed the heat they turned up');
    await p.tap('[data-act="other"]');
    await p.waitFor(`!/fajitas/i.test(${text('.hero h1')})`, 'another dinner');
    await p.tap('#o-mex');
    await p.waitFor(`document.querySelector('#o-mex').getAttribute('aria-pressed') === 'true'`, 'Mexican');
    for (const way of ['delivery', 'pickup']) {
      await p.tap(`#w-${way}`);
      await p.waitFor(`/^Mexican, /.test(${text('.hero h1')})`, `Mexican, by ${way}`);
      await look(way);
      const map = await p.evaluate(`(({ href, target, rel }) => ({ href, target, rel }))(document.getElementById('near'))`);
      check(map.href === 'https://www.google.com/maps/search/?api=1&query=Mexican+food+near+me' && map.target === '_blank' && /noopener/.test(map.rel), `the map link is ${JSON.stringify(map)}`);
    }
    await p.evaluate(`document.getElementById('places').open = true; document.getElementById('placetext').value = '<b>Our place</b>'`);
    await p.tap('[data-act="place"]');
    await p.waitFor(`${text('.hero h1')} === '<b>Our place</b>' && document.getElementById('near')`, 'their own place, with the map still there');
    await p.tap('[data-act="again"]');
    await p.waitFor(`document.querySelector('[data-act="begin"]')`, 'a new game');
    await p.tap('[data-act="begin"]');
    await play(/salmon/i);
    await p.tap('[data-act="done"]');
    await p.tap('[data-act="solo"]');
    await p.waitFor(`/salmon/i.test(${text('.hero h1')}) && /said yum to/.test(${text('.why')})`, 'a dinner for one');
    await p.evaluate(`document.querySelectorAll('details').forEach((d) => { d.open = true; })`);
    await p.tap('#mine [data-act="test"]');
    await p.waitFor(`document.querySelector('.test')`, 'a test round');
    await p.tap('[data-act="fill"]');
    await p.waitFor(`document.querySelector('.res')`, 'a filled-in round');
    await look('a test round');
    await p.tap('[data-act="real"]');
    await p.waitFor(`/salmon/i.test(${text('.hero h1')})`, 'their own picks, untouched');
    const kept = await p.evaluate(`Object.keys(localStorage).filter((k) => !k.startsWith('domestique:dinner')).join()`);
    check(!kept, `the page kept more than its own notes: ${kept}`);
    check(!p.requests.some((u) => /google\.com\/maps/.test(u)), 'the map was asked before anyone tapped it');
    check(!p.errors.length, `page error: ${p.errors[0]}`);
    return { list };
  },
};
