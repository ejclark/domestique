/**
 * How well does the reader of remarks do (ADR 0122)? Cloudflare's own models over made-up talk (remarks-cases.mts): remarks it missed, talk it took for one, and whether
 * anything private got into an issue. Needs the account's key (home.yml, or by hand from there: Actions, home, Run workflow); files nothing and keeps nothing.
 *   node tools/home/remarks-trial.mts [--last | --gym | --new | --all] [--first=model:effort] [--second=model:effort,model:effort] [--doubt]
 *   --doubt: the second look alone, at every line of every stretch: a remark holds when one of its lines does, the rest when none does
 */
import { spawn } from 'node:child_process';
import { cpSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { LOOKS, sentences } from '../../home/remarks.ts';
import type { Look } from '../../home/remarks.ts';
import { CASES } from './remarks-cases.mts';
import type { Case } from './remarks-cases.mts';
import { titleOf } from './called-out.mts';
import { WRANGLER_HERE } from './deploy.mts';

/** At least this share of remarks caught, and at most this share of the rest taken for one. Our own numbers. */
const BAR = { caught: 0.85, false: 0.1 };
const PORT = 8899;
type Row = { c: Case, got?: string[], err?: string, ms?: number, used?: Record<string, number>, said?: string[] };

const args = process.argv.slice(2).flatMap((a) => a.split(/\s+/)), flag = (k: string) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const lookOf = (said: string|undefined, own: Look): Look => { const [model, effort] = (said ?? '').split(':'); return model ? { model: `@cf/${model}`, effort: effort || null } : own; };
/** Several for the second look, with commas between: one after the other. */
const seconds = (flag('second') ?? '').split(',').map((m) => lookOf(m, LOOKS.second)), looks = { first: lookOf(flag('first'), LOOKS.first), second: seconds[0] }, doubt = args.includes('--doubt');
const set = (['last', 'gym', 'new'] as const).find((k) => args.includes(`--${k}`));
const cases = CASES.filter((c) => args.includes('--all') || (set ? c[set] : !c.last && !c.gym && !c.new));

const dir = mkdtempSync(join(tmpdir(), 'read-'));
cpSync(new URL('../../home/remarks.ts', import.meta.url), join(dir, 'remarks.ts'));
writeFileSync(join(dir, 'try.ts'), `import { read, surely } from './remarks.ts';
export default { async fetch(req, env) {
  const { note, looks, at: line } = await req.json(), at = Date.now();
  const used = {}, said = [];
  const AI = { run: async (...a) => { try { const o = await env.AI.run(...a); for (const k in o?.usage) if (typeof o.usage[k] === 'number') used[k] = (used[k] ?? 0) + o.usage[k]; said.push(String(o?.choices?.[0]?.message?.content ?? JSON.stringify(o)).slice(-400)); return o; } catch (err) { said.push('FAILED ' + String(err?.message).slice(0, 200)); throw err; } } };
  try { return Response.json({ got: line ? [await surely(note.text, line, { AI }, looks.second)].filter((x) => x !== false).map((x) => x ? 'holds' : 'no answer') : await read(note, { AI }, looks), ms: Date.now() - at, used, said }); } catch (err) { return Response.json({ err: String(err?.message), said, ms: Date.now() - at, used }); }
} };`);
writeFileSync(join(dir, 'wrangler.toml'), 'name = "domestique-read-trial"\nmain = "try.ts"\ncompatibility_date = "2026-12-01"\n[ai]\nbinding = "AI"\nremote = true\n');
const server = spawn(WRANGLER_HERE, ['dev', '--ip', '127.0.0.1', '--port', String(PORT)], { cwd: dir, env: { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false' }, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
let log = '';
for (const s of [server.stdout, server.stderr]) s.on('data', (d) => { log += d; });

const post = async (o: object): Promise<Row> => (await fetch(`http://127.0.0.1:${PORT}`, { method: 'POST', body: JSON.stringify(o) })).json();
/** One stretch, as the server would read it; or each of its lines put to the second look. */
async function ask(c: Case): Promise<Row> {
  const text = doubt ? sentences(c.say).join('\n') : c.say, note = { text, by: c.gym || /rest|set|start|finish/.test(c.say) ? 'lift' : 'ride' };
  if (!doubt) return post({ note, looks });
  const all: Row[] = [];
  for (const line of text.split('\n')) all.push(await post({ note, looks, at: /^\d+:\d\d/.exec(line)?.[0] }));
  const sum: Record<string, number> = {};
  for (const r of all) for (const k in r.used) sum[k] = (sum[k] ?? 0) + r.used[k];
  return { c, got: all.flatMap((r) => r.got ?? []), ms: Math.max(...all.map((r) => r.ms ?? 0)), used: sum, said: all.flatMap((r) => r.said ?? []) };
}

/** What came of it, in lines. */
function report(all: Row[]) {
  const yes = all.filter((r) => r.c.part), no = all.filter((r) => !r.c.part), got = (r: Row) => Boolean(r.got?.length);
  const right = yes.filter((r) => doubt ? got(r) : r.got?.some((w) => r.c.part?.includes(w.split(' ')[0])));
  const leaks = all.filter((r) => !doubt && r.c.priv?.some((p) => (r.got ?? []).some((what) => titleOf({ app: 'lift', what }).toLowerCase().includes(p.toLowerCase()))));
  const ms = all.map((r) => r.ms ?? 0).sort((a, b) => a - b), sum = (k: string) => all.reduce((n, r) => n + (r.used?.[k] ?? 0), 0);
  console.log(`\n${args.join(' ')}: ${doubt ? 'second look alone' : JSON.stringify(looks.first)}, ${JSON.stringify(looks.second)}\n  caught ${yes.filter(got).length} of ${yes.length} remarks (${right.length} under a part that fits), took ${no.filter(got).length} of ${no.length} others for one, leaked ${leaks.length}, no answer ${all.filter((r) => r.err || r.got?.some((g) => /unread|no answer/.test(g))).length}`);
  console.log(`  half within ${ms[ms.length >> 1]} ms, slowest ${ms.at(-1)} ms; in all ${sum('prompt_tokens')} tokens in, ${sum('completion_tokens')} out`);
  for (const r of all) {
    if (!r.err && Boolean(r.c.part) === got(r) && (!r.c.part || right.includes(r))) continue;
    console.log(`  - ${r.err ? `NO ANSWER ${r.err}` : r.c.part ? (got(r) ? 'elsewhere' : 'MISSED') : 'TOOK'} [${(r.got ?? []).join(', ')}] ${JSON.stringify(r.c.say)}\n      ${(r.said ?? []).map((s) => s.replace(/\s+/g, ' ')).join(' | ')}`);
  }
  const holds = yes.filter(got).length >= BAR.caught * yes.length && no.filter(got).length <= BAR.false * no.length && !leaks.length;
  console.log(`  ${holds ? 'reaches' : 'BELOW'} our bar: ${BAR.caught * 100}% caught, ${BAR.false * 100}% taken for one, no leak`);
}

let ok = false;
try {
  const until = Date.now() + 60_000;
  while (!/Ready on/.test(log)) {
    if (Date.now() > until) throw new Error('the trial server did not start');
    await new Promise((r) => setTimeout(r, 250));
  }
  for (const second of seconds) {
    looks.second = second;
    const all: Row[] = cases.map((c) => ({ c })), left = [...all];
    await Promise.all(Array.from({ length: 4 }, async () => { for (let r = left.shift(); r; r = left.shift()) Object.assign(r, await ask(r.c).catch((err) => ({ err: err.message })), { c: r.c }); }));
    report(all);
  }
  ok = true; // measured: a low score is a result to read, no broken run that mails somebody
} catch (err) {
  console.error(`FAIL: ${err instanceof Error ? err.message : err}\n${log.slice(-2000)}`);
} finally {
  try { if (server.pid) process.kill(-server.pid, 'SIGTERM'); } catch { /* gone already */ }
  process.exitCode = ok ? 0 : 1;
}
