/**
 * What somebody says on a ride or in a workout, kept in the database for them alone and read by whoever builds the app (ADR 0120). The words go nowhere else.
 */
import { callOut } from './remarks.js';

/** Rows kept in a day, for one person: more than a long day of talk, and a page gone wrong can't fill the database. Our own number. */
const KEPT_A_DAY = 500;
/** The day in the owner's zone. @param {number} now */
const dayOf = (now) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
const short = (v, max) => (typeof v === 'string' ? v.slice(0, max) : undefined);

/**
 * One row, as it was said, readable with a plain query. The same id again puts the longer one in place of the first, and an answer that got lost
 * changes nothing. @param {{op: string, id: string, text: string, by?: string, said?: number, last?: number, workout?: number, build?: string}|null} m last: when its newest word was said
 * @param {number} me the person asking
 * @param {(work: Promise<any>) => void} after what goes on once the phone has its answer @returns {Promise<{ok: true}|{ok: false, why: 'bad'|'full'}>}
 */
export async function takeNote(m, me, env, now, after) {
  if (m?.op !== 'keep' || typeof m.id !== 'string' || !/^[\w-]{8,64}$/.test(m.id)) return { ok: false, why: 'bad' }; // also a page from before Dec 30 that still asks for the public list
  if (typeof m.text !== 'string' || !m.text.trim() || !Number.isSafeInteger(m.last)) return { ok: false, why: 'bad' };
  const said = Number.isSafeInteger(m.said) && Math.abs(m.said) < 8e15 ? new Date(m.said).toISOString() : undefined;
  const text = m.text.trim(), by = short(m.by, 20), build = short(m.build, 40);
  const body = JSON.stringify({ text, by, said, last: m.last, workout: Number.isSafeInteger(m.workout) ? m.workout : undefined, build });
  const id = `${me}:${m.id}`;
  const { meta } = await env.DB.prepare(`INSERT INTO notes (id, person, day, at, body) SELECT ?1, ?2, ?3, ?4, ?5
    WHERE EXISTS (SELECT 1 FROM people WHERE id = ?2) AND ((SELECT count(*) FROM notes WHERE day = ?3 AND person = ?2 AND body IS NOT NULL) < ${KEPT_A_DAY} OR EXISTS (SELECT 1 FROM notes WHERE id = ?1))
    ON CONFLICT (id) DO UPDATE SET at = excluded.at, body = excluded.body WHERE json_extract(excluded.body, '$.last') > json_extract(notes.body, '$.last')`).bind(id, me, dayOf(now), now, body).run();
  if (meta.changes) after(callOut({ id, person: me, text, by, build, said: m.said, workout: m.workout }, env, now));
  return meta.changes || (await env.DB.prepare('SELECT id FROM notes WHERE id = ?1').bind(id).first()) ? { ok: true } : { ok: false, why: 'full' };
}
