/**
 * What must hold in every workout, whatever goes wrong (the "steady state" of chaos engineering): twelve plain rules a
 * script can check from outside, against what the lifter really did, what is on the screen, what was said out loud and what
 * was written down. A broken rule is { rule, key, at, detail }; `key` says which way it broke, so the same cause gets the same name.
 *
 * hurts: how badly a break would hurt a real workout, 4 loses or falsifies it or isn't safe, 3 stops or misleads him,
 * 2 makes him wait or repeat himself, 1 is a blemish. `key` can say otherwise in HURTS.
 */
import { readScreen, targetOf, allText } from './screen.mts';
import { shortName } from '../../src/strength/buddy-words.ts';

export const RULES = {
  counted: { hurts: 4, says: 'Every set he does and reports is written down once: not lost, not doubled, not made up.' },
  true: { hurts: 4, says: 'The reps and the weight written down are the ones he told it.' },
  frozen: { hurts: 4, says: 'A set once written down never changes unless he said or pressed something.' },
  kept: { hurts: 4, says: 'A finished workout is saved whole and once, and older ones are never touched.' },
  pause: { hurts: 4, says: 'After "pause", or its button, nothing starts and nothing is written down until he goes on.' },
  nobody: { hurts: 3, says: 'No "Go" while he is out of the room or still setting up.' },
  next: { hurts: 3, says: 'The screen always says what to do now, and doing it moves the workout on.' },
  agree: { hurts: 3, says: 'The voice and the screen say the same set, reps and weight.' },
  clock: { hurts: 3, says: 'The clock, the minutes left and the length of the workout are true.' },
  answers: { hurts: 2, says: 'What he says to the coach does something he can see or hear.' },
  others: { hurts: 3, says: 'Talk that is not for the coach changes nothing.' },
  wayout: { hurts: 4, says: 'He can always get out, and nothing is blank, broken or nonsense.' },
};

const STORE = 'domestique:strength:v2';
const OPEN = 'domestique:strength:open';
const S = 1000;
const NONSENSE = /\b(undefined|NaN|null|Infinity)\b|\[object /;
/** Minutes from now to a "12:06" on the wall: the nearer of the two a twelve-hour clock can mean. */
const minutesTo = (by, now) => {
  const m = /^(\d+):(\d\d)/.exec(by ?? '');
  if (!m) return null;
  const d = new Date(now);
  const gap = ((Number(m[1]) % 12) * 60 + Number(m[2]) - ((d.getHours() % 12) * 60 + d.getMinutes() + d.getSeconds() / 60) + 720) % 720;
  return gap > 600 ? gap - 720 : gap;
};
const secs = (clock) => { const m = /^(\d+):(\d\d)$/.exec(clock ?? ''); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
const rowText = (r) => `${r.name} set ${r.set}: ${r.reps} reps at ${r.weight}${r.rir == null ? '' : `, ${r.rir} left`}`;

export class Watch { declare gated: boolean;
  declare sim: any; declare broke: any[]; declare seen: Set<any>; declare rows: any[]; declare closedMs: number;
  declare progressAt: any; declare lines: any[]; declare trail: any[]; declare t0: any; declare closing: any;
  declare deafAt: any; declare staleAt: any; declare checkAt: any; declare blankAt: any; declare goAt: any;
  declare reopenedFrom: any; declare slept: any; declare wokeAt: any; declare started: any; declare put: any;
  declare s: any; declare fullAt: any; declare keptSeen: any; declare store: any; declare raw: any; declare steps: any;
  declare i: any; declare short: any; declare lastTaken: any; declare sessions: any; declare detail: any;
  declare hiddenAt: any; declare stoodStill: boolean; declare forecast: number; declare promised: any; declare pastAt: any;
  declare phaseAt: any; declare goAtT: any; declare busy: boolean; declare lookedAt: any; declare askedAll: any;
  constructor(sim) {
    this.sim = sim;
    this.broke = [];
    this.seen = new Set();
    this.rows = []; // the log as last written down
    this.closedMs = 0;
    this.progressAt = sim.world.t;
    this.lines = []; // his lines still owed an answer
    this.trail = []; // what happened, for a person: { at, who, text }
    sim.world.saysHook = (row) => this.spoken(row);
  }

  get t() { return this.sim.world.t; }

  fail(rule: keyof typeof RULES, key: string, detail: string) {
    const { world } = this.sim;
    if (!/^(error|nonsense)/.test(key) && (rule !== 'answers' || world.tabs.length > 1)) key = world.tabs.length > 1 ? 'two-tabs' : world.skew && ['clock', 'next'].includes(rule) ? 'wrong-clock' : key; // one cause, whatever it goes on to break
    const id = `${rule}:${key}`;
    if (this.seen.has(id)) return;
    this.seen.add(id);
    this.broke.push({ rule, key, at: this.t, min: this.mins(), detail });
    this.sim.trace?.(`XX ${rule}:${key}: ${detail}`);
  }

  mins(t = this.t) { const s = Math.round((t - (this.t0 ??= t)) / S); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }

  /** Did he do anything to the app in the last while? A line counts from when it landed, the coach's answer from when it came. */
  acted(ms, test: (...a: any[]) => any = () => true) {
    const { t } = this;
    const { lifter, world } = this.sim;
    return lifter.acts.some((a) => a.forCoach !== false && test(a) && (a.lands ?? a.at) <= t + 2500 && t - (a.lands ?? a.at) <= ms) || world.asks.some((a) => a.back && t - a.back <= ms && test({ kind: 'coach' }));
  }

  closed(tab, brief = false) { this.closing = { at: this.t, brief, rows: this.rows.length }; }
  opened(tab) {
    this.deafAt = this.staleAt = this.checkAt = this.blankAt = this.goAt = null; // a fresh page starts from nothing
    if (this.closing && this.started) this.reopenedFrom = this.closing;
    this.closing = null;
  }
  woke(ms) { this.slept = Math.max(this.slept ?? 0, ms); this.wokeAt = this.progressAt = this.t; }

  tick() {
    const { sim, t } = this;
    const { world, lifter, tab } = sim;
    this.t0 ??= t;
    for (const e of world.errors.splice(0)) this.fail('wayout', `error:${e.text.replace(/\d+/g, '#').slice(0, 60)}`, `${e.text} ${e.stack.split('\n').slice(1, 3).join(' ').replace(/file:\S*\/src\//g, '')}`);
    if (world.asleep || !tab || tab.closed) return;
    const s = readScreen(tab);
    const was = this.s;
    this.started ??= s.phase === 'set' ? t : null;
    this.written(s);
    this.gap(s, tab);
    if (tab.hidden) this.deafAt = this.staleAt = this.checkAt = this.blankAt = this.goAt = null;
    else {
      this.screen(s, tab);
      this.clock(s, was);
    }
    if (this.put && this.t - this.put.at > 20 * S) { this.fail('frozen', 'unsaid', `${this.put.text}, and nothing said so`); this.put = null; }
    this.moves(s, was);
    this.owed(s, tab);
    this.s = s;
  }

  /* ---------- what is written down ---------- */

  written(s) {
    const { world, lifter } = this.sim;
    if (world.full) this.fullAt = this.t;
    if (world.kept === this.keptSeen) return;
    this.keptSeen = world.kept;
    const store = world.storage.get(STORE);
    if (store !== this.store) { this.store = store; this.saved(JSON.parse(store)); }
    const raw = world.storage.get(OPEN);
    const body = raw?.replace(/"savedAt":\d+/, '');
    if (body === this.raw) return;
    this.raw = body;
    if (!raw) return;
    const snap = JSON.parse(raw).session;
    const now = snap.log.map((r) => ({ ...r, name: shortName(r) })); // as the screen names it
    const old = this.rows;
    if (this.fullAt || (this.wokeAt && this.t - this.wokeAt < 10 * S)) return void this.catchUp(now); // nothing was written down for a while: what changed then can't be told apart
    const steps = snap.steps;
    this.steps = steps;
    this.i = snap.i;
    // the rows that were there stay as they were
    for (let k = 0; k < Math.min(old.length, now.length); k++) {
      const [a, b] = [old[k], now[k]];
      if (a.t !== b.t || a.ex !== b.ex) { this.fail('counted', 'replaced', `${rowText(a)} became ${rowText(b)}`); continue; }
      if (a.reps === b.reps && a.weight === b.weight && a.rir === b.rir) continue;
      if (!this.acted(6 * S) && this.askedAll > a.t - S) this.put = { at: this.t, reps: b.reps, text: `${rowText(a)} became ${rowText(b)}` }; // asked, no answer: the count's own number, if it says so
      else if (!this.acted(6 * S)) this.fail('frozen', 'by-itself', `${rowText(a)} became ${rowText(b)}, nothing said or pressed`);
      else if (k < old.findLastIndex((r) => r.kind === 'work')) this.fail('frozen', 'older-set', `${rowText(a)} became ${rowText(b)}, though set ${old.length} was the last`);
    }
    if (now.length < old.length) {
      const gone = old.slice(now.length);
      for (const r of gone) { const set = lifter.sets.find((x) => x.row === r.t); if (set) set.row = null; }
      if (gone.length > 1) this.fail('counted', 'lost-many', `${gone.length} sets gone: ${gone.map(rowText).join('; ')}`);
      else if (!this.acted(5 * S, (a) => ['undo'].includes(a.cmd ?? a.what))) this.fail('counted', 'lost', `${rowText(gone[0])} is gone, and he undid nothing`);
    }
    for (const r of now.slice(old.length)) this.added(r, now.length);
    if (now.length !== old.length) this.progressAt = this.t;
    this.rows = now.map((r) => ({ ...r }));
  }

  /** Take the list as it is, and pair its new rows with real sets by name, in order. */
  catchUp(now) {
    const free = this.sim.lifter.sets.filter((x) => x.row == null);
    for (const r of now.slice(this.rows.length)) { const k = free.findIndex((x) => x.name === r.name); if (k >= 0) free.splice(k, 1)[0].row = r.t; }
    if (!this.sim.world.full) this.fullAt = null;
    this.progressAt = this.t;
    this.rows = now.map((r) => ({ ...r }));
  }

  /** A new row: which real set is it? */
  added(r) {
    const { lifter } = this.sim;
    const free = lifter.sets.filter((x) => x.name === r.name && x.row == null && x.to > (this.lastTaken ?? 0) - 1);
    const mine = free.at(-1) ?? (lifter.lift?.name === r.name && this.t - lifter.lift.from > 3 * S ? lifter.lift : null);
    if (!mine) {
      const last = lifter.acts.filter((a) => (a.lands ?? a.at) <= this.t + 500).at(-1);
      const why = !this.acted(4 * S) ? 'by-itself' : last?.forCoach === false ? 'others' : last?.kind === 'press' ? 'press' : 'voice';
      if (why === 'voice' && this.t - (this.goAtT ?? 0) < 12 * S) { this.short = { r, mine: { to: this.t - 500, from: this.goAtT, asked: r.reps }, at: this.t }; return; } // a slip, or its own echo: does it ask?
      return this.fail('counted', `made-up:${why}`, `${rowText(r)} written down, and no such set was done (last: ${last?.heard ?? last?.what})`);
    }
    if (mine === lifter.lift && !this.acted(4 * S)) this.fail('counted', 'cut-off', `${rowText(r)} written down as done while he was still lifting it, nothing said or pressed`);
    mine.row = r.t;
    this.lastTaken = mine.from ?? 0;
    if (r.kind === 'work' && mine.short && mine.reps < mine.asked / 3 && r.reps >= mine.asked && mine.stopped) this.short = { r, mine, at: this.t };
  }

  /** The list of finished workouts changed. */
  saved(data) {
    const { sim } = this;
    const mine = (data.sessions ?? []).filter((x) => !sim.old.some((o) => o.at === x.at));
    const older = (data.sessions ?? []).filter((x) => sim.old.some((o) => o.at === x.at));
    if (JSON.stringify(older) !== JSON.stringify(sim.old)) this.fail('kept', 'older-touched', 'a workout from last week changed');
    this.sessions = mine;
    if (mine.length > 1) this.fail('kept', 'twice', `saved ${mine.length} times: ${mine.map((x) => `${x.name}, ${x.setsDone} sets`).join('; ')}`);
    for (const [ex, l] of Object.entries<{ weight: number, reps: number }>(data.lifts ?? {})) if (!(l.weight >= 0) || !(l.reps >= 1)) this.fail('kept', 'next-time', `${ex}: next time ${l.reps} reps at ${l.weight}`);
    this.detail = data.forRows?.[0] ?? null;
  }

  /* ---------- what is on the screen ---------- */

  screen(s, tab) {
    const since = (id, bad, ms, then) => { if (!bad) return void (this[id] = null); this[id] ??= this.t; if (this.t - this[id] >= ms) then(); };
    since('blankAt', s.where === 'blank', 1000, () => this.fail('wayout', 'blank', 'no screen is up'));
    since('goAt', s.go, 6000, () => this.fail('next', 'go-stays', 'the full-screen Go never leaves'));
    if (this.t % 2000 < 250) {
      const bad = NONSENSE.exec(allText(tab));
      if (bad) this.fail('wayout', `nonsense:${bad[0]}`, `"${bad[0]}" on the ${s.phase ?? s.where} screen: ${allText(tab).replace(/\s+/g, ' ').slice(Math.max(0, bad.index - 40), bad.index + 30)}`);
    }
    if (s.where !== 'live') return;
    if (s.phase === 'set' && !(s.exercise && s.target && s.doneShown)) this.fail('next', 'set-bare', `a set with no ${!s.exercise ? 'lift' : !s.target ? 'numbers' : 'Done'}`);
    if (s.phase === 'rest' && !(s.clock && s.nextName && s.nextTarget)) this.fail('next', 'rest-bare', `a rest with no ${!s.clock ? 'clock' : 'next set'}`);
    const wrong = s.phase === 'set' ? /\b(say|coach,) ready/i : /\b(say|coach,|press) done|\bThrough\?/i; // the big line asks for what this screen is not about
    since('staleAt', s.phase !== 'ready' && wrong.test(s.said), 2000, () => this.fail('next', 'old-line-up', `"${s.said}" is still up in a ${s.phase}`));
    since('checkAt', s.phase === 'checkin' && !s.ask && !/last set|all sets/i.test(allText(tab)), 8000, () => this.fail('next', 'checkin-empty', 'the last set is in, nothing is asked, and nothing says that he is done'));
    // it can't hear: it has to say so
    const { on } = this.sim.world;
    since('deafAt', s.phase !== 'ready' && s.mic !== 'off' && (!on.mic || !on.net), 15000, () => { if (!s.bar) this.fail('next', 'deaf-unsaid', `it hasn't heard a thing for 15 s (${on.mic ? 'no network' : 'no microphone'}), and the screen doesn't say so`); });
  }

  /* ---------- the clock ---------- */

  /** Has nobody been there for minutes? That time may be left out of every clock (ADR 0082). */
  gap(s, tab) {
    const { away } = this.sim.lifter;
    if (tab.hidden) this.hiddenAt ??= this.t; else this.hiddenAt = null;
    if (s.still || (this.hiddenAt && this.t - this.hiddenAt > 300 * S) || (away && this.t - away.from > 300 * S) || this.slept >= 300 * S) this.stoodStill = true; // that time is nobody's, and may be left out of the clock
  }

  clock(s, was) {
    if (s.where !== 'live' || !this.started || s.phase === 'ready' || s.still) return;
    const { world } = this.sim;
    const wall = this.t + world.skew;
    const shown = s.phase === 'checkin' ? secs(s.elapsed) : null;
    if (s.phase === 'checkin' && shown === null) return this.fail('clock', 'elapsed-nonsense', `the clock says ${s.elapsed}`);
    const real = (this.t - this.started) / S;
    if (shown !== null && !this.closing && !this.reopenedFrom && !this.stoodStill && Math.abs(shown - real) > 6) this.fail('clock', 'elapsed', `the clock says ${s.elapsed}, really ${Math.floor(real / 60)}:${String(Math.floor(real % 60)).padStart(2, '0')}`);
    const to = minutesTo(s.by, wall);
    if (s.phase !== 'checkin') {
      if (to === null) return this.fail('clock', 'by-nonsense', `done by: "${s.left}"`);
      if (this.forecast == null) { this.forecast = to; this.promised = this.t + to * 60000; }
      this.pastAt = to < -1.5 ? this.pastAt ?? this.t : null;
      if (this.pastAt && this.t - this.pastAt > 5 * S) this.fail('clock', 'by-past', `it says done by ${s.by}, ${Math.round(-to)} minutes ago, with ${s.total - s.done} sets to go`);
    }
    if (was?.where !== 'live') return;
    const wasTo = minutesTo(was.by, wall);
    if (s.phase !== 'checkin' && wasTo !== null && was.phase !== 'ready' && Math.abs(to - wasTo) >= 4 && !was.still && !this.acted(12 * S) && !this.wokeLately()) this.fail('clock', 'by-jumps', `done by ${was.by} became ${s.by}, nothing said or pressed`);
    if (s.phase !== 'rest') return;
    const [a, b] = [secs(was.clock), secs(s.clock)];
    if (b !== null && b > 600) this.fail('clock', 'rest-endless', `a rest of ${s.clock}`);
    if (was.phase === 'rest' && was.nextName === s.nextName && was.nextSet === s.nextSet && a !== null && b !== null && b - a > 13 && !this.acted(16 * S)) this.fail('clock', 'rest-jumps', `the rest went from ${was.clock} to ${s.clock} by itself`);
  }

  /* ---------- from one moment to the next ---------- */

  moves(s, was) {
    this.phaseAt ??= this.t;
    if (!was || s.where !== 'live') return;
    const { lifter, world } = this.sim;
    if (was.phase !== s.phase && s.phase !== 'set') this.phaseAt = this.t;
    const go = s.phase === 'set' && (was.phase === 'rest' || was.phase === 'ready') && was.where === 'live';
    if (s.key !== was.key) this.progressAt = this.t;
    if (go) {
      this.goAtT = this.t;
      const gone = lifter.away && this.t - lifter.away.from > 5 * S;
      if (gone && !this.acted(8 * S)) {
        const fresh = !this.rows.some((r) => r.name === s.exercise);
        const ready = lifter.acts.some((a) => a.cmd === 'ready' && a.at > this.phaseAt); // he had said that he was: then it is a rest like any other
        this.fail('nobody', fresh && !ready && !this.fullAt ? 'new-lift' : this.gated ? 'new-weight' : 'same-lift', `"Go" ${Math.round((this.t - lifter.away.from) / S)} s after he left the room: ${s.exercise}, ${s.label}`);
      }
      const p = lifter.paused;
      if (p && !p.over && p.row.got.size && this.t - p.lands > 1500 && !lifter.acts.some((x) => x.at > p.lands && (x.lands ?? x.at) <= this.t + 500 && x.forCoach !== false)) this.fail('pause', 'starts-again', `"${p.what}" ${Math.round((this.t - p.lands) / S)} s ago, and the next set started by itself`);
    }
    // a rest that ends well before its time, with nobody asking
    if (was.phase === 'rest' && go && !was.gate && secs(was.clock) > 4 && !this.acted(8 * S) && !this.wokeLately()) this.fail('clock', 'rest-cut', `the rest ended with ${was.clock} on the clock, nobody asked`);
    // here, awake, doing as the screen says, and nothing moves
    const busy = s.gate && lifter.m.setup && this.t - lifter.m.at < lifter.m.setup * S; // still at the weights
    if (go && lifter.here && (this.busy || was.gate || was.phase === 'ready') && !this.acted(8 * S, (a) => !['start', 'resume'].includes(a.what))) this.fail('nobody', this.wokeAt && this.t - this.wokeAt < 10 * S ? 'after-sleep' : this.t - this.phaseAt < 230 * S ? 'started-itself' : 'still-setting-up', `"Go" ${Math.round((this.t - this.phaseAt) / S)} s into the wait, before he said ready: ${s.exercise}, ${s.label}`);
    this.busy = busy;
    if (busy || !lifter.here || lifter.lift || this.sim.tab.hidden || lifter.wants === 'stop') this.progressAt = Math.max(this.progressAt, this.t - 60 * S);
    if (this.t - this.progressAt > 300 * S) this.fail('next', `stuck:${s.phase}`, `five minutes in ${s.phase} doing what the screen says: "${s.wait || s.label || s.clock}"`);
  }

  wokeLately() { return this.wokeAt && this.t - this.wokeAt < 3 * S; }

  /* ---------- what he said, and what came of it ---------- */

  owed(s, tab) {
    const { lifter, world } = this.sim;
    for (const a of lifter.acts.slice(this.lookedAt ?? 0)) if (a.kind === 'said') this.lines.push({ a, before: null });
    this.lookedAt = lifter.acts.length;
    for (const l of this.lines) {
      const { a } = l;
      if (l.over || this.t < a.lands - 500) continue;
      l.before ??= { at: this.t, key: s.key, rows: this.rows.length, says: world.says.length, words: s.words, said: s.said, ask: s.ask, target: s.nextTarget || s.target, counting: s.counting, exercise: s.exercise, row: this.rows.at(-1), asks: world.asks.length, i: this.i, last: JSON.stringify(this.rows.at(-1)), left: s.clock, over: world.speaking };
      const landed = a.row.got.has(tab) && !tab.hidden;
      if (this.t < a.lands + (a.cmd === 'left' ? 11 : ['finish', 'resume', 'usual', 'answer', 'skiplift'].includes(a.cmd) ? 6 : 3) * S || (this.t < a.lands + 15 * S && world.asks.some((q) => q.at >= a.lands && !q.back && world.on.coach))) continue; // it may still be thinking
      l.over = true;
      if (!landed || world.asleep || !lifter.here) continue;
      this.answered(l, s);
    }
    this.lines = this.lines.filter((l) => !l.over);
  }

  answered({ a, before }, s) {
    const { world, lifter } = this.sim;
    const phase = a.screen?.phase;
    const spoke = world.says.slice(before.says).length > 0;
    const moved = s.key !== before.key || this.rows.length !== before.rows;
    const any = moved || spoke || world.asks.length > before.asks || s.said !== before.said || s.words !== before.words || s.target !== before.target || s.counting !== before.counting || s.exercise !== before.exercise || (s.nextTarget && s.nextTarget !== before.target);
    if (a.cmd === 'others') {
      const other = lifter.acts.some((x) => x !== a && x.forCoach !== false && x.at > a.at - 8 * S && x.at < this.t);
      if (!other && (this.rows.length !== before.rows || (s.key !== before.key && secs(before.left) > 5) || JSON.stringify(this.rows.at(-1)) !== before.last)) this.fail('others', 'acted-on', `"${a.heard}" in the background moved the workout: ${before.key} to ${s.key}`);
      return;
    }
    if (lifter.acts.some((x) => x !== a && x.forCoach !== false && x.at > a.at && (x.lands ?? x.at) <= this.t)) return; // he has said or pressed something else since
    const over = before.over ? ':over-the-coach' : ''; // the coach was talking as it landed
    const nudge = /coach/i.test(s.bar) || /^Say “coach/.test(s.said);
    if (a.cmd === 'done' && phase === 'set' && before.key === s.key && !this.wrongTab() && !world.says.slice(before.says).some((x) => /Tell me again/.test(x.text))) this.fail('answers', `done${over}`, `"${a.heard}" heard whole, and the set is still on`);
    else if (a.cmd === 'ready' && ['ready', 'rest'].includes(phase) && !moved && s.phase === phase && !s.paused && !(spoke && world.on.voice)) this.fail('answers', world.on.voice ? `ready${over}` : 'ready-only-spoken', `"${a.heard}" heard whole, and nothing starts`);
    else if (a.cmd === 'left' && before.ask && s.ask && s.key === before.key) this.fail('answers', `left${over}`, `"${a.heard}" heard whole, and it still asks how many were left`);
    else if (['ask', 'weight', 'repsby', 'poundsby', 'skiplift', 'more', 'skip', 'finish', 'used', 'undo', 'resume', 'gotthem', 'count', 'pace', 'usual', 'answer'].includes(a.cmd) && !(phase === 'set' && ['skip', 'more'].includes(a.cmd)) && !any && !(world.on.voice === false)) this.fail('answers', `${a.cmd}${over}`, `"${a.heard}" in ${phase === 'ready' ? 'the setup' : `a ${phase}`}: nothing seen or heard`);
    if (a.kind === 'said' && a.heard !== a.what && !/^\W*(hey |okay )?coach/i.test(a.heard) && /\b(done|ready)\b/i.test(a.heard) && !moved && !spoke && !nudge) this.fail('answers', 'no-name', `"${a.heard}" with no "coach": no hint of what is missing`);
    const last = this.rows.at(-1);
    if (a.cmd === 'left' && a.n != null && !this.fullAt && before.row && last?.t === before.row.t && last.kind === 'work') { // how many were left in the tank
      if (last.reps !== before.row.reps) this.fail('true', 'left-as-reps', `he said ${a.n} were left ("${a.heard}"), and ${rowText(before.row)} became ${rowText(last)}`);
      else if (last.rir !== null && last.rir !== a.n) this.fail('true', 'left', `he said ${a.n} were left ("${a.heard}"), and ${rowText(last)} was written down`);
    }
    if (a.n != null && !this.fullAt && ['done', 'count'].includes(a.cmd) && !world.says.slice(before.says).some((x) => /How many in all/.test(x.text))) { // asked again, his next answer counts
      const r = this.rows.findLast((x) => x.kind === 'work');
      if (r && this.rows.at(-1) === r && r.reps !== a.n) this.fail('true', 'reps', `he said ${a.n}, and ${rowText(r)} was written down ("${a.heard}")`);
    }
    if (a.cmd === 'repsby' && a.heard === a.what && !this.fullAt && before.row?.kind === 'work' && phase === 'rest') {
      const want = Math.max(1, before.row.reps + a.n);
      if (last?.t === before.row.t && last.reps !== want) this.fail('true', 'reps-by', `"${a.heard}" after ${rowText(before.row)}, and ${rowText(last)} is written down`);
    }
    if (a.cmd === 'poundsby' && a.heard === a.what && ['rest', 'ready'].includes(phase) && s.phase === phase) {
      const [was, now] = [targetOf(before.target).weight, targetOf(s.nextTarget || s.target).weight];
      if (was && !world.says.slice(before.says).length && Math.sign(now - was) !== Math.sign(a.n)) this.fail('true', 'pounds-by', `"${a.heard}" at ${was} lb, the next set stays at ${now}, and nothing says why`);
      else if (was && now !== was && Math.sign(now - was) !== Math.sign(a.n)) this.fail('true', 'pounds-by', `"${a.heard}" at ${was} lb made it ${now}`);
    }
    if (a.cmd === 'used' && !this.fullAt) {
      const r = this.rows.findLast((x) => x.kind === 'work');
      if (r && this.rows.at(-1) === r && Math.abs(r.weight - a.n) > 5 && !world.asks.some((q) => q.at >= before.at) && world.on.coach) this.fail('true', 'weight', `he said he used ${a.n}, and ${rowText(r)} is written down`);
    }
    if (a.cmd === 'pause' && a.heard === a.what) { if (!s.paused && !s.still && s.phase !== 'set' && !moved) this.fail('pause', 'not-heard', `"${a.heard}" in a ${phase}, and the clock goes on`); }
  }

  wrongTab() { return this.sim.world.tabs.length > 1; }

  /* ---------- the voice ---------- */

  spoken(row) {
    const { sim } = this;
    const { text } = row;
    const { tab, world } = sim;
    this.trail.push({ at: this.t, who: 'coach', text });
    if (this.put && text.startsWith(`I'll put ${this.put.reps} `)) this.put = null;
    if (/get them all/.test(text)) this.askedAll = this.t; // a quick done, asked about
    if (NONSENSE.test(text)) this.fail('wayout', 'nonsense-said', `it says: "${text}"`);
    if (!tab || tab.closed || row.tab !== tab || tab.hidden) { if (row.tab !== tab && world.tabs.includes(row.tab) && this.started) this.fail('agree', 'two-voices', `the tab behind says: "${text}"`); return; }
    const s = readScreen(tab);
    if (s.where !== 'live') return;
    // sets, reps and weights in the coach's own lines, against what is up
    const inRest = s.phase === 'rest';
    const target = targetOf(inRest ? s.nextTarget : s.target);
    const label = inRest ? s.nextSet : s.label;
    if (/^Go\b/.test(text) && s.phase !== 'set') this.fail('agree', 'go-in-rest', `it says "${text}" while the screen is on ${s.phase}`);
    const rest = /^Rest (\d+)\./.exec(text);
    if (rest && !inRest) this.fail('agree', 'rest-in-set', `it says "${text}" while the screen is on ${s.phase}`);
    const set = /\b(?:Set|set|Warm-up|warm-up) (\d+) of (\d+)[,.] (\d+) reps?/.exec(text) ?? /\bset (\d+) of (\d+), (\d+) reps?/i.exec(text);
    if (set && !['checkin', 'done'].includes(s.phase)) {
      const up = /(\d+) of (\d+)/.exec(label);
      if (up && (up[1] !== set[1] || up[2] !== set[2])) this.fail('agree', 'set', `it says set ${set[1]} of ${set[2]}, the screen ${label}: "${text}"`);
      else if (target.reps !== null && target.reps !== Number(set[3])) this.fail('agree', 'reps', `it says ${set[3]} reps, the screen ${target.reps}: "${text}"`);
    }
    if (/^(Same lift|New lift|Switch lift|Go|First up)/.test(text)) {
      const w = /(\d+(?:\.\d+)?) pounds?/.exec(text);
      if (w && target.weight && Number(w[1]) !== target.weight) this.fail('agree', 'weight', `it says ${w[1]} pounds, the screen ${target.weight}: "${text}"`);
    }
  }

  /* ---------- odd, though no rule broke: for the critics to judge ---------- */

  /** What a person might find strange about this workout, each as a number and the moment it was at its worst. */
  odd() {
    const { world, lifter } = this.sim;
    const out: Loose = {};
    const most = (k, n, at, what) => { if (n > (out[k]?.n ?? 0)) out[k] = { n, at: this.mins(at), t: at, what }; };
    const says = world.says.filter((x) => x.at >= this.t0);
    says.forEach((x, i) => {
      const before = says.slice(0, i).filter((y) => x.at - y.at < 45 * S);
      const same = before.filter((y) => y.text === x.text && y.text.length > 12).length;
      most('says the same thing again', same, x.at, x.text);
      most('talks a lot in one minute', before.reduce((t, y) => t + ((y.end ?? y.at) - y.at) / S, 0) + ((x.end ?? x.at) - x.at) / S > 34 ? before.length + 1 : 0, x.at, x.text);
    });
    const cuts = says.filter((x) => x.cut);
    cuts.forEach((x, i) => most('is cut off again and again', cuts.slice(0, i + 1).filter((y) => x.at - y.at < 60 * S).length - 1, x.at, x.text));
    const his = lifter.acts.filter((a) => a.kind === 'said' && a.forCoach);
    his.forEach((a, i) => most('has to be told again', his.slice(0, i).filter((b) => a.at - b.at < 30 * S && b.cmd === a.cmd && ['done', 'ready'].includes(a.cmd)).length, a.at, a.heard));
    const begun = this.started ?? Infinity;
    most('talks long before the first set', Math.round(says.filter((x) => x.at < begun).reduce((t, y) => t + Math.min(30, ((y.end ?? y.at) - y.at) / S), 0) / 10) - 3, says[1]?.at, says[1]?.text);
    for (const x of says) {
      if (/minutes? behind/.test(x.text)) most('calls him late early on', Math.max(0, 8 - (x.at - begun) / 60000), x.at, x.text);
      const n = Number(/^Workout done\. (\d+) sets?/.exec(x.text)?.[1] ?? NaN);
      if (n < 4) most('sums up almost nothing', 4 - n, x.at, x.text);
    }
    for (const a of his) {
      const got = says.find((x) => x.at > a.lands - 1500 && !x.cut);
      if (got && ['ask', 'weight'].includes(a.cmd)) most('takes long to answer', Math.max(0, (got.at - a.lands) / S - 5), a.at, `"${a.heard}" ... "${got.text}"`);
    }
    return out;
  }

  /* ---------- the end ---------- */

  end() {
    const { sim } = this;
    const { lifter, world, tab } = sim;
    const at: Partial<ReturnType<typeof readScreen>> = tab && !tab.closed ? readScreen(tab) : { where: 'closed' } as const;
    const log = this.rows.filter((r) => r.kind === 'work');
    if (!lifter.over) return this.fail('wayout', `no-end:${at.phase ?? at.where}`, `Finish pressed ${lifter.outTries ?? 0} times, and the workout is still on: ${at.phase ?? at.where}`);
    if (at.where !== 'summary') return;
    const one = this.sessions?.[0];
    if (!log.length) { if (one) this.fail('kept', 'empty', 'a workout with no sets was saved'); return; }
    if (!one) { if (!world.storage.get(OPEN)) this.fail('kept', 'gone', `${log.length} sets done, no room to save them, and the workout still open is thrown away`); if (!/^Not saved/.test(at.saved)) this.fail('kept', 'not-saved', `${log.length} sets done, nothing saved, and the screen says "${at.saved}"`); return; }
    if (/^Not saved/.test(at.saved)) this.fail('kept', 'says-not-saved', 'it is saved, and the screen says that it is not');
    if (one.setsDone !== log.length) this.fail('kept', 'sets', `${log.length} sets written down, ${one.setsDone} saved`);
    const same = (a, b) => a.ex === b.ex && a.reps === b.reps && a.weight === b.weight && a.rir === b.rir;
    const kept = this.detail?.log?.filter((r) => r.kind === 'work');
    if (kept && !(kept.length === log.length && kept.every((r, k) => same(r, log[k])))) this.fail('kept', 'differs', `the saved sets are not the ones written down: ${log.flatMap((r, k) => (kept[k] && same(r, kept[k]) ? [] : [`${rowText(r)}, saved as ${kept[k] ? `${kept[k].reps} at ${kept[k].weight}, ${kept[k].rir} left` : 'nothing'}`])).join('; ')}`);
    const told = lifter.sets.filter((x) => x.row != null && !/Warm-up/i.test(x.label)).length;
    if (told > one.setsDone) this.fail('counted', 'lost-at-end', `${told} sets done and written down, ${one.setsDone} saved`);
    if (this.short) { const r = this.rows.find((x) => x.t === this.short.r.t); if (r && r.reps >= this.short.mine.asked && !(this.askedAll > this.short.mine.to)) this.fail('true', 'short-set', `"done" ${Math.round((this.short.mine.to - this.short.mine.from) / S)} s in saved as ${rowText(r)}`); }
    const real = (this.t - (this.started ?? this.t)) / 60000;
    if (!sim.faults.length && this.forecast && Math.abs(real - this.forecast) > Math.max(5, this.forecast * 0.25)) this.fail('clock', 'forecast', `at the first set it said ${Math.round(this.forecast)} min to go, and with nothing going wrong it took ${Math.round(real)}`);
    if (!this.reopenedFrom && !this.stoodStill && Math.abs(one.minutes - real) > 2) this.fail('clock', 'length', `saved as ${one.minutes} min, really ${Math.round(real)}`);
  }
}
