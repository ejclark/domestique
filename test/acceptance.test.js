/**
 * Acceptance tests: each one is a rider's question with its answer key,
 * written before the build (outside-in, as Eric's mentor's lousy-agents
 * and lousy-list recommend). The unit tests beside them pin the parts;
 * these pin what the rider sees.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rideSummary, summaryHtml } from '../src/summary.js';

const ride = (secs, s) => Array.from({ length: secs }, (_, i) => ({ t: i * 1000, ...s }));

test('Q: I rode 90 minutes at 174 bpm with no power meter (threshold 173). What load did that carry?', () => {
  // TrainingPeaks (Friel): 174 is 100.6% of 173, zone 5a, 100 TSS an hour, so 90 min is about 150
  const s = rideSummary({ samples: ride(5400, { hr: 174, watts: null }), np: null, movingMs: 5400000, ftp: 200, maxHr: 190, lthr: 173 });
  assert.equal(s.tss, null); // no power, no power load
  assert.deepEqual(s.hrLoad, { value: 150, from: 'hr' });
  const html = summaryHtml(s);
  assert.match(html, /load 150 from heart rate/);
  // and the answer key's catch: over an hour at threshold can't be, so the threshold may be set low (Friel)
  assert.match(html, /threshold heart rate may be set low/);
});

test('Q: Same ride, but I never set a threshold heart rate. Does it make a load up?', () => {
  const s = rideSummary({ samples: ride(5400, { hr: 174, watts: null }), np: null, movingMs: 5400000, ftp: 200, maxHr: 190 });
  assert.equal(s.hrLoad, null);
  assert.match(summaryHtml(s), /Set your threshold heart rate to get a load from heart rate/);
});

test('Q: An easy hour at 130 bpm (threshold 173), no power. Is the load low?', () => {
  // 130 / 173 = 75%, zone 1, 30 an hour
  const s = rideSummary({ samples: ride(3600, { hr: 130, watts: null }), np: null, movingMs: 3600000, ftp: 200, maxHr: 190, lthr: 173 });
  assert.equal(s.hrLoad.value, 30);
  assert.doesNotMatch(summaryHtml(s), /set low/);
});

test('Q: With power I still get the power load, not the heart rate one', () => {
  const s = rideSummary({ samples: ride(3600, { hr: 174, watts: 200 }), np: 200, movingMs: 3600000, ftp: 200, maxHr: 190, lthr: 173 });
  assert.equal(s.tss, 100);
  assert.doesNotMatch(summaryHtml(s), /from heart rate/);
});

test('Q: After two rides, can I find both, newest first, and reopen the first one\'s story?', async () => {
  const { History, memoryBackend, listLine } = await import('../src/history.js');
  const h = new History(memoryBackend());
  const tues = rideSummary({ samples: ride(3600, { hr: 150, watts: 160 }), np: 160, movingMs: 3600000, ftp: 200, maxHr: 190 });
  const thurs = rideSummary({ samples: ride(1800, { hr: 172, watts: 210 }), np: 210, movingMs: 1800000, ftp: 200, maxHr: 190 });
  await h.save({ startedAt: Date.UTC(2026, 11, 22, 23, 0), sum: tues, samples: [] });
  await h.save({ startedAt: Date.UTC(2026, 11, 24, 23, 0), sum: thurs, samples: [] });
  const list = await h.list();
  assert.equal(list.length, 2);
  assert.ok(list[0].id > list[1].id); // newest first
  assert.match(listLine(list[1], 'America/Chicago'), /^Tue, Dec 22 · Moderate ride \(feels 3–4 of 10\) · Load 64 · 60:00 · 60 minutes, mostly Z3 · brisk group-ride pace · 60 min in Z3, tempo$/); // F-20, F-39: an hour at 80% of FTP is Coggan's tempo, a plain effort word on its basis first
  const first = await h.get(list[1].id);
  assert.match(summaryHtml(first.sum), /load 64/);
  assert.equal((await h.get(12345)), null);
});

test('Q: A simulated ride never lands in my history', async () => {
  const { shouldKeep } = await import('../src/history.js');
  assert.equal(shouldKeep({ demo: true, movingMs: 3600000 }), false);
  assert.equal(shouldKeep({ demo: false, movingMs: 30000 }), true); // short: kept, as a test (ADR 0045, ride-kind.js)
  assert.equal(shouldKeep({ demo: false, movingMs: 600000 }), true);
});

test('Q: Can I put tonight\u2019s ride into Garmin Connect and Strava, with my two laps?', async () => {
  const { rideToFit } = await import('../src/fit-write.js');
  const { parseFit } = await import('../src/fit.js');
  const t0 = Date.UTC(2026, 11, 19, 1, 0, 0);
  // 20 minutes: 10 at 150 W, 10 at 230 W, one Lap tap between them
  const samples = Array.from({ length: 1200 }, (_, i) => ({ t: t0 + i * 1000, watts: i < 600 ? 150 : 230, hr: i < 600 ? 130 : 165, rpm: 88, mph: 18 }));
  const events = [{ t: t0, type: 'ride-start' }, { t: t0 + 600000, type: 'lap', ms: 600000 }];
  const fit = parseFit(rideToFit({ samples, events, movingMs: 1200000 }).buffer);
  assert.equal(fit.sport, 'indoor cycling'); // Strava files it as an indoor ride
  assert.equal(fit.start, t0);
  assert.equal(fit.records.length, 1200); // every second's numbers
  assert.deepEqual(fit.records[700], { t: fit.records[0].t + 700, hr: 165, watts: 230, rpm: 88 });
  assert.equal(fit.laps.length, 2);
  assert.deepEqual(fit.laps.map((l) => [l.watts, l.hr, l.minutes]), [[150, 130, 10], [230, 165, 10]]);
  assert.equal(fit.crcOk, true); // Garmin Connect refuses a file whose check digits are wrong
});

test('Q: A ride with no Lap taps still exports as one lap, and a dropout second stays empty', async () => {
  const { rideToFit } = await import('../src/fit-write.js');
  const { parseFit } = await import('../src/fit.js');
  const samples = Array.from({ length: 120 }, (_, i) => ({ t: 1e12 + i * 1000, watts: i === 50 ? null : 200, hr: null }));
  const fit = parseFit(rideToFit({ samples, events: [] }).buffer);
  assert.equal(fit.laps.length, 1);
  assert.equal(fit.laps[0].watts, 200);
  assert.equal(fit.laps[0].hr, null);
  assert.deepEqual(fit.records[50], { t: fit.records[0].t + 50, hr: null, watts: null, rpm: null });
});

test('Q: Before I ride, can I zero my power pedals, and will it tell me plainly if that worked?', async () => {
  const { zeroRequest, readZeroReply, zeroLine } = await import('../src/zero.js');
  assert.deepEqual([...zeroRequest()], [0x0c]); // Start Offset Compensation
  const reply = (bytes) => readZeroReply(new DataView(new Uint8Array(bytes).buffer));
  const ok = reply([0x20, 0x0c, 0x01, 0x34, 0x12]);
  assert.deepEqual(ok, { result: 'ok', offset: 0x1234 });
  assert.equal(zeroLine(ok), 'Pedals zeroed. Clip in and ride.');
  assert.equal(zeroLine(reply([0x20, 0x0c, 0x02])), "These pedals don't zero from here. Use their own app.");
  assert.equal(zeroLine(reply([0x20, 0x0c, 0x04])), "Zeroing didn't finish. Unclip, let the cranks hang still, and try again.");
  assert.equal(zeroLine('timeout'), "The pedals didn't answer. Turn the cranks to wake them, then try again.");
  assert.equal(reply([0x20, 0x05, 0x01]), null); // an answer to some other request is not ours
});

test('Q: I weigh 165 lb and my FTP is 230. What is that per kilo, and what did tonight\u2019s ride average per kilo?', async () => {
  const { loadWeight, saveWeight, ftpWkgText } = await import('../src/weight.js');
  const store = new Map();
  const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
  assert.equal(loadWeight(storage), null); // nothing until I enter it
  assert.equal(ftpWkgText(230, null), 'Add your weight to see watts per kilo.');
  saveWeight(storage, 165, 'lb');
  const w = loadWeight(storage);
  assert.deepEqual(w, { value: 165, unit: 'lb', kg: 74.84 });
  assert.equal(ftpWkgText(230, w.kg), 'FTP 230 W is 3.1 W/kg.');
  const s = rideSummary({ samples: ride(1800, { watts: 150, hr: 140 }), np: 150, movingMs: 1800000, ftp: 230, maxHr: 190, kg: w.kg });
  assert.equal(s.avgWkg, 2);
  assert.match(summaryHtml(s), /<b>2\.0<\/b> W\/kg<span class="sm-k">avg power per kilo<\/span>/);
  const none = rideSummary({ samples: ride(1800, { watts: 150 }), np: 150, movingMs: 1800000, ftp: 230, maxHr: 190 });
  assert.equal(none.avgWkg, null);
  assert.doesNotMatch(summaryHtml(none), /W\/kg/);
});

test('Q: I hop off for two minutes mid-ride. If I tap Pause, do the workout, my moving time and averages wait, and does Resume pick up where I was?', async () => {
  const { Coach } = await import('../src/coach.js');
  const { RideStats } = await import('../src/metrics.js');
  const coach = new Coach({ mode: 'power', low: 200, high: 250 });
  const stats = new RideStats();
  const said = [];
  const tick = (t, live) => {
    const r = coach.update(t, live);
    stats.add({ t, ...live, held: coach.paused });
    if (r.cue) said.push(r.cue);
    return r;
  };
  for (let t = 0; t <= 59000; t += 1000) tick(t, { watts: 220, hr: 150 });
  said.push(coach.pause(60000));
  // off the bike: the strap still reads, and a foot knocks the pedal around now and then
  for (let t = 60000; t <= 179000; t += 1000) assert.equal(tick(t, { watts: t % 20000 ? 0 : 60, hr: 110 }).phase, 'stopped');
  said.push(coach.resume(180000));
  for (let t = 180000; t <= 239000; t += 1000) tick(t, { watts: 220, hr: 150 });
  const snap = stats.snapshot();
  assert.equal(snap.movingMs, 120000); // two minutes ridden, the two off don't count
  assert.equal(snap.elapsedMs, 240000);
  assert.equal(Math.round(snap.avgHr), 150); // the off-bike heart rate stays out of the average
  assert.equal(coach.totals.stoppedMs, 120000);
  assert.deepEqual(said, ['Paused. Tap Resume when you\u2019re back.', 'Resuming. Ease back in over the next half minute.']);
});

test('Q: After a paused ride, do the summary\u2019s zones, bests and averages leave out the paused minutes?', () => {
  const ridden = ride(600, { watts: 200, hr: 150 });
  const paused = Array.from({ length: 300 }, (_, i) => ({ t: 600000 + i * 1000, watts: 400, hr: 100, held: true }));
  const s = rideSummary({ samples: [...ridden, ...paused], np: 200, movingMs: 600000, ftp: 200, maxHr: 190 });
  assert.equal(s.avgW, 200);
  assert.equal(s.maxW, 200);
  assert.equal(s.power[5] ?? 0, 0); // no Z6 time from knocking the pedals while paused
  assert.equal(s.bests.find((b) => b.sec === 60).w, 200);
});

test('Q: I rode 30 minutes with only my heart rate strap. Does it count my moving time and keep the ride?', async () => {
  const { RideStats } = await import('../src/metrics.js');
  const { shouldKeep } = await import('../src/history.js');
  const stats = new RideStats();
  for (let i = 0; i < 1800; i++) stats.add({ t: i * 1000, hr: 150, watts: null });
  const snap = stats.snapshot();
  assert.equal(snap.movingMs, 1800000);
  assert.equal(snap.avgWatts, null); // no power means no power average, not zero
  assert.equal(shouldKeep({ demo: false, movingMs: snap.movingMs }), true);
  // with a power meter, a stop still shows as a stop: 0 W is not moving, whatever the heart rate
  const p = new RideStats();
  for (let i = 0; i < 60; i++) p.add({ t: i * 1000, hr: 150, watts: 0 });
  assert.equal(p.snapshot().movingMs, 0);
});

test('Q: After my usual 90 minutes at 173 to 175 bpm, can I trust the numbers, and does it say why not?', async () => {
  const { summaryParts } = await import('../src/summary.js');
  // TrainingPeaks: threshold is about the most you can hold for an hour, so 90 min at or over it says it is set low
  const s = rideSummary({ samples: ride(5400, { hr: 174, watts: 190 }), np: 190, movingMs: 5400000, ftp: 200, maxHr: 190, lthr: 173 });
  assert.equal(s.trust[0].kind, 'lthr');
  const html = summaryHtml(s);
  assert.match(html, /Can I trust the numbers\?/); // r3-3b: asked as the summary's own question heading
  assert.match(html, /at or above your threshold heart rate \(173\) for 90:00/);
  assert.equal(html.match(/threshold heart rate may be set low/g).length, 1); // said once, not twice
  assert.match(summaryParts(s).top, /Check the numbers:<\/b> You rode at or above your threshold heart rate/); // and at the top
});

test('Q: My strap cut out for two minutes and the pedals threw a spike. Does the summary tell me, worst first, and only three lines?', () => {
  const samples = ride(1200, { hr: 150, watts: 200 });
  for (let i = 300; i < 420; i++) samples[i] = { ...samples[i], hr: null }; // 2 min, 10% of the ride, at minutes 5 to 7
  samples[900] = { ...samples[900], watts: 3000 };
  const s = rideSummary({ samples, np: 200, movingMs: 1200000, ftp: 200, maxHr: 190, speedEst: true, miles: 6 });
  assert.deepEqual(s.trust.map((l) => l.kind), ['gap-hr', 'spike', 'estimated']);
  const html = summaryHtml(s);
  assert.match(html, /Heart rate dropped out for 2:00 \(10% of the ride\), mostly around 5 min in\./);
  assert.match(html, /1 power spike over 2500 W was left out\./);
  assert.match(html, /Speed and distance are estimated from power, not measured\./);
});

test('Q: A clean ride: does it say so in one line instead of crying wolf?', () => {
  const s = rideSummary({ samples: ride(1200, { hr: 150, watts: 200 }), np: 200, movingMs: 1200000, ftp: 200, maxHr: 190, lthr: 173 });
  assert.deepEqual(s.trust, [{ kind: 'clean', text: 'Sensors steady: no dropouts or spikes.' }]);
});

test('Q: My threshold heart rate is set, but the ride was too short for a load. Does it still tell me to set it?', () => {
  const s = rideSummary({ samples: ride(30, { hr: 150, watts: null }), np: null, movingMs: 30000, ftp: 200, maxHr: 190, lthr: 173 });
  assert.equal(s.hrLoad, null);
  assert.doesNotMatch(summaryHtml(s), /Set your threshold heart rate/);
});

test('Q: What did tonight\u2019s ride train, in one line, from the zones I rode?', async () => {
  const { trainedLine } = await import('../src/trained.js');
  // 3 x 8 min at FTP (Z4) with Z2 between: threshold
  const thr = [...ride(600, { watts: 140 }), ...ride(480, { watts: 200 }), ...ride(240, { watts: 120 }), ...ride(480, { watts: 200 }), ...ride(240, { watts: 120 }), ...ride(480, { watts: 200 }), ...ride(300, { watts: 120 })];
  const s = rideSummary({ samples: thr, np: 180, movingMs: thr.length * 1000, ftp: 200, maxHr: 190 });
  assert.equal(s.trained.level, 4);
  assert.match(summaryHtml(s), /Trained, by power zones: threshold, 24 min in Z4\./); // at the top, short
  assert.match(summaryHtml(s), /Why threshold: Coggan's level 4, the 10 to 30 minute blocks\./); // the source, one tap down
  // a few seconds over the top don't steal the headline from 40 minutes at threshold
  assert.equal(trainedLine([0, 0, 0, 2400, 0, 35, 0]).level, 4);
  // 5 x 3 min in Z5: VO2 max
  assert.equal(trainedLine([600, 900, 0, 0, 900, 0, 0]).text, 'Trained: VO2 max, with 15 min in Z5 (Coggan: the 3 to 8 minute efforts that work it).');
  // an easy hour: endurance
  assert.equal(trainedLine([300, 3300, 0, 0, 0, 0, 0]).text, 'Trained: endurance, with 55 min in Z2 (Coggan: all-day pace, long steady riding).');
  // a 5-minute spin trains nothing worth a line
  assert.equal(trainedLine([200, 100, 0, 0, 0, 0, 0]), null);
});

test('Q: On a free ride with six hard efforts, does the summary find them, say if I faded, and how fast my heart rate came down?', async () => {
  const { findEfforts } = await import('../src/efforts.js');
  const secs = [];
  const add = (n, watts, hr) => { for (let i = 0; i < n; i++) secs.push({ t: secs.length * 1000, watts, hr }); };
  add(600, 140, 120);
  for (let k = 0; k < 6; k++) {
    add(240, k < 4 ? 240 : 240 - (k - 3) * 10, 170); // the last two fade to 230 and 220
    add(60, 120, 145); // heart rate 25 down in the minute after
    add(120, 120, 130);
  }
  add(300, 120, 125);
  const efforts = findEfforts(secs, 200);
  assert.equal(efforts.length, 6);
  assert.deepEqual(efforts.map((e) => [e.sec, e.watts, e.zone]).slice(0, 2), [[240, 240, 5], [240, 240, 5]]);
  assert.equal(efforts[5].watts, 220);
  assert.equal(efforts[0].hrDrop, 25);
  const s = rideSummary({ samples: secs, np: 200, movingMs: secs.length * 1000, ftp: 200, maxHr: 190, free: true });
  const html = summaryHtml(s);
  assert.match(html, /6 hard efforts, 4 min each, mostly Z5\. The last was 8% under the first\. Heart rate came down 25 bpm in the minute after each, on average\./);
  // a structured workout already tells its interval story, so it gets no effort block
  assert.doesNotMatch(summaryHtml(rideSummary({ samples: secs, np: 200, movingMs: secs.length * 1000, ftp: 200, maxHr: 190 })), /hard efforts/);
});

test('Q: A short dip or one-second spike does not split or invent an effort, and a stop ends one', async () => {
  const { findEfforts } = await import('../src/efforts.js');
  const secs = [];
  const add = (n, watts) => { for (let i = 0; i < n; i++) secs.push({ t: secs.length * 1000, watts, hr: 150 }); };
  add(120, 120);
  add(100, 250); add(8, 150); add(100, 250); // one effort with a short dip
  add(120, 120);
  add(1, 900); // a spike
  add(120, 120);
  add(60, 250); add(10, 0); add(60, 250); // a stop splits
  add(60, 120);
  assert.deepEqual(findEfforts(secs, 200).map((e) => e.sec), [208, 60, 60]);
});

test('Q: My free ride had six hard efforts. Does the summary still treat it as a steady ride for drift?', async () => {
  const { freeRide } = await import('../src/sample-rides.js');
  const { RideStats } = await import('../src/metrics.js');
  const samples = freeRide(0);
  const st = new RideStats();
  for (const x of samples) st.add(x);
  const snap = st.snapshot();
  const s = rideSummary({ samples, np: snap.np, movingMs: snap.movingMs, ftp: 200, maxHr: 190, driftPct: snap.driftPct, free: true });
  assert.equal(s.steady, null);
  assert.doesNotMatch(summaryHtml(s), /against your power from the first half to the second/);
});

test('Q: On a strap-only ride, do power numbers read as missing rather than zero?', async () => {
  const { RideStats } = await import('../src/metrics.js');
  const st = new RideStats();
  for (let i = 0; i < 120; i++) st.add({ t: i * 1000, hr: 150, watts: null });
  const snap = st.snapshot();
  assert.equal(snap.np, null);
  assert.equal(snap.kj, null);
});

test('Q: Do I hear the same plain opening and closing every ride, without a list of numbers?', async () => {
  const { OPENING, CLOSING, freeStartLine, workoutStartLead, closingLine } = await import('../src/bookends.js');
  assert.equal(OPENING, 'Rolling. I’ll call the changes.');
  assert.equal(CLOSING, 'Your summary is ready.');
  // free ride and workout both open with the same words, then the one thing to do
  assert.equal(freeStartLine('power', '150 to 180'), 'Rolling. I’ll call the changes. Power band 150 to 180.');
  assert.equal(freeStartLine('hr', '140 to 150'), 'Rolling. I’ll call the changes. Heart rate band 140 to 150.');
  assert.ok(workoutStartLead('Over-unders. ').startsWith(OPENING + ' Over-unders.'));
  // every ride closes the same way; the one headline sits between, the numbers stay on screen
  assert.equal(closingLine('Hard ride'), 'Ride done. Hard ride. Your summary is ready.');
  assert.equal(closingLine(null), 'Ride done. Your summary is ready.');
  assert.doesNotMatch(closingLine('Endurance ride'), /\d/);
  // and the ride code uses them, not its old lines
  const { readFileSync } = await import('node:fs');
  const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
  assert.doesNotMatch(app, /Coach is ready|summaryCue\(/);
  assert.match(readFileSync(new URL('../src/workout.js', import.meta.url), 'utf8'), /workoutStartLead\(/);
});

test('Q: What does Domestique promise, and can I check where its advice comes from?', async () => {
  const { whyHtml, PROMISES } = await import('../src/why.js');
  const { SOURCES } = await import('../src/sources.js');
  assert.deepEqual(PROMISES.map((p) => p.name), ['Sets your pace', 'Speaks only when it counts', 'Every cue has a source']);
  const html = whyHtml(SOURCES);
  assert.match(html, /domestique rides for the team leader/i);
  for (const p of PROMISES) assert.ok(html.includes(p.name));
  // every source is listed once, as a link to the page it came from
  const links = [...html.matchAll(/<a href="(https:[^"]+)"/g)].map((m) => m[1]);
  assert.equal(links.length, Object.keys(SOURCES).length);
  for (const s of Object.values(SOURCES)) assert.ok(links.includes(s.url.replace(/&/g, '&amp;')));
  // its own row on the start screen (round 11: no tester found it inside More), and the tagline opens it
  const { readFileSync } = await import('node:fs');
  const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(page, /<details id="why" class="settings why"><summary>Why Domestique<\/summary>/);
  const more = page.slice(page.indexOf('<summary>More</summary>'), page.indexOf('<summary>Settings</summary>'));
  assert.doesNotMatch(more, /id="why"/);
  assert.match(page, /<a [^>]*href="#why"[^>]*>Rides beside you\. Speaks when it counts\.<\/a>/);
});

test('Q: Do my power load and heart-rate load agree, and if not, which do I go by?', () => {
  const np = (w) => w; // steady rides: normalized power equals the steady watts
  const hour = 3600000;
  const sum = (samples, w) => rideSummary({ samples, np: np(w), movingMs: samples.length * 1000, ftp: 200, maxHr: 190, lthr: 173 });
  // steady 180 W (load 81) at 165 bpm (zone 4 in Friel's table, 80 an hour): they agree
  let s = sum(ride(3600, { watts: 180, hr: 165 }), 180);
  assert.equal(s.tss, 81);
  assert.deepEqual(s.loadCheck, { hr: 80, kind: 'agree' });
  assert.match(summaryHtml(s), /load 81[\s\S]*class="sm-trust"[\s\S]*Heart rate load agrees with power: 80\./);
  // steady 150 W (load 56) at 140 bpm (zone 1, 30 an hour): one anchor is off
  s = sum(ride(3600, { watts: 150, hr: 140 }), 150);
  assert.equal(s.loadCheck.kind, 'hr-low');
  assert.match(summaryHtml(s), /Heart rate load says 30, lower than power on a steady ride\. Your FTP may be set low, or your threshold heart rate high\./);
  // steady 150 W at 175 bpm (100 an hour): heart rate reads high
  s = sum(ride(3600, { watts: 150, hr: 175 }), 150);
  assert.equal(s.loadCheck.kind, 'hr-high');
  assert.match(summaryHtml(s), /Heart rate load says 100, higher than power\. Heat and dehydration raise heart rate, or your threshold heart rate may be set low, or your FTP high\./);
  // intervals above threshold: heart rate lags them, so it reads low and power is the one to go by
  const ints = [];
  for (let i = 0; i < 30; i++) ints.push(...ride(60, { watts: 300, hr: 150 }), ...ride(60, { watts: 100, hr: 145 }));
  const t = ints.map((x, i) => ({ ...x, t: i * 1000 }));
  s = rideSummary({ samples: t, np: 240, movingMs: hour, ftp: 200, maxHr: 190, lthr: 173 });
  assert.equal(s.loadCheck.kind, 'lags');
  assert.match(summaryHtml(s), /Heart rate load says \d+: heart rate lags short, hard efforts, so go by the power load\./);
  // no check without a threshold heart rate, or on a short ride
  assert.equal(rideSummary({ samples: ride(3600, { watts: 180, hr: 165 }), np: 180, movingMs: hour, ftp: 200, maxHr: 190 }).loadCheck, null);
  assert.equal(sum(ride(600, { watts: 180, hr: 140 }), 180).loadCheck, null);
});

test('Q: Can I share a picture of my ride made only from the ride itself?', async () => {
  const { shareModel, BARS } = await import('../src/share-card.js');
  const { freeRide, strapOnlyRide } = await import('../src/sample-rides.js');
  const { RideStats } = await import('../src/metrics.js');
  const { zoneIndex, POWER_ZONES, HR_ZONES } = await import('../src/zones.js');
  const date = new Date('2026-12-19T15:00:00');
  const build = (samples) => {
    const st = new RideStats();
    for (const x of samples) st.add(x);
    const snap = st.snapshot();
    const sum = rideSummary({ samples, np: snap.np, movingMs: snap.movingMs, ftp: 200, maxHr: 190, lthr: 173, free: true });
    return { sum, m: shareModel({ sum, samples, ftp: 200, maxHr: 190, date }) };
  };
  // a power ride: the art is the power trace, one bar per slice of the ride, colored by that slice's zone
  let { sum, m } = build(freeRide(0, 200));
  assert.equal(m.by, 'power');
  assert.equal(m.bars.length, BARS);
  const slice = freeRide(0, 200).slice(0, 5400 / BARS).map((s) => s.watts);
  const avg = slice.reduce((a, b) => a + b, 0) / slice.length;
  assert.equal(m.bars[0].zone, zoneIndex(avg, 200, POWER_ZONES));
  assert.ok(m.bars.every((b) => b.h >= 0 && b.h <= 1));
  assert.equal(Math.max(...m.bars.map((b) => b.h)), 1);
  // every word on it is the ride's own: its verdict, date, time, load, power and what it trained
  assert.equal(m.title, sum.title); // the ride's own title leads, the effort word under it
  assert.equal(m.verdict, sum.effort);
  assert.equal(m.date, 'Sat, Dec 19');
  assert.deepEqual(m.stats, [['moving', '90:00'], ['load', String(sum.tss)], ['avg power', `${sum.avgW} W`]]);
  assert.equal(m.trained, 'Trained: VO2 max, with 21 min in Z5');
  // a strap-only ride draws its heart rate instead, and its load is the heart-rate one
  ({ sum, m } = build(strapOnlyRide(0)));
  assert.equal(m.by, 'heart rate');
  assert.equal(m.bars[BARS - 1].zone, zoneIndex(strapOnlyRide(0).slice(-3600 / BARS).reduce((a, s) => a + s.hr, 0) / (3600 / BARS), 190, HR_ZONES));
  assert.deepEqual(m.stats.map(([k]) => k), ['moving', 'load', 'avg heart rate']);
  assert.equal(m.stats[1][1], String(sum.hrLoad.value));
  // it's on the summary, next to the Garmin button
  const { readFileSync } = await import('node:fs');
  const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(page, /id="sum-share"/);
});

test('Q: Does each ride get a short title that says what it was, built from the ride?', async () => {
  const { freeRide, strapOnlyRide } = await import('../src/sample-rides.js');
  const { RideStats } = await import('../src/metrics.js');
  const { listLine } = await import('../src/history.js');
  const build = (samples, extra = {}) => {
    const st = new RideStats();
    for (const x of samples) st.add(x);
    const snap = st.snapshot();
    return rideSummary({ samples, np: snap.np, movingMs: snap.movingMs, ftp: 200, ftpAt: 0, maxHr: 190, maxHrAt: 0, lthr: 173, driftPct: snap.driftPct, free: true, ...extra });
  };
  // a free ride with a set of hard efforts is named for them
  const free = build(freeRide(0, 200));
  assert.equal(free.title, '6 hard efforts, mostly Z5');
  const { rideHeading } = await import('../src/summary.js');
  assert.equal(rideHeading(free, 'Last ride'), '6 hard efforts, mostly Z5'); // the summary's heading, not one more line
  assert.equal(rideHeading({ title: null }, 'Last ride'), 'Last ride');
  // a workout keeps its own name
  assert.equal(build(freeRide(0, 200), { free: false, planName: '3 × 8 min threshold' }).title, '3 × 8 min threshold');
  // a steady ride says how long it held steady and in which heart-rate zone
  const steady = build(ride(3600, { watts: 140, hr: 140, rpm: 90 }).map((s, i) => ({ ...s, hr: 140 + (i > 1800 ? 2 : 0) })));
  assert.equal(steady.title, '60 steady minutes, heart rate Z3');
  // a strap-only ride is named for where its heart rate spent the most time
  assert.equal(build(strapOnlyRide(0)).title, '60 minutes, mostly heart rate Z4');
  // a test press gets no title
  assert.equal(build(ride(120, { watts: 150, hr: 120 })).title, null);
  // and past rides list the title
  assert.match(listLine({ id: Date.parse('2026-12-19T15:00:00'), sum: free }, 'America/Chicago'), /^Sat, Dec 19 · Very hard ride \(feels 6–7 of 10\) · Load \d+ · 90:00 · 6 hard efforts, mostly Z5 · short intervals for top-end fitness · 21 min in Z5, VO2 max$/); // F-20: named for what it trained, with its basis);
});

test('Q: If I open the app while a new version is still publishing and a file fails to load, does it fix itself?', async () => {
  const { readFileSync } = await import('node:fs');
  const vm = await import('node:vm');
  const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const guard = page.match(/<script id="boot-guard">([\s\S]*?)<\/script>/);
  assert.ok(guard, 'index.html has an inline boot guard that needs no file of its own');
  // it runs before any module script, so a module that fails can't stop it
  assert.ok(page.indexOf('id="boot-guard"') < page.indexOf('type="module"'));
  const run = (retries, { boot = false, scriptError = false } = {}) => {
    const store = new Map(retries ? [['domestique:boot-retry', String(retries)]] : []);
    const listeners = {};
    const timers = [];
    const env = {
      reloads: 0,
      sessionStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) },
      setTimeout: (fn, ms) => timers.push({ fn, ms }) && timers.length,
      clearTimeout: (id) => { if (timers[id - 1]) timers[id - 1].fn = () => {}; },
      document: { documentElement: { dataset: {} } },
      addEventListener: (type, fn) => { (listeners[type] ??= []).push(fn); },
    };
    env.location = { reload: () => { env.reloads += 1; } };
    env.window = env;
    vm.runInNewContext(guard[1], env);
    if (scriptError) for (const fn of listeners.error ?? []) fn({ target: { tagName: 'SCRIPT' } });
    if (boot) for (const fn of listeners['domestique:booted'] ?? []) fn();
    for (const t of timers) t.fn();
    return { reloads: env.reloads, failed: env.document.documentElement.dataset.bootFailed, store, wait: timers[0]?.ms };
  };
  // the app started: nothing happens, and the retry count is cleared for next time
  let r = run(1, { boot: true });
  assert.equal(r.reloads, 0);
  assert.equal(r.store.has('domestique:boot-retry'), false);
  // the app never started: one reload, after a wait long enough for a slow phone
  r = run(0);
  assert.equal(r.reloads, 1);
  assert.ok(r.wait >= 6000);
  // a script failed to load: reload once, right away rather than after the wait
  r = run(0, { scriptError: true });
  assert.equal(r.reloads, 1);
  // still broken after the reload: stop retrying and show a message instead of looping
  r = run(1);
  assert.equal(r.reloads, 0);
  assert.equal(r.failed, 'true');
  assert.match(page, /id="boot-failed"[^>]*>[^<]*reload/i);
  // and the app says when it has started
  assert.match(readFileSync(new URL('../src/app.js', import.meta.url), 'utf8'), /dispatchEvent\(new Event\('domestique:booted'\)\)/);
});

test('Q: Was today hard for me, compared with my own riding lately?', async () => {
  const { dailyAverage } = await import('../src/relative-load.js');
  const day = 86400000;
  const now = Date.parse('2026-12-19T18:00:00Z');
  // three rides a week at load 70 for six weeks: about 30 a day
  const past = [];
  for (let d = 1; d <= 42; d++) if (d % 7 === 0 || d % 7 === 2 || d % 7 === 4) past.push({ at: now - d * day, load: 70 });
  const avg = dailyAverage(past, now);
  assert.deepEqual(avg, { perDay: 30, days: 42 });
  // a 90-minute ride at load 75 for that rider is 2.5 times their daily average: harder than Friel's hard range
  const s = rideSummary({ samples: ride(5400, { watts: 140, hr: 150 }), np: 140, movingMs: 5400000, ftp: 200, maxHr: 190, recent: avg });
  assert.equal(s.tss, 74);
  assert.equal(s.relative.kind, 'beyond');
  assert.match(summaryHtml(s), /load 74 · as much as 2\.5 days of your recent riding/); // the ratio at the top, as days of your usual load
  assert.match(summaryHtml(s), /Against your own recent riding, more than a hard ride: Friel puts a hard one at 1\.5 to 2 days of your daily average, which over the last 42 days is 30 \(rest days count as zero\)\./); // its meaning below
  // the same ride for a rider averaging 60 a day is only a moderate one for them
  const fitter = rideSummary({ samples: ride(5400, { watts: 140, hr: 150 }), np: 140, movingMs: 5400000, ftp: 200, maxHr: 190, recent: { perDay: 60, days: 42 } });
  assert.equal(fitter.relative.kind, 'moderate');
  // with under two weeks of rides saved there's no average to compare against yet
  assert.equal(dailyAverage(past.filter((r) => r.at > now - 10 * day), now), null);
  assert.equal(rideSummary({ samples: ride(600, { watts: 140, hr: 150 }), np: 140, movingMs: 600000, ftp: 200, maxHr: 190 }).relative, null);
});

test('Q: From the top of the summary, can I tell at a glance if it was hard, productive and accurate, with nothing contradicting?', async () => {
  const { freeRide } = await import('../src/sample-rides.js');
  const { RideStats } = await import('../src/metrics.js');
  const { applyHrThreshold } = await import('../src/zones.js');
  applyHrThreshold(173, 190); // as the app does when threshold heart rate is set
  try {
    const samples = freeRide(0, 200);
    const st = new RideStats();
    for (const x of samples) st.add(x);
    const snap = st.snapshot();
    const s = rideSummary({ samples, np: snap.np, movingMs: snap.movingMs, ftp: 200, maxHr: 190, lthr: 173, driftPct: snap.driftPct, free: true, practice: true, speedEst: true, recent: { perDay: 55, days: 42 } });
    const html = summaryHtml(s);
    const at = (re) => html.search(re);
    // r3-3b: the order is the rider's questions, each answer followed by its folded working: how it went against what it was for
    // (here, the efforts held up) and what it trained, how hard (against you too), recovered tomorrow, whether to trust it; then the numbers
    const order = [/class="sm-purpose"/, /class="sm-trained"/, /class="sm-trained-why"/, /class="sm-head"/, /class="sm-relative"/, /class="sm-next-day"/, /class="sm-load"/, /class="sm-trust1"/, /class="sm-trust"/, /class="sm-nums"/];
    const where = order.map(at);
    assert.ok(where.every((p) => p >= 0), `missing a block: ${where}`);
    assert.deepEqual([...where].sort((a, b) => a - b), where);
    // no fixed-scale word that argues with "hard"
    assert.doesNotMatch(html, /\blow:|\bmedium:|\bhigh:/);
    assert.match(html, /Most likely: most riders recover by tomorrow after a load like this one \(TrainingPeaks' scale\)\./);
    // the comparison with your own riding: the ratio at the top, its meaning below
    assert.match(html, /<p class="sm-relative">Against your own recent riding, more than a hard ride: Friel puts a hard one at 1\.5 to 2 days of your daily average, which over the last 42 days is 55 \(rest days count as zero\)\.<\/p>/);
    // the heart-rate cross-check sits with the other accuracy lines, and lag is explained once
    assert.ok(at(/Heart rate load says/) > at(/class="sm-trust"/));
    assert.equal((html.match(/lags/g) ?? []).length, 1);
    // nothing said twice: the Z5-or-higher line repeats what the trained line says
    assert.doesNotMatch(html, /in Z5 power or higher/);
    assert.equal((html.match(/21 min in Z5/g) ?? []).length, 1);
    // a caveat only about numbers on show: this ride shows no distance or speed
    assert.doesNotMatch(html, /Speed and distance are estimated/);
    assert.match(html, /Practice and sample rides don’t set records\./);
  } finally {
    applyHrThreshold(null, 190);
  }
});

test('Q: On a strap-only ride, does the summary say how far to trust a load from heart rate?', async () => {
  const { strapOnlyRide } = await import('../src/sample-rides.js');
  const samples = strapOnlyRide(0);
  const s = rideSummary({ samples, np: null, movingMs: 3600000, ftp: 200, maxHr: 190, lthr: 173 });
  assert.ok(s.trust.some((l) => l.kind === 'hr-load'));
  // said beside the load (y4, sum-06), not folded under the trust list: on the bottom line's big line since F-62/P-342
  assert.match(summaryHtml(s), /<p class="sm-bottom-big">[^<]*load 73 from heart rate, close on steady riding<\/p><p class="sm-bottom-small">Heart rate reads low on short, hard efforts\.<\/p>/);
  // a ride with power doesn't get that line
  const p = rideSummary({ samples: ride(3600, { watts: 150, hr: 140 }), np: 150, movingMs: 3600000, ftp: 200, maxHr: 190, lthr: 173 });
  assert.ok(!p.trust.some((l) => l.kind === 'hr-load'));
});

test('Q: Does the summary say how hard in plain words, with how close to FTP, and list each effort without repeating what they share?', async () => {
  const { freeRide } = await import('../src/sample-rides.js');
  const { RideStats } = await import('../src/metrics.js');
  const samples = freeRide(0, 200);
  const st = new RideStats();
  for (const x of samples) st.add(x);
  const snap = st.snapshot();
  const s = rideSummary({ samples, np: snap.np, movingMs: snap.movingMs, ftp: 200, maxHr: 190, free: true });
  // plain words, then the ride's intensity as a share of FTP (Eric's "83% ride vs FTP")
  // F-20: a ride that trained VO2 max is named for it; the share of FTP beside it is the whole ride's
  // F-39: a plain effort word on its basis (how VO2 max feels on Coggan's 10-point scale) leads, then what it trained
  assert.equal(s.effort, 'Very hard ride, short intervals for top-end fitness');
  assert.deepEqual(s.verdict, { word: 'Very hard ride', basis: 'feels 6–7 of 10', what: 'short intervals for top-end fitness', zone: '21 min in Z5, VO2 max', label: 'Very hard ride, short intervals for top-end fitness', by: 'trained' });
  assert.equal(s.intensityPct, Math.round((snap.np / 200) * 100));
  const html = summaryHtml(s);
  assert.match(html, new RegExp(`<p class="sm-head">Very hard ride \\(feels 6–7 of 10\\) · short intervals for top-end fitness · ${s.intensityPct}% of FTP overall <span>`));
  assert.doesNotMatch(html, /tempo to intervals/);
  // effort rows: the story says what they share (length, zone, peak heart rate); each row says only what changes
  assert.match(html, /6 hard efforts, 4 min each, mostly Z5\./);
  assert.match(html, /Heart rate peaked at 172 in each\./);
  const rows = [...html.matchAll(/<li><b>\d+<\/b> ([^<]*)<\/li>/g)].map((m) => m[1]);
  assert.equal(rows.length, 6);
  assert.equal(rows[0], '236 W · heart rate down 25 after');
  assert.ok(rows.every((r) => !/4:00|Z5|172/.test(r)), rows.join(' | '));
});

test('Q: I did this workout before. Did I beat last time, interval by interval?', async () => {
  const { lastTime, lastTimeText } = await import('../src/last-time.js');
  const day = 86400000;
  const now = Date.parse('2026-12-19T18:00:00Z');
  const past = [
    { at: now - 10 * day, plan: '5 × 3 min VO2', intervals: [230, 229, 227, 224, 220] },
    { at: now - 3 * day, plan: '3 × 8 min threshold', intervals: [200, 199, 197] },
    { at: now - 20 * day, plan: '5 × 3 min VO2', intervals: [220, 218, 216, 214, 210] },
  ];
  // the most recent ride of the same workout, with every interval finished
  const c = lastTime({ plan: '5 × 3 min VO2', intervals: [236, 235, 233, 231, 229] }, past);
  assert.equal(c.at, now - 10 * day);
  assert.deepEqual(c.diffs, [6, 6, 6, 7, 9]);
  assert.equal(c.avgDiff, 7);
  assert.equal(lastTimeText(c, 'America/Chicago'), 'Last time on this workout (Wed, Dec 9): 230, 229, 227, 224, 220 W. Today: 236, 235, 233, 231, 229 W, 7 W more on average.');
  // fewer watts reads as fewer, the same as the same
  assert.match(lastTimeText(lastTime({ plan: '3 × 8 min threshold', intervals: [195, 196, 194] }, past), 'America/Chicago'), /4 W less on average\.$/);
  assert.match(lastTimeText(lastTime({ plan: '3 × 8 min threshold', intervals: [200, 199, 197] }, past), 'America/Chicago'), /the same on average\.$/);
  // no match: a free ride, a workout never done before, or a last run with a different number of intervals
  assert.equal(lastTime({ plan: null, intervals: [] }, past), null);
  assert.equal(lastTime({ plan: '2 × 12 min sweet spot', intervals: [180, 180] }, past), null);
  assert.equal(lastTime({ plan: '3 × 8 min threshold', intervals: [200, 199] }, past), null);
  // the summary shows it, right after the trust block
  const s = rideSummary({ samples: ride(1800, { watts: 200, hr: 150 }), np: 200, movingMs: 1800000, ftp: 200, maxHr: 190, free: false, planName: '3 × 8 min threshold', lastRun: lastTime({ plan: '3 × 8 min threshold', intervals: [205, 204, 202] }, past) });
  const html = summaryHtml(s);
  assert.match(html, /<p class="sm-last">Last time on this workout \(.+\): 200, 199, 197 W\. Today: 205, 204, 202 W, 5 W more on average\.<\/p>/);
  assert.ok(html.indexOf('class="sm-last"') > html.indexOf('class="sm-trust"'));
});

test('Q: After an interval workout, does the stats grid leave out heart-rate drift, which only means something on a steady ride?', async () => {
  const { vo2Workout } = await import('../src/sample-rides.js');
  const { RideStats } = await import('../src/metrics.js');
  const { gridSnap } = await import('../src/summary.js');
  const { samples } = vo2Workout(0, 200);
  const st = new RideStats();
  for (const x of samples) st.add(x);
  const snap = st.snapshot();
  assert.ok(Number.isFinite(snap.driftPct)); // the raw number exists
  const s = rideSummary({ samples, np: snap.np, movingMs: snap.movingMs, ftp: 200, maxHr: 190, driftPct: snap.driftPct, free: false, planName: '5 × 3 min VO2' });
  assert.equal(s.steady, null);
  assert.equal(gridSnap(snap, s).driftPct, null); // so the grid shows "--"
  assert.equal(gridSnap(snap, s).np, snap.np); // and keeps everything else
  // a steady ride keeps its drift
  const steadySamples = ride(3600, { watts: 140, hr: 140, rpm: 90 }).map((x, i) => ({ ...x, hr: 140 + (i > 1800 ? 3 : 0) }));
  const st2 = new RideStats();
  for (const x of steadySamples) st2.add(x);
  const snap2 = st2.snapshot();
  const s2 = rideSummary({ samples: steadySamples, np: snap2.np, movingMs: snap2.movingMs, ftp: 200, maxHr: 190, driftPct: snap2.driftPct, free: true });
  assert.ok(s2.steady);
  assert.equal(gridSnap(snap2, s2).driftPct, snap2.driftPct);
  // every summary the app draws goes through it
  const { readFileSync } = await import('node:fs');
  const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
  assert.equal((app.match(/render(Ride|Fatigue)\([^;]*'sum'/g) ?? []).filter((c) => !c.includes('gridSnap(')).length, 0);
  assert.ok((app.match(/renderFatigue\(gridSnap/g) ?? []).length >= 3);
});

test('Q: Is my heart rate lower than usual at the same steady power, a sign I am getting fitter?', async () => {
  const { steadyHr, hrAtPower, hrAtPowerText } = await import('../src/hr-at-power.js');
  // 30 min at 160 W with heart rate settling at 140: one steady bucket at 160 W
  const today = ride(1800, { watts: 160, hr: 140 });
  assert.deepEqual(steadyHr(today, 200), { 160: 140 });
  // efforts over 90% of FTP and wobbly power don't count: heart rate is no steady-state reading there
  assert.deepEqual(steadyHr(ride(1800, { watts: 190, hr: 165 }), 200), {});
  assert.deepEqual(steadyHr(ride(1800, { hr: 140 }).map((s, i) => ({ ...s, watts: i % 60 < 30 ? 120 : 200 })), 200), {});
  // compared with the last three rides that held the same power
  const day = 86400000;
  const past = [{ at: 4 * day, hrAt: { 160: 146 } }, { at: 3 * day, hrAt: { 160: 145, 170: 150 } }, { at: 2 * day, hrAt: { 160: 144 } }, { at: 1 * day, hrAt: { 120: 120 } }];
  const c = hrAtPower({ 160: 140 }, past);
  assert.deepEqual(c, { watts: 160, hr: 140, before: 145, rides: 3, pct: -3.4 });
  assert.equal(hrAtPowerText(c), 'At a steady 160 W your heart rate was 140, 3% under your last 3 rides there (145). A lower heart rate at the same power is a sign of better fitness (Buchheit); day to day it varies by about 3%.');
  // inside day-to-day variation: said as such; higher: said without calling it a loss of fitness
  assert.match(hrAtPowerText(hrAtPower({ 160: 144 }, past)), /^At a steady 160 W your heart rate was 144, about the same as your last 3 rides there \(145\)\. Day to day it varies by about 3%, so this is within that\.$/);
  assert.match(hrAtPowerText(hrAtPower({ 160: 152 }, past)), /5% over .*Higher alone doesn’t mean less fit \(Buchheit\); heat and hydration affect it too\.$/);
  // needs at least two past rides at that power
  assert.equal(hrAtPower({ 170: 148 }, past), null);
  assert.equal(hrAtPower({}, past), null);
  // the summary shows it
  const s = rideSummary({ samples: today, np: 160, movingMs: 1800000, ftp: 200, maxHr: 190, free: true, pastHrAt: past });
  assert.deepEqual(s.hrAt, { 160: 140 });
  assert.match(summaryHtml(s), /<p class="sm-hrat">At a steady 160 W your heart rate was 140, 3% under/);
});

test('Q: What is my best power for each length, when did I set it, and which record is closest to beat?', async () => {
  const { curveFromRides, chaseRecord, chaseText, recentRecords, powerCurveHtml } = await import('../src/power-curve.js');
  const day = 86400000;
  const now = 100 * day;
  const b = (pairs) => pairs.map(([sec, w, best = false, was = null]) => ({ sec, w, best, was }));
  const rides = [
    { at: now - 90 * day, bests: b([[10, 500, true], [60, 300, true], [600, 210, true], [1800, 190, true]]) },
    { at: now - 20 * day, bests: b([[10, 480], [60, 310, true, 300], [600, 200], [1800, 180]]) },
    { at: now - 2 * day, bests: b([[10, 450], [60, 290], [600, 205], [1800, 182]]) },
  ];
  // the best for each length across every ride, with the day it was set
  const curve = curveFromRides(rides, { 3600: 170 });
  assert.deepEqual(curve[60], { w: 310, at: now - 20 * day });
  assert.deepEqual(curve[600], { w: 210, at: now - 90 * day });
  // a best saved before rides were kept still counts, with no date to show
  assert.deepEqual(curve[3600], { w: 170, at: null });
  // the record to chase: of the sustained lengths (10 min and up), the one the last 6 weeks came closest to
  // short all-out lengths are left out, so the chase never pushes heart rate toward its top
  const c = chaseRecord(curve, rides, now);
  assert.deepEqual(c, { sec: 600, record: 210, recent: 205, short: 5 });
  assert.equal(chaseText(c), 'Closest record to beat: 10 min. Your best is 210 W; in the last 6 weeks you held 205 W, 5 W short.');
  // records set in the last 6 weeks, counted from the rides that set them; a first value is no record
  assert.equal(recentRecords(rides, now), 1);
  assert.equal(recentRecords([{ at: now - day, bests: b([[60, 200, true]]) }], now), 0);
  // nothing to chase when every sustained record is recent, or there are no recent rides
  assert.equal(chaseRecord(curve, [], now), null);
  // the page: the curve, each length with its watts and date, and the chase line
  const html = powerCurveHtml({ curve, last: rides[2].bests, chase: c, records: 1, timeZone: 'UTC' });
  assert.match(html, /<svg class="pc-curve"/);
  assert.match(html, /1 min<\/b> 310 W · Mar 22/);
  assert.match(html, /1 hour<\/b> 170 W · date not kept/);
  assert.match(html, /Closest record to beat: 10 min/);
  assert.match(html, /1 record in the last 6 weeks/);
  assert.equal(powerCurveHtml({ curve: {}, last: [], chase: null, records: 0 }), '');
});

test('Q: After a ride, does the summary just tell me about a new record, and leave the curve to its own place?', async () => {
  const samples = Array.from({ length: 700 }, () => ({ watts: 220, hr: 150, rpm: 90 }));
  const s = rideSummary({ samples, np: 220, movingMs: 700000, ftp: 200, maxHr: 190, saved: { 60: 200 } });
  const html = summaryHtml(s);
  assert.doesNotMatch(html, /<svg class="sm-curve"/);
  assert.match(html, /<p class="sm-rec" data-best="true"><b>New record:<\/b> 1 min 220 W \(was 200\)[^<]*<a href="#curve"/);
  // the flag ends the summary's top, before the collapsed details
  assert.ok(html.indexOf('sm-rec') > html.indexOf('sm-trust1') && html.indexOf('sm-rec') < html.indexOf('class="sm-nums"'));
  // a first ride saves its bests but lists none as a record
  const first = rideSummary({ samples, np: 220, movingMs: 700000, ftp: 200, maxHr: 190 });
  assert.match(summaryHtml(first), /<p class="sm-rec">Your first bests are saved\. <a href="#curve"/);
  // no record, no line
  const none = rideSummary({ samples, np: 220, movingMs: 700000, ftp: 200, maxHr: 190, saved: { 10: 900, 30: 900, 60: 900, 180: 900, 600: 900 } });
  assert.doesNotMatch(summaryHtml(none), /sm-rec/);
});

test('Q: On a short interval, does the heart-rate row stop telling me to chase a guide I can\u2019t reach in time?', async () => {
  const { Plan, hrGuided, HR_GUIDE_MIN_MS } = await import('../src/plan.js');
  const { bandsAhead, bandsNow } = await import('../src/trace.js');
  const { zoneBarsSvg } = await import('../src/zone-bars.js');
  const coach = { mode: 'power', anchors: { power: 200, hr: 190 }, low: 212, high: 240 };
  // the quick demo's 35 s interval: power has its target, heart rate has no guide, so no "below guide" and no box
  const short = new Plan([{ kind: 'work', sec: 35, rep: 1 }, { kind: 'rest', sec: 30, rep: 1 }]);
  const band = bandsNow(bandsAhead({ plan: short, coach }));
  assert.ok(band.power && !band.hr);
  const svg = zoneBarsSvg({ live: { watts: 230, hr: 135, rpm: 96 }, ftp: 200, maxHr: 190, band, lead: 'power' }).svg;
  assert.match(svg, /on target/);
  assert.doesNotMatch(svg, /guide/);
  assert.doesNotMatch(svg, /zb-target" data-m="hr"/);
  // a real 3-minute VO2 interval keeps its guide; so does any step when heart rate is what's coached
  assert.equal(HR_GUIDE_MIN_MS, 180000);
  assert.equal(hrGuided({ ms: 180000 }), true);
  assert.equal(hrGuided({ ms: 179000 }), false);
  assert.equal(hrGuided({ ms: 35000 }, 'hr'), true);
});

test('Q: How hard was a heart-rate-only ride, and what is "% of FTP" a share of, and from which settings?', () => {
  // an hour mostly at threshold heart rate, no power: the load gives the effort word (TSS = h x IF^2 x 100)
  const strap = rideSummary({ samples: ride(3600, { hr: 170 }), np: null, movingMs: 3600000, ftp: 200, maxHr: 190, lthr: 173 });
  assert.equal(strap.effortBy, 'hr');
  const html = summaryHtml(strap);
  assert.match(html, /<p class="sm-head">(Hard|Very hard) ride <span>load \d+ from heart rate · 60:00 moving<\/span>/);
  // F-17: what the load rests on, said once and correctly (threshold heart rate), with no claim about who set it
  assert.match(html, /<p class="sm-trust1" data-ok="true"><b>Sensors steady:<\/b> no dropouts or spikes; load from your threshold heart rate of 173\.<\/p>/);
  assert.equal((html.match(/threshold heart rate of 173|threshold heart rate 173/g) ?? []).length, 1);
  assert.doesNotMatch(html, /max heart rate|set in Settings/);
  assert.match(html, /<p class="sm-trained">Heart rate zones: mostly Z\d \(\d+–\d+ bpm\), 60 of 60 min\.<\/p>/); // no power zones: where heart rate spent the ride
  // under 20 minutes there is too little to call it
  assert.equal(rideSummary({ samples: ride(600, { hr: 170 }), np: null, movingMs: 600000, ftp: 200, maxHr: 190, lthr: 173 }).effort, null);
  // a power ride names the weighted average beside the share of FTP, and the FTP it was worked out from
  const p = rideSummary({ samples: ride(1800, { watts: 184, hr: 165 }), np: 184, movingMs: 1800000, ftp: 200, ftpAt: 0, maxHr: 190, maxHrAt: 0, lthr: 173 }); // set by the rider, and heart rate agreeing with power (hsum: disagreement or guesses aren't sound)
  const ph = summaryHtml(p);
  assert.match(ph, /Hard ride \(feels 4–5 of 10\) · long efforts near your hour limit · 92% of FTP overall <span>load \d+ \(an hour at FTP is 100\) · 30:00 moving<\/span>/); // F-20, F-39: 30 min at 92% trained threshold, which feels 4–5 of 10
  assert.match(ph, /the share of FTP weighs surges more than a plain average: 184 W against your FTP of 200 W/);
  assert.doesNotMatch(ph, /Worked out from|set in Settings/); // F-16, F-17: the sound line names it once
  // no threshold heart rate set and no date: the FTP is named, neutrally, and the numbers aren't vouched for
  const undated = summaryHtml(rideSummary({ samples: ride(1800, { watts: 184 }), np: 184, movingMs: 1800000, ftp: 200, maxHr: 190 }));
  assert.match(undated, /<b>Sensors steady:<\/b> no dropouts or spikes; the share of FTP weighs surges more than a plain average: 184 W against your FTP of 200 W\./);
  assert.doesNotMatch(undated, /not yours|starting value|Check your settings/);
});

test('Q (round 11 retest): With power leading, does the heart-rate bar skip the unlabelled arrow, and does the curve date the last ride?', async () => {
  const { headingShown } = await import('../src/trace.js');
  const history = Array.from({ length: 30 }, (_, i) => ({ t: i * 1000, hr: 120 + i }));
  assert.equal(headingShown('power', history), null);
  assert.ok(Number.isFinite(headingShown('hr', history)));
  const { powerCurveHtml } = await import('../src/power-curve.js');
  const html = powerCurveHtml({ curve: { 60: { w: 300, at: 0 } }, last: [{ sec: 60, w: 280 }, { sec: 600, w: 200 }], lastAt: 86400000 * 3, chase: null, records: 0, timeZone: 'UTC' });
  assert.match(html, /Dashed: your last ride, Jan 4\./);
  // the workout sample reports its time in target, as a real workout does
  const { vo2Workout } = await import('../src/sample-rides.js');
  const pct = vo2Workout(0, 200).inTargetPct;
  assert.ok(pct > 50 && pct <= 100);
});

test('Q: Does the top of the summary answer "hard, productive, accurate?" in about seven numbers, with the rest one tap away?', async () => {
  const { summaryParts } = await import('../src/summary.js');
  const { freeRide, vo2Workout } = await import('../src/sample-rides.js');
  const { RideStats } = await import('../src/metrics.js');
  const { applyHrThreshold } = await import('../src/zones.js');
  const { lastTime } = await import('../src/last-time.js');
  applyHrThreshold(173, 190);
  try {
    const build = (samples, extra = {}) => {
      const st = new RideStats();
      for (const x of samples) st.add(x);
      const snap = st.snapshot();
      return rideSummary({ samples, np: snap.np, movingMs: snap.movingMs, ftp: 200, ftpAt: 0, maxHr: 190, maxHrAt: 0, lthr: 173, driftPct: snap.driftPct, free: true, practice: true, speedEst: true, recent: { perDay: 55, days: 42 }, ...extra });
    };
    const s = build(freeRide(0, 200));
    const { top, more } = summaryParts(s);
    const text = top.replace(/<details\b.*?<\/details>/g, '').replace(/<[^>]+>/g, ' '); // r3-3b: each question's folded working is one tap away, not shown
    // one "how hard" verdict: the effort word with its share of FTP, the load against your own average, the time
    assert.match(top, /<p class="sm-head">Very hard ride \(feels 6–7 of 10\) · short intervals for top-end fitness · 92% of FTP overall <span>load 126 · as much as 2\.3 days of your recent riding · 90:00 moving<\/span><\/p>/); // F-20, F-39
    assert.equal((text.match(/Very hard ride/gi) ?? []).length, 1);
    assert.doesNotMatch(text, /Friel|Coggan|For you/); // the cited lines wait in the folds (r3-3b: "recovered tomorrow?" is now a question answered at the top)
    // what it trained, how the efforts went, whether to trust it: one short line each
    assert.match(top, /<p class="sm-trained">Trained, by power zones: VO2 max, 21 min in Z5\.<\/p>/);
    assert.match(top, /^<section class="sm-q" data-q="job"><h3 class="sm-qh">Did it do its job\?<\/h3><p class="sm-purpose"><b>Pushing ride: 6 hard efforts of 4 min; the last was 7% under the first, a possible sign of tiring\.<\/b><\/p>/);
    assert.doesNotMatch(top, /sm-efforts1/); // the headline says it once
    assert.match(top, /<p class="sm-trust1" data-ok="true"><b>Numbers look sound:<\/b> sensors steady; the share of FTP weighs surges more than a plain average: 184 W against your FTP of 200 W \(plain average 168 W\)\.<\/p>/);
    // about seven numbers, none twice
    const nums = text.replace(/VO2/g, 'VO').match(/\d+(?:[.:]\d+)?/g) ?? []; // "VO2 max" is a name, not a number
    // F-39: the effort word's basis ("feels 6–7 of 10") adds its scale, 3 numbers a beginner reads as meaning, not data (was 13)
    // F-44: distance and calories join the top on one line under the verdict, the two totals every rider from a bike or watch app looked for (was 15)
    assert.ok(nums.length <= 17, `top shows ${nums.length} numbers: ${nums}`);
    // nothing is lost: the full lines sit in the collapsed part
    for (const re of [/class="sm-relative"/, /class="sm-load"/, /class="sm-trust"/]) assert.match(top.match(/<details\b.*?<\/details>/g).join(''), re); // folded under their question
    for (const re of [/class="sm-nums"/, /class="sm-efforts"/, /class="sm-zones"/, /Practice and sample rides/]) assert.match(more, re);
    // a workout ridden before says how it went against last time, in a line
    const { samples, intervals } = vo2Workout(0, 200);
    const w = build(samples, { free: false, planName: '5 × 3 min VO2', intervals, lastRun: lastTime({ plan: '5 × 3 min VO2', intervals }, [{ at: 86400000 * 8, plan: '5 × 3 min VO2', intervals: intervals.map((x) => x - 7) }]), recent: null });
    const wt = summaryParts(w).top;
    assert.match(wt, /<p class="sm-last1">7 W more per interval than last time \(Fri, Jan 9\)\.<\/p>/);
    assert.match(wt, /<span>load \d+ \(an hour at FTP is 100\) · 50:00 moving<\/span>/); // no 6-week average yet: the scale instead
    // a problem with the numbers is named at the top, not hidden below
    const bad = build(freeRide(0, 200).map((x, i) => (i > 600 && i < 2000 ? { ...x, hr: null } : x)));
    assert.match(summaryParts(bad).top, /<p class="sm-trust1" data-ok="false"><b>Check the numbers:<\/b> Heart rate dropped out/);
    // the whole summary is the top, then the rest
    assert.equal(summaryHtml(s), `${summaryParts(s).bottom}${top}${more}`); // the bottom line opens it (F-62)
  } finally {
    applyHrThreshold(null, 190);
  }
});

test('Q (round 12): How long was I in each zone, without decoding colours?', async () => {
  const { zoneBar } = await import('../src/summary.js');
  const html = zoneBar('power', [180, 2100, 1680, 0, 1260, 180, 20]);
  assert.match(html, /<p class="sm-bar-k">Z1 3 min · Z2 35 min · Z3 28 min · Z5 21 min · Z6 3 min<\/p>/); // under a minute left out
});

test('Q (round 11 open): Does amber mean only "act now", with zone 4 a colour of its own and the action in a shape of its own?', async () => {
  const { readFileSync } = await import('node:fs');
  const css = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
  const theme = css('theme.css');
  const story = css('story.css');
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const hue = (h) => {
    const [r, g, b] = hex(h);
    const mx = Math.max(r, g, b);
    const mn = Math.min(r, g, b);
    const d = mx - mn;
    const x = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return (x * 60 + 360) % 360;
  };
  const lum = (h) => hex(h).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)).reduce((a, c, i) => a + c * [0.2126, 0.7152, 0.0722][i], 0);
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const dayAt = theme.indexOf('[data-theme="day"]');
  const warnNight = theme.slice(0, dayAt).match(/--warn:\s*(#[0-9a-f]{6})/i)[1];
  const warnDay = theme.slice(dayAt).match(/--warn:\s*(#[0-9a-f]{6})/i)[1];
  const panelDay = theme.slice(dayAt).match(/--panel-solid:\s*(#[0-9a-f]{6})/i)[1];
  // zone colours are theme tokens now (H1): zone 4 from --z4, by day its ink
  const z4 = theme.slice(0, dayAt).match(/--z4:\s*(#[0-9a-f]{6})/i)[1];
  const z4Day = theme.slice(dayAt).match(/--z4-ink:\s*(#[0-9a-f]{6})/i)[1];
  // zone 4 is apart from amber by hue, at night and as day text; still readable by day
  assert.ok(Math.abs(hue(z4) - hue(warnNight)) >= 12, `night: zone 4 ${z4} vs act-now ${warnNight}`);
  assert.ok(Math.abs(hue(z4Day) - hue(warnDay)) >= 12, `day: zone 4 ${z4Day} vs act-now ${warnDay}`);
  assert.ok(ratio(z4Day, panelDay) >= 4.5);
  // the coached action sits in a filled amber pill, words dark on it by night and light by day
  const { zoneBarsSvg } = await import('../src/zone-bars.js');
  const svg = (watts) => zoneBarsSvg({ live: { watts, hr: 150, rpm: 90 }, ftp: 200, maxHr: 190, band: { power: [80, 110] }, lead: 'power' }).svg;
  assert.match(svg(207), /<rect class="tr-act"[^>]*\/><text class="tr-state" data-m="power" data-dir="down" data-coached="true"[^>]*>▼ 97 W less<\/text>/);
  assert.doesNotMatch(svg(100), /tr-act/); // on target: no pill
  assert.match(story, /\.trace-svg \.tr-act \{ fill: var\(--warn\); \}/);
  assert.ok(ratio('#0b0f1a', warnNight) >= 4.5);
  assert.ok(ratio('#ffffff', warnDay) >= 4.5);
});

test('Q (Eric, Dec 19: "it depends"): Was this ride productive for what it was meant to do, judged against my own past rides?', async () => {
  const { summaryParts } = await import('../src/summary.js');
  const flat = (watts, sec) => Array.from({ length: sec }, (_, i) => ({ t: i * 1000, watts, hr: 135, rpm: 90 }));
  const samples = flat(140, 3600);
  const base = { samples, np: 140, movingMs: 3600000, ftp: 200, maxHr: 190, free: true, practice: true };
  // a Zone 2 ride meant to keep heart rate down says first whether it did
  const easy = rideSummary({ ...base, aim: { mode: 'hr', low: 120, high: 140, inBandMs: 52 * 60000, belowMs: 2 * 60000, aboveMs: 6 * 60000, activeMs: 3600000 }, pastPurpose: [{ at: Date.UTC(2026, 11, 12, 15), purpose: { kind: 'easy', mode: 'hr', share: 72 } }] });
  const top = summaryParts(easy).top;
  assert.ok(top.startsWith('<section class="sm-q" data-q="job"><h3 class="sm-qh">Did it do its job?</h3><p class="sm-purpose">'), 'the purpose line answers the first question');
  assert.match(top, /Easy ride: heart rate in your 120–140 bpm band for 87% of the ride/);
  assert.match(top, /Up from 72% in band on Dec 1[12]\./);
  assert.equal(easy.purpose.kind, 'easy'); // saved with the ride, so the next easy ride compares
  // a workout says how the intervals did, and the old "last time" line is not repeated below it
  const { lastTime } = await import('../src/last-time.js');
  const done = [226, 228, 224, 214, 200];
  const lastRun = lastTime({ plan: '5 × 3 min VO2', intervals: done }, [{ at: Date.UTC(2026, 11, 12, 15), plan: '5 × 3 min VO2', intervals: done.map((w) => w - 5) }]);
  const wk = rideSummary({ ...base, free: false, planName: '5 × 3 min VO2', intervals: done, checks: done.map((watts) => ({ watts, band: [212, 240] })), lastRun });
  const wtop = summaryParts(wk).top;
  assert.match(wtop, /Workout: 4 of 5 intervals on target; the last was 12% under the first, a possible sign of tiring\./);
  assert.equal((wtop.match(/per interval than last time/g) ?? []).length, 1);
  assert.doesNotMatch(wtop, /sm-last1/);
});

test('Q (Eric, Dec 19: zones are "the key mechanic when crafting workouts at scale"): Does one workout fit any rider, its targets set by each rider\'s own FTP?', async () => {
  const { PLANS, bandOf } = await import('../src/plan.js');
  for (const [key, plan] of Object.entries(PLANS)) {
    for (const step of plan.steps) {
      const a = bandOf(step, 'power', 200);
      const b = bandOf(step, 'power', 300);
      // a target written in watts would stay put; a share of FTP scales with the rider
      assert.ok(Math.abs(b[0] / a[0] - 1.5) < 0.02 && Math.abs(b[1] / a[1] - 1.5) < 0.02, `${key} ${step.kind} is not a share of FTP: ${a} vs ${b}`);
    }
  }
});

test('Q (Eric, Dec 19: zones measure well "as long as your baseline capabilities are known and accurate"): Is my FTP still right, and when did I set it?', async () => {
  const { summaryParts } = await import('../src/summary.js');
  const now = Date.UTC(2026, 11, 19, 14);
  // 30 minutes at 225 W today: 95% of the best 20 minutes is 214 W, above an FTP of 200 W set Dec 3
  const samples = [...Array.from({ length: 1800 }, (_, i) => ({ t: i * 1000, watts: 225, hr: 165, rpm: 90 })), ...Array.from({ length: 600 }, (_, i) => ({ t: (1800 + i) * 1000, watts: 120, hr: 130, rpm: 85 }))];
  const s = rideSummary({ samples, np: 205, movingMs: 2400000, ftp: 200, maxHr: 190, lthr: 173, free: true, practice: true, baselineRides: [], ftpAt: Date.UTC(2026, 11, 3, 12), lthrAt: null, now, timeZone: 'UTC' });
  const { top, more } = summaryParts(s);
  // r3-3b: answered under its own question at the top, the rule and the step folded under it
  assert.match(top, /<h3 class="sm-qh">Is my FTP still right\?<\/h3><p class="sm-ftp" data-ok="false">200 W looks low: you held 225 W for 20 minutes on Dec 19, which puts it nearer 214 W\.<\/p>/);
  assert.match(top, /yours is 200 W \(set Dec 3\)\. [^<]*Your zones and how hard a ride counts come from FTP, so rides now read harder than they were\. You can raise it in Settings\./);
  assert.match(top, /Threshold heart rate, the heart rate you can hold for about an hour, is 173 bpm \(date not recorded\)\./);
  assert.doesNotMatch(more, /Your FTP/); // said once
  assert.match(top, /% of FTP(?: overall)?, which may be set low \(about \d+% at 214 W\) <span>/); // round 14: the headline number must not stand unqualified above its own warning
  // with rides that fit, the top still says when FTP was set
  const ok = rideSummary({ samples: samples.map((x) => ({ ...x, watts: x.watts === 225 ? 205 : x.watts })), np: 190, movingMs: 2400000, ftp: 200, maxHr: 190, maxHrAt: Date.UTC(2026, 11, 3, 12), free: true, practice: true, baselineRides: [], ftpAt: Date.UTC(2026, 11, 3, 12), now, timeZone: 'UTC' });
  const okTop = summaryParts(ok).top;
  assert.match(okTop, /against your FTP of 200 W, set Dec 3/);
  assert.match(okTop, /Yes, 200 W fits your rides: your best 20 minutes in the last 6 weeks averaged 205 W, and 95% of that is 195 W\./); // F-19: which number is which
});

test('Q (Eric, Dec 19: "Intervals.icu is setup"): Can I connect my intervals.icu account so my key stays on my phone, and see my FTP, since when, and my power curve?', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  // a place to enter the athlete ID and key, a password box that the browser won't autofill, and words saying where the key goes
  assert.match(html, /<input id="icu-athlete"[^>]*>/);
  assert.match(html, /<input id="icu-key" type="password" autocomplete="off"[^>]*>/);
  assert.match(html, /kept only on this phone and sent only to intervals\.icu/);
  assert.match(html, /<button id="icu-connect"/);
  assert.match(html, /<button id="icu-forget"/);
  // the event log and ride files never carry the key
  const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8') + readFileSync(new URL('../src/icu-ui.js', import.meta.url), 'utf8');
  assert.doesNotMatch(app, /note\([^)]*\bkey\b/);
  const { icuText } = await import('../src/icu.js');
  assert.equal(icuText({ ok: true, ftp: 212, lthr: 172, ftpSince: '2026-11-20', curve: { bests: [{ sec: 1200, w: 215 }, { sec: 3600, w: 195 }] } }, 200),
    'intervals.icu: FTP 212 W since Nov 20 (yours here is 200 W), threshold heart rate 172 bpm. Best 20 min in 6 weeks 215 W, best hour 195 W.');
});
