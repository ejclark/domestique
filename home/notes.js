/**
 * Ride feedback, filed as an issue on the public list for someone signed in (ADR 0053, 0067). It takes and answers exactly what
 * the Google relay does (tools/feedback/relay.gs), so the phone needs one outbox for both, and the issues read the same:
 * test/home-notes.test.js holds the two side by side. The key can only write issues in this one repository.
 *
 * An idea from a workout (ADR 0110) brings the words behind it as well. They are kept here, unopened, for its person alone; the public issue
 * gets one line, `Context: <ref>`. The ref is random, made here, and opens nothing without that person's sign-in.
 */
const REPO = 'ejclark/domestique';
/** Notes taken in a day, from everyone together. */
const A_DAY = 20;
const LINE_MAX = 240;
/** The most comments in one ride's issue. */
const RIDE_MAX = 40;
/** The words behind one idea, squeezed: a whole talk is under 5 KB. */
const BODY_MAX = 40_000;
/** One being filed this long ago isn't any more: the server was stopped halfway, so the phone's next try files it. */
const LOST = 120_000;

/** One plain line: no markup that could mention, link or hide anything on GitHub. */
const tidy = (line) => String(line || '').replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g, '').replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029`<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, LINE_MAX);
/** The day in Eric's zone, as the relay counts it. @param {number} now */
const dayOf = (now) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);

/** The same shape GitHub's own forms give (.github/ISSUE_TEMPLATE), so one reader fits all. @param {string[]} lines @param {string} build @param {string|null} [ref] */
export function issueOf(lines, build, ref = null) {
  const ride = lines.length > 1;
  const words = ride ? lines.map((l, i) => `${i + 1}. ${l}`).join('\n') : lines[0];
  return {
    title: ride ? `Ride feedback: ${lines.length} comments` : `Feedback: ${lines[0].slice(0, 60)}`,
    body: [`### ${ride ? 'What came up on the ride' : 'Your feedback'}`, '', '```text', words, '```', '', '### App version', '', /^[\w.-]{1,20}$/.test(String(build)) ? build : 'unknown', '', 'Sent by a rider through the app. Not written by the account it is posted from.', ...(ref ? ['', `Context: ${ref}`] : [])].join('\n'),
    labels: ['feedback'],
  };
}

/** @returns {Promise<{number: number}>} throws with `refused` when GitHub answered no, so nothing was filed. Any other failure may have come after it was: a 502 says nothing about that */
async function github(env, method, path, payload) {
  const res = await (env.FETCH ?? fetch)(`https://api.github.com/repos/${REPO}${path}`, {
    method, ...(payload && { body: JSON.stringify(payload) }), signal: AbortSignal.timeout(15_000),
    headers: { authorization: `Bearer ${env.GITHUB_KEY}`, accept: 'application/vnd.github+json', 'content-type': 'application/json', 'x-github-api-version': '2022-11-28', 'user-agent': 'domestique-home' },
  });
  if (!res.ok) throw Object.assign(new Error(`GitHub said ${res.status}`), { refused: res.status >= 400 && res.status < 500 && res.status !== 408 });
  return res.json();
}

/** 128 random bits as 22 letters: nobody finds one by trying, and it isn't made from anything. */
const newRef = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/** The words that come with an idea, or null; undefined: they can't be taken. @param {{workout?: string, body?: string}|undefined} c */
function contextOf(c) {
  if (!c) return null;
  if (typeof c.workout !== 'string' || !/^\d{1,15}$/.test(c.workout) || typeof c.body !== 'string' || c.body.length > BODY_MAX) return undefined;
  try {
    const bytes = Uint8Array.from(atob(c.body), (x) => x.charCodeAt(0));
    return bytes.length ? { workout: c.workout, body: bytes.buffer } : undefined;
  } catch {
    return undefined;
  }
}

/** The issue a try that was cut off may have filed after all, found by its reference. The oldest that has it: anybody can copy the line into one of their own, but only once ours is there to read. @param {string} day when it was first tried */
async function filedAs(env, ref, day) {
  const list = await github(env, 'GET', `/issues?state=all&labels=feedback&sort=created&direction=asc&since=${day}T00:00:00Z&per_page=100`);
  return (Array.isArray(list) ? list : []).find((i) => String(i?.body ?? '').split('\n').includes(`Context: ${ref}`)) ?? null;
}

/** The words behind an idea, for the person they are of. @returns {Promise<Uint8Array|null>} */
export async function readContext(ref, me, env) {
  const row = await env.DB.prepare('SELECT body FROM notes WHERE ref = ?1 AND person = ?2').bind(ref, me).first();
  return row?.body ? new Uint8Array(row.body) : null;
}
/** Are this workout's words gone: deleted, or the whole of it thrown away? Asked inside every write, so nothing slips in between. */
const GONE = (person, workout) => `(EXISTS (SELECT 1 FROM forgotten WHERE person = ${person} AND workout = ${workout}) OR EXISTS (SELECT 1 FROM rows WHERE person = ${person} AND kind = 'lift' AND id = ${workout} AND gone IS NOT NULL))`;
/** A workout thrown away: what was kept behind its ideas goes, in the same step. The public issues stay. */
export const forgetDiscarded = (workout, me, env) => env.DB.prepare(`UPDATE notes SET body = NULL WHERE person = ?1 AND workout = ?2 AND body IS NOT NULL AND ${GONE('?1', '?2')}`).bind(me, workout);
/** Its words deleted: the same, and remembered, for a device that files one later and hasn't heard. */
const forget = (workout, me, env) => env.DB.batch([
  env.DB.prepare('INSERT INTO forgotten (person, workout) SELECT ?1, ?2 WHERE EXISTS (SELECT 1 FROM people WHERE id = ?1) ON CONFLICT DO NOTHING').bind(me, workout),
  env.DB.prepare('UPDATE notes SET body = NULL WHERE person = ?1 AND workout = ?2').bind(me, workout),
]);

/**
 * @param {{op: string, id: string, line?: string, lines?: string[], build?: string, context?: {workout: string, body: string}}|null} m lines: a whole ride's, one issue; context: the words behind it
 * @param {number} me the person asking @returns {Promise<{ok: true, n?: number, ref?: string}|{ok: false, why: 'bad'|'full'|'later'}>}
 */
export async function takeNote(m, me, env, now) {
  if (m?.op === 'forget') {
    if (!/^\d{1,15}$/.test(String(m.workout))) return { ok: false, why: 'bad' };
    await forget(String(m.workout), me, env);
    return { ok: true };
  }
  if (!env.GITHUB_KEY) return { ok: false, why: 'later' };
  if (typeof m?.id !== 'string' || !/^[\w-]{8,64}$/.test(m.id)) return { ok: false, why: 'bad' };
  const one = (sql, ...a) => env.DB.prepare(sql).bind(...a);
  const name = m.id.startsWith('lift-') ? `${me}/${m.id}` : m.id; // two people's lifts may begin in the same moment, and neither may learn of the other's
  const seen = await one('SELECT person, day, at, issue, ref FROM notes WHERE id = ?1', name).first();
  if (seen && seen.person !== me) return { ok: false, why: 'bad' };
  if (m.op === 'back') {
    if (!seen?.issue) return { ok: false, why: 'bad' };
    await one('UPDATE notes SET body = NULL WHERE id = ?1', name).run(); // first: whatever GitHub answers, the words are gone
    await github(env, 'PATCH', `/issues/${seen.issue}`, { state: 'closed', state_reason: 'not_planned' });
    return { ok: true, n: seen.issue };
  }
  if (m.op !== 'add') return { ok: false, why: 'bad' };
  const done = (n, ref) => ({ ok: true, n, ...(ref && { ref }) });
  if (seen?.issue) return done(seen.issue, seen.ref); // the phone lost our answer and asked again
  const context = contextOf(m.context);
  if (context === undefined) return { ok: false, why: 'bad' };
  const lines = (Array.isArray(m.lines) ? m.lines : [m.line]).map(tidy);
  if (!lines.length || lines.length > RIDE_MAX || !lines.every((l) => /[A-Za-z\u00c0-\uffff]{2}/.test(l))) return { ok: false, why: 'bad' }; // all of it or none
  if (seen && now - seen.at < LOST) return { ok: false, why: 'later' }; // being filed this moment
  if (seen?.ref) { // stopped halfway: it may stand on the list already, and its reference is how to tell
    const { meta: again } = await one('UPDATE notes SET at = ?3 WHERE id = ?1 AND issue IS NULL AND at = ?2', name, seen.at, now).run();
    if (!again.changes) return { ok: false, why: 'later' };
    const was = await filedAs(env, seen.ref, seen.day);
    if (was) {
      await one('UPDATE notes SET issue = ?2 WHERE id = ?1', name, was.number).run();
      return done(was.number, seen.ref);
    }
    if (context) await one(`UPDATE notes SET body = CASE WHEN ${GONE('?4', '?3')} THEN NULL ELSE ?2 END, workout = ?3 WHERE id = ?1`, name, context.body, context.workout, me).run();
    return file(seen.ref);
  }
  if (seen) await one('DELETE FROM notes WHERE id = ?1 AND issue IS NULL AND at = ?2', name, seen.at).run();
  // claimed before the call, in one step with the count: a repeat or a crowd can't slip between, and one that times out still counts
  const ref = context ? newRef() : null;
  const { meta } = await one(`INSERT INTO notes (id, person, day, at, ref, workout, body) SELECT ?1, ?2, ?3, ?4, ?5, ?6, CASE WHEN ${GONE('?2', '?6')} THEN NULL ELSE ?7 END
    WHERE (SELECT count(*) FROM notes WHERE day = ?3) < ${A_DAY} AND EXISTS (SELECT 1 FROM people WHERE id = ?2) ON CONFLICT (id) DO NOTHING`, name, me, dayOf(now), now, ref, context?.workout ?? null, context?.body ?? null).run();
  if (!meta.changes) return { ok: false, why: (await one('SELECT id FROM notes WHERE id = ?1', name).first()) ? 'later' : 'full' };
  return file(ref);

  /** The words are kept before the issue is filed, so an issue never points at nothing. */
  async function file(under) {
    let issue;
    try {
      issue = await github(env, 'POST', '/issues', issueOf(lines, m.build, under));
    } catch (err) {
      if (err.refused) await one('DELETE FROM notes WHERE id = ?1', name).run();
      throw err;
    }
    await one('UPDATE notes SET issue = ?2 WHERE id = ?1', name, issue.number).run();
    return done(issue.number, under);
  }
}
