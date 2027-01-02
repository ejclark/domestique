/**
 * Lesson, from a count of Dec 31: nineteen files worked out for themselves which day it is, in four ways. A workout at half past midnight was Sunday's in the week and Monday's
 * in Your progress, and a ride after 6 PM was kept under tomorrow, the day in Greenwich.
 * src/day.ts works it out, for everybody: localDay, the calendar's day, and liftDay, which ends at 3 at night. No other file does the sum.
 * Not seen: two screens that ask for different ones of the two (test/acceptance/lift-today.test.ts walks those), and a day worked out inside a library.
 */
const SUMS: [RegExp, string][] = [
  [/\bto(ISOString|JSON)\(\)\s*(\.(slice|substring|substr)\(0, ?10\)|\.split\(['"`]T['"`]\)|\.(replace|match)\()/g, 'the day in Greenwich, tomorrow from 6 PM in Iowa'],
  [/\btoDateString\(\)/g, 'a calendar day'],
  [/(toLocaleDateString|DateTimeFormat)\(\s*(\)|['"`](en-CA|sv-SE|sv|fr-CA)['"`])/g, 'a calendar day'],
  [/\bget(UTC)?(Date|Day)\(\)\s*[!=]==?/g, 'two days held side by side'], [/[!=]==?[^;,()]{0,40}(\([^()]*\))?\.get(UTC)?(Date|Day)\(\)/g, 'two days held side by side'],
  [/ % (DAY\w*|864e5|86400000|86_400_000)\b/g, 'a midnight in Greenwich'], [/\bplainDateISO\(/g, 'a calendar day'],
  [/\.set(UTC)?Hours\(0\b/g, 'a midnight'],
  [/\bget(UTC)?Month\(\)[^]{0,160}?\bget(UTC)?Date\(\)/g, 'a date put together'],
  [/\bget(UTC)?Date\(\)[^]{0,160}?\bget(UTC)?Month\(\)/g, 'a date put together'],
  [/Math\.(floor|trunc)\((Date\.now\(\)|now|nowMs|at|ms|t|\w+\.at) \/ (DAY\w*|864e5|86400000|86_400_000|\(24 \* \w+\))\)/g, 'the day in Greenwich, as a number'],
];
/** The one place itself: what it writes is what everybody else asks for. test/day.test.ts holds it to being the only one. */
export const HOME = /^export function localDay\(/m;
/** A remark may speak of it. */
const bare = (code: string) => code.replace(/\/\*[^]*?\*\//g, (s: string) => s.replace(/[^\n]/g, ' ')).replace(/(^|\s)\/\/.*$/gm, (s) => ' '.repeat(s.length));

/** Every sum of a day. @param code a file of the app */
export function look(code: string): {line: number, what: string}[] {
  if (HOME.test(code)) return [];
  const t = bare(code), seen = new Map();
  for (const [sum, what] of SUMS) for (const m of t.matchAll(sum)) { const line = t.slice(0, m.index).split('\n').length; seen.set(line, { line, what: `${what}: ask src/day.ts. ${m[0].slice(0, 60)}` }); }
  return [...seen.values()].sort((a, b) => a.line - b.line);
}

/** As they stood in the app on Dec 31: the judge has to catch each. */
export const caught = [
  'const todayIso = () => new Date().toISOString().slice(0, 10);',
  'countRide(storage, ride.sum, new Date(id).toISOString().slice(0, 10));',
  'if (did) days.set(new Date(s.at).toDateString(), { at: s.at, top: did.top ?? null });',
  'const midnight = (t) => new Date(t).setHours(0, 0, 0, 0);',
  'const iso = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, \'0\')}-${String(d.getDate()).padStart(2, \'0\')}`; };',
  'date = (t) => { const d = new Date(t); return `${MONTHS[d.getMonth()]} ${d.getDate()}`; };',
  'return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n).getTime();',
  // and ways nobody had used yet
  "const today = new Date().toISOString().split('T')[0];",
  "const today = new Date().toLocaleDateString('en-CA');",
  'const day = Math.floor(s.at / DAY_MS);',
  'const d = `${t.getDate()}.${t.getMonth() + 1}.`;',
  'const same = new Date(a).toLocaleDateString() === new Date(b).toLocaleDateString();',
  "const today = new Intl.DateTimeFormat('en-CA').format(at);",
  'const y = d.getFullYear();\nconst m = d.getMonth();\nconst day = d.getDate();',
  'if (a.getDate() === b.getDate()) return last;',
  'if (then !== new Date(now).getDay()) draw();',
  'const midnight = now - now % DAY_MS;',
  "const day = new Date(at).toISOString().replace(/T.*/, '');",
  'const today = Temporal.Now.plainDateISO().toString();',
];

/** What asks src/day.ts, and what is no day at all: the judge has to let it pass. */
export const fine = [
  'countRide(storage, ride.sum, localDay(id));',
  'if (did) days.set(liftDay(s.at), { at: s.at, top: did.top ?? null });',
  '// never new Date().toISOString().slice(0, 10): that is the day in Greenwich',
  'made: new Date(now).toISOString()', // a stamp, to the second
  'const minuteOf = (ms) => { const d = new Date(ms); return d.getHours() * 60 + d.getMinutes(); };',
  'then.setDate(then.getDate() + ahead);',
  'export const exampleClock = (nowMs) => new Date(nowMs).setHours(17, 20, 0, 0);',
  'const weeks = Math.floor((now - startAt) / (7 * 86400000));', // how long, not which day
  "return new Date(at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone });", // how a day is written
];
