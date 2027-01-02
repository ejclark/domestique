/**
 * A home online on this computer, for tests: the real server (home/server.ts) over Node's own SQLite in place of
 * Cloudflare's, and sign-in cards signed by a made-up Google. No account, no network, invented people only.
 */
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createSign, generateKeyPairSync } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import server from '../../home/server.ts';

export const CLIENT = 'trial-client';
const MIGRATIONS = new URL('../../home/migrations/', import.meta.url);

/** The part of Cloudflare's D1 the server uses, over a database in memory. */
export function d1() {
  const db = new DatabaseSync(':memory:');
  for (const f of readdirSync(MIGRATIONS).sort()) db.exec(readFileSync(new URL(f, MIGRATIONS), 'utf8'));
  const prepare = (sql) => {
    let args: Loose = {};
    const st = db.prepare(sql);
    const used = new Set([...sql.matchAll(/\?(\d+)/g)].map((m) => m[1]));
    const me = {
      bind: (...a) => { args = Object.fromEntries(a.map((v, i) => [`?${i + 1}`, v instanceof ArrayBuffer ? new Uint8Array(v) : v]).filter(([k]) => used.has(k.slice(1)))); return me; },
      first: async () => st.get(args) ?? null,
      all: async () => ({ results: st.all(args) }),
      run: async () => ({ meta: { changes: Number(st.run(args).changes) } }),
    };
    return me;
  };
  return { prepare, batch: (all) => Promise.all(all.map((s) => s.run())), db };
}

/** The made-up Google's pair of keys, made once a process: making one takes up to half a second, and a test that wants a stranger's makes its own. */
let pair: ReturnType<typeof rsa> | undefined;
const rsa = () => generateKeyPairSync('rsa', { modulusLength: 2048 });

/** A made-up Google: its public keys, and cards for made-up people. */
export function madeUpGoogle() {
  const { publicKey, privateKey } = pair ??= rsa();
  const part = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const card = (email, { key = privateKey, kid = 'k1', alg = 'RS256', ...claims } = {}) => {
    const said = `${part({ alg, kid })}.${part({ iss: 'https://accounts.google.com', aud: CLIENT, sub: `g-${email}`, email, email_verified: true, exp: Math.floor(Date.now() / 1000) + 600, ...claims })}`;
    return `${said}.${createSign('RSA-SHA256').update(said).sign(key, 'base64url')}`;
  };
  return { keys: { keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256' }] }, card };
}

/** The server called straight, with no port. */
export function home({ invited = 'rider@example.com, partner@example.com', site = 'http://site.test' }: { invited?: string; site?: string } = {}): {fetch: typeof fetch, card: Function, env: Loose, db: DatabaseSync, after: Promise<unknown>[]} {
  const google = madeUpGoogle();
  const { db, ...DB } = d1();
  const after: Promise<unknown>[] = []; // what the server goes on with once it has answered
  const env = { DB, SITE: site, INVITED: invited, GOOGLE_CLIENT: CLIENT, KEYS_URL: `data:application/json,${encodeURIComponent(JSON.stringify(google.keys))}` };
  return { env, db, card: google.card, after, fetch: (url, o) => server.fetch(new Request(url, o), env, { waitUntil: (work: Promise<unknown>) => after.push(work) }) };
}

/** The same on a port, for a real browser. */
export async function serveHome(site, invited?) {
  const h = home({ site, ...(invited && { invited }) });
  const s = createServer(async (req, res) => {
    const body = [];
    for await (const c of req) body.push(c);
    const has = !['GET', 'HEAD', 'OPTIONS'].includes(req.method) && body.length;
    const r = await h.fetch(`http://${req.headers.host}${req.url}`, { method: req.method, headers: Object.fromEntries(Object.entries(req.headers).filter(([k]) => k !== 'connection')) as Record<string, string>, ...(has && { body: Buffer.concat(body) }) });
    res.writeHead(r.status, Object.fromEntries(r.headers)).end(Buffer.from(await r.arrayBuffer()));
  });
  await new Promise<void>((ok) => s.listen(0, '127.0.0.1', ok));
  return { ...h, url: `http://127.0.0.1:${(s.address() as AddressInfo).port}`, close: () => s.close() };
}
