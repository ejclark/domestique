/**
 * What the intervals.icu block in Settings says (Eric, Dec 19: "the ui
 * feedback in this area is deficient"). Judged by Nielsen's heuristics,
 * visibility of system status first, it answers in words:
 * - Am I connected, and when was it last read (or why did it fail)?
 * - FTP and threshold heart rate on intervals.icu and here, each with its
 *   date, how they compare, and which one Domestique coaches with now.
 * - Why the power curve is empty, from the rides intervals.icu shared, and
 *   what the rider can do about it.
 * Pure: it is given the read (icu.js readIcu) and the values set here.
 */

const GUESS_FTP = 200; // coach-ui.js DEFAULT_ANCHORS: a guess until the rider sets it (LESSONS: a guess shown as a fact)
const LEN_WORDS = { 10: '10 seconds', 30: '30 seconds', 60: 'minute', 180: '3 minutes', 600: '10 minutes', 1200: '20 minutes', 1800: '30 minutes', 3600: 'hour' };

const fmt = (at, timeZone, o) => new Date(at).toLocaleString('en-US', { timeZone, ...o });
const dayOf = (at, timeZone) => fmt(at, timeZone, { month: 'short', day: 'numeric' });
const timeOf = (at, timeZone) => fmt(at, timeZone, { hour: 'numeric', minute: '2-digit' });
const isoDay = (iso) => Date.parse(`${iso}T12:00:00Z`);
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** "today at 9:01 AM" or "Dec 17 at 9:01 AM". */
function when(at, now, timeZone) {
  const today = dayOf(at, timeZone) === dayOf(now, timeZone);
  return `${today ? 'today' : dayOf(at, timeZone)} at ${timeOf(at, timeZone)}`;
}

function icuWhen(since, atLeast) {
  if (!since) return 'date unknown';
  return `since ${atLeast ? 'at least ' : ''}${dayOf(isoDay(since), 'UTC')}`;
}

/** One threshold compared: a sentence, or null when they match. */
function compareOne(name, unit, icu, icuAt, mine, mineAt, timeZone) {
  if (!icu) return null;
  if (!mine) return `${name} isn't set here; intervals.icu has ${icu} ${unit}.`;
  if (icu === mine) return null;
  const gap = `${name} is ${Math.abs(icu - mine)} ${unit} ${icu > mine ? 'higher' : 'lower'} on intervals.icu`;
  if (Number.isFinite(icuAt) && Number.isFinite(mineAt)) {
    const [a, b] = [dayOf(icuAt, timeZone), dayOf(mineAt, timeZone)];
    return icuAt > mineAt ? `${gap}, and newer there (${a} vs ${b}).` : `${gap}, and newer here (${b} vs ${a}).`;
  }
  return `${gap}; neither says when it was set, so check Garmin Connect, your source of truth, and use the one that matches it.`;
}

/** Why the curve is empty, or what it holds, from the rides intervals.icu shared. */
function curveWords(read) {
  const r = read.rides ?? { recent: 0, strava: 0, power: 0 };
  const bests = read.curve?.bests ?? [];
  const year = read.curve?.window === '1y';
  const span = year ? 'the last year' : 'the last 6 weeks';
  const twins = r.dupes ? ` ${plural(r.dupes, 'ride')} also came through Strava; the Garmin or uploaded copy is used.` : '';
  const left = (r.strava ? ` ${plural(r.strava, 'ride')} came through Strava only and ${r.strava === 1 ? 'is' : 'are'} left out.` : '') + twins;
  if (bests.length) {
    let pick = bests.filter((b) => b.sec === 1200 || b.sec === 3600);
    if (!pick.length) pick = bests.slice(-2);
    const list = pick.map((b) => `best ${LEN_WORDS[b.sec] ?? `${b.sec} s`} ${b.w} W`).join(', ');
    const from = r.power ? `, from ${plural(r.power, 'ride')} with power` : '';
    return { text: `${year ? 'Last year (no curve in the last 6 weeks)' : 'Last 6 weeks'}: ${list}${from}.${left}`, next: null };
  }
  if (r.strava && !r.power) {
    return {
      text: `No power curve: intervals.icu has ${plural(r.recent, 'ride')} from ${span}, but ${r.strava === r.recent ? `all ${r.strava}` : r.strava} came in through Strava, and Strava doesn't let intervals.icu pass those on to other apps.`,
      next: "To fix it, get rides into intervals.icu another way: record on your Garmin (it syncs straight there), or upload the ride file (Domestique's saved ride file works). For past rides, upload your Strava data export to intervals.icu once.",
    };
  }
  if (!r.recent) {
    return {
      text: `No power curve: intervals.icu shared no rides from ${span}.`,
      next: "If your rides reach intervals.icu only through Strava, that's the likely reason: Strava doesn't let intervals.icu pass them on, so they don't even show up here. Open Activities in intervals.icu: if your rides are there, open one to see where it came from.",
    };
  }
  if (!r.power) return { text: `No power curve: none of the ${plural(r.recent, 'ride')} from ${span} has power.`, next: 'Connect your power pedals before you ride, so the ride file carries power.' };
  return { text: `No power curve, though ${plural(r.power, 'ride')} ${r.power === 1 ? 'has' : 'have'} power: Domestique couldn't read the curve intervals.icu sent. That one is ours to fix.`, next: null };
}

/**
 * @param {object|null} read the latest readIcu result (null: never read)
 * @param {{ftp: number, ftpAt?: number|null, lthr?: number|null, lthrAt?: number|null}} here values Domestique coaches with
 * @param {{now: number, timeZone?: string, kept: boolean, lastGood?: object|null}} o
 */
export function icuStatus(read, here, { now, timeZone, kept, lastGood = null }) {
  const empty = { rows: null, compare: '', inUse: '', use: null, curve: null };
  if (!kept) return { state: 'none', head: 'Not connected. Paste your athlete ID and key, then tap Connect.', ...empty };
  if (!read) return { state: 'none', head: 'Key saved, not read yet. Tap Read again to see your numbers.', ...empty };
  const good = read.ok ? read : lastGood?.ok ? lastGood : null;
  const head = read.ok ? `Connected. ${dayOf(read.at, timeZone) === dayOf(now, timeZone) ? 'Read' : 'Last read'} ${when(read.at, now, timeZone)}.` : `Couldn't read ${when(read.at ?? now, now, timeZone)}. ${read.error}`;
  if (!good) return { state: 'error', head, rows: null, compare: '', inUse: '', use: null, curve: null };

  const guess = !Number.isFinite(here.ftpAt) && here.ftp === GUESS_FTP;
  const hereWhen = (v, at) => (!v ? '' : Number.isFinite(at) ? `set ${dayOf(at, timeZone)}` : 'date not recorded');
  const rows = [
    { label: 'FTP', icu: good.ftp ? `${good.ftp} W` : 'not set', icuWhen: good.ftp ? icuWhen(good.ftpSince, good.ftpAtLeast) : '', here: `${here.ftp} W`, hereWhen: guess ? 'a starting guess' : hereWhen(here.ftp, here.ftpAt) },
    { label: 'Threshold heart rate', icu: good.lthr ? `${good.lthr} bpm` : 'not set', icuWhen: good.lthr ? icuWhen(good.lthrSince, false) : '', here: here.lthr ? `${here.lthr} bpm` : 'not set', hereWhen: hereWhen(here.lthr, here.lthrAt) },
  ];

  const icuFtpAt = good.ftpSince && !good.ftpAtLeast ? isoDay(good.ftpSince) : null;
  const icuLthrAt = good.lthrSince ? isoDay(good.lthrSince) : null;
  const ftpLine = guess && good.ftp && good.ftp !== here.ftp ? `FTP here is a starting guess; intervals.icu has ${good.ftp} W.` : compareOne('FTP', 'W', good.ftp, icuFtpAt, here.ftp, guess ? null : here.ftpAt, timeZone);
  const lthrLine = compareOne('Threshold heart rate', 'bpm', good.lthr, icuLthrAt, here.lthr, here.lthrAt, timeZone);
  const sameFtp = good.ftp && !ftpLine;
  const sameLthr = good.lthr && !lthrLine;
  const compare = sameFtp && sameLthr ? 'FTP and threshold heart rate match.' : [sameFtp ? 'FTP matches.' : ftpLine, sameLthr ? 'Threshold heart rate matches.' : lthrLine].filter(Boolean).join(' ');

  const inUse = `Domestique coaches with FTP ${here.ftp} W${guess ? ', a starting guess' : ''}${here.lthr ? ` and threshold heart rate ${here.lthr} bpm.` : '. Heart-rate zones come from max heart rate.'}`;

  const ftp = good.ftp && good.ftp !== here.ftp ? good.ftp : null;
  const lthr = good.lthr && good.lthr !== here.lthr ? good.lthr : null;
  const words = [ftp && `${ftp} W`, lthr && `${lthr} bpm`].filter(Boolean).join(' and ');
  const use = words ? { label: `Use ${words} from intervals.icu`, ftp, lthr } : null;

  return { state: read.ok ? 'ok' : 'error', head, rows, compare, inUse, use, curve: curveWords(good) };
}

const SHORT = { 10: '10 s', 30: '30 s', 60: '1 min', 180: '3 min', 600: '10 min', 1200: '20 min', 1800: '30 min', 3600: '1 hour' };

/**
 * Your bests from intervals.icu, for "Your power curve" (Eric, Dec 19: Garmin is the source of
 * truth, and "Garmin curates a lot of data, we should leverage it"). Names its source and span,
 * and says what's left out. Empty when the read holds no curve.
 */
export function icuBestsLine(read) {
  const bests = read?.ok ? read.curve?.bests ?? [] : [];
  if (!bests.length) return '';
  const span = read.curve.window === '1y' ? 'the last year' : 'the last 6 weeks';
  const list = bests.map((b) => `${SHORT[b.sec] ?? `${b.sec} s`} ${b.w} W`).join(' · ');
  const n = read.rides?.strava ?? 0;
  const left = n ? ` ${plural(n, 'ride')} that came only through Strava ${n === 1 ? "isn't" : "aren't"} included.` : '';
  return `From intervals.icu (your Garmin and uploaded rides), best power over ${span}: ${list}.${left}`;
}
