#!/usr/bin/env node
/**
 * The hearing test's five files, put into the built site as voice/ (ADR 0119): NVIDIA's reader from the sherpa-onnx release, and Microsoft's onnxruntime-web
 * from npm. Fetched while the site is built, so 60 MB never enter the repository. Each has to be the very file that was tested (src/hear-page.js FILES).
 * A build never fails on it: without them the page says that it stopped, and everything else goes live.
 *   node tools/hear/fetch.mjs <built site>/voice
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const READER = 'sherpa-onnx-nemo-ctc-en-conformer-small', ORT = 'onnxruntime-web-1.31.1.tgz';
export const FROM = [
  { url: `https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/${READER}.tar.bz2`, sha256: '83dcb462aece5bef4e8072c267419389f0b8d1f91152d8851765f284ff664caa', take: { 'reader.onnx': `${READER}/model.int8.onnx`, 'tokens.txt': `${READER}/tokens.txt` } },
  { url: `https://registry.npmjs.org/onnxruntime-web/-/${ORT}`, sha256: 'bdccdb9fbb9ab537247c0c734e9b1d2b1b338b4f2a09faa58f0dc1cfa27c312c', take: Object.fromEntries(['ort.wasm.min.mjs', 'ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm'].map((f) => [f, `package/dist/${f}`])) },
];

/** @param {string} out @param {{get?: typeof fetch, from?: typeof FROM}} [o] */
export async function bring(out, { get = fetch, from = FROM } = {}) {
  const tmp = mkdtempSync(join(tmpdir(), 'hear-'));
  const late = AbortSignal.timeout(45_000); // for both: the ship's twelve minutes have to hold a way back too
  try {
    for (const { url, sha256, take } of from) {
      const r = await get(url, { signal: late }), b = Buffer.from(await r.arrayBuffer());
      const sha = createHash('sha256').update(b).digest('hex');
      if (!r.ok || sha !== sha256) throw new Error(`${url} answered ${r.status} with ${sha.slice(0, 12)}, not the file that was tested`);
      const pack = join(tmp, 'pack');
      writeFileSync(pack, b);
      execFileSync('tar', ['-xf', pack, '-C', tmp, ...Object.values(take)]);
      mkdirSync(out, { recursive: true });
      for (const [name, path] of Object.entries(take)) copyFileSync(join(tmp, path), join(out, name));
    }
    return Object.fromEntries(from.flatMap(({ take }) => Object.keys(take)).map((f) => [f, createHash('sha256').update(readFileSync(join(out, f))).digest('hex')]));
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try { console.log(`the hearing test's files: ${Object.keys(await bring(process.argv[2])).join(', ')}`); } catch (err) { console.log(`::warning::The hearing test has no files in this build: ${err.message}`); }
}
