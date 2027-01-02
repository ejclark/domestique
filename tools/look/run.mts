#!/usr/bin/env node
/**
 * The end on GitHub's machine (.github/workflows/browser.yml): runs what was asked in the checkout that is looked at, and leaves what
 * it said and how it ended beside what it made, so a run that failed is as easy to read as one that didn't.
 *
 * "No" is an answer: a check that failed, or a page that broke, goes home to the job that asked, whose ask.mts ends with 1 on it. So this
 * run on GitHub is red, and mails the owner, only when the tool never ran or its machine gave out. Cut off when its time is up is an answer too
 * (124): the job that asked is told so, with all the tool had said, and only that job can ask for less at a time (ADR 0110).
 *
 * With {root} in the words, the tool is the one beside this file and {root} is the checkout it looks at: today's camera on yesterday's page.
 *
 *   ASK='["tools/critic/walk.mts","--out","{out}"]' node tools/look/run.mts --root <checkout> --out <dir>
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { askProblem } from './look.mts';

const OURS = fileURLToPath(new URL('../../', import.meta.url));
/** Twenty minutes, or what was asked for (--minutes), an hour at most: a whole workout is as long as it is. */
export const mostMs = (minutes?) => Math.min(60, Math.max(1, Number(minutes) || 20)) * 60000;

/** @returns ran: it ended by itself, whatever it said, or used up its time */
export function look({ ask, root, out, ours = OURS, ms = mostMs() }: {ask: string[], root: string, out: string, ms?: number; ours?: any }): {code: number, seconds: number, ran: boolean} {
  mkdirSync(out, { recursive: true });
  const began = Date.now();
  const end = (code, log, ran = false) => {
    writeFileSync(join(out, 'log.txt'), log);
    const r = { ask, code, ran, seconds: Math.round((Date.now() - began) / 1000) };
    writeFileSync(join(out, 'result.json'), `${JSON.stringify(r, null, 1)}\n`);
    return r;
  };
  const from = Array.isArray(ask) && ask.some((w) => `${w}`.includes('{root}')) ? ours : root;
  const wrong = askProblem(ask) ?? (existsSync(join(from, ask[0])) ? null : `${ask[0]} isn't in the commit that is looked at`);
  if (wrong) return end(2, `${wrong}\n`);
  const r = spawnSync(process.execPath, ask.map((w) => w.replaceAll('{out}', out).replaceAll('{root}', root)), { cwd: from, encoding: 'utf8', timeout: ms, maxBuffer: 64e6 });
  return end(r.status ?? 124, `${r.stdout ?? ''}${r.stderr ?? ''}${r.error ? `\n${r.error.message}` : ''}`, r.status !== null || (r.error as NodeJS.ErrnoException)?.code === 'ETIMEDOUT');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const a = process.argv.slice(2);
  const opt = (f) => resolve(a[a.indexOf(f) + 1]);
  let ask = null;
  try { ask = JSON.parse(process.env.ASK ?? ''); } catch { /* askProblem says it */ }
  const r = look({ ask, root: opt('--root'), out: opt('--out'), ms: mostMs(process.env.MINUTES) });
  console.log(JSON.stringify(r));
  if (r.ran && r.code) console.log(`::notice title=${r.code === 124 ? 'Cut off, out of time' : `It said no (${r.code})`}::the job that asked has the answer; result.json and log.txt are kept with it`);
  process.exitCode = r.ran ? 0 : 1;
}
