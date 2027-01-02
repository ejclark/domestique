/**
 * The small reader of hear.html (NVIDIA's, ADR 0119) in a worker, for how-said.html (ADR 0144): it gives the chance of every piece of a word at every moment, and
 * src/word-times.ts lays the words along it. Its files come from this site, each checked, and stay in the browser until the page deletes them.
 * Named two-mics-* because only those addresses are answered with the headers that a worker of an isolated page needs (two-mics-sw.ts).
 */
const STORE = 'how-said-reader';
let ort = null, session = null;

/** One file, from the store or from the site, whole and the very one that was tested. */
async function one(store, at, name, [size, sha], more) {
  const url = new URL(name, at).href, kept = await store?.match(url).catch(() => null);
  const r = kept ?? await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(120_000) });
  if (!r.ok) throw new Error(`the download of ${name} answered ${r.status}`);
  const b = new Uint8Array(size);
  let n = 0;
  for (const from = r.body.getReader(); ;) {
    const { done, value } = await from.read();
    if (done) break;
    if (n + value.length > size) throw new Error(`the download of ${name} is too long`);
    b.set(value, n);
    n += value.length;
    more(value.length);
  }
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map((x) => x.toString(16).padStart(2, '0')).join('');
  if (n !== size || hash !== sha) { await store?.delete(url); throw new Error(`the download of ${name} isn't the file that was tested`); }
  if (!kept) await store?.put(url, new Response(b.slice())).catch(() => {});
  return b.buffer;
}

async function load({ files, at }: { files: Record<string, [number, string]>, at: string }) {
  const store = await caches.open(STORE).catch(() => null), all = Object.values(files).reduce((s, [n]) => s + n, 0), got: Loose = {};
  let n = 0;
  for (const [name, what] of Object.entries(files)) got[name] = await one(store, at, name, what, (x) => { n += x; postMessage({ k: 'loading', got: n, all }); });
  const url = (name) => URL.createObjectURL(new Blob([got[name]], { type: 'text/javascript' }));
  ort = await import(url('ort.wasm.min.mjs'));
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmPaths = { mjs: url('ort-wasm-simd-threaded.mjs') };
  ort.env.wasm.wasmBinary = got['ort-wasm-simd-threaded.wasm'];
  session = await ort.InferenceSession.create(got['reader.onnx'], { executionProviders: ['wasm'] });
  postMessage({ k: 'ready', pieces: new TextDecoder().decode(got['tokens.txt']) });
}

async function read({ id, data, frames }) {
  const { logprobs: l } = await session.run({ audio_signal: new ort.Tensor('float32', data, [1, 80, frames]), length: new ort.Tensor('int64', BigInt64Array.of(BigInt(frames)), [1]) });
  const lp = Float32Array.from(l.data);
  postMessage({ k: 'read', id, lp, size: l.dims[2] }, { transfer: [lp.buffer] });
}

onmessage = async ({ data: d }) => {
  try {
    if (d.k === 'have') postMessage({ k: 'have', is: await caches.has(STORE).then(async (is) => is && (await (await caches.open(STORE)).keys()).length >= Object.keys(d.files).length).catch(() => false) });
    else if (d.k === 'drop') postMessage({ k: 'drop', is: await caches.delete(STORE).catch(() => false) });
    else if (d.k === 'load') await load(d);
    else await read(d);
  } catch (e) { postMessage({ k: 'fail', why: String(e?.message ?? e).slice(0, 200) }); }
};
