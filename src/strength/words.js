/**
 * What the strength coach says and shows, as pure functions. Voice: calm,
 * exact, brief. The spoken target always reads in the same order:
 * "Set 2 of 3, 8 reps at 25 pounds".
 */

/** Weight as the screen shows it. */
export function weightText(step) {
  if (step.load === 'body') return 'bodyweight';
  if (step.load === 'each') return `${step.weight} lb each hand`;
  if (step.load === 'one') return `${step.weight} lb dumbbell`;
  return `${step.weight} lb on the bar`;
}

/** Weight as the voice says it. */
const spokenWeight = (step) => (step.load === 'body' ? 'bodyweight' : `at ${step.weight} pounds`);

/** "Set 2 of 3, 8 reps at 25 pounds" (warm-ups say so). */
export function setLine(step) {
  const reps = step.load === 'body' ? `${step.reps} reps, bodyweight` : `${step.reps} reps ${spokenWeight(step)}`;
  const set = step.kind === 'warmup' ? `Warm-up ${step.set} of ${step.of}` : `Set ${step.set} of ${step.of}`;
  return `${set}, ${reps}`;
}

/** The target as the screen shows it: "10 reps × 35 lb dumbbell". */
export const targetText = (step) => `${step.reps} reps × ${weightText(step)}`;

/** The next set as the screen shows it: "Goblet squat, set 2 of 3: 10 reps × 35 lb dumbbell". */
export function nextSetText(step) {
  const set = step.kind === 'warmup' ? `warm-up ${step.set} of ${step.of}` : `set ${step.set} of ${step.of}`;
  return `${step.name}, ${set}: ${targetText(step)}`;
}

/** The reps-in-reserve aim: "Stop with 1 to 3 left" (reps-in-reserve). */
export function rirText(step) {
  if (step.kind === 'warmup') return 'Easy: stop well short';
  const [a, b] = step.rir;
  if (a === 0) return `Go close: 0 to ${b} left in the tank`;
  return `Stop with ${a} to ${b} left in the tank`;
}

/** Seconds as the rest clock shows them: 1:30, 0:09. */
export const clock = (sec) => `${Math.floor(sec / 60)}:${String(Math.max(0, sec) % 60).padStart(2, '0')}`;

/** Spoken rest length: "90 seconds", "2 minutes". */
const restWords = (sec) => (sec >= 120 && sec % 60 === 0 ? `${sec / 60} minutes` : `${sec} seconds`);

/**
 * One session event as voice, chime and buzz.
 * @returns {{say?: string, p: 'step'|'choice'|'info', chime?: string, buzz?: string}|null}
 */
export function speechFor(ev) {
  switch (ev.type) {
    case 'set-start':
      return { say: `${ev.step.name}. ${setLine(ev.step)}. ${rirText(ev.step)}.`, p: 'step', chime: 'go', buzz: 'work' };
    case 'rest-start':
      if (ev.move && ev.sec <= 20) return { say: `Now ${ev.next.name}. ${setLine(ev.next)}.${ev.ask ? ' Tap how many were left.' : ''}`, p: 'step', buzz: 'rest' };
      return { say: `Rest ${restWords(ev.sec)}.${ev.ask ? ' How many reps were left in the tank?' : ''}`, p: 'step', buzz: 'rest' };
    case 'rest-call':
      return { say: `${ev.sec} seconds.`, p: 'info' };
    case 'heads-up':
      return { say: `${ev.sec} seconds. Next: ${ev.next.name}, ${setLine(ev.next)}.`, p: 'step', chime: 'heads', buzz: 'heads' };
    case 'tick':
      return { p: 'info', chime: 'tick', buzz: 'tick' };
    case 'go':
      return { say: 'Go.', p: 'step', chime: 'go', buzz: 'work' };
    case 'ask-last':
      return { say: 'Last set done. How many reps were left in the tank?', p: 'choice', buzz: 'choice' };
    case 'rest-added':
      return { say: `Added ${ev.sec} seconds.`, p: 'info', buzz: 'tap' };
    case 'finished':
      return { p: 'step', chime: 'good', buzz: 'done' };
    default:
      return null;
  }
}

/**
 * Next time, in words, for one lift (progression; maxed-load).
 * @param {{action: string, weight: number, reps: number, from: number}} n
 * @param {{name: string, load: string, high: number}} ex
 */
export function nextText(n, ex) {
  const w = (x) => weightText({ load: ex.load, weight: x });
  if (n.action === 'up') return `Up next time: ${w(n.from)} → ${w(n.weight)}, aim for ${n.reps} reps`;
  if (n.action === 'max') return ex.load === 'body' ? `Every set hit ${ex.high}: next time slow the lowering, or add reps toward 15-30 near failure` : `Every set hit ${ex.high} at your heaviest dumbbell: next time slow the lowering, or add reps toward 15-30 near failure`;
  if (n.action === 'hold') {
    const why = n.why === 'too-close' ? 'a set went closer to failure than planned' : `not every set reached ${ex.high}`;
    return `Same weight next time (${w(n.weight)}), aim for ${n.reps} reps: ${why}`;
  }
  return 'Not done this time';
}

/** The spoken wrap-up. */
export function finishLine(sum) {
  const up = sum.upCount === 1 ? '1 lift goes up next time' : `${sum.upCount} lifts go up next time`;
  return `Workout done. ${sum.setsDone} sets in ${sum.minutes} minutes. ${up}.`;
}
