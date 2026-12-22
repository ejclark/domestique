/**
 * Deploy shots, the pure part: what kind of change a deploy is (from its
 * paths), which themes to shoot, which before/after pairs to keep, the
 * voice and numbers diffs as markdown, the one-line note, the range to
 * compare and the published index. No Chrome, git or network here, so
 * test/deploy-shots.test.js pins it all.
 *
 * Why: the owner rates every deploy Better / Worse / Neutral / Mixed from a
 * card, and a card of text gives him nothing to judge. Each deploy gets a
 * folder of before/after artifacts that fit the change instead.
 */

/** Paths that can change what a rider sees. */
export const VISUAL = [/^index\.html$/, /^ride\.html$/, /^strength\.html$/, /^dinner\.html$/, /^[^/]+\.css$/, /^src\//, /^icons\//, /^manifest\.webmanifest$/];
/** Paths that can change what the coach says (the replay rides them). */
export const VOICE = [/^src\/(coach|director|cue|voice|workout|plan|difficulty|bookends)\.js$/];
/** Paths that can change the after-ride numbers. */
export const NUMBERS = [/^src\/(summary|summary-grid|story|metrics|zones|efforts|records|laps|rates|relative-load|ride-log|trained|purpose)\.js$/];

/** The fixed set of screens, in the order the owner meets them. */
export const SCREENS = ['start', 'start-strap', 'focus', 'rest', 'stopped', 'summary', 'settings', 'strength', 'demo-warmup', 'demo-effort', 'demo-end', 'workout', 'lab', 'lab-list', 'lab-choice', 'group', 'focus-hr', 'free', 'reopened', 'track', 'dial',
  'lift-today', 'lift-body', 'lift-ready', 'lift-set', 'lift-rest', 'lift-feedback', 'lift-next', 'lift-bar', 'lift-last', 'lift-done', 'lift-watch', 'lift-taps', 'lift-taps-rest', 'apps', 'dinner-start', 'dinner-play', 'dinner-match', 'dinner-out'];

/**
 * What kind of change a list of changed paths is.
 * @param {string[]} paths repo-relative
 * @returns {{visual: boolean, voice: boolean, numbers: boolean, other: string[]}} other: paths none of the three cover
 */
export function classify(paths) {
  const hit = (res) => paths.some((p) => res.some((re) => re.test(p)));
  const other = paths.filter((p) => ![...VISUAL, ...VOICE, ...NUMBERS].some((re) => re.test(p)));
  return { visual: hit(VISUAL), voice: hit(VOICE), numbers: hit(NUMBERS), other };
}

/**
 * Themes to shoot: day always; night too when the change touches night
 * styling (theme files, or a style/markup diff that names night or the theme).
 * @param {string[]} paths @param {string} [diff] the diff of the style and markup files
 * @returns {Array<'day'|'night'>}
 */
export function themesFor(paths, diff = '') {
  const night = paths.some((p) => p === 'theme.css' || p === 'src/theme.js') || /night|data-theme|prefers-color-scheme/i.test(diff);
  return night ? ['day', 'night'] : ['day'];
}

/** Fewest visibly changed pixels (at DPR 2: about 3 × 3 CSS px) that count as a change; fewer is rendering noise. */
export const MIN_STRONG = 40;

/**
 * Whether a difference is one a person can see, not noise: enough visibly
 * changed pixels, or the screen grew or shrank by more than a few pixels.
 * Two renders of the same commit differ by sub-pixel layout (text edges,
 * a hairline divider) in up to ~0.7% of pixels, all faint; the control run
 * (run.mjs --control) must keep nothing.
 * @param {{strong?: number, dh?: number, width?: number, sizeChanged?: boolean}|null} diff comparePng's result
 */
export function visible(diff) {
  if (!diff) return false;
  return (diff.strong ?? 0) >= MIN_STRONG || Math.abs(diff.dh ?? 0) > 4 || Boolean(diff.sizeChanged && !diff.dh);
}

/**
 * Keep only the pairs with a visible difference (visible()); a screen only one side has is kept as new or gone.
 * @param {Array<{screen: string, theme: string, before: object|null, after: object|null, diff?: object|null}>} shots
 *   before/after: the shot (null when that commit has no such screen); diff: comparePng's result
 * @returns {Array<object & {status: 'changed'|'new'|'gone'}>}
 */
export function keepPairs(shots) {
  const out = [];
  for (const s of shots) {
    if (s.before && s.after) {
      if (visible(s.diff)) out.push({ ...s, status: 'changed' });
    } else if (s.after) out.push({ ...s, status: 'new' });
    else if (s.before) out.push({ ...s, status: 'gone' });
  }
  return out;
}

/**
 * Where on the screen a change sits, in words.
 * @param {{box: {y0: number, y1: number}|null, height: number, changed: number, total: number}} diff
 */
export function whereChanged(diff) {
  if (!diff?.box) return '';
  const third = (y) => ['top', 'middle', 'bottom'][Math.min(2, Math.floor((3 * y) / diff.height))];
  const a = third(diff.box.y0);
  const b = third(diff.box.y1);
  const n = diff.strong ?? diff.changed;
  const pct = (100 * n) / diff.total;
  const grew = Math.abs(diff.dh ?? 0) > 4 ? `, ${diff.dh > 0 ? 'taller' : 'shorter'} by ${Math.round(Math.abs(diff.dh) / 2)} px` : '';
  return `${a === b ? a : `${a} to ${b}`}, ${pct < 0.1 ? '<0.1' : pct.toFixed(pct < 10 ? 1 : 0)}% of pixels${grew}`;
}

/** File names for a kept pair. @param {{screen: string, theme: string}} s */
export const pairFiles = (s) => ({ before: `before-${s.screen}-${s.theme}.png`, after: `after-${s.screen}-${s.theme}.png` });

const mmss = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
const cell = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');

/**
 * The coach's spoken lines that differ between two runs of the same rides.
 * Lines at the same second that changed show side by side.
 * @param {Array<{ride: string, lines: Array<{t: number, text: string}>}>} before
 * @param {Array<{ride: string, lines: Array<{t: number, text: string}>}>} after
 * @param {{maxRows?: number}} [o] rows per ride
 * @returns {{changed: number, rides: number, md: string}} changed: differing lines over all rides
 */
export function voiceDiff(before, after, { maxRows = 30 } = {}) {
  const byRide = new Map(before.map((r) => [r.ride, r.lines]));
  let changed = 0;
  let rides = 0;
  const parts = [];
  for (const r of after) {
    const old = byRide.get(r.ride) ?? [];
    const key = (l) => `${l.t}|${l.text}`;
    const oldKeys = new Map();
    for (const l of old) oldKeys.set(key(l), (oldKeys.get(key(l)) ?? 0) + 1);
    const added = [];
    for (const l of r.lines) {
      const n = oldKeys.get(key(l)) ?? 0;
      if (n) oldKeys.set(key(l), n - 1);
      else added.push(l);
    }
    const newKeys = new Map();
    for (const l of r.lines) newKeys.set(key(l), (newKeys.get(key(l)) ?? 0) + 1);
    const removed = [];
    for (const l of old) {
      const n = newKeys.get(key(l)) ?? 0;
      if (n) newKeys.set(key(l), n - 1);
      else removed.push(l);
    }
    if (!added.length && !removed.length) continue;
    rides++;
    changed += added.length + removed.length;
    const rows = [];
    const times = [...new Set([...removed, ...added].map((l) => l.t))].sort((a, b) => a - b);
    for (const t of times) {
      const b = removed.filter((l) => l.t === t);
      const a = added.filter((l) => l.t === t);
      for (let i = 0; i < Math.max(a.length, b.length); i++) rows.push(`| ${mmss(t)} | ${cell(b[i]?.text ?? '')} | ${cell(a[i]?.text ?? '')} |`);
    }
    const more = rows.length > maxRows ? `\n\n…and ${rows.length - maxRows} more rows.` : '';
    parts.push(`## ${r.ride}\n\n| ride time | before | after |\n|---|---|---|\n${rows.slice(0, maxRows).join('\n')}${more}`);
  }
  const head = `# What the coach says, before vs after\n\nSpoken lines only, over the same simulated riders (tools/replay, fixed seed). Only lines that differ are listed; a blank side means the line wasn't said there. Audio clips are not made yet: read the words.\n`;
  return { changed, rides, md: changed ? `${head}\n${parts.join('\n\n')}\n` : `${head}\nNo spoken line changed.\n` };
}

/**
 * The after-ride numbers that changed, as a two-column table.
 * @param {Record<string, string>|null} before label -> shown value
 * @param {Record<string, string>|null} after
 * @returns {{changed: number, md: string}}
 */
export function numbersDiff(before, after) {
  const keys = [...new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])];
  const rows = keys.filter((k) => (before?.[k] ?? '') !== (after?.[k] ?? '')).map((k) => `| ${cell(k)} | ${cell(before?.[k] ?? '—')} | ${cell(after?.[k] ?? '—')} |`);
  if (!rows.length) return { changed: 0, md: '' };
  return { changed: rows.length, md: `# After-ride numbers, before vs after\n\nThe summary of the same simulated ride (5 × 3 VO2, steady rider, seed 7). Only numbers that changed.\n\n| number | before | after |\n|---|---|---|\n${rows.join('\n')}\n` };
}

/**
 * NOTE.md: one line on what changed and what to look at, then the range.
 * @param {{before: string, after: string, subjects: string[], kinds: {visual: boolean, voice: boolean, numbers: boolean},
 *   pairs?: Array<{screen: string, theme: string, status: string, diff?: object}>, voice?: {changed: number, rides: number}|null,
 *   numbers?: {changed: number}|null, skipped?: string[]}} o
 * @returns {string}
 */
export function noteText({ before, after, subjects, kinds, pairs = [], voice = null, numbers = null, skipped = [] }) {
  const what = subjects.length ? subjects.slice(0, 3).join('; ') + (subjects.length > 3 ? `; +${subjects.length - 3} more` : '') : 'no commits';
  const look = [];
  if (pairs.length) look.push(`screens: ${pairs.map((p) => `${p.screen}${p.theme === 'night' ? ' (night)' : ''}${p.status === 'changed' ? '' : ` (${p.status})`}`).join(', ')}`);
  if (voice?.changed) look.push(`voice: ${voice.changed} spoken lines differ in ${voice.rides} rides (voice-diff.md)`);
  if (numbers?.changed) look.push(`numbers: ${numbers.changed} summary numbers changed (numbers.md)`);
  const nothing = !look.length;
  const reason = !kinds.visual && !kinds.voice ? 'docs/test/tooling only' : 'no screen or spoken line differs';
  const line = nothing ? `${what}. Nothing to rate: ${reason}.` : `${what}. Look at ${look.join('; ')}.`;
  const out = [`# Deploy ${after.slice(0, 7)}`, '', line, '', `Range: ${before.slice(0, 7)}..${after.slice(0, 7)} (${subjects.length} commit${subjects.length === 1 ? '' : 's'})`];
  const changed = pairs.filter((p) => p.status === 'changed' && p.diff);
  if (changed.length) out.push('', ...changed.map((p) => `- ${p.screen} (${p.theme}): ${whereChanged(p.diff)}`));
  if (kinds.voice) out.push('', 'Audio clips are out of scope for now; the spoken words are in voice-diff.md.');
  if (skipped.length) out.push('', ...skipped.map((s) => `Not shot: ${s}`));
  return `${out.join('\n')}\n`;
}

/**
 * The commit to compare against: the one the previous successful push
 * deploy shipped, else the new commit's parent.
 * @param {Array<{id: number, head_sha: string, created_at: string}>} runs successful test-and-deploy push runs on main, newest first
 * @param {{runId?: number|null, after: string, parent: string}} o
 * @returns {string}
 */
export function pickBefore(runs, { runId, after, parent }) {
  const i = runs.findIndex((r) => r.id === runId);
  const older = i >= 0 ? runs.slice(i + 1) : [];
  const prev = older.find((r) => r.head_sha !== after);
  return prev?.head_sha ?? parent;
}

/**
 * Add a deploy folder to the published index, newest first, keeping `keep`.
 * @param {Array<{sha: string, at: string}>} index
 * @param {{sha: string, at: string, run?: string, note?: string}} entry
 * @param {number} [keep]
 * @returns {{index: object[], drop: string[]}} drop: folders to delete
 */
export function updateIndex(index, entry, keep = 20) {
  const rest = (index ?? []).filter((e) => e.sha !== entry.sha);
  const all = [entry, ...rest];
  return { index: all.slice(0, keep), drop: all.slice(keep).map((e) => e.sha) };
}
