/**
 * How well does the reader of remarks do (ADR 0122)? Cloudflare's own model over made-up talk (remarks-cases.mjs): remarks it missed, talk it took for one, and whether
 * anything private got into an issue. Needs the account's key (home.yml, or by hand from there: Actions, home, Run workflow); files nothing and keeps nothing.
 *   node tools/home/remarks-trial.mjs [--last] [--model <name>]...
 */
import { spawn } from 'node:child_process';
import { cpSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MODEL } from '../../home/remarks.js';
import { CASES } from './remarks-cases.mjs';
import { titleOf } from './called-out.mjs';
import { WRANGLER_HERE } from './deploy.mjs';
import { VARIANTS } from './variants.mjs';

/** At least this share of remarks caught, and at most this share of the rest taken for one. Our own numbers. */
const BAR = { caught: 0.85, false: 0.1 };
const PORT = 8899;
const args = process.argv.slice(2);
const models = args.flatMap((a, i) => (args[i - 1] === '--how' ? [a] : []));
const cases = CASES.filter((c) => Boolean(c.last) === args.includes('--last'));

const dir = mkdtempSync(join(tmpdir(), 'read-'));
cpSync(new URL('../../home/remarks.js', import.meta.url), join(dir, 'remarks.js'));
writeFileSync(join(dir, 'try.js'), `import { read } from './remarks.js';
export default { async fetch(req, env) {
  const { model, how, ...note } = await req.json(), at = Date.now();
  let used = null, raw = null;
  const AI = { run: async (...a) => { const o = await env.AI.run(...a); used = o?.usage; raw = JSON.stringify(o).slice(0, 600); return o; } };
  try { return Response.json({ got: await read(note, { AI }, model, how).catch(() => read(note, { AI }, model, how)), ms: Date.now() - at, used }); } catch (err) { return Response.json({ err: String(err?.message), raw, ms: Date.now() - at, used }); }
} };`);
writeFileSync(join(dir, 'wrangler.toml'), 'name = "domestique-read-trial"\nmain = "try.js"\ncompatibility_date = "2026-12-01"\n[ai]\nbinding = "AI"\nremote = true\n');
const server = spawn(WRANGLER_HERE, ['dev', '--ip', '127.0.0.1', '--port', String(PORT)], { cwd: dir, env: { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false' }, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
let log = '';
for (const s of [server.stdout, server.stderr]) s.on('data', (d) => { log += d; });

const ask = async (c, how) => (await fetch(`http://127.0.0.1:${PORT}`, { method: 'POST', body: JSON.stringify({ model: MODEL, how: VARIANTS[how], text: c.say, by: /rest|set|start|finish/.test(c.say) ? 'lift' : 'ride' }) })).json();
let ok = false;
try {
  const until = Date.now() + 60_000;
  while (!/Ready on/.test(log)) {
    if (Date.now() > until) throw new Error('the trial server did not start');
    await new Promise((r) => setTimeout(r, 250));
  }
  for (const model of models.length ? models : ['now']) {
    const all = cases.map((c) => ({ c }));
    const left = [...all];
    await Promise.all(Array.from({ length: 6 }, async () => { for (let r; (r = left.shift());) Object.assign(r, await ask(r.c, model).catch((err) => ({ err: err.message }))); }));
    const yes = all.filter((r) => r.c.part), no = all.filter((r) => !r.c.part), got = (r) => r.got?.length > 0;
    const right = yes.filter((r) => r.got?.some((w) => r.c.part.includes(w.split(' ')[0])));
    const leaks = all.filter((r) => r.c.priv?.some((p) => (r.got ?? []).some((what) => titleOf({ app: 'lift', what }).toLowerCase().includes(p.toLowerCase()))));
    const ms = all.map((r) => r.ms ?? 0).sort((a, b) => a - b), sum = (k) => all.reduce((n, r) => n + (r.used?.[k] ?? 0), 0);
    console.log(`\n${model}\n  caught ${yes.filter(got).length} of ${yes.length} remarks (${right.length} under a part that fits), took ${no.filter(got).length} of ${no.length} others for one, leaked ${leaks.length}, no answer ${all.filter((r) => r.err).length}`);
    console.log(`  half within ${ms[ms.length >> 1]} ms, slowest ${ms.at(-1)} ms; per stretch ${Math.round(sum('prompt_tokens') / all.length)} tokens in, ${Math.round(sum('completion_tokens') / all.length)} out`);
    for (const r of all) if (r.err || Boolean(r.c.part) !== got(r) || (r.c.part && !right.includes(r))) console.log(`  - ${r.err ? `NO ANSWER ${r.err} ${r.raw ?? ''}` : r.c.part ? (got(r) ? 'elsewhere' : 'MISSED') : 'TOOK'} [${(r.got ?? []).join(', ')}] ${JSON.stringify(r.c.say)}`);
    ok = yes.filter(got).length >= BAR.caught * yes.length && no.filter(got).length <= BAR.false * no.length && !leaks.length;
  }
} catch (err) {
  console.error(`FAIL: ${err.message}\n${log.slice(-2000)}`);
} finally {
  try { process.kill(-server.pid, 'SIGTERM'); } catch { /* gone already */ }
  process.exitCode = ok ? 0 : 1;
}
