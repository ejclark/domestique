#!/usr/bin/env node
/**
 * The hearing tests' files, put into the built site as voice/ (ADR 0119): NVIDIA's reader from the sherpa-onnx release, and Microsoft's onnxruntime-web
 * from npm, and for the laptop's test Moonshine's program (ADR 0140). Fetched while the site is built, so 60 MB never enter the repository. Each has to be the very file that was tested (src/reader-files.ts).
 * A build never fails on it: without them the page says that it stopped, and everything else goes live.
 *   node tools/hear/fetch.mts <built site>/voice
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const READER = 'sherpa-onnx-nemo-ctc-en-conformer-small', ORT = 'onnxruntime-web-1.31.1.tgz';
/** The laptop's test with two microphones (ADR 0140): the engine's own program, 14 MB. Its index.ts names the others, so they all come. The 165 MB model isn't here: the page has it from its makers. */
const LAPTOP = ['moonshine.wasm', 'moonshine.mjs', ...'agent-flow asset-downloader embedding-model enums errors events grapheme-to-phonemizer index intent-recognizer mic-transcriber microphone-transcriber module stream stt-worker-host stt-worker-protocol text-to-speech transcriber tts-worker-host tts-worker-protocol types voice-clone'.split(' ').map((f) => `${f}.js`)];
export const FROM: {url: string, sha256: string, take?: Record<string, string>, as?: string}[] = [
  { url: `https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/${READER}.tar.bz2`, sha256: '83dcb462aece5bef4e8072c267419389f0b8d1f91152d8851765f284ff664caa', take: { 'reader.onnx': `${READER}/model.int8.onnx`, 'tokens.txt': `${READER}/tokens.txt` } },
  { url: `https://registry.npmjs.org/onnxruntime-web/-/${ORT}`, sha256: 'bdccdb9fbb9ab537247c0c734e9b1d2b1b338b4f2a09faa58f0dc1cfa27c312c', take: Object.fromEntries(['ort.wasm.min.mjs', 'ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm'].map((f) => [f, `package/dist/${f}`])) },
  { url: `https://registry.npmjs.org/@moonshine-ai/moonshine-wasm/-/moonshine-wasm-0.1.6.tgz`, sha256: '0bd2e7c1cab6ab0e8167ca123b353860a7c0605fafb419a8936e2efa9ad8b3fc', take: Object.fromEntries(LAPTOP.map((f) => [`moonshine/${f}`, `package/dist/${f}`])) },
  { url: 'https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/silero_vad.onnx', sha256: '9e2449e1087496d8d4caba907f23e0bd3f78d91fa552479bb9c23ac09cbb1fd6', as: 'silero_vad.onnx' }, // a file by itself, and last: its name has no version, so the day they change it only the phone test misses it
];

export async function bring(out: string, { get = fetch, from = FROM }: {get?: typeof fetch, from?: typeof FROM} = {}) {
  const tmp = mkdtempSync(join(tmpdir(), 'hear-'));
  const late = AbortSignal.timeout(45_000); // for both: the ship's twelve minutes have to hold a way back too
  try {
    for (const { url, sha256, take, as } of from) {
      const r = await get(url, { signal: late }), b = Buffer.from(await r.arrayBuffer());
      const sha = createHash('sha256').update(b).digest('hex');
      if (!r.ok || sha !== sha256) throw new Error(`${url} answered ${r.status} with ${sha.slice(0, 12)}, not the file that was tested`);
      if (as) { mkdirSync(out, { recursive: true }); writeFileSync(join(out, as), b); continue; }
      const pack = join(tmp, 'pack');
      writeFileSync(pack, b);
      execFileSync('tar', ['-xf', pack, '-C', tmp, ...Object.values(take)]);
      mkdirSync(out, { recursive: true });
      for (const [name, path] of Object.entries(take)) mkdirSync(dirname(join(out, name)), { recursive: true }), copyFileSync(join(tmp, path), join(out, name));
    }
    return Object.fromEntries(from.flatMap(({ take, as }) => (as ? [as] : Object.keys(take))).map((f) => [f, createHash('sha256').update(readFileSync(join(out, f))).digest('hex')]));
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try { console.log(`the hearing test's files: ${Object.keys(await bring(process.argv[2])).join(', ')}`); } catch (err) { console.log(`::warning::The hearing test has no files in this build: ${err.message}`); }
}
