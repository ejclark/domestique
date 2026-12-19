/**
 * Board status from a GitHub event (ADR 0021). The board
 * (github.com/users/ejclark/projects/3) is a view: cards move on issue and
 * pull request events, so nobody tends it. The repo work list
 * (metrics/findings.jsonl, npm run loop) stays the source of truth.
 *
 * Used by .github/workflows/board.yml; pure, so test/board.test.js covers it.
 */

/** Wanted status per event, by meaning; matched to the board's own option names. */
const WANT = { todo: ['Todo', 'To do', 'Backlog', 'Ready'], doing: ['In progress', 'In Progress', 'Doing'], review: ['In review', 'In Review', 'Review'], done: ['Done', 'Closed', 'Shipped'] };

/**
 * Which status an event asks for, or null to leave the card alone.
 * @param {string} event GitHub event name (issues | pull_request)
 * @param {object} payload the event payload
 * @returns {'todo'|'doing'|'review'|'done'|null}
 */
export function wantedStatus(event, payload) {
  const a = payload?.action;
  if (event === 'issues') {
    if (a === 'opened' || a === 'reopened') return 'todo';
    if (a === 'assigned') return 'doing';
    if (a === 'closed') return payload.issue?.state_reason === 'not_planned' ? null : 'done';
    return null;
  }
  if (event === 'pull_request') {
    const pr = payload.pull_request ?? {};
    if (a === 'opened' || a === 'reopened') return pr.draft ? 'doing' : 'review';
    if (a === 'converted_to_draft') return 'doing';
    if (a === 'ready_for_review') return 'review';
    if (a === 'closed') return pr.merged ? 'done' : null;
    return null;
  }
  return null;
}

/**
 * The board option that fits a wanted status; review falls back to doing.
 * @param {{id: string, name: string}[]} options the Status field's options
 * @param {'todo'|'doing'|'review'|'done'} want
 * @returns {{id: string, name: string}|null}
 */
export function pickOption(options, want) {
  const norm = (s) => String(s).toLowerCase().replace(/[^a-z]/g, '');
  const find = (k) => options.find((o) => WANT[k].some((n) => norm(n) === norm(o.name)));
  return find(want) ?? (want === 'review' ? find('doing') : null) ?? null;
}

/**
 * Issue numbers a pull request names in its title or body ("#12", "fixes #12").
 * @param {string} text
 * @returns {number[]}
 */
export function issueRefs(text) {
  return [...new Set([...String(text ?? '').matchAll(/(?:^|[^\w&/])#(\d{1,6})\b/g)].map((m) => Number(m[1])))];
}
