/**
 * The home online (ADR 0067): keeps a copy of a person's finished rides and lifts, and hands each of their devices what the
 * others added. A Cloudflare Worker over one small database. It knows people by their Google sign-in and only lets in the
 * emails on the INVITED secret. It never opens a row: the device squeezes it, and it goes back out as it came.
 *
 *   POST   /signin            {credential}: Google's signed card, for a token this device keeps
 *   DELETE /signin            this device signs out
 *   GET    /since/41          what changed after number 41: [{kind, id, changed, seq, gone}]
 *   GET    /row/ride/<id>     one row; PUT keeps it (x-changed, x-gone: when)
 *   PUT    /row/set/kit?was=9 numbers and lifting setup: kept only if version 9 is still the one here (0: none is)
 *   PUT    /live/<begun>      the workout open on the phone, for a second screen; no body: still there. DELETE when it is over
 *   GET    /live/<seen>       that workout, its body only where it is newer than version <seen>
 *   POST   /note              what is said on a ride or in a workout, and the report of a whole workout once it is over, kept here (notes.ts); then, is something said about the app? (remarks.ts)
 *   DELETE /me                everything of this person's, now
 */
import { NOTE_MAX, POST_MAX, takeNote } from './notes.ts';

const KINDS = ['ride', 'lift', 'set'];
/** The numbers and lifting setup (ADR 0127): five rows a person, each small, each replaced only by a device that names the version it saw. */
const SETS = ['numbers', 'weight', 'kit', 'weights', 'program', 'today'];
const SET_MAX = 20_000;
/** A row may be 2 MB (Cloudflare's D1 limits, read Dec 22, 2026); 3.5 hours of made-up riding squeezes to 0.13. */
const MAX = 1_500_000;
const WEEK = 7 * 24 * 3600_000;
/** How many changes go in one answer. */
const PAGE = 200;
const GOOGLE_KEYS = 'https://www.googleapis.com/oauth2/v3/certs';

const text = new TextEncoder();
const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const readPart = (s) => JSON.parse(new TextDecoder().decode(unb64(s)));
const hash = async (t) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', text.encode(t)))].map((b) => b.toString(16).padStart(2, '0')).join('');
const say = (o, status = 200) => Response.json(o, { status });
/** Is this email on the list? Asked at every request, so taking someone off works at once. */
const invited = (email, env) => (env.INVITED ?? '').toLowerCase().split(/[\s,]+/).filter(Boolean).includes(String(email).toLowerCase());

let known = { at: 0, url: '', keys: [] };
/** The key Google signed with. They change now and then, so an unknown one is looked up again, once a minute at most. */
async function googleKey(kid, env, now) {
  const url = env.KEYS_URL ?? GOOGLE_KEYS;
  const find = () => (known.url === url ? known.keys.find((k) => k.kid === kid) : null);
  if (!find() || now - known.at > 3600_000) {
    if (known.url !== url || now - known.at > 60_000) known = { at: now, url, keys: (await (await fetch(url)).json()).keys };
  }
  return find();
}

/**
 * Who a Google card is for, or null: signed by Google, made for this site, still fresh, its email checked by Google.
 * */
async function whoSigned(jwt, env, now): Promise<{sub: string, email: string}|null> {
  const [h, p, s] = String(jwt).split('.');
  const { alg, kid } = readPart(h);
  if (alg !== 'RS256') return null;
  const jwk = await googleKey(kid, env, now);
  if (!jwk) return null;
  const how = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
  const key = await crypto.subtle.importKey('jwk', { kty: jwk.kty, n: jwk.n, e: jwk.e }, how, false, ['verify']);
  if (!(await crypto.subtle.verify(how.name, key, unb64(s), text.encode(`${h}.${p}`)))) return null;
  const c = readPart(p);
  const ours = Boolean(env.GOOGLE_CLIENT) && c.aud === env.GOOGLE_CLIENT && ['https://accounts.google.com', 'accounts.google.com'].includes(c.iss);
  return ours && c.exp * 1000 > now && c.email_verified === true && c.sub ? c : null;
}

async function signIn(req, env, now) {
  const { credential } = await req.json().catch(() => ({}));
  const c = await whoSigned(credential, env, now).catch(() => null);
  if (!c) return say({ error: 'not signed' }, 401);
  if (!invited(c.email, env)) return say({ error: 'not invited' }, 403);
  const { id } = await env.DB.prepare('INSERT INTO people (google, email) VALUES (?1, ?2) ON CONFLICT (google) DO UPDATE SET email = excluded.email RETURNING id').bind(c.sub, c.email).first();
  const token = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, '0')).join('');
  await env.DB.prepare('INSERT INTO devices (token, person, since) VALUES (?1, ?2, ?3)').bind(await hash(token), id, now).run();
  return say({ token, person: id, who: (await hash(`who:${c.sub}`)).slice(0, 16) });
}

/** One that was still on its way when its person deleted everything isn't kept: they were told it is gone. @param me the person asking */
async function keepRow(req, env, me: number, kind, id) {
  const changed = Number(req.headers.get('x-changed'));
  const gone = Number(req.headers.get('x-gone')) || null;
  if (!Number.isSafeInteger(changed) || changed <= 0 || (gone && !Number.isSafeInteger(gone))) return say({ error: 'when?' }, 400);
  if (Number(req.headers.get('content-length')) > MAX) return say({ error: 'too big' }, 413);
  const body = await req.arrayBuffer();
  if (body.byteLength > MAX) return say({ error: 'too big' }, 413);
  if (!body.byteLength) return say({ error: 'empty' }, 400);
  const kept = gone ? null : body; // discarded: nothing it held stays here, whatever an older page sends along
  const { meta } = await env.DB.prepare(`INSERT INTO rows (person, kind, id, changed, seq, gone, body)
    SELECT ?1, ?2, ?3, ?4, (SELECT coalesce(max(seq), 0) + 1 FROM rows WHERE person = ?1), ?5, ?6 WHERE EXISTS (SELECT 1 FROM people WHERE id = ?1)
    ON CONFLICT (person, kind, id) DO UPDATE SET changed = excluded.changed, seq = excluded.seq, gone = excluded.gone, body = excluded.body
    WHERE excluded.changed > rows.changed`).bind(me, kind, id, changed, gone, kept).run();
  return say({ kept: meta.changes > 0 });
}

/** One of the five settings rows. A device that hasn't seen what is here can't write over it, whatever its page gets wrong: then kept is false. */
async function keepSet(req, env, me, id) {
  const changed = Number(req.headers.get('x-changed'));
  const was = Number(new URL(req.url).searchParams.get('was') ?? NaN);
  if (!SETS.includes(id)) return say({ error: 'no such place' }, 404);
  if (!Number.isSafeInteger(changed) || !Number.isSafeInteger(was) || was < 0 || changed <= was) return say({ error: 'when?' }, 400);
  const body = await req.arrayBuffer();
  if (body.byteLength > SET_MAX) return say({ error: 'too big' }, 413);
  if (!body.byteLength) return say({ error: 'empty' }, 400);
  const { meta } = await env.DB.prepare(`INSERT INTO rows (person, kind, id, changed, seq, gone, body)
    SELECT ?1, 'set', ?2, ?3, (SELECT coalesce(max(seq), 0) + 1 FROM rows WHERE person = ?1), NULL, ?4 WHERE EXISTS (SELECT 1 FROM people WHERE id = ?1)
    ON CONFLICT (person, kind, id) DO UPDATE SET changed = excluded.changed, seq = excluded.seq, body = excluded.body
    WHERE rows.changed = ?5`).bind(me, id, changed, body, was).run();
  return say({ kept: meta.changes > 0 });
}

/** One open workout is kept this small, and this long after its phone was last heard. */
const LIVE_MAX = 60_000;
const LIVE_MS = 3 * 3600_000;
/** A workout begun earlier may take the place of a later one only once that has been silent this long: a phone left open somewhere. */
const LIVE_SILENT = 120_000;
const b64 = (bytes) => { let s = ''; for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b); return btoa(s); };

/**
 * The workout open on the phone, passed on to a second screen: one row a person, replaced as it changes, gone when it is over. skew: the least this server's clock was
 * ahead of the phone's word of the time, over the workout; a screen works out the phone's clock from it. Only the phone writes; a screen that follows only reads.
 */
async function live(req, env, me, at, now) {
  const n = Number(at);
  if (!Number.isSafeInteger(n) || n < 0) return say({ error: 'when?' }, 400);
  if (req.method === 'GET') {
    const row = await env.DB.prepare('SELECT begun, v, at, skew, CASE WHEN v <> ?2 THEN body END AS body FROM live WHERE person = ?1 AND at > ?3').bind(me, n, now - LIVE_MS).first();
    return say(row ? { now, begun: row.begun, v: row.v, at: row.at, skew: row.skew, ...(row.body && { body: b64(row.body) }) } : { now });
  }
  if (req.method === 'DELETE') {
    await env.DB.prepare('DELETE FROM live WHERE (person = ?1 AND begun <= ?2) OR at < ?3').bind(me, n, now - LIVE_MS).run();
    return say({ over: true });
  }
  if (req.method !== 'PUT') return say({ error: 'no' }, 405);
  const skew = now - Number(req.headers.get('x-changed'));
  if (!Number.isSafeInteger(skew)) return say({ error: 'when?' }, 400);
  const body = await req.arrayBuffer();
  if (body.byteLength > LIVE_MAX) return say({ error: 'too big' }, 413);
  if (!body.byteLength) {
    const { meta } = await env.DB.prepare('UPDATE live SET at = ?3, skew = min(skew, ?4) WHERE person = ?1 AND begun = ?2').bind(me, n, now, skew).run();
    return say({ kept: meta.changes > 0 });
  }
  const { meta } = await env.DB.prepare(`INSERT INTO live (person, begun, v, at, skew, body) SELECT ?1, ?2, ?3, ?3, ?4, ?5 WHERE EXISTS (SELECT 1 FROM people WHERE id = ?1)
    ON CONFLICT (person) DO UPDATE SET v = max(live.v + 1, excluded.v), at = excluded.at, body = excluded.body, begun = excluded.begun, skew = CASE WHEN live.begun = excluded.begun THEN min(live.skew, excluded.skew) ELSE excluded.skew END
    WHERE excluded.begun >= live.begun OR live.at < ?6`).bind(me, n, now, skew, body, now - LIVE_SILENT).run();
  return say({ kept: meta.changes > 0 });
}

async function answer(req, env, now: number, after: (work: Promise<unknown>) => void) {
  const [, what, kind, id, ...rest] = new URL(req.url).pathname.split('/');
  if (!what && req.method === 'GET') return say({ home: 'domestique' });
  if (what === 'signin' && req.method === 'POST') return signIn(req, env, now);

  const token = /^Bearer (\w+)$/.exec(req.headers.get('authorization') ?? '')?.[1];
  const mine = token && (await hash(token));
  const who = mine && (await env.DB.prepare('SELECT people.id, people.email FROM devices JOIN people ON people.id = devices.person WHERE devices.token = ?1').bind(mine).first());
  const leaving = req.method === 'DELETE' && ['me', 'signin'].includes(what); // off the list, a person may still take out what is theirs
  if (!who || !(leaving || invited(who.email, env))) return say({ error: 'sign in' }, 401);
  const me = who.id;

  if (what === 'signin' && req.method === 'DELETE') {
    await env.DB.batch([env.DB.prepare('DELETE FROM devices WHERE token = ?1').bind(mine), env.DB.prepare('DELETE FROM live WHERE person = ?1').bind(me)]); // a phone still lifting puts its workout back by itself
    return say({ out: true });
  }
  if (what === 'me' && req.method === 'DELETE') {
    await env.DB.batch(['DELETE FROM rows WHERE person = ?1', 'DELETE FROM live WHERE person = ?1', 'DELETE FROM notes WHERE person = ?1', 'DELETE FROM remarks WHERE person = ?1', 'DELETE FROM devices WHERE person = ?1', 'DELETE FROM people WHERE id = ?1'].map((q) => env.DB.prepare(q).bind(me)));
    return say({ gone: true });
  }
  if (what === 'live' && !id) return live(req, env, me, kind, now);
  if (what === 'note' && req.method === 'POST') {
    if (Number(req.headers.get('content-length')) > POST_MAX) return say({ ok: false, why: 'big' });
    const said = await req.text();
    if (said.length > POST_MAX) return say({ ok: false, why: 'big' });
    const all = await Promise.resolve(said).then(JSON.parse).catch(() => null), m = said.length <= NOTE_MAX || all?.op === 'report' ? all : null; // the room is a report's alone
    return say(await takeNote(m, me, env, now, after).catch((err) => {
      console.error('note', err?.message); // GitHub's answer only: never the words or the key
      return { ok: false, why: 'later' };
    }));
  }
  if (what === 'since' && req.method === 'GET') {
    await env.DB.prepare('UPDATE rows SET body = NULL WHERE person = ?1 AND gone < ?2 AND body IS NOT NULL').bind(me, now - WEEK).run();
    const { results } = await env.DB.prepare(`SELECT kind, id, changed, seq, gone FROM rows WHERE person = ?1 AND seq > ?2 ORDER BY seq LIMIT ${PAGE}`).bind(me, Number(kind) || 0).all();
    return say(results);
  }
  if (what !== 'row' || !KINDS.includes(kind) || !/^[\w-]{1,40}$/.test(id ?? '') || rest.length) return say({ error: 'no such place' }, 404);
  if (req.method === 'PUT' && kind === 'set') return keepSet(req, env, me, id);
  if (req.method === 'PUT') return keepRow(req, env, me, kind, id);
  if (req.method !== 'GET') return say({ error: 'no' }, 405);
  const row = await env.DB.prepare('SELECT body FROM rows WHERE person = ?1 AND kind = ?2 AND id = ?3').bind(me, kind, id).first();
  return row?.body ? new Response(new Uint8Array(row.body), { headers: { 'content-type': 'application/octet-stream' } }) : say({ error: 'none' }, 404);
}

export default {
  async fetch(req, env, ctx) {
    let res;
    try {
      res = req.method === 'OPTIONS' ? new Response(null, { status: 204 }) : await answer(req, env, Date.now(), (work) => ctx.waitUntil(work));
    } catch (err) {
      console.error('home', err?.message); // the reason only: never a row, an email or a token
      res = say({ error: 'try later' }, 500);
    }
    const out = new Response(res.body, res);
    for (const [k, v] of Object.entries({
      'access-control-allow-origin': env.SITE,
      'access-control-allow-headers': 'authorization, content-type, x-changed, x-gone',
      'access-control-allow-methods': 'GET, PUT, POST, DELETE',
      'access-control-max-age': '86400',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      vary: 'origin',
    })) out.headers.set(k, v);
    return out;
  },
};
