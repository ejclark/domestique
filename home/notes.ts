/**
 * What somebody says on a ride or in a workout, kept in the database for them alone and read by whoever builds the app (ADR 0120). The words go nowhere else.
 */
import { callOut } from './remarks.ts';

/** Rows kept in a day, for one person: more than a long day of talk, and a page gone wrong can't fill the database. Our own number. */
const KEPT_A_DAY = 500;
/** The day in the owner's zone. @param {number} now */
/** The report of a whole workout, sent when it is over (ADR 0134): longer than any remark, so it has room of its own and few a day. In bytes: a row of D1 holds 2 MB. Our own numbers. */
const REPORT_BYTES = 600_000;
const REPORTS_A_DAY = 12;
/** Ids of reports. No remark can take one, or its time would keep the report out. */
const REPORT = /^report-(lift|ride)-\d{1,16}$/;
/** The most a request here may hold, by what it asks for: a remark is a few lines, whatever a report may be. */
export const NOTE_MAX = 60_000;
export const POST_MAX = 2 * REPORT_BYTES;
const dayOf = (now) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
const short = (v, max) => (typeof v === 'string' ? v.slice(0, max) : undefined);

/**
 * One row, as it was said, readable with a plain query. The same id again puts the longer one in place of the first, and an answer that got lost
 * changes nothing. A report the same, told by how many lines it has: made again with as many, the newer stands; with fewer, it is an older copy.
 * @param m last: when its newest word was said; of a report, its lines
 * @param me the person asking
 * @param after what goes on once the phone has its answer */
export async function takeNote(m: {op: 'keep'|'report', id: string, text: string, by?: string, said?: number, last?: number, workout?: number, build?: string}|null, me: number, env, now: number, after: (work: Promise<unknown>) => void): Promise<{ok: true}|{ok: false, why: 'bad'|'big'|'full'}> {
  const report = m?.op === 'report';
  if (!(report || m?.op === 'keep') || typeof m.id !== 'string' || !/^[\w-]{8,64}$/.test(m.id)) return { ok: false, why: 'bad' }; // also a page from before Dec 30 that still asks for the public list
  if (report ? !REPORT.test(m.id) : m.id.startsWith('report-')) return { ok: false, why: 'bad' };
  if (typeof m.text !== 'string' || !m.text.trim() || !Number.isSafeInteger(m.last)) return { ok: false, why: 'bad' };
  const said = Number.isSafeInteger(m.said) && Math.abs(m.said) < 8e15 ? new Date(m.said).toISOString() : undefined;
  const body = JSON.stringify({ text: m.text.trim(), by: report ? 'report' : short(m.by, 20), said, last: m.last, workout: Number.isSafeInteger(m.workout) ? m.workout : undefined, build: short(m.build, 40) });
  if (new TextEncoder().encode(body).length > (report ? REPORT_BYTES : 4 * NOTE_MAX)) return { ok: false, why: 'big' };
  const id = `${me}:${m.id}`;
  const { meta } = await env.DB.prepare(`INSERT INTO notes (id, person, day, at, body) SELECT ?1, ?2, ?3, ?4, ?5
    WHERE EXISTS (SELECT 1 FROM people WHERE id = ?2) AND ((SELECT count(*) FROM notes WHERE day = ?3 AND person = ?2 AND body IS NOT NULL AND (id LIKE '%:report-%') = ?6) < ?7 OR EXISTS (SELECT 1 FROM notes WHERE id = ?1))
    ON CONFLICT (id) DO UPDATE SET at = excluded.at, body = excluded.body WHERE json_extract(excluded.body, '$.last') ${report ? '>=' : '>'} json_extract(notes.body, '$.last')`).bind(id, me, dayOf(now), now, body, report ? 1 : 0, report ? REPORTS_A_DAY : KEPT_A_DAY).run();
  // a remark as it comes; a report holds the same words again, and the coach's
  if (meta.changes && !report) after(callOut({ id, person: me, text: m.text.trim(), by: short(m.by, 20), build: short(m.build, 40), said: m.said, workout: m.workout }, env, now));
  return meta.changes || (await env.DB.prepare('SELECT id FROM notes WHERE id = ?1').bind(id).first()) ? { ok: true } : { ok: false, why: 'full' };
}
