#!/usr/bin/env node
/**
 * The judge for one clip, picture or page, before the owner sees it (ADR 0090). Plain code first, free; then one fresh helper.
 *
 *   node tools/critic/clip.mjs press.mp4 [row.mp4] --ask "Could you copy this?" [--role set|lesson|rest|start|page|plan] [--topic bench] [--lift db-bench,row] [--real "sourced numbers"]
 *   node tools/critic/clip.mjs rules press.mp4 [--role set]        only the settled rules: free, a second
 *   node tools/critic/clip.mjs record press.mp4 [row.mp4]          check the helper's answer, print the faults worst first, keep the receipt
 *   node tools/critic/clip.mjs answer press.mp4 2 "why he may see it anyway"
 *   node tools/critic/clip.mjs gate press.mp4 [...]                may it go on his TV? exit 1 when not
 *   node tools/critic/clip.mjs show press.mp4 --topic bench [--unseen "why"]   the same door, for the tools that put things on his TV: lets it in and writes down that he has seen it
 *   node tools/critic/clip.mjs again                               what passed an older set of questions and is worth another look
 *
 * .mp4, .webm, .png, .jpg, or .html (a page is opened at 1920 by 1080, pictured and measured). A page's --role says how strict.
 * Same file, same receipt: nothing is judged twice by the same questions. One helper: about 115,000 tokens for one clip, 150,000 for
 * two, and it finds as much in each: so hand over two at a time.
 *
 * Before all that the helper is asked one thing with nothing else said: what could this be mistaken for, or whom could it offend (likeness.mjs)? A harmful likeness
 * shuts the door for good: no answer and no --unseen opens it, only another picture.
 *
 * With --lift it also prints a second line, for another fresh helper: does the lit muscle sit where a real one does (muscles.mjs)? Once for each new look of the body, not for
 * every clip. What it finds is told and kept, and never closes the door: it has been scored on three pictures.
 */
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { LAYERS, VERSION, clipPrompt, layerOf } from './clips.mjs';
import { codeHash, colors, prepare, small } from './frames.mjs';
import { likenessPrompt, readLikeness, shown } from './likeness.mjs';
import { litBy, musclesPrompt, readMuscles } from './muscles.mjs';
import { ROLES, facts, lineRules, motionRules, pictureRules, screenRules } from './rules.mjs';

/** Shared by every job, outside the repo: what waits for his TV is not public. */
const LEDGER = process.env.CLIP_LEDGER ?? '/mnt/project-files/domestique/critics/clips.jsonl';
const HURTS = ['stops', 'slows', 'small'];
export const shaOf = (file) => createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 16);
const home = (sha) => join(tmpdir(), 'domestique-clips', sha);
const rows = (ledger = LEDGER) => (existsSync(ledger) ? readFileSync(ledger, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);
const add = (row) => { mkdirSync(dirname(LEDGER), { recursive: true }); appendFileSync(LEDGER, `${JSON.stringify(row)}\n`); };

/** The Chrome that cloud sessions come with, when none is on the path. */
const puppeteer = () => { const d = join(homedir(), '.cache/puppeteer/chrome'); return existsSync(d) ? readdirSync(d).map((v) => join(d, v, 'chrome-linux64/chrome')).find(existsSync) : null; };

/** Open a page as his TV would show it: its picture, and what stands on it. Chrome is driven by the repo's own tools, wherever this file was copied to. */
export async function page(file, out, later = []) {
  const near = fileURLToPath(new URL('../e2e/run.mjs', import.meta.url));
  const tools = [near, resolve('tools/e2e/run.mjs')].find(existsSync);
  if (!tools) throw new Error('to open a page, run this inside a checkout of the repo (or hand it a picture)');
  const { Cdp, findChrome, launch } = await import(pathToFileURL(tools).href);
  const chrome = findChrome() ?? puppeteer();
  if (!chrome) throw new Error('no Chrome here: set CHROME to one, or hand it a picture');
  const drawn = join(tmpdir(), `domestique-chrome-${process.pid}.sh`);   // the usual start leaves 3D switched off, and a 3D page then stays empty
  writeFileSync(drawn, `#!/bin/bash\na=(); for x in "$@"; do [ "$x" = --disable-gpu ] || a+=("$x"); done\nexec "${chrome}" --enable-unsafe-swiftshader --use-angle=swiftshader --ignore-gpu-blocklist "\${a[@]}"\n`, { mode: 0o755 });
  const browser = await launch(drawn);
  try {
    const p = await (await Cdp.open(browser.ws)).page();
    await p.send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
    await p.go(/^https?:/.test(file) ? file : pathToFileURL(resolve(file)).href);
    await p.waitFor("document.readyState === 'complete'", 'the page');
    await new Promise((ok) => setTimeout(ok, 1500));
    let opens = false;
    for (let i = 0; i < 20 && !(opens = await p.evaluate("getComputedStyle(document.body).visibility !== 'hidden' && !!(document.body.innerText.trim() || document.querySelector('canvas,svg,img,video'))")); i++) await new Promise((ok) => setTimeout(ok, 500));
    const f = { ...await p.evaluate(`(${facts})()`), opens };
    writeFileSync(out, Buffer.from((await p.shot({ format: 'png' })).data, 'base64'));
    for (const [name, wait] of later) { await new Promise((ok) => setTimeout(ok, wait)); writeFileSync(name, Buffer.from((await p.shot({ format: 'png' })).data, 'base64')); }
    return f;
  } finally { await browser.stop(); }
}

/** Everything plain code can say. */
async function look(file, dir, role, bits) {
  mkdirSync(dir, { recursive: true });
  let f = null, seen = file;
  if (/\.html$/i.test(file)) { seen = join(dir, 'page.png'); f = await page(file, seen); }
  const r = prepare(seen, dir, bits);
  const one = small(seen, r.measured ? 1 : 0)[0];
  const broken = [...pictureRules(one, colors), ...(r.measured ? motionRules(r.measured, role) : []), ...(f ? screenRules(f, role) : [])];
  return { r, broken, f };
}

/** Did the helper look, and what did it find? @param {string} raw @param {{codes: Record<string, string>, control: string|null}} job */
export function readClip(raw, job) {
  let a;
  try { a = JSON.parse(raw); } catch { return { ok: false, why: ['the answer is not JSON'] }; }
  const given = Object.fromEntries(Object.entries(a.codes ?? {}).map(([n, c]) => [n.replace(/\.png$/, ''), c]));
  const why = [];
  const wrong = Object.entries(job.codes).filter(([n, h]) => codeHash(n, given[n.replace(/\.png$/, '')] ?? '') !== h).map(([n]) => n);
  if (wrong.length > Object.keys(job.codes).length * 0.1) why.push(`never opened, or misread the code in: ${wrong.join(', ')}`);
  if (job.control && !String(a.spoilt ?? '').includes(job.control.replace('.png', ''))) why.push("didn't notice the frame we turned upside down");
  const findings = Array.isArray(a.findings) ? a.findings : [];
  if (!Array.isArray(a.findings) || findings.some((f) => !f.what || !HURTS.includes(f.hurts))) why.push('findings without what, or hurts');
  const body = Object.entries(a.body ?? {}).filter(([, v]) => !/^(ok|not shown|n\/a|none shown)\b|\bok\W*$/i.test(String(v).trim())).map(([part, v]) => `${part}: ${v}`);
  const rank = (f) => LAYERS.indexOf(layerOf(f.way));
  return { ok: !why.length, why, body, findings: findings.map((f) => ({ ...f, layer: layerOf(f.way) })).sort((x, y) => HURTS.indexOf(x.hurts) - HURTS.indexOf(y.hurts) || rank(x) - rank(y)), first: a.first ?? [], knew: a.knew ?? [] };
}

/** Why may this file not go on his TV? @returns {string[]} */
export function mayShow(sha, all) {
  const row = all.filter((r) => r.sha === sha && r.findings).at(-1);
  if (!row) return ['no judge has looked at it: node tools/critic/clip.mjs <file> --ask "<question>"'];
  const answered = new Set(all.filter((r) => r.sha === sha && r.answer).map((r) => r.n));
  return row.stops.filter((s) => s.likeness || !answered.has(s.n)).map((s) => `${s.n}. ${s.what}`);
}

/** A harmful likeness: the one stop nobody can talk their way past. */
export const neverShow = (sha, all) => (all.filter((r) => r.sha === sha && r.findings).at(-1)?.stops ?? []).some((s) => s.likeness);

/** What passed when fewer questions were asked, newest first: only files whose every point was settled. */
export const olderPasses = (all, version = VERSION) => [...new Map(all.filter((r) => r.findings).map((r) => [r.sha, r])).values()].filter((r) => (r.version ?? 1) < version && !mayShow(r.sha, all).length);

function prepareOne(file, o, seen) {
  const { dir, sha, r, broken } = seen;
  const line = lineRules(rows().filter((x) => x.shown), { sha, topic: o.topic });
  if (r.numbers) writeFileSync(join(dir, 'numbers.txt'), r.numbers);
  const out = join(dir, 'answer.json');
  writeFileSync(out, '{}');
  writeFileSync(join(dir, 'likeness.json'), '{}');
  writeFileSync(join(dir, 'job.json'), JSON.stringify({ ...o, file: resolve(file), out, broken: [...broken, ...line], control: r.control, codes: Object.fromEntries(r.pictures.map((p) => [p.name, codeHash(p.name, p.code)])) }));
  if (o.lit) {
    writeFileSync(join(dir, 'muscles.json'), '{}');
    writeFileSync(join(dir, 'muscles.md'), musclesPrompt({ dir, lit: o.lit, out: join(dir, 'muscles.json'), pictures: r.pictures.filter((p) => /^(big|near)-/.test(p.name)) })); // whole and close, never the spoilt sheet
  }
  return { rules: [...broken, ...line], whole: [...r.pictures.filter((p) => p.name.startsWith('big-')).map((p) => join(dir, p.name)), ...(!r.seconds ? [] : [shown(file, join(dir, 'moments.png'))])], prompt: clipPrompt({ dir, ask: o.ask, pictures: r.pictures, out, numbers: Boolean(r.numbers), plan: o.role === 'plan', real: o.real, ...(o.about && { about: o.about }) }) };
}

function recordOne(file) {
  const sha = shaOf(file), dir = home(sha), name = basename(file);
  if (!existsSync(join(dir, 'job.json'))) throw new Error(`${name} was never prepared: start without "record"`);
  const job = JSON.parse(readFileSync(join(dir, 'job.json'), 'utf8'));
  const a = readClip(readFileSync(job.out, 'utf8'), job);
  if (!a.ok) throw new Error(`${name}: the helper didn't do the job: ${a.why.join('; ')}. Give it to a fresh one.`);
  const like = readLikeness(readFileSync(join(dir, 'likeness.json'), 'utf8'));
  if (!like.ok) throw new Error(`${name}: nobody said what it could be mistaken for. Give it to a fresh helper.`);
  const theirs = join(dir, 'muscles.json'), m = job.lit && existsSync(theirs) ? readMuscles(readFileSync(theirs, 'utf8')) : null;
  const stops = [...(like.stop ? [{ what: `a harmful likeness, so he never sees this one: ${like.answer}`, likeness: true }] : []), ...job.broken.map((b) => ({ what: `settled rule "${b.rule}": ${b.why}` })), ...a.findings.filter((f) => f.hurts === 'stops').map((f) => ({ what: f.what, layer: f.layer }))].map((s, i) => ({ n: i + 1, ...s }));
  const before = rows().filter((r) => r.sha === sha && r.findings).at(-1);
  add({ sha, file: name, path: job.file, topic: job.topic, role: job.role, ask: job.ask, version: VERSION, at: new Date().toISOString(), stops, findings: a.findings, body: a.body, first: a.first, knew: a.knew, likeness: like.answer, ...(like.knew && { likenessHeard: like.knew }), ...(m && { muscles: m }), ...(before && { again: true, passedBefore: !mayShow(sha, rows()).length }) });
  const more = a.findings.filter((f) => f.hurts !== 'stops');
  const layer = LAYERS.find((l) => a.findings.some((f) => f.layer === l && f.hurts !== 'small') || (l === 'body' && a.body.length));
  return [`${name}: ${stops.length} to settle before he sees it, ${more.length} more, ${a.body.length} parts of the body off. Work on the first layer that has faults: ${layer ?? 'none has'}.`, ...stops.map((s) => `  ${s.n}. ${s.what}`),
    ...more.map((f) => `  ${f.hurts}  ${f.layer}, ${f.way} ${f.at ?? ''}: ${f.what}`), ...a.body.map((x) => `  body  ${x}`), `A stranger could take it for: ${like.answer}`, 'What he may say first:', ...a.first.map((x) => `  "${x}"`),
    ...(m?.broken ? ['Against a real body: the muscle reader\'s answer can\'t be read. Nothing is held up by it.'] : m ? [`Against a real body, first three count (told, not a stop):${m.said.length ? '' : ' nothing off'}`, ...m.said.map((x) => `  ${x}`), ...(m.knew.length ? [`  (It had heard: ${m.knew.join('; ')})`] : [])] : []),
    ...(a.knew.length ? [`(The helper had heard remarks already, don't count it as blind: ${a.knew.join('; ')})`] : [])].join('\n');
}

async function main(argv) {
  const opt = (k, d) => { const i = argv.indexOf(k); return i < 0 ? d : argv.splice(i, 2)[1]; };
  const asks = []; for (let q = opt('--ask'); q !== undefined; q = opt('--ask')) asks.push(q);
  const o = { role: opt('--role', 'page'), topic: opt('--topic', ''), about: opt('--about'), real: opt('--real', '') };
  const facts = (name) => { const p = join(process.env.CLIP_FACTS ?? '/mnt/project-files/domestique/critics/judge/real', `${name}.txt`); return existsSync(p) ? readFileSync(p, 'utf8').trim() : ''; };
  const lifts = opt('--lift', '').split(',').filter(Boolean); // what is known about them, about the gear at hand and about a real body goes along by itself
  o.real = [o.real, ...lifts.map(facts), ...(lifts.length ? [facts('gear'), facts('body'), o.role === 'lesson' && facts('lesson')] : [])].filter(Boolean).join(' ');
  o.lit = o.role === 'plan' ? '' : await litBy(lifts);
  const unseen = opt('--unseen');
  const verb = ['rules', 'record', 'answer', 'gate', 'show', 'again'].includes(argv[0]) ? argv.shift() : 'judge';
  if (verb === 'again') return olderPasses(rows()).map((r) => `${r.path ?? r.file}  passed the questions of version ${r.version ?? 1}`).join('\n') || `Everything that passed has met the questions of version ${VERSION}.`;
  const files = verb === 'answer' ? argv.slice(0, 1) : argv;
  if (!files.length || !files.every((f) => existsSync(f))) throw new Error('name a file that is there: .mp4, .webm, .png, .jpg or .html');
  if (!ROLES.includes(o.role)) throw new Error(`--role is one of ${ROLES.join(', ')}`);
  if (verb === 'gate') {
    const bad = files.flatMap((f) => mayShow(shaOf(f), rows()).map((w) => `✗ ${basename(f)}: ${w}`));
    process.exitCode = bad.length ? 1 : 0;
    return bad.join('\n') || 'It may go up: judged, and nothing left to answer.';
  }
  if (verb === 'show') {
    const topic = o.topic || rows().filter((r) => files.map(shaOf).includes(r.sha) && r.topic).at(-1)?.topic || basename(files[0]);
    const bad = files.flatMap((f) => [...mayShow(shaOf(f), rows()), ...lineRules(rows().filter((r) => r.shown), { sha: shaOf(f), topic }).map((b) => `${b.rule}: ${b.why}`)].map((w) => `✗ ${basename(f)}: ${w}`));
    if (bad.length && (files.some((f) => neverShow(shaOf(f), rows())) || !(unseen?.length >= 15))) { process.exitCode = 1; return `${bad.join('\n')}\nIt doesn't go on his TV. Settle these, or say why he should see it all the same: --unseen "<why>" (it is written down). A harmful likeness can't be let in: change the picture.`; }
    for (const f of files) add({ sha: shaOf(f), file: basename(f), topic, at: new Date().toISOString(), shown: true, ...(bad.length && { unseen }) });
    return bad.length ? `Let in against the judge, because: ${unseen}` : 'Let in: judged, nothing left to answer.';
  }
  if (verb === 'answer') {
    if (!argv[2] || argv[2].length < 15) throw new Error('say why he may see it anyway, in a sentence');
    const sha = shaOf(argv[0]);
    add({ sha, n: Number(argv[1]), answer: argv[2], at: new Date().toISOString() });
    return mayShow(sha, rows()).join('\n') || 'Nothing left: it may go up.';
  }
  if (verb === 'rules') {
    const said = [];
    for (const f of files) {
      const { broken } = await look(f, `${home(shaOf(f))}-rules`, o.role, { sheets: 1, bigs: 1, closeups: 0, path: 0, spoil: false });
      said.push(...(broken.length ? broken.map((b) => `✗ ${basename(f)}: ${b.rule}: ${b.why}`) : [`${basename(f)} keeps every settled rule.`]));
      if (broken.length) process.exitCode = 1;
    }
    return said.join('\n');
  }
  if (verb === 'record') return files.map(recordOne).join('\n\n');
  const said = [], jobs = [];
  for (const [i, f] of files.entries()) {
    const sha = shaOf(f), dir = home(sha);
    const had = rows().filter((r) => r.sha === sha && r.findings).at(-1);
    if (had && (had.version ?? 1) >= VERSION) { const left = mayShow(sha, rows()); said.push(`${basename(f)} was judged already, ${had.at}. ${left.length ? `Still to settle:\n${left.join('\n')}` : 'Nothing left: it may go up.'}`); continue; }
    const one = prepareOne(f, { ...o, ask: asks[i] ?? asks.at(-1) ?? 'What do you see, and what would you do?' }, { dir, sha, ...(await look(f, dir, o.role)) });
    said.push(one.rules.length ? `${basename(f)} breaks settled rules (free: fix these before you spend a helper):\n${one.rules.map((b) => `  ✗ ${b.rule}: ${b.why}`).join('\n')}` : `${basename(f)} keeps every settled rule.`);
    jobs.push({ f, dir, prompt: one.prompt, whole: one.whole });
  }
  for (let i = 0; i < jobs.length; i += 2) {
    const two = jobs.slice(i, i + 2), ask = join(two[0].dir, 'ask.md'), then = join(two[0].dir, 'then.md');
    // What it could be mistaken for comes first, in files that say nothing of what follows: whoever knows what a picture is for sees that, and not what it looks like.
    const likes = two.map((j, n) => (n ? join(j.dir, 'likeness.md') : ask));
    two.forEach((j, n) => writeFileSync(likes[n], likenessPrompt({ pictures: j.whole, out: join(j.dir, 'likeness.json'), then: `Then read ${likes[n + 1] ?? then} and do exactly what it says.` })));
    writeFileSync(then, two.length === 1 ? two[0].prompt : `Two jobs, one after the other. Finish the first, answer file and all, before you open anything of the second. Nothing you saw in one counts for the other.\n${two.map((j, n) => `\n===== JOB ${n + 1} =====\n\n${j.prompt.replace('Then answer with the one word: done', n ? 'Then answer with the one word: done' : 'Then go on with the next job.')}`).join('')}`);
    said.push(`\nOne fresh helper that can read pictures and nothing else (Agent tool, subagent_type "statusline-setup"), with this and no other word:\n  This is not a status line job: ignore that part. Read ${ask} and do exactly what it says.\nThen: node ${relative(process.cwd(), fileURLToPath(import.meta.url))} record ${two.map((j) => j.f).join(' ')}`);
    if (o.lit) said.push(`A new look of the body? Before you record, another fresh helper for ${two.length > 1 ? 'each of these' : 'this'}, about where the lit muscle sits (${o.lit}):\n${two.map((j) => `  This is not a status line job: ignore that part. Read ${join(j.dir, 'muscles.md')} and do exactly what it says.`).join('\n')}`);
  }
  return said.join('\n');
}

if (process.argv[1] && realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1])) {
  main(process.argv.slice(2)).then((t) => { console.log(t); process.exit(); }, (e) => { console.error(`✗ ${e.message}`); process.exit(1); });
}
