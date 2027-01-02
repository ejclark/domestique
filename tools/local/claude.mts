/**
 * Claude Code as the lifting coach's mind, on the owner's own machine and plan (ADR 0075). It answers one turn in the
 * API's shape and can do nothing else: no tools, no commands, no files, no plugins, no memory, an empty folder to stand in.
 *
 * It runs the owner's own, unchanged `claude`, which signs itself in; this file never sees, asks for or stores a login. API
 * keys are taken out of what it inherits, because with `claude -p` a key in the shell is used before the plan and bills it
 * (code.claude.com/docs/en/authentication, "Authentication precedence", read Dec 24, 2026). `--bare` would start faster but
 * never uses the plan (headless.md, "Start faster with bare mode").
 */
import { spawn, type SpawnOptions } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** The page gives up at 13 s (mind.ts). */
export const ANSWER_MS = 12000;

/** @returns nothing said in the gym is ever among these */
export const claudeArgs = ({ system, schema, model }: {system: string, schema: Loose, model: string}): string[] => [
  '-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose',
  '--model', model, '--effort', 'low',
  '--system-prompt', system, '--json-schema', JSON.stringify(schema),
  '--tools', '', '--strict-mcp-config', '--setting-sources', '', '--safe-mode', '--disable-slash-commands',
  '--permission-mode', 'dontAsk', '--no-session-persistence',
];

/** What Claude Code inherits: everything but what would bill an API key or send it to another provider. */
export const planEnv = (env: NodeJS.ProcessEnv) => ({ ...Object.fromEntries(Object.entries(env).filter(([k]) => !/^(ANTHROPIC_|CLAUDE_CODE_USE_|CLAUDECODE$|CLAUDE_CODE_SIMPLE$)/.test(k))), CLAUDE_CODE_DISABLE_TERMINAL_TITLE: '1' }); // or some versions ask Claude for a title beside every answer

/**
 * Claude Code's own error words as the few the coach knows (WHY in talk-claude.ts, LAPTOP_WHY in mind.ts). "Not signed in"
 * only for words that say so: a 403 can be a network or a plan, and signing in again wouldn't help.
 */
export function reason(text = '') {
  if (/not logged in|\/login|authentication_error|invalid (api key|bearer token|authentication)|oauth (token|session)[^.]*(expired|revoked|invalid)|\b401\b/i.test(text)) return 'key';
  if (/limit|credit|billing|\b429\b/i.test(text)) return 'limit';
  if (/unknown option|selected model|model[^.]*(not exist|not found)/i.test(text)) return 'old';
  return 'busy';
}

/** What Claude Code itself said, as one line for the owner's Terminal, with anything that could be a key or an address out. */
export const detail = (text = '') => (text.split('\n').map((l) => l.trim()).filter((l) => l && !/^\[claude-code:/.test(l))[0] ?? '')
  .replace(/\S+@\S+/g, '(address)').replace(/\bsk-\S+|[\w-]{24,}/g, '(left out)').slice(0, 200);

/** What one turn comes back as: the words, or why there are none. */
export type Answer = { text?: string; error?: string; detail?: string; parts?: { allMs: number; claudeMs: number|null; waited: boolean } };

/** A program once it runs, as much of it as is used here. */
type Pipe = { setEncoding(how: 'utf8'): Pipe; on(what: string, then: (d: string) => void): unknown };
type Child = { pid?: number; stdin: { on(what: string, then: () => void): unknown; write?(line: string): unknown; end(): unknown }; stdout: Pipe; stderr: Pipe; on(what: string, then: () => void): unknown; kill(): unknown };

/** One running `claude`: starts at once, answers when asked. */
class Process {
  declare buf: string; declare err: string; declare wait: any; declare over: boolean; declare api: number; declare child: Child;
  declare died: any;
  constructor({ bin, args, env, cwd, spawnImpl }) {
    this.buf = '';
    this.err = '';
    this.wait = null;
    this.over = false;
    this.api = 0; // Claude Code counts a session's time with Claude in one sum
    this.child = spawnImpl(bin, args, { cwd, env, stdio: ['pipe', 'pipe', 'pipe'] });
    this.child.stdout.setEncoding('utf8').on('data', (d) => this.read(d));
    this.child.stderr.setEncoding('utf8').on('data', (d) => { this.err = (this.err + d).slice(-2000); });
    this.child.stdin.on('error', () => {}); // it closed first: 'exit' says why
    this.child.on('error', () => this.end({ error: 'missing' }));
    this.child.on('exit', () => this.end({ error: reason(this.err), detail: detail(this.err) }));
  }

  end(answer) {
    this.over = true;
    this.finish(answer);
  }

  finish(answer) {
    const w = this.wait;
    this.wait = null;
    if (w) w(answer);
    else if (this.over && answer.error) this.died = answer;
  }

  read(chunk) {
    this.buf += chunk;
    for (let i; (i = this.buf.indexOf('\n')) >= 0;) {
      const line = this.buf.slice(0, i);
      this.buf = this.buf.slice(i + 1);
      let m;
      try { m = JSON.parse(line); } catch { continue; }
      if (m.type !== 'result') continue;
      const out = m.structured_output;
      const claudeMs = m.duration_api_ms - this.api;
      this.api = m.duration_api_ms;
      this.finish(!m.is_error && out && typeof out === 'object'
        ? { text: JSON.stringify(out), claudeMs }
        : m.is_error ? { error: reason(String(m.result ?? '')), detail: detail(String(m.result ?? '')) } : { error: 'declined' });
    }
  }

  ask(text: string, ms): Promise<{text?: string, error?: string, detail?: string, claudeMs?: number}> {
    if (this.over) return Promise.resolve(this.died ?? { error: 'busy' });
    return new Promise((ok) => {
      const timer = setTimeout(() => this.end({ error: 'slow' }), ms);
      this.wait = (a) => { clearTimeout(timer); ok(a); };
      this.child.stdin.write(`${JSON.stringify({ type: 'user', message: { role: 'user', content: [{ type: 'text', text }] }, parent_tool_use_id: null, session_id: '' })}\n`);
    });
  }

  stop() {
    this.over = true;
    this.child.stdin.end();
    // A `claude` that never started has no pid, and Node then signals whatever number lay in memory: at worst every program of this user.
    if (this.child.pid) this.child.kill();
  }
}

/**
 * keep, how `claude` is held between answers:
 *   'none'   started for each answer
 *   'ready'  the next one is started ahead and waits; each still answers one turn, so an answer depends only on its turn, as with the API
 *   'open'   one session for the whole workout; it remembers what the page also sends, and grows
 * */
export function createClaude({ system, schema, model, keep = 'ready', bin = 'claude', env = process.env, spawnImpl = spawn, now = () => performance.now(), answerMs = ANSWER_MS }: {system: string, schema: Loose, model: string, keep?: 'none'|'ready'|'open', bin?: string, env?: NodeJS.ProcessEnv, spawnImpl?: (bin: string, args: string[], how: SpawnOptions) => Child, now?: () => number, answerMs?: number}) {
  const cwd = mkdtempSync(join(tmpdir(), 'domestique-coach-')); // empty: nothing of the owner's is in reach
  const start = () => new Process({ bin, args: claudeArgs({ system, schema, model }), env: planEnv(env), cwd, spawnImpl });
  let next = keep === 'none' ? null : start();
  let busy: Promise<unknown> = Promise.resolve();
  let closed = false;

  const one = async (text: string): Promise<Answer> => {
    if (closed) return { error: 'offline' };
    const from = now();
    let p = next && !next.over ? next : null;
    const waited = Boolean(p);
    p ??= start();
    let r = await p.ask(text, answerMs);
    if (r.error === 'key' && waited) { // it began before the sign-in: one that begins now may be let in
      p.stop();
      p = start();
      r = await p.ask(text, answerMs - (now() - from));
    }
    next = keep === 'open' ? p : null;
    const { claudeMs, ...a } = r;
    const allMs = now() - from;
    if (keep !== 'open') p.stop();
    if (keep === 'ready' && !closed) next = start();
    return { ...a, parts: { allMs: Math.round(allMs), claudeMs: claudeMs === undefined ? null : Math.round(claudeMs), waited } };
  };
  return {
    /** One turn at a time. @param text turnText() in buddy-claude.ts */
    ask: (text: string) => (busy = busy.then<Answer>(() => one(text))),
    close() {
      closed = true;
      next?.stop();
    },
  };
}
