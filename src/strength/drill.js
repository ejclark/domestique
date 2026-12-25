/**
 * The coach's push: a few words on top of the facts, at the moments a lifter drifts. Upbeat, direct, on the beat, and
 * always about the next thing to do. The lines are our own. They rotate, so none comes round again within a workout's
 * few sets; which one comes is decided by the sets done, so the same workout always sounds the same (tests, replays).
 *
 * Never here: more weight, more reps, going to failure, or a word against stopping. Pain, dizziness and a stuck rep have
 * their own plain lines (buddy-safety.js), and once one of those has come up the push is off for the rest of the day.
 */
export const PUSH = {
  start: ['Let’s go to work.', 'You showed up. Now we work.', 'Phone down, head up. Let’s work.'],
  go: ['Go! Own this one.', 'Go! Clean and strong.', 'Go! Every rep counts.', 'Go! Drive it.', 'Go! Sharp, start to finish.', 'Go! Nothing sloppy.'],
  last: ['Last set. Make it the best one.', 'Last one of these. Finish it right.', 'Last set. Strong to the end.'],
  rest: ['Down. Breathe.', 'Set’s in the bank.', 'That’s one less. Shake it out.', 'Good. Now breathe.', 'Done and counted.', 'Rack it. Breathe.'],
  soon: ['Stay with me.', 'Eyes on the weights.', 'Don’t wander off.', 'Back this way.'],
  ready: ['Get in position.', 'On your marks.', 'Hands on.', 'Here we go.'],
  back: ['Hey! Back to it.', 'Eyes up, we’re working.', 'I’m still counting. Are you?'],
  wait: ['Clock’s waiting on you.', 'Set up and let’s move.'],
  finish: ['That’s how it’s done. You started it and you finished it.', 'Work’s done. You kept to it, start to finish.', 'Finished. Discipline did that.'],
  early: ['You showed up and you moved. That counts.', 'Some beats none. It’s in the bank.'],
};

/** The nth line for a moment. @param {keyof typeof PUSH} when @param {number} n @returns {string} */
export const push = (when, n = 0) => PUSH[when][n % PUSH[when].length].replace(/’/g, "'");

/**
 * The push laid over what the coach says for an event (words.js speechFor): the facts stay whole and in order.
 * @param {{type: string, step?: object, ask?: boolean, move?: boolean, sec?: number}} ev @param {string|undefined} say @param {number} n sets done so far
 */
export function withPush(ev, say, n) {
  const step = ev.step ?? {};
  const work = step.kind === 'work';
  if (ev.type === 'set-start') return `${push('start', n)} ${say}`;
  if (ev.type === 'go') return work && step.set === step.of && step.of > 1 ? `Go! ${push('last', n)}` : work && step.set > 1 ? push('go', n) : say;
  if (ev.type === 'rest-start' && ev.sec > 20) return `${push('rest', n)} ${say}`;
  if (ev.type === 'rest-call') return `${say} ${push('soon', n)}`;
  if (ev.type === 'set-long') return `${push('back', n)} Finish the set, then tap Done.`;
  return say;
}
