/**
 * What a phone already holds, opened by this version (ADR 0065): a ride and three lifts as the site before it left them, in
 * a real browser's own stores. Nothing is lost or rewritten, the page from before could still open it all, a full phone
 * still opens, and every name saved along the way is on the list.
 */
const DAY = 86400000;
const check = (ok, say) => { if (!ok) throw new Error(say); };

/** Runs in the page: rides and lifts as the older pages wrote them, straight into the browser, not through this version's code. */
const seed = (now) => `(async () => {
  const at = ${now} - ${2 * DAY};
  const samples = Array.from({ length: 900 }, (_, i) => ({ t: at + i * 1000, watts: 200, hr: 140, rpm: 85, mph: 18 }));
  const { rideFromLog } = await import('./src/ride-keep.js');
  const { startedAt, sum, extra } = rideFromLog({ startedAt: new Date(at).toISOString(), events: [], samples }, { ftp: 200, maxHr: 190 });
  await new Promise((ok, no) => {
    const r = indexedDB.open('domestique-history', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('rides', { keyPath: 'id' });
    r.onerror = () => no(r.error);
    r.onsuccess = () => { const tx = r.result.transaction('rides', 'readwrite'); tx.objectStore('rides').put({ id: startedAt, sum, samples, ...extra }); tx.oncomplete = () => { r.result.close(); ok(); }; };
  });
  const lift = (n, more) => ({ dayId: 'f3a', name: 'Day A', at: ${now} - n * ${DAY}, coached: true, minutes: 40, setsDone: 20, ...more });
  localStorage.setItem('domestique:strength:v2', JSON.stringify({ kit: { ezBar: 25 }, days: 3, startAt: ${now} - ${20 * DAY}, buddy: false, gearSeen: true, lifts: { 'db-bench': { weight: 45, reps: 10 } },
    sessions: [lift(1, { reps: 200, lifts: [{ ex: 'db-bench', name: 'Bench', done: 3, sets: '3 × 10', nextText: 'Up 5 lb' }] }), lift(3, { lifts: [{ name: 'Bench', sets: '3 × 10', nextText: 'Up' }] }), lift(5, {})] }));
  localStorage.setItem('domestique:bests', '{"60":200}');
  localStorage.setItem('ride-coach:device:hr', 'none');
  return startedAt; })()`;

/** As the page from before the rows opens the rides: by name, at version 1. */
const OLD_RIDES = `new Promise((ok, no) => { const r = indexedDB.open('domestique-history', 1); r.onerror = () => no(r.error);
  r.onsuccess = () => { const q = r.result.transaction('rides').objectStore('rides').getAll(); q.onsuccess = () => { r.result.close(); ok(q.result.map((x) => ({ id: x.id, n: x.samples.length, discarded: x.discarded ?? null, changed: x.changed ?? null }))); }; }; })`;
const LIFTS = `import('./src/saved.js').then(({ records }) => records('lift').all())`;

export const savedScenario = {
  name: 'what the phone already holds',
  async run(p, base) {
    await p.go(`${base}index.html`);
    const id = await p.evaluate(seed(Date.now()));
    const value = () => p.evaluate(`localStorage.getItem('domestique:strength:v2')`);
    const was = await value();

    await p.go(`${base}strength.html`);
    await p.waitFor(`document.documentElement.dataset.ready === 'strength'`, 'the lifting page');
    await p.waitFor(`${LIFTS}.then((l) => l.length === 3)`, 'a row for each of the three lifts');
    // the plan it was on moves to four days, once (ADR 0074); nothing he did or set moves with it
    const now = await value();
    const kept = (v) => { const { lifts, sessions, startAt, phase = 'build', buddy } = JSON.parse(v); return JSON.stringify({ lifts, sessions, startAt, phase, buddy, ezBar: JSON.parse(v).kit.ezBar }); };
    check(kept(now) === kept(was), 'the old copy of the lifts was changed');
    check(JSON.parse(now).days === 4 && JSON.parse(now).was === 3, 'the way back to three days is not kept');
    const rows = await p.evaluate(`${LIFTS}.then((l) => l.sort((a, b) => b.id - a.id).map(({ id, form, changed, ...x }) => x))`);
    check(JSON.stringify(rows) === JSON.stringify(JSON.parse(was).sessions), 'a lift is not word for word what it was');

    await p.go(`${base}ride.html#past`);
    await p.waitFor(`document.querySelectorAll('#history li').length === 1`, 'the ride from before');
    await p.evaluate(`document.querySelector('#history .history-do').click()`);
    await p.waitFor(`${OLD_RIDES}.then(([r]) => r.discarded > 0)`, 'the ride to be discarded');
    const [ride] = await p.evaluate(OLD_RIDES);
    check(ride.id === id && ride.n === 900, 'the ride lost readings');
    check(ride.changed > id, 'the ride does not say when it changed');

    // no room left: fill what there is, then open both again
    await p.evaluate(`(() => { let s = 'x'.repeat(1 << 20); let n = 0; while (s.length) { try { localStorage.setItem('filler' + n++, s); } catch { s = s.slice(0, s.length >> 1); } } })()`);
    for (const [page, ready] of [['strength.html?full', `document.documentElement.dataset.ready === 'strength'`], ['ride.html?full#past', `document.querySelector('#history li, #history-gone li')`]]) {
      await p.go(base + page);
      await p.waitFor(ready, `${page} on a full phone`);
    }
    check((await value()) === now, 'a full phone changed the old copy of the lifts');
    const stray = await p.evaluate(`import('./src/saved-keys.js').then(({ kindOf }) => Object.keys(localStorage).filter((k) => !k.startsWith('filler') && !kindOf(k)))`);
    check(!stray.length, `saved under a name that is not on the list: ${stray}`);
    return { lifts: rows.length, readings: ride.n };
  },
};
