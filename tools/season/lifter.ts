/**
 * A made-up lifter: a body that gets stronger, tired and sore by a few stated rules (numbers.ts), and habits: what they do
 * when the screen says 10 reps, what they answer, which days they miss. Nobody real: every trait is drawn from a seed.
 *
 * Strength is kept per lift as the load they could lift ten times fresh, in the app's own unit for that lift plus what they
 * carry of themselves. What the app asks and does with the answers is never in this file: season.ts asks the app.
 */
import { chance } from './chance.ts';
import { numbers } from './numbers.ts';

/**
 * What a lift moves besides the number on it, in that lift's own unit: the lifter on the legs, an arm on a raise, a shin and the
 * bar of the leg attachment (guesses for a made-up 170 lb body; NUMBERS.body scales them all).
 */
const BODY = { 'leg-extension': 15, 'leg-curl': 15, 'lateral-raise': 4, 'lean-lateral-raise': 4, 'rear-delt-fly': 4, curl: 2, 'hammer-curl': 2, 'incline-curl': 2, triceps: 4, kickback: 2, 'db-bench': 4, 'incline-press': 4, 'close-press': 4, 'floor-press': 4, 'split-squat': 60, 'rfe-split-squat': 60, 'rfe-1half': 60, 'reverse-lunge': 60, 'goblet-squat': 110, 'db-squat': 55, rdl: 35, 'sl-rdl': 70, 'ez-rdl': 70, 'db-hip-thrust': 80, 'ez-hip-thrust': 80, 'calf-raise': 150 };
/** What a bodyweight lift moves: all of them, and how many they have in them the first time (a guess: few). Only their own strength changes it. */
const HANGS = { 'pull-up': { moves: 170, first: 5 }, 'chin-up': { moves: 170, first: 6 }, 'push-up': { moves: 110, first: 14 }, 'glute-bridge': { moves: 100, first: 24 } };
/** A lift the program swaps in: how strong they are on it beside a lift they already do (guesses; NUMBERS.alike scales them). */
const LIKE = {
  'lean-lateral-raise': ['lateral-raise', 0.85], kickback: ['triceps', 0.5], 'skull-crusher': ['triceps', 2], 'incline-curl': ['curl', 0.85],
  'ez-curl': ['hammer-curl', 2], 'ez-row': ['row', 2], 'ez-floor-press': ['db-bench', 2.1], 'ez-rdl': ['rdl', 2.1], 'ez-hip-thrust': ['db-hip-thrust', 1.4],
  'split-squat': ['db-squat', 0.75], 'rfe-split-squat': ['split-squat', 0.8], 'rfe-1half': ['split-squat', 0.65], 'rear-delt-fly': ['lateral-raise', 1],
  'floor-press': ['db-bench', 1.02], 'ez-ohp': ['incline-press', 1.6], ohp: ['incline-press', 0.75], 'seated-ohp': ['incline-press', 0.8], 'goblet-squat': ['db-squat', 1.5], 'preacher-curl': ['hammer-curl', 1.8], 'ez-reverse-curl': ['hammer-curl', 1.5],
  'band-row': ['row', 0.05], 'band-curl': ['curl', 0.09], 'band-lateral-raise': ['lateral-raise', 0.16], 'face-pull': ['band-pull-apart', 1.1],
};
/** Bands as a load. A guess. */
const BAND = [0, 1, 1.6, 2.4];

/** Draw a lifter. @param set traits to fix, for a lifter with a name (people.ts) @param change numbers to change */
export function draw(seed: number|string, set: Loose = {}, change: Record<string, number> = {}) {
  const c = chance(seed);
  const n = numbers(change);
  return {
    seed, n, change,
    gain: Math.min(0.9, Math.exp(Math.log(n.gainMid) + n.gainSpread * c.bell('gain'))),
    // reps left on the first set of the first day, at the weight and reps the app starts with: 2 or 3 is what it aims for
    spare: c.one([[-3, 0.2], [2.5, 0.4], [8, 0.4]], 'spare') + c.bell('spare', 'own'),
    does: c.one([['asked', 0.5], ['tank', 0.3], ['grind', 0.2]], 'does'), // the reps on screen; as many as leave two; as many as there are
    tells: c.one([['honest', 0.55], ['two', 0.3], ['nothing', 0.15]], 'tells'),
    taps: c.of('taps') < 0.5, // takes the heavier weight when the page offers it
    misses: c.one([['few', 0.6], ['one a week', 0.4]], 'misses'),
    away: c.one([[0, 0.65], [7, 0.25], [15, 0.1]], 'away'), // days in a row with no lift and the phone in a pocket
    awayFrom: 10 + Math.floor(c.of('awayFrom') * 32), // counted from the first Monday
    badNights: c.one([[0.1, 0.75], [0.45, 0.25]], 'nights'),
    weekend: c.of('weekend') < 0.6,
    bonus: c.of('bonus') < 0.4,
    easy: c.of('easy') < 0.6, // takes the easy day when it is offered on top
    told: c.of('told') < 0.5, // knows what they usually lift, and says so when asked
    pace: 0.8 + 0.8 * c.of('pace'), // how long setting up takes them, beside the usual
    leaves: c.of('leaves') < 0.1 ? 35 : null, // has to stop after this many minutes
    early: c.of('early') < 0.15, // does Monday's workout on the Sunday before, now and then
    openedBefore: Math.floor(c.of('opened') * 15), // days before the first Monday the app was first opened
    noise: true,
    ...set,
  };
}

/** Reps to failure at a load for someone whose ten-rep load is `ten`. */
export const repsAt = (ten, load, curve) => (load <= 0 ? 99 : curve * (ten / load - 1) + 10 * (ten / load));
/** The ten-rep load of someone who fails after `reps` at `load`. */
export const tenFrom = (reps, load, curve) => (load * (curve + reps)) / (curve + 10);

/** The body behind the habits. @param {ReturnType<typeof draw>} who @param {{EXERCISES: object, DAYS: object, SPLITS: object}} R the app's rules, for its lifts and first weights */
export class Body {
  declare who: any; declare R: any; declare n: any; declare c: any; declare ten: any; declare gained: any; declare did: any;
  declare tiredOf: any; declare acute: any; declare first: any; declare day: number; declare bad: boolean;
  declare today: number; declare work: any;
  constructor(who, R) {
    Object.assign(this, { who, R, n: who.n, c: chance(who.seed) });
    this.ten = {}; // fresh, on the first day
    this.gained = {}; // share on top of it, per lift
    this.did = {}; // when each lift was last done, and how often
    this.tiredOf = {}; // per muscle, from days before
    this.acute = {}; // per muscle, from the sets just done
    this.first = Object.fromEntries([...R.SPLITS[4].days, 'bonus', 'easy'].reverse().flatMap((d) => R.DAYS[d].items.map((it) => [it.ex, it])));
  }

  /** The load on the body for the app's number. */
  load(ex, weight) {
    const e = this.R.EXERCISES[ex];
    if (HANGS[ex]) return HANGS[ex].moves * this.n.body;
    if (e.load === 'body') return 1;
    if (e.load === 'band') return BAND[weight] ?? 1;
    return weight + (BODY[ex] ?? 0) * this.n.body;
  }

  /** Their ten-rep load the first time anyone asks for a lift. */
  start(ex) {
    if (this.ten[ex]) return this.ten[ex];
    const own = this.first[ex];
    const like = LIKE[ex];
    const wobble = this.who.noise ? 1.5 * this.c.bell('lift', ex) : 0;
    if (HANGS[ex]) this.ten[ex] = tenFrom(Math.max(1, HANGS[ex].first + (this.who.pulls ?? 0) + wobble), this.load(ex, 0), this.n.curve);
    else if (own) this.ten[ex] = tenFrom(Math.max(1, own.reps + this.who.spare + wobble), this.load(ex, own.weight), this.n.curve);
    else if (like) this.ten[ex] = Math.max(0.5, (this.start(like[0]) - this.load(like[0], 0)) * like[1] * this.n.alike + this.load(ex, 0));
    else throw new Error(`the made-up lifter has never seen ${ex}: say in LIKE how strong they are on it`);
    return this.ten[ex];
  }

  /** What they could lift ten times on a usual day now, themselves included where they are part of the load: what "stronger" means here. */
  strength(ex) {
    return this.start(ex) * (1 + (this.gained[ex] ?? 0));
  }

  /** The weight that would fit them on a usual day: ten reps, with two more in the tank. In the app's number. */
  fits(ex) {
    return (this.strength(ex) * (this.n.curve + 10)) / (this.n.curve + 12) - this.load(ex, 0);
  }

  /** What they'd answer to "what do you usually lift?": near enough, for the lifts they know. */
  usual(list) {
    return Object.fromEntries(list.filter((ex) => !this.who.noise || this.c.of('knows', ex) < 0.7).map((ex) => [ex, this.fits(ex) * (this.who.noise ? 1 + 0.05 * this.c.bell('recalls', ex) : 1)]));
  }

  muscles(ex) {
    const e = this.R.EXERCISES[ex];
    return [...e.muscles.map((m) => [m, 1]), ...e.also.map((m) => [m, this.n.helper])];
  }

  /** A new morning. @param day days since the start */
  wake(day: number) {
    this.day = day;
    this.bad = this.c.of('night', day) < this.who.badNights;
    this.today = (1 + (this.who.noise ? this.n.dayNoise * this.c.bell('day', day) : 0)) * (this.bad && this.who.noise ? 1 - this.n.badNight : 1);
    for (const m of Object.keys(this.tiredOf)) this.tiredOf[m] *= Math.exp(-1 / this.n.recover);
    this.acute = {};
    this.work = {};
  }

  /** Reps to failure right now. @param t seconds into the workout */
  could(ex: string, weight: number, t: number) {
    let left = this.today;
    for (const [m, share] of this.muscles(ex)) {
      const a = this.acute[m];
      left -= share * ((a ? a.much * Math.exp(-(t - a.at) / this.n.setRest) : 0) + (this.tiredOf[m] ?? 0));
    }
    return repsAt(this.start(ex) * (1 + (this.gained[ex] ?? 0)) * Math.max(0.3, left), this.load(ex, weight), this.n.curve);
  }

  /** A set was done: what it costs, and what it will be worth. @param spare reps they had left */
  spend(ex, spare: number, t) {
    const hard = this.n.easySet ** (Math.max(0, spare) / 2.5);
    for (const [m, share] of this.muscles(ex)) {
      const a = this.acute[m];
      this.acute[m] = { at: t, much: (a ? a.much * Math.exp(-(t - a.at) / this.n.setRest) : 0) + this.n.setCost * hard * share };
    }
    const w = (this.work[ex] ??= { effect: 0, hard: 0 });
    w.effect += Math.max(0.05, 1 - this.n.farSet * Math.max(0, spare - 3));
    w.hard += hard;
  }

  /** The workout is over: they are tired, and a little stronger for the next one. */
  rest() {
    const { n, who, day } = this;
    const gains: Loose = {};
    for (const [ex, w] of Object.entries(this.work)) {
      const d = this.did[ex];
      const newness = d ? Math.min(1, Math.max(0, (day - d.day - 7) / (n.soreFades - 7))) : 1;
      for (const [m, share] of this.muscles(ex)) this.tiredOf[m] = Math.min(0.5, (this.tiredOf[m] ?? 0) + n.tired * w.hard * share * (1 + n.sore * newness));
      const dose = (1 - Math.exp(-w.effect / 3)) / (1 - Math.exp(-4 / 3)); // four hard sets count as one full session; more adds less and less
      gains[ex] = (gains[ex] ?? 0) + dose;
      for (const other of Object.keys(this.ten)) {
        if (other === ex) continue;
        const shared = this.muscles(ex).some(([m, s]) => s === 1 && this.R.EXERCISES[other].muscles.includes(m));
        if (shared) gains[other] = (gains[other] ?? 0) + dose * n.transfer;
      }
      this.did[ex] = { day, n: (d?.n ?? 0) + 1 };
    }
    const room = who.gain * n.gainRoom;
    const rate = 1 - (1 - 1 / n.gainRoom) ** (1 / 9); // nine full sessions come to `gain`
    for (const [ex, dose] of Object.entries(gains)) {
      const g = this.gained[ex] ?? 0;
      this.gained[ex] = room > 0 ? g + rate * dose * (room - g) : 0;
    }
  }

  /** Weeks off cost a little, from the third on. @param days since the last workout */
  idle(days: number) {
    if (days > 14) for (const ex of Object.keys(this.gained)) this.gained[ex] = Math.max(-0.2, this.gained[ex] - this.n.lose / 7);
  }
}

/** What they do with a set. @param step the app's step @param id for the draw */
export function doSet(body: Body, step: Loose, t: number, id: string): {reps: number, spare: number, says: number|null} {
  const { who, n, c } = body;
  if (step.lower) return { reps: step.reps, spare: 1, says: null }; // slow lowerings: a chair does the way up, so these are always there
  const leave = step.rir?.[0] ?? 2; // how many the page says to leave
  const could = Math.max(0, Math.floor(body.could(step.ex, step.weight, t) + 1e-9));
  const wants = { asked: step.open ? could - leave : step.reps, tank: Math.min(step.high, could - leave), last: step.set === step.of ? could - leave : step.reps, grind: Math.max(step.reps, Math.min(20, could)) }[who.does];
  const stop = who.does === 'grind' ? could : Math.max(Math.min(could, 1), could - 1); // nobody but the grinder goes to the very last rep
  const reps = Math.max(0, Math.min(wants, stop));
  const spare = could - reps;
  const felt = who.noise ? spare - n.tellLow + n.tellNoise * c.bell('felt', id) : spare;
  if (step.assume && !(step.guess && step.set === 1)) return { reps, spare, says: who.tells === 'honest' && felt >= 4 && c.of('speaks up', id) < n.speaksUp ? 4 : null }; // nobody asks: silence, or "that was easy"
  const says = who.tells === 'nothing' ? null : who.tells === 'two' ? 2 : Math.max(0, Math.min(4, Math.round(spare === 0 ? 0 : felt)));
  return { reps, spare, says };
}
