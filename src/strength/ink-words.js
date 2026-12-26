/**
 * The words under the ink look's pictures before a set: the teaching's own
 * (teaching/index.js), cut to the part the picture shows. None are written
 * here, so a picture and the coach can't say one thing two ways.
 */
import { teachingFor } from './teaching/index.js';

/** Which way the palms face, from the lift's grip line ("Palms face your feet"), or '' when it says nothing of the hands. */
export function palmWords(id) {
  const line = teachingFor(id)?.grip ?? '';
  let part = line.split(/[.,]\s*/).find((s) => /\bpalms?\b/i.test(s)) ?? line.split(/[.,]\s*/).find((s) => /^hands\b/i.test(s)) ?? '';
  part = part.replace(/ (as they hang|the whole time|to start)$/, ''); // the picture is of that moment
  return part.charAt(0).toUpperCase() + part.slice(1);
}

/** What the row's front view shows, in the teaching's words ("Chest faces the floor"), or ''. */
export const levelWords = (id) => teachingFor(id)?.stills.find((s) => /chest|shoulders/i.test(s.say) && s.at !== 'start')?.say ?? '';
/** What the lift's start still says of the feet ("Feet about shoulder width"), or ''. */
export const feetWords = (id) => teachingFor(id)?.stills.find((s) => s.at === 'start' && /\b(feet|foot)\b/i.test(s.say))?.say ?? '';
