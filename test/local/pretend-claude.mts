#!/usr/bin/env node
/** A stand-in for Claude Code in tests: same lines in and out, a made-up answer, no network. PRETEND picks how it behaves. */
import { createInterface } from 'node:readline';
const how = process.env.PRETEND ?? 'answers';
if (how === 'old') { process.stderr.write("error: unknown option '--safe-mode'\n"); process.exit(1); }
const out = (o) => process.stdout.write(`${JSON.stringify(o)}\n`);
let turns = 0;
for await (const line of createInterface({ input: process.stdin })) {
  const said = JSON.parse(line).message.content[0].text;
  turns += 1;
  out({ type: 'system', subtype: 'init', tools: ['StructuredOutput'] });
  if (how === 'silent') continue;
  if (how === 'signed-out') out({ type: 'result', is_error: true, result: 'Not logged in · Please run /login' });
  else if (how === 'limit') out({ type: 'result', is_error: true, result: "You've hit your session limit · resets 11pm" });
  else out({ type: 'result', is_error: false, duration_api_ms: 700, structured_output: { say: `Turn ${turns}, ${said.length} letters.`, sets: [], weight: 'same', act: 'none', feedback: false, env: Object.keys(process.env).filter((k) => /ANTHROPIC|CLAUDE_CODE_USE/.test(k)), args: process.argv.slice(2), cwd: process.cwd() } });
}
