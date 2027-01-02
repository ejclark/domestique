/** A clock or a length of time comes from the kit (ADR 0148): minutes and seconds were written in a dozen ways, and two of them disagreed on one screen. */
import { bare, isScript, lines } from '../../kit/code.ts';

export const how = `src/kit/time/clock.ts: left() for time to go, gone() for time that has passed, length() for how long something lasts, lengthSaid() for a voice, ran() for a clock that is fed once a second.`;
export const not = /^src\/(lifter3d|kit\/time)\//;
const BY_HAND = [
  /%\s*(60|3600|60000|3600000|6e4|60_000)\b/, /-\s*[\w.]+\s*\*\s*60\b/, // the seconds or minutes left over
  /\/ ?(1000|1e3)\)\}? ?(s|sec|seconds?)\b/, // whole seconds put into words
  /toISOString\(\)\s*\.(slice|substring|substr)\(1[1-9]/, /minute: ?['"][^}]*second: ?['"]/, /DurationFormat/, // a date dressed as a clock
  /Math\.min\([^;\n]*?-[^;\n]*?,\s*(5000|5_000|5e3)\)/, /Math\.min\((5000|5_000|5e3|5),[^;\n]*-/, // a sleeping phone, capped by hand
];
export const look = (code: string, file: string) => (isScript(file) ? lines(bare(code, file), BY_HAND) : []);

export const known = [
  ['src/format.ts', 'min % 60', 'hours and minutes of a night or a month, no seconds'], ['src/format.ts', '...(seconds ? { second', 'a time of day'], ['src/part-gauges.ts', 'min % 60', 'hours of sleep short of a goal'], ['src/summary.ts', '(sec % 3600) / 60', 'a total told in a sentence, rounded: "1 h 20 min"'],
  ['src/today/day.ts', 'Math.round(m) % 60', 'a time of day'], ['src/dinner/words.ts', 'm % 60', 'how long a dish takes, in minutes'],
  ['src/says.ts', 'sec % 60', 'how often: "every 90 seconds"'], ['src/quiz-words.ts', 'ms % 60000', 'answers to pick from, with half minutes'],
  ['src/zone-bars.ts', 'ms < 60000', 'a total so far, rounded'], ['src/app.ts', 's kept', 'how many seconds a pause gave back'],
  ['src/strength/words.ts', 'restWords', 'a rest said to the second: "150 seconds"'], ['src/strength/gentle.ts', '(at / 1000) % 3600', 'a clock for a picture, nobody reads it'],
];

export const caught = [
  "const c = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;", "const c = (s) => Math.floor(s / 60) + ':' + (s % 60 < 10 ? '0' : '') + s % 60;", 'const s = Math.floor(ms / 1000)%60;',
  "const c = (ms) => `${ms / 6e4 | 0}:${('0' + Math.floor(ms % 6e4 / 1000)).slice(-2)}`;", 'const m = Math.floor(s / 60), r = s - m * 60;', 'const c = (ms) => new Date(ms).toISOString().slice(14, 19);', 'const c = new Date(ms).toISOString().substring(11, 19);',
  "el.textContent = new Date(ms).toLocaleTimeString('en', { minute: 'numeric', second: '2-digit' });", "new Intl.DurationFormat('en', { style: 'digital' })", 'el.textContent = `${Math.ceil((end - now) / 1000)} s`;', 'say(`Rest in ${Math.round(ms / 1000)} seconds`);',
  'const dt = Math.min(now - last, 5000);', 'this.ms += Math.min(5000, now - this.at);', 'const dt = Math.min(Math.max(t - last, 0), 5_000);', 'const dt = Math.min(5, (now - last) / 1000);',
];
export const fine = ['// 90 % 60 is 30', '/** s % 60 */', "import { left } from './kit/time/clock.ts'; el.textContent = left(ms);", 'const width = share * 60;', "`${Math.round(w / 1000)} kJ`", 'setTimeout(go, 5000);', 'const t = Math.min(a, 5000);',
  "at.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })", 'const deg = a % 360;', 'if (ms > 60000) go();'];
