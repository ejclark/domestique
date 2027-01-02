/** One made-up workout from start to finish: a seed, a plan and a list of faults in, what broke out. Same in, same out. */
import { World, STEP } from './world.mts';
import { Lifter } from './lifter.mts';
import { FAULTS, rollFaults } from './faults.mts';
import { Watch } from './rules.mts';
import { dice } from './dice.mts';

/** Longest a workout may take before the lifter gives up and presses Finish, minutes. */
const LONG_MIN = 100;
const KEY = 'domestique:strength:v2';

/** The kinds of workout tried: the easy day he starts with, a full day, supersets or not. */
export function rollPlan(d) {
  return { day: d.pick('day', ['easy', 'easy', 'f3a', 'f3b', 'f3c']), superset: d.chance('superset', 0.5), short: d.chance('short', 0.6), echo: d.chance('echo', 0.3), follows: d.chance('follows', 0.7), usual: d.pick('usual', ['set', 'set', 'told', 'one', 'light', 'shy']), sore: d.pick('sore', ['no', 'no', 'no', 'no', 'ready', 'where']) };
}

/** A sensible coach: short, and it fills the fields the way the real one is asked to. */
function coach({ said, situation }) {
  const t = said.toLowerCase();
  const left = /\b(one|two|three)\b(?= left| in the tank|$)/.exec(t);
  const last = [...situation.matchAll(/^(\d+)\. .*, set \d/gm)].at(-1);
  if (left && last) return { say: 'Noted.', sets: [{ n: Number(last[1]), reps: null, left: ['one', 'two', 'three'].indexOf(left[1]) + 1 }] };
  if (/heavy|lighter/.test(t)) return { say: 'Then we go lighter.', weight: 'lighter' };
  if (/easy|heavier/.test(t)) return { say: 'Then we go up.', weight: 'heavier' };
  if (/carry on|fine/.test(t)) return { say: 'Good. On we go.', act: 'resume' };
  if (/how much longer/.test(t)) return { say: 'Look at the top left for the minutes.' };
  if (/bigger|hard to read/.test(t)) return { say: "Got it, that's in the report.", feedback: true };
  return { say: 'Elbows in, wrists straight, and take your time.' };
}

export class Sim { declare sleptAt: number; declare wake: number;
  declare until: string; declare seed: any; declare dice: any; declare plan: any; declare faults: any[]; declare world: any;
  declare lifter: any; declare jobs: any[]; declare struck: any[]; declare trace: any; declare old: any;
  declare watch: any; declare gone: number; declare reopen: any; declare keptAt: number; declare seenMoment: any;
  declare lastName: any; declare leaving: any;
  /** @param o until: stop as soon as this breaks, "rule:key" */
  constructor({ seed, plan = null, faults = null, only = null, until = null, trace = null }: {seed: number|string, plan?: Loose, faults?: Loose[], only?: string[]|null, until?: string|null, trace?: ((line: string) => void)|null}) {
    this.until = until;
    this.seed = seed;
    this.dice = dice(seed);
    this.plan = plan ?? rollPlan(this.dice);
    this.faults = faults ?? rollFaults(this.dice, { only });
    this.world = new World({ echo: this.plan.echo, coach, roll: this.dice });
    this.lifter = new Lifter(this.world, this.dice, this.plan);
    this.jobs = [];
    this.struck = [];
    this.trace = trace;
    this.old = [{ dayId: 'f3a', name: 'Day A', at: this.world.t - 5 * 86400000, coached: true, minutes: 40, setsDone: 20, setsPlanned: 22, reps: 190, upCount: 1, lifts: [] }]; // a workout from last week, which nothing here may touch
    const day = this.plan.day;
    this.world.search = `?look=${day}`;
    this.world.storage.set(KEY, JSON.stringify({ startAt: this.world.t - 6 * 86400000, superset: this.plan.superset, short: this.plan.short, sessions: this.old, lifts: {}, ...(this.plan.usual === 'set' && { usual: { at: this.world.t - 5 * 86400000, weights: { 'db-bench': 30, row: 25 } } }) }));
    this.watch = new Watch(this);
  }

  get tab() { return this.lifter.tab; }

  /* ---------- what a fault may ask for ---------- */
  later(sec, fn) { this.jobs.push({ at: this.world.t + sec * 1000, fn }); }
  when(test, forSec, fn) { this.jobs.push({ at: this.world.t, till: this.world.t + forSec * 1000, test, fn }); }
  onSaid(cmd, fn) { const from = this.lifter.acts.length; this.when(() => this.lifter.acts.slice(from).some((a) => a.cmd === cmd), 240, () => fn(this.lifter.acts.slice(from).find((a) => a.cmd === cmd))); }
  onMoment(phase, fn) { const was = this.lifter.m.name; this.when(() => this.lifter.m.phase === phase && this.lifter.m.name !== was, 240, fn); }
  off(what, sec) { this.world.on[what] = false; this.later(sec, () => { this.world.on[what] = true; }); }

  /** The page is loaded again, and he presses Resume after a while. */
  async reload(wait) {
    const { tab, lifter } = this;
    if (!tab) return;
    this.watch.closed(tab);
    if (lifter.lift) lifter.stopLift(true);
    lifter.m = { ...lifter.m, key: null, lifted: null }; // back in it, he does that set again
    if (wait > 60) { // the page is really gone for a while
      lifter.away = { from: this.world.t, till: this.world.t + wait * 1000 };
      this.gone = this.world.t + wait * 1000;
      this.world.close(tab);
      this.reopen = tab;
      return;
    }
    lifter.pickWait = wait;
    lifter.pickAt = null;
    await tab.load();
    this.watch.opened(tab);
  }

  /** As tools/local/page.ts does it: at a rest with nobody talking, and back in by the page's own Resume. */
  update() {
    const free = () => { const s = this.lifter.s; return s?.phase === 'rest' && !s.sheet && !this.world.speaking && this.world.t >= this.lifter.busyTill && !this.tab.byId['buddy-bar'].hidden && !['hearing', 'thinking', 'talking', 'feedback'].includes(this.tab.byId['buddy-bar'].dataset.state) && this.world.kept !== this.keptAt; };
    this.keptAt = this.world.kept;
    this.when(free, 600, async () => {
      const { tab } = this;
      const deaf = tab.byId['buddy-mic'].dataset.state === 'off';
      this.watch.closed(tab, true);
      await tab.load();
      this.watch.opened(tab);
      if (tab.byId['open-lift'].shown) tab.press(tab.byId['open-go']);
      if (deaf && tab.byId['buddy-bar'].shown) tab.press(tab.byId['buddy-mic']);
      this.lifter.acts.push({ at: this.world.t, kind: 'update', what: 'update', ok: true });
    });
  }

  async second(go) {
    const first = this.tab;
    first.hide(true);
    const tab = await this.world.open();
    this.watch.opened(tab);
    if (go) { this.lifter.tab = tab; this.lifter.pickAt = null; this.lifter.pickWait = 3; } else this.later(4, () => { this.world.close(tab); first.hide(false); });
  }

  async work() {
    const { t } = this.world;
    for (const j of [...this.jobs]) {
      if (t < j.at || (j.test && !j.test() && t < j.till)) continue;
      this.jobs.splice(this.jobs.indexOf(j), 1);
      if (!j.test || j.test()) await j.fn();
    }
  }

  async strike() {
    const { m } = this.lifter;
    if (m.name && m.key !== this.seenMoment) {
      this.seenMoment = m.key;
      if (m.name !== this.lastName) {
        this.lastName = m.name;
        for (const f of this.faults) if (f.at === m.name && !this.struck.includes(f)) {
          this.struck.push(f);
          this.later(f.after, async () => {
            if (this.lifter.over || this.lifter.away || this.world.asleep) return;
            this.trace?.(`!! ${f.kind}: ${FAULTS[f.kind].says(f)}`);
            await FAULTS[f.kind].do(this, f);
          });
        }
      }
    }
  }

  async run(): Promise<{seed: number|string, plan: Loose, faults: Loose[], struck: number, broke: Loose[], odd: ReturnType<Watch['odd']>, minutes: number, sets: number, over: boolean}> {
    const { world, lifter } = this;
    const t0 = world.t;
    lifter.tab = await world.open();
    this.watch.opened(lifter.tab);
    let end = t0 + LONG_MIN * 60000;
    let calm = 0; // seconds after it is over: late lines and late saves
    while (calm < 25000 && world.t < end + 300000) {
      if (this.gone && !world.tabs.length) { end += this.gone - world.t; world.t = this.gone; } // no page is open: nothing to play
      if (world.asleep && world.t >= this.wake) { world.asleep = false; this.watch.woke(world.t - this.sleptAt); } // before the step: the page catches up first
      await world.step();
      if (this.gone && world.t >= this.gone) {
        this.gone = null;
        lifter.tab = await world.open();
        this.watch.opened(lifter.tab);
      }
      await this.work();
      if (!this.gone) {
        lifter.tick();
        await this.strike();
        if (this.leaving && world.t > this.leaving.lands + 6000 && !lifter.over) { this.leaving = null; lifter.wants = 'stop'; }
      }
      this.watch.tick();
      if (world.t >= end) lifter.wants = 'stop';
      if (lifter.over) calm += STEP;
      if (lifter.outTries > 8) break;
      if (this.until && this.watch.seen.has(this.until)) break;
    }
    this.watch.end();
    for (const tab of [...world.tabs]) world.close(tab);
    return { seed: this.seed, plan: this.plan, faults: this.faults, struck: this.struck.length, broke: this.watch.broke, odd: this.watch.odd(), minutes: Math.round((world.t - t0) / 60000), sets: lifter.sets.length, over: lifter.over };
  }
}

export const play = (o) => new Sim(o).run();
