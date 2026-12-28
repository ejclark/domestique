/**
 * A home online on this computer, for tests: the real server (home/server.js) over Node's own SQLite in place of
 * Cloudflare's, and sign-in cards signed by a made-up Google. No account, no network, invented people only.
 */
import { createServer } from 'node:http';
import { createSign, generateKeyPairSync } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import server from '../../home/server.js';

export const CLIENT = 'trial-client';
const MIGRATIONS = new URL('../../home/migrations/', import.meta.url);

/** The part of Cloudflare's D1 the server uses, over a database in memory. */
export function d1() {
  const db = new DatabaseSync(':memory:');
  for (const f of readdirSync(MIGRATIONS).sort()) db.exec(readFileSync(new URL(f, MIGRATIONS), 'utf8'));
  const prepare = (sql) => {
    let args = {};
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

/** A made-up Google: its public keys, and cards for made-up people. */
export function madeUpGoogle() {
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const part = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const card = (email, { key = privateKey, kid = 'k1', alg = 'RS256', ...claims } = {}) => {
    const said = `${part({ alg, kid })}.${part({ iss: 'https://accounts.google.com', aud: CLIENT, sub: `g-${email}`, email, email_verified: true, exp: Math.floor(Date.now() / 1000) + 600, ...claims })}`;
    return `${said}.${createSign('RSA-SHA256').update(said).sign(key, 'base64url')}`;
  };
  return { keys: { keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256' }] }, card };
}

/** A made-up GitHub: keeps what it is asked, numbers issues from 41, and answers `status` when told to. */
export function madeUpGitHub() {
  const g = { calls: [], status: 201, down: false, slow: 0, cut: false, issues: [] };
  let n = 40;
  g.fetch = async (url, o) => {
    await new Promise((r) => setTimeout(r, g.slow));
    if (g.down) throw new TypeError('Failed to fetch');
    if (o.method === 'GET') return Response.json(/direction=asc/.test(url) ? [...g.issues].reverse() : g.issues, { status: g.status < 300 ? 200 : g.status });
    g.calls.push({ url, method: o.method, headers: o.headers, body: JSON.parse(o.body) });
    if (o.method === 'POST' && g.status < 300) g.issues.unshift({ number: n + 1, body: JSON.parse(o.body).body });
    if (g.cut) { n += 1; throw new TypeError('the answer was lost'); }
    return Response.json(g.status < 300 ? { number: o.method === 'POST' ? (n += 1) : n } : { message: 'no' }, { status: g.status });
  };
  return g;
}

/** The server called straight, with no port. @returns {{fetch: typeof fetch, card: Function, env: object, db: DatabaseSync}} */
export function home({ invited = 'rider@example.com, partner@example.com', site = 'http://site.test', github = madeUpGitHub() } = {}) {
  const google = madeUpGoogle();
  const { db, ...DB } = d1();
  const env = { DB, SITE: site, INVITED: invited, GOOGLE_CLIENT: CLIENT, GITHUB_KEY: 'made-up', FETCH: github.fetch, KEYS_URL: `data:application/json,${encodeURIComponent(JSON.stringify(google.keys))}` };
  return { env, db, github, card: google.card, fetch: (url, o) => server.fetch(new Request(url, o), env) };
}

/** The same on a port, for a real browser. */
export async function serveHome(site) {
  const h = home({ site });
  const s = createServer(async (req, res) => {
    const body = [];
    for await (const c of req) body.push(c);
    const has = !['GET', 'HEAD', 'OPTIONS'].includes(req.method) && body.length;
    const r = await h.fetch(`http://${req.headers.host}${req.url}`, { method: req.method, headers: Object.fromEntries(Object.entries(req.headers).filter(([k]) => k !== 'connection')), ...(has && { body: Buffer.concat(body) }) });
    res.writeHead(r.status, Object.fromEntries(r.headers)).end(Buffer.from(await r.arrayBuffer()));
  });
  await new Promise((ok) => s.listen(0, '127.0.0.1', ok));
  return { ...h, url: `http://127.0.0.1:${s.address().port}`, close: () => s.close() };
}
