/**
 * Ride feedback, filed as an issue on the public list for someone signed in (ADR 0053, 0067). It takes and answers exactly what
 * the Google relay does (tools/feedback/relay.gs), so the phone needs one outbox for both, and the issues read the same:
 * test/home-notes.test.js holds the two side by side. The key can only write issues in this one repository.
 */
const REPO = 'ejclark/domestique';
/** Notes taken in a day, from everyone together. */
const A_DAY = 20;
const LINE_MAX = 240;
/** The most comments in one ride's issue. */
const RIDE_MAX = 40;
/** One being filed this long ago isn't any more: the server was stopped halfway, so the phone's next try files it. */
const LOST = 120_000;

/** One plain line: no markup that could mention, link or hide anything on GitHub. */
const tidy = (line) => String(line || '').replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g, '').replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029`<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, LINE_MAX);
/** The day in Eric's zone, as the relay counts it. @param {number} now */
const dayOf = (now) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);

/** The same shape GitHub's own forms give (.github/ISSUE_TEMPLATE), so one reader fits all. @param {string[]} lines @param {string} build */
export function issueOf(lines, build) {
  const ride = lines.length > 1;
  const words = ride ? lines.map((l, i) => `${i + 1}. ${l}`).join('\n') : lines[0];
  return {
    title: ride ? `Ride feedback: ${lines.length} comments` : `Feedback: ${lines[0].slice(0, 60)}`,
    body: [`### ${ride ? 'What came up on the ride' : 'Your feedback'}`, '', '```text', words, '```', '', '### App version', '', /^[\w.-]{1,20}$/.test(String(build)) ? build : 'unknown', '', 'Sent by a rider through the app. Not written by the account it is posted from.'].join('\n'),
    labels: ['feedback'],
  };
}

/** @returns {Promise<{number: number}>} throws with `refused` when GitHub answered no, so nothing was filed */
async function github(env, method, path, payload) {
  const res = await (env.FETCH ?? fetch)(`https://api.github.com/repos/${REPO}${path}`, {
    method, body: JSON.stringify(payload), signal: AbortSignal.timeout(15_000),
    headers: { authorization: `Bearer ${env.GITHUB_KEY}`, accept: 'application/vnd.github+json', 'content-type': 'application/json', 'x-github-api-version': '2022-11-28', 'user-agent': 'domestique-home' },
  });
  if (!res.ok) throw Object.assign(new Error(`GitHub said ${res.status}`), { refused: true });
  return res.json();
}

/**
 * @param {{op: string, id: string, line?: string, lines?: string[], build?: string}|null} m lines: a whole ride's, one issue
 * @param {number} me the person asking @returns {Promise<{ok: true, n: number}|{ok: false, why: 'bad'|'full'|'later'}>}
 */
export async function takeNote(m, me, env, now) {
  if (!env.GITHUB_KEY) return { ok: false, why: 'later' };
  if (typeof m?.id !== 'string' || !/^[\w-]{8,64}$/.test(m.id)) return { ok: false, why: 'bad' };
  const one = (sql, ...a) => env.DB.prepare(sql).bind(...a);
  const seen = await one('SELECT person, at, issue FROM notes WHERE id = ?1', m.id).first();
  if (seen && seen.person !== me) return { ok: false, why: 'bad' };
  if (m.op === 'back') {
    if (!seen?.issue) return { ok: false, why: 'bad' };
    await github(env, 'PATCH', `/issues/${seen.issue}`, { state: 'closed', state_reason: 'not_planned' });
    return { ok: true, n: seen.issue };
  }
  if (m.op !== 'add') return { ok: false, why: 'bad' };
  if (seen?.issue) return { ok: true, n: seen.issue }; // the phone lost our answer and asked again
  const lines = (Array.isArray(m.lines) ? m.lines : [m.line]).map(tidy);
  if (!lines.length || lines.length > RIDE_MAX || !lines.every((l) => /[A-Za-z\u00c0-\uffff]{2}/.test(l))) return { ok: false, why: 'bad' }; // all of it or none
  if (seen && now - seen.at < LOST) return { ok: false, why: 'later' }; // being filed this moment
  if (seen) await one('DELETE FROM notes WHERE id = ?1 AND issue IS NULL AND at = ?2', m.id, seen.at).run();
  // claimed before the call, in one step with the count: a repeat or a crowd can't slip between, and one that times out still counts
  const { meta } = await one(`INSERT INTO notes (id, person, day, at) SELECT ?1, ?2, ?3, ?4 WHERE (SELECT count(*) FROM notes WHERE day = ?3) < ${A_DAY} ON CONFLICT (id) DO NOTHING`, m.id, me, dayOf(now), now).run();
  if (!meta.changes) return { ok: false, why: (await one('SELECT id FROM notes WHERE id = ?1', m.id).first()) ? 'later' : 'full' };
  let issue;
  try {
    issue = await github(env, 'POST', '/issues', issueOf(lines, m.build));
  } catch (err) {
    if (err.refused) await one('DELETE FROM notes WHERE id = ?1', m.id).run();
    throw err;
  }
  await one('UPDATE notes SET issue = ?2 WHERE id = ?1', m.id, issue.number).run();
  return { ok: true, n: issue.number };
}
