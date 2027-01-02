/**
 * A lifter who talks for half a minute to a browser that falls behind the longer one line stays open: how late do the words arrive, and how many are
 * lost? The browser is made up after two workout reports of Dec 30 and 31: in time for the first ten seconds of a line, then a word every two seconds,
 * and in time again with the next line. What a real one does nobody can test here; the report of a workout says it (`renewed`).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Listener, LONG_MS, DEAD_MS, MUTE_MS, RESTED_MS } from '../../src/talk-listen.ts';

const STORY = 'we painted the shed on sunday and then the ladder broke so my neighbour came over with his own one . and we finished the door together before it got dark and cold . after that we made soup with everything left in the kitchen and it was good . I think the fence is next but only if the paint holds over the winter months'.split(' ');
const WORD = 330, SLOW_AFTER = 10000, SLOW = 2000;

/** Talk into it from t = 0; "." is a breath of 0.9 s. */
function talk({ tends, behind = true, slowFrom = SLOW_AFTER, says = STORY }) {
  let t = 0, id = 0, q = [];
  const setTimer = (fn, ms) => { q.push({ id: (id += 1), at: t + ms, fn }); return id; }, clearTimer = (h) => { q = q.filter((x) => x.id !== h); };
  const heard = [], states = [], sessions = [], told = { mute: 0, rested: 0, long: 0, slow: 0, dead: 0 };
  class R { declare onend: () => void; declare onresult: (e?: object) => void; declare onstart: () => void;
    declare words: any[]; declare line: any[]; declare from: any; declare open: boolean; declare at: number; declare live: boolean;
    declare lastAt: number; declare stopping: boolean;
    start() { sessions.push(this); this.words = []; this.line = []; this.from = null; this.open = true; this.at = t; setTimer(() => { if (this.open) { this.live = true; this.onstart?.(); } }, 150); this.next(); }
    /** The words it has been given come out one by one, slower once the line is old. */
    next() {
      if (!this.open) return;
      const old = behind && this.from !== null && t - this.from > slowFrom && !this.stopping;
      setTimer(() => {
        if (!this.open) return;
        const w = this.words.shift();
        if (w) { this.from ??= t; this.line.push(w.text); this.lastAt = t; this.give(false); }
        else if (this.line.length && t - this.lastAt > 1500) { this.give(true); this.line = []; this.from = null; }
        this.next();
      }, old ? SLOW : 100);
    }
    give(isFinal) { this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: this.line.join(' '), confidence: isFinal ? 0.95 : 0 }], { isFinal })] }); }
    stop() { this.live = false; this.stopping = true; setTimer(() => { if (!this.open) return; this.line.push(...this.words.map((w) => w.text)); if (this.line.length) this.give(true); this.open = false; this.onend?.(); }, 250); }
    abort() { this.live = this.open = false; setTimer(() => this.onend?.(), 20); }
  }
  const l = new Listener({ Recognition: R, tends, onHeard: (text, _c, _o, when) => { heard.push({ at: t, text }); for (const k of Object.keys(told)) told[k] += when.renewed?.[k] ?? 0; }, onState: (s) => states.push(s), now: () => t, setTimer, clearTimer });
  l.start();
  const wind = (ms) => { const end = t + ms; for (;;) { const n = q.filter((x) => x.at <= end).sort((a, b) => a.at - b.at || a.id - b.id)[0]; if (!n) break; t = n.at; q = q.filter((x) => x !== n); n.fn(); } t = end; };
  wind(1000);
  let said = 0;
  for (const text of says) {
    if (text === '.') { wind(900); continue; }
    said += 1;
    const s = sessions.at(-1);
    if (s.live) s.words.push({ text });
    wind(WORD);
  }
  const over = t;
  wind(90000);
  const got = heard.flatMap((h) => h.text.split(' '));
  return { l, said, got, late: heard.at(-1).at - over, heard, states, sessions, wind, renewed: (k) => told[k] + l.renewed[k] };
}

test('Q: I talk for half a minute. Is the coach still catching up when I have stopped? It was, for more than half a minute; now it has my last word within two seconds', () => {
  const before = talk({ tends: false }), after = talk({ tends: true });
  assert.ok(before.late > 30000, `the made-up browser falls behind: ${before.late} ms`);
  assert.ok(after.late < 3000, `${after.late} ms after the last word`);
  assert.ok(after.renewed('long') >= 1);
});

test('Q: It hands me over one word at a time from the first word on, as it did in bursts on Dec 31. Does it catch up?', () => {
  const says = STORY.slice(0, 30), before = talk({ tends: false, slowFrom: 0, says }), after = talk({ tends: true, slowFrom: 0, says });
  const scraps = (r) => r.heard.filter((h) => h.text.split(' ').length <= 2).length;
  assert.ok(before.late > 20000 && scraps(before) > 15, `before: ${before.late} ms late, ${scraps(before)} scraps`);
  assert.ok(after.late < 6000 && scraps(after) <= scraps(before) / 2, `after: ${after.late} ms late, ${scraps(after)} scraps`);
  assert.ok(after.renewed('slow') >= 1 && after.got.length >= after.said - 5, `${after.got.length} of ${after.said}`);
  console.log(`# trickling: ${before.late} ms late and ${scraps(before)} scraps before, ${after.late} ms and ${scraps(after)} after, ${after.said - after.got.length} of ${after.said} words lost`);
});

test('Q: I really do speak one word at a time, with a pause after each. Is any of it lost to a line that closes?', () => {
  const says = 'left . . . . arm . . . . feels . . . . fine . . . . today . . . .'.split(' '), r = talk({ tends: true, behind: false, says });
  assert.deepEqual(r.got, ['left', 'arm', 'feels', 'fine', 'today']);
});

test('Q: Does closing a line cost me words? At most three in a hundred of a long story, and none twice', () => {
  const { said, got } = talk({ tends: true });
  assert.ok(said - got.length <= Math.ceil(said * 0.03) && got.length <= said, `${got.length} of ${said} came through`);
  let i = 0;
  for (const w of got) { i = STORY.indexOf(w, i) + 1; assert.ok(i > 0, `"${w}" out of its place or twice`); }
});

test('Q: No breath at all for half a minute, and the browser slow: does it still get there?', () => {
  const says = STORY.filter((w) => w !== '.'), r = talk({ tends: true, says });
  assert.ok(r.late < 4000, `${r.late} ms`);
  assert.ok(r.got.length >= r.said - 8, `${r.got.length} of ${r.said}`);
});

test('Q: A short line, a command: is anything closed on it? No, and a browser that keeps up is left alone until a breath', () => {
  const short = talk({ tends: true, says: 'okay that was heavy . ready'.split(' ') });
  assert.equal(short.renewed('long'), 0);
  assert.equal(talk({ tends: false }).renewed('long'), 0, 'a phone closes its own lines: nothing changes there');
  assert.ok(LONG_MS >= 6000);
});

test('Q: The microphone stops and the browser says nothing about it. Do I have to press it again? No: a session without a sound for twenty seconds is replaced', () => {
  const r = talk({ tends: true, says: ['ready'] }), n = r.sessions.length;
  r.sessions.at(-1).words = []; // from here on it is dead
  r.wind(DEAD_MS + 1000);
  assert.ok(r.sessions.length > n && r.renewed('dead') >= 1);
  const last = r.sessions.at(-1);
  last.words.push({ text: 'done' });
  r.wind(5000);
  assert.equal(r.heard.at(-1).text, 'done');
  assert.ok(!r.states.includes('no-mic'), 'and it is no trouble to tell him about');
});

test('Q: The browser hears me speak and writes nothing. Do I have to press it again? No: the next one listens after five seconds, later each time in a row, and what the old one still writes counts', () => {
  const r = talk({ tends: true, says: ['ready'] }), last = () => r.sessions.at(-1), mute = (ms) => { const s = last(); s.onspeechstart(); r.wind(ms - 500); assert.equal(last(), s, `not yet, ${ms} ms`); r.wind(1500); assert.notEqual(last(), s, `by now, ${ms} ms`); return s; };
  last().stop();
  r.wind(1000); // a fresh one
  mute(MUTE_MS);
  mute(2 * MUTE_MS);
  last().words.push({ text: 'done' });
  r.wind(5000);
  assert.equal(r.heard.at(-1).text, 'done');
  last().stop();
  r.wind(1000);
  mute(MUTE_MS); // a word came in between: it starts from five again
  assert.equal(r.renewed('mute'), 3);
  assert.ok(MUTE_MS >= 4700 && MUTE_MS <= 8000, 'not before the slowest first word of a session that did work, nor when he has said two lines to nobody');
  last().words.push({ text: 'ready' });
  r.wind(2000);
  const wrote = last();
  r.wind(RESTED_MS - 3000);
  assert.equal(last(), wrote, 'he may only be thinking');
  r.wind(4500);
  assert.notEqual(last(), wrote, 'what comes after a pause gets a connection of its own');
  const phone = talk({ tends: false, says: ['ready'] }), n = phone.sessions.length;
  phone.sessions.at(-1).onspeechstart();
  phone.wind(MUTE_MS * 2);
  assert.equal(phone.sessions.length, n, 'a phone tends its own');
});

test('Q: Another program takes the microphone for a moment, and the browser calls that "not allowed". Does it come back by itself? Yes, where it had listened before; one that was never allowed stays off', () => {
  const r = talk({ tends: true, says: ['ready'] }), n = r.sessions.length, s = r.sessions.at(-1);
  s.onerror({ error: 'not-allowed' });
  s.open = false;
  s.onend();
  assert.equal(r.states.at(-1), 'blocked');
  r.wind(3000);
  assert.ok(r.sessions.length > n);
  assert.equal(r.states.at(-1), 'listening');
  const never = new Listener({ Recognition: class { declare onend: () => void; declare onerror: (e?: object) => void; start() { this.onerror({ error: 'not-allowed' }); this.onend(); } abort() {} }, tends: true, onHeard() {}, onState() {} });
  never.start();
  assert.equal(never.on, false);
});

/** Two sessions by hand: what each was told, and what the listener passed on. */
function byHand() {
  const recs = [], heard = [], timers = []; let t = 0;
  class R {
  declare onstart: () => void; declare stopped: boolean; declare cut: boolean; constructor() { recs.push(this); } start() { this.onstart?.(); } stop() { this.stopped = true; } abort() { this.cut = true; } }
  const l = new Listener({ Recognition: R, tends: true, onHeard: (text, _c, _o, when) => heard.push([text, Boolean(when.late)]), onState: () => {}, now: () => t, setTimer: (f, ms) => { const x = { at: t + ms, f }; timers.push(x); return x; }, clearTimer: (x) => { if (x) x.f = null; } });
  const wait = (ms) => { for (const end = t + ms; ;) { const x = timers.filter((o) => o.f && o.at <= end).sort((a, b) => a.at - b.at)[0]; if (!x) { t = end; return; } t = Math.max(t, x.at); const { f } = x; x.f = null; f(); } };
  const says = (rec, text, isFinal = false) => rec.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: text, confidence: isFinal ? 0.9 : 0 }], { isFinal })] });
  l.start();
  return { l, recs, heard, wait, says };
}

test('Q: The browser lets go of the microphone and goes on writing for half a minute. Am I heard meanwhile? Yes: the next session listens at once, and what the old one still writes counts too', () => {
  const g = byHand(), [old] = g.recs;
  g.says(old, 'the ladder');
  g.wait(1300);
  old.onaudioend();
  g.wait(600);
  assert.equal(g.recs.length, 2, 'half a second later, not when the old one ends');
  assert.equal(old.cut, undefined, 'and the old one is not cut off');
  g.says(g.recs[1], 'make it twenty', true);
  g.wait(1500);
  g.says(old, 'the ladder is in the shed', true);
  old.onend();
  assert.deepEqual(g.heard, [['the ladder', false], ['make it twenty', false], ['is in the shed', true]]);
  g.wait(3000);
  assert.equal(g.recs.length, 2, 'the end of the old one starts nothing');
});

test('Q: On a good connection, is there ever a session too many? No: the end comes right after the microphone closes, and one follows one', () => {
  const g = byHand(), [first] = g.recs;
  first.onaudioend();
  g.wait(100);
  first.onend();
  g.wait(2000);
  assert.equal(g.recs.length, 2);
  g.l.stop();
  g.wait(70000);
  assert.equal(g.recs.length, 2);
});

test('switched off, an old session that still writes is cut off too', () => {
  const g = byHand(), [old] = g.recs;
  g.says(old, 'the paint');
  old.onaudioend();
  g.wait(600);
  g.l.stop();
  assert.equal(old.cut, true);
  assert.equal(old.onresult, null);
});
