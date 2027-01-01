/**
 * Moonshine's streaming recogniser (@moonshine-ai/moonshine-wasm, MIT) in a worker, for page-ear.js. The engine comes from the address it is given, the model
 * (165 MB for "small") from its makers, download.moonshine.ai, who keep it in the browser's own store for the next time. A file of its own beside sw.js, not in
 * the bundle: with a second worker in it, the bundler gave the same code other names from one build to the next (Dec 31).
 */
/** Their name for the store of what was downloaded. */
const STORE = 'moonshine-models-v1';
/** Our mark in it: the model once came whole and worked. Without it the page says that there is something to download. */
const WHOLE = '/two-mics/whole';
/** The same, for the page that needs to know when each word was said: one more file, which their own list leaves out. Without it they answer with no times and no error (Jan 1). */
const TIMED = '/two-mics/timed', TIMES = ['decoder_kv.ort', 'decoder_kv_with_attention.ort'], TIMES_BYTES = 82e6;
const ARCH = { tiny: 2, small: 4, medium: 5 };
let stream = null, due = false, sound = 0, busy = 0, told = 0;
/** Our own ear for the end of a line: loud, and then so many tenths of a second quiet. Its makers' waits longer (cut, 0: only theirs). */
let cut = 0, floor = 0.02, loud = 0, still = 0;
/** @param {Float32Array} x a tenth of a second @returns {boolean} the line ended with this one */
function ended(x) {
  const now = Math.hypot(...x) / Math.sqrt(x.length);
  floor = Math.max(0.002, now < floor ? (now + floor) / 2 : floor * 1.01);
  if (now > Math.max(0.01, floor * 3)) { loud += 1; still = 0; } else still += 1;
  const yes = loud >= 2 && still === cut;
  if (still >= cut) loud = 0;
  return yes;
}
/** One look at what has come in; many pieces that waited are one look. */
function pass() {
  due = false;
  const at = performance.now();
  stream.transcribe();
  busy += performance.now() - at;
  if (sound - told >= 1) { told = sound; postMessage({ k: 'pass', busy: busy / 1000, sound }); }
}

/** No byte for this long and the download stops with a word, instead of a bar that stands still. */
const STALL_MS = 30000;
/** Their downloader shows a file only once it is stored whole, and gives up when there is no room to store it. This one shows it as it comes, and storing is a bonus. */
const downloader = (AssetDownloader, onProgress, timed) => new (class extends AssetDownloader {
  downloadManifest(json) {
    const m = JSON.parse(json), files = m.groups.flatMap((g) => g.files);
    this.all = files.reduce((n, f) => n + f.size, timed ? TIMES_BYTES : 0);
    const one = files.find((f) => f.name === TIMES[0]);
    if (timed && one) m.groups[0].files.push({ name: TIMES[1], url: one.url.replace(...TIMES) });
    return super.downloadManifest(JSON.stringify(m));
  }
  /** They know no total once one file's size is missing. */
  inSession(all, body) { return super.inSession(all ?? this.all, body); }
  async fetchFile(url) {
    const store = await caches.open(STORE).catch(() => null);
    if (await store?.match(url).catch(() => null)) return super.fetchFile(url);
    const ctl = new AbortController(), wait = () => { clearTimeout(this.late); this.late = setTimeout(() => ctl.abort(new Error('the download stopped')), STALL_MS); };
    this.onProgress = (...a) => { wait(); onProgress(...a); };
    try {
      wait();
      const r = await fetch(url, { signal: ctl.signal });
      if (!r.ok) throw new Error(`the download answered ${r.status}`);
      const bytes = await this.readWithProgress(r, url), b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
      const size = Number(r.headers.get('content-length')); // of a packed answer the packed size, less than what comes out; whether it was packed isn't told across sites
      if (b.byteLength < size) throw new Error('the download broke off');
      this.finishFile(b.byteLength);
      await store?.put(url, new Response(b.slice())).catch(() => {});
      return b;
    } finally { clearTimeout(this.late); }
  }
})({ onProgress });

async function load(d) {
  const { Transcriber, AssetDownloader } = await import(d.engine), timed = d.tune?.word_timestamps === 'true';
  let last = -1;
  const show = (got, all) => { const mb = Math.round(got / 1e6); if (mb !== last) { last = mb; postMessage({ k: 'loading', got, all }); } };
  const t = await Transcriber.load({ language: 'en', modelArch: ARCH[d.size], options: d.tune, downloader: downloader(AssetDownloader, show, timed) });
  if (d.terms) t.setKeyterms(d.terms);
  stream = t.createStream({ updateInterval: d.every });
  const tell = (done) => ({ line }) => postMessage({ k: 'line', text: line.text ?? '', done, at: line.id, words: (line.words ?? []).map((w) => [w.text, w.start, w.end]) });
  stream.addListener({ onLineTextChanged: tell(false), onLineCompleted: tell(true), onError: (e) => postMessage({ k: 'fail', why: String(e.error) }) });
  stream.start();
  cut = d.cut;
  await caches.open(STORE).then((c) => Promise.all([WHOLE, ...(timed ? [TIMED] : [])].map((m) => c.put(m, new Response('yes'))))).catch(() => {});
  postMessage({ k: 'ready' });
}
function hear(x) {
  stream.addAudio(x, 16000);
  sound += x.length / 16000;
  if (cut && ended(x)) { postMessage({ k: 'cut' }); const at = performance.now(); stream.stop(); stream.start(); busy += performance.now() - at; }
  if (!due) { due = true; setTimeout(pass, 0); }
}
onmessage = async ({ data: d }) => {
  if (d.k === 'have' || d.k === 'drop') { postMessage({ k: d.k, is: Boolean(await (d.k === 'have' ? caches.has(STORE).then((is) => is && caches.open(STORE).then((c) => c.match(d.timed ? TIMED : WHOLE))) : caches.delete(STORE)).catch(() => false)) }); return; }
  try { if (d.k === 'load') await load(d); else if (d.k === 'end') { stream.stop(); postMessage({ k: 'ended' }); } else if (stream) hear(d.x); } catch (e) {
    if (d.k === 'load' && !/download/.test(e?.message)) await caches.delete(STORE).catch(() => false); // whatever is wrong with what is kept, the next try starts afresh
    postMessage({ k: 'fail', why: String(e?.message ?? e).slice(0, 200) }); }
};
