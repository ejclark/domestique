/** What the three ends of a look agree on (ADR 0103): what may be asked, what a key looks like, what is kept. Plain functions. */
export const KEEP_DAYS = 7;
/** What a look may leave behind: pictures, words and numbers. */
const KEPT = /^[\w][\w .-]*\.(png|jpe?g|webp|svg|txt|md|json|jsonl|log|csv|mp4|webm)$/;
export const MOST_BYTES = 60e6;
export const refOf = (key) => `refs/looks/${key}`;

/** Why this can't be asked, or null. The tool is one of the repo's own, so a look runs nothing a pull request's own check couldn't. @param {unknown} ask */
export function askProblem(ask) {
  if (!Array.isArray(ask) || !ask.length || !ask.every((x) => typeof x === 'string')) return 'an ask is a list of words: the tool, then what it is told';
  if (!/^tools\/[\w-]+(\/[\w-]+)*\.mjs$/.test(ask[0])) return `${ask[0]} is no tool of ours: name a file like tools/critic/walk.mjs`;
  return null;
}

/** @param {string} key */
export const keyProblem = (key) => (/^[a-z0-9][a-z0-9-]{2,60}$/.test(key ?? '') ? null : 'a key is 3 to 61 small letters, digits and -');

/** A name nobody else has: whose branch, which commit, when, and a few random letters, since jobs ask side by side. @param {{branch?: string, sha: string, now: number, rand?: string}} o */
export const keyOf = ({ branch, sha, now, rand = Math.random().toString(36).slice(2, 6).padEnd(4, '0') }) => `${`${branch || 'look'}`.replace(/^claude\//, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 36).replace(/-$/, '')}-${sha.slice(0, 7)}-${Math.floor(now / 1000).toString(36)}${rand}`;

/** May this file be kept? @param {string} path relative, with / */
export const mayKeep = (path) => path.split('/').every((p, i, all) => (i === all.length - 1 ? KEPT.test(p) : /^[\w][\w .-]*$/.test(p)));

/** The looks to drop: older than a week. @param {{ref: string, at: number}[]} refs @param {number} now ms */
export const stale = (refs, now) => refs.filter((r) => Number.isFinite(r.at) && now - r.at > KEEP_DAYS * 86400000).map((r) => r.ref);
