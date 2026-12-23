/**
 * Put the home online live (ADR 0067): make its database if there is none, add what is new to it, send the server, and see it
 * answer; if it doesn't, the server of before goes back. Run by .github/workflows/home.yml, with the account's key and
 * number in the environment (CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID) and HOME_INVITED: the emails that may sign in;
 * HOME_GITHUB_KEY: writes issues in this repository only, for ride feedback (without it the rest still works).
 */
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WHERE } from '../../src/home/where.js';

const NAME = 'domestique-home';
const EMPTY = 'filled-in-at-deploy';
/** By its full path: the work happens in a folder of its own, where npx would not find it. */
export const WRANGLER_HERE = fileURLToPath(new URL('../../node_modules/.bin/wrangler', import.meta.url));

/** The settings with the database's id in place. @param {string} toml @param {string} id */
export function withDatabase(toml, id) {
  if (!toml.includes(EMPTY) || !/^[0-9a-f-]{36}$/.test(id)) throw new Error('no place for the database id, or no id');
  return toml.replace(EMPTY, id);
}
/**
 * How many may sign in, or a stop that says what is wrong with the list and never what it holds: this log is public.
 * Read the way the server reads it (home/server.js). @param {string} [list]
 */
export function invitedCount(list) {
  const all = (list ?? '').split(/[\s,]+/).filter(Boolean);
  const fix = 'Set the HOME_INVITED secret again: only the email you sign in to Google with, commas between more.';
  if (!all.length) throw new Error(`HOME_INVITED is missing or empty, so nobody could sign in. Nothing was changed. ${fix}`);
  const bad = all.findIndex((one) => !/^[^@\s"'<>;:]+@[^@\s"'<>;:]+\.[a-z]{2,}$/i.test(one) || /@example\./i.test(one));
  if (bad >= 0) throw new Error(`HOME_INVITED: entry ${bad + 1} of ${all.length} is not an email address. Nothing was changed. ${fix}`);
  return all.length;
}
/** The address in what wrangler says after a deploy, or null. @param {string} said */
export const addressIn = (said) => /https:\/\/[\w-]+\.[\w-]+\.workers\.dev/.exec(said)?.[0] ?? null;

/** Does it answer as ours? New addresses take a while. @param {string} address */
async function answers(address, tries = 20) {
  for (let i = 0; i < tries; i++) {
    const r = await fetch(address, { signal: AbortSignal.timeout(5000) }).then((x) => x.json()).catch(() => null);
    if (r?.home === 'domestique') return true;
    await new Promise((ok) => setTimeout(ok, 3000));
  }
  return false;
}

async function main() {
  const invited = invitedCount(process.env.HOME_INVITED); // before anything is made or changed
  const dir = mkdtempSync(join(tmpdir(), 'home-'));
  try {
    cpSync(new URL('../../home/', import.meta.url), dir, { recursive: true });
    const wrangler = (...a) => execFileSync(WRANGLER_HERE, a, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } });
    const find = () => JSON.parse(wrangler('d1', 'list', '--json')).find((d) => d.name === NAME)?.uuid;
    const toml = join(dir, 'wrangler.toml');
    let id = find();
    if (!id) {
      wrangler('d1', 'create', NAME);
      id = find();
    }
    writeFileSync(toml, withDatabase(readFileSync(toml, 'utf8'), id));
    wrangler('d1', 'migrations', 'apply', 'DB', '--remote'); // only ever adds, so the server still live goes on reading it
    const secrets = join(dir, 'secrets.json');
    writeFileSync(secrets, JSON.stringify({ INVITED: process.env.HOME_INVITED, GITHUB_KEY: process.env.HOME_GITHUB_KEY ?? '' }));
    const was = (() => { try { return JSON.parse(wrangler('deployments', 'list', '--json')).length > 0; } catch { return false; } })();
    const address = addressIn(wrangler('deploy', '--secrets-file', secrets, '--var', `GOOGLE_CLIENT:${WHERE.google ?? ''}`));
    if (!address) throw new Error('deployed, but no address came back: open Workers & Pages once on Cloudflare to pick one');
    if (!(await answers(address))) {
      if (was) wrangler('rollback', '--message', 'did not answer', '--yes');
      throw new Error(`${address} did not answer${was ? '; the server of before is back' : ''}`);
    }
    console.log(`live: ${address}\nmay sign in: ${invited} ${invited === 1 ? 'person' : 'people'}\nride feedback key: ${process.env.HOME_GITHUB_KEY ? 'set' : 'not set'}`);
    if (WHERE.home && WHERE.home !== address) throw new Error(`the site asks ${WHERE.home}, not this address (src/home/where.js)`);
  } finally {
    rmSync(dir, { recursive: true, force: true }); // it held the invite list
  }
}
if (import.meta.main ?? process.argv[1]?.endsWith('tools/home/deploy.mjs')) main().catch((err) => { console.error(`${process.env.GITHUB_ACTIONS ? '::error::' : ''}${err.message.split('\n')[0]}`); process.exitCode = 1; });
