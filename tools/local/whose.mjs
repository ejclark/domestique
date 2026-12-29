/**
 * The files the laptop's ear for one voice needs (ADR 0119): NVIDIA's voice model, and Microsoft's program that runs it in a browser.
 * They come once, only when he presses for them, from the makers' own release pages; a file that isn't exactly the one that was tested is thrown away.
 */
import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const ORT = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist';
/** @type {Record<string, {from: string, sha256: string, size: number, type: string}>} */
export const FILES = {
  'titanet-small.onnx': { from: 'https://github.com/k2-fsa/sherpa-onnx/releases/download/speaker-recongition-models/nemo_en_titanet_small.onnx', sha256: 'ad4a1802485d8b34c722d2a9d04249662f2ece5d28a7a039063ca22f515a789e', size: 40257283, type: 'application/octet-stream' },
  'ort.wasm.min.mjs': { from: `${ORT}/ort.wasm.min.mjs`, sha256: 'c21d9c326d453a4a61398270c804d5979e118540597cb0c07f7b3d64e6098234', size: 53725, type: 'text/javascript; charset=utf-8' },
  'ort-wasm-simd-threaded.mjs': { from: `${ORT}/ort-wasm-simd-threaded.mjs`, sha256: '30ed0b5cd1182ede931fea448afb567d4dc705ec957af09f108a2be5f770dac3', size: 24738, type: 'text/javascript; charset=utf-8' },
  'ort-wasm-simd-threaded.wasm': { from: `${ORT}/ort-wasm-simd-threaded.wasm`, sha256: '4b884c203b0fa48d057be3332c65513ff85aa3c5bddd6946acc0fab7ecda001d', size: 14848852, type: 'application/wasm' },
};
const sha = (b) => createHash('sha256').update(b).digest('hex');

/** @param {string} dir where they are kept @param {typeof fetch} [get] */
export function createWhose(dir, get = fetch) {
  const good = new Map(); // read and checked once
  const read = async (name) => {
    if (!Object.hasOwn(FILES, name)) return null;
    if (!good.has(name)) {
      const b = await readFile(join(dir, name)).catch(() => null);
      if (!b || sha(b) !== FILES[name].sha256) return null;
      good.set(name, b);
    }
    return good.get(name);
  };
  let going = null;
  const bring = async () => {
    await mkdir(dir, { recursive: true });
    for (const [name, f] of Object.entries(FILES)) {
      if (await read(name)) continue;
      const r = await get(f.from, { signal: AbortSignal.timeout(300_000) });
      const b = Buffer.from(await r.arrayBuffer());
      if (!r.ok || sha(b) !== f.sha256) throw new Error(`${name} is not the file that was tested`);
      await writeFile(join(dir, `${name}.part`), b);
      await rename(join(dir, `${name}.part`), join(dir, name));
    }
  };
  return {
    read,
    type: (name) => FILES[name]?.type,
    here: async () => (await Promise.all(Object.keys(FILES).map(read))).every(Boolean),
    /** All of them, once; asked for twice it is one trip. */
    bring: () => (going ??= bring().finally(() => { going = null; })),
  };
}
