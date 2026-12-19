/**
 * The blind-rider persona library: who rides a task. The bank's own
 * personas (new, owner, fader in test/ux/tasks.json) say what a task
 * assumes the rider knows or is going through; a library persona is a
 * fuller person a blind rider can role-play on top of that: who they are,
 * what they know, what annoys them. A mixed panel finds friction a single
 * persona can't: the beginner who doesn't know a zone, the pro who skips
 * anything wordy, the rider who distrusts the gadget and skims.
 *
 * fits: the bank personas whose tasks this persona can ride without
 * changing the task's meaning: a "new" task is ridden only by people who
 * know no more than it assumes (a pro would make it look easy), an "owner"
 * task by people who know the words, handed the numbers it assumes.
 * replay: the simulated-rider habit and anchors the same person gets in a
 * group replay (tools/replay/group.mjs), so one panel serves both loops.
 */

/** Bank personas that are a moment, not a person: added as "Right now: ...". */
export const STATES = new Set(['fader']);

/** @type {Record<string, {label: string, profile: string, fits: string[], replay: {habit: string, ftp: number, maxHr: number}}>} */
export const PERSONAS = {
  beginner: {
    label: 'Beginner',
    profile: 'You started riding a month ago. You have no power meter on your own bike and you don\'t know what zones or FTP are; "watts" just means "how hard". You read every word, worry about doing it wrong, and get lost in jargon or abbreviations.',
    fits: ['new'],
    replay: { habit: 'lagger', ftp: 150, maxHr: 188 },
  },
  returning: {
    label: 'Returning',
    profile: 'You were fit five years ago and raced a little; now you are detrained and coming back. You know the words (zones, FTP, intervals) but your old numbers are out of date and you don\'t trust them. You get annoyed when the app assumes you\'re still as fit as you were.',
    fits: ['owner'],
    replay: { habit: 'fader', ftp: 170, maxHr: 186 },
  },
  owner: {
    label: 'Data rider',
    profile: 'You ride several times a week, track everything in Garmin and like to see the numbers and where they came from. You think in FTP-based zones and heart rate. A number with no source or no unit annoys you.',
    fits: ['owner'],
    replay: { habit: 'steady', ftp: 200, maxHr: 190 },
  },
  pro: {
    label: 'Pro',
    profile: 'You race at elite level and train 15 hours a week. You know exactly what every metric means. You are terse and impatient: you want the one number and the instruction, and anything chatty, encouraging or explained twice is noise you skip.',
    fits: ['owner'],
    replay: { habit: 'eager', ftp: 340, maxHr: 186 },
  },
  'tech-averse': {
    label: 'Tech-averse',
    profile: 'You like riding, not gadgets. You put up with the phone because someone set it up for you. You skim, never open settings or menus, distrust numbers you didn\'t ask for, and if something isn\'t obvious in a glance you assume the app is broken or wrong. Say what annoys you plainly.',
    fits: ['new'],
    replay: { habit: 'ignorer', ftp: 180, maxHr: 182 },
  },
  older: {
    label: 'Older',
    profile: 'You are 68 and have ridden for decades by feel; you know heart rate roughly from an old chest strap, not power or zones. Your eyesight is poor without reading glasses, which you don\'t wear on the bike, so small text, faint labels and dense rows are hard; you read only the biggest thing on screen at a glance.',
    fits: ['new'],
    replay: { habit: 'lagger', ftp: 160, maxHr: 152 },
  },
  'ux-expert': {
    label: 'UX expert',
    profile: 'You ride for fitness and work as a UX researcher. You know training numbers well enough. As you answer, you notice where the screen or voice makes a rider think, guess, hunt or remember, and you can say exactly which element caused it.',
    fits: ['owner'],
    replay: { habit: 'steady', ftp: 210, maxHr: 185 },
  },
};

/** Default mix order: rotated per bank persona, so a batch of 10 meets several people. */
export const MIX = ['beginner', 'tech-averse', 'owner', 'pro', 'older', 'returning', 'ux-expert'];

/**
 * Who you are, for one task ridden by one library persona. Numbers the
 * task assumes (any sentence of the bank persona with a digit, like the
 * owner's FTP) come along, so the key still holds; a state like fading
 * comes as "Right now".
 * @param {string} bankKey the task's bank persona
 * @param {string|null} libId a library persona, or null for the bank text alone
 * @param {Record<string, string>} bankPersonas the bank's personas block
 */
export function personaText(bankKey, libId, bankPersonas) {
  const bank = bankPersonas[bankKey] ?? '';
  if (!libId) return bank;
  const lib = PERSONAS[libId];
  if (!lib) throw new Error(`Unknown persona "${libId}". Try: ${Object.keys(PERSONAS).join(', ')}`);
  if (STATES.has(bankKey)) return `${lib.profile} Right now: ${bank}`;
  const numbers = bank.split(/(?<=\.)\s+/).filter((s) => /\d/.test(s)).join(' ');
  return numbers ? `${lib.profile} The app is set up with your numbers. ${numbers}` : lib.profile;
}

/** Can this library persona ride a task with this bank persona? */
export function fits(libId, bankKey) {
  return STATES.has(bankKey) || PERSONAS[libId]?.fits.includes(bankKey);
}

/**
 * The default mixed panel: one persona per task, rotating through MIX
 * among those that fit, so neighbouring tasks get different people.
 * @param {{persona: string}[]} tasks
 * @returns {string[]} a library persona id per task
 */
export function mixFor(tasks) {
  const turn = {};
  return tasks.map((t) => {
    const ok = MIX.filter((id) => fits(id, t.persona));
    const i = turn[t.persona] = (turn[t.persona] ?? -1) + 1;
    return ok[i % ok.length];
  });
}
