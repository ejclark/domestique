/** Moonshine's own streaming recogniser (@moonshine-ai/moonshine-wasm, MIT), in a worker. The model comes from its maker, download.moonshine.ai. */
import { Transcriber } from './engine/index.js';
const ARCH = { tiny: 2, small: 4, medium: 5 };
let stream = null, due = false, sound = 0, busy = 0, waiting = 0, told = 0;
const files = {};
/** Our own ear for the end of a line: loud, and then this many tenths of a second quiet. Its makers' waits longer (--cut, 0: only theirs). */
let cut = 0, floor = 0.02, loud = 0, still = 0;
function ended(x) {
  const now = Math.hypot(...x) / Math.sqrt(x.length);
  floor = Math.max(0.002, now < floor ? now * 0.5 + floor * 0.5 : floor * 1.01);
  if (now > Math.max(0.01, floor * 3)) { loud += 1; still = 0; } else still += 1;
  const yes = loud >= 2 && still === cut;
  if (still >= cut) loud = 0;
  return yes;
}
function pass() {
  due = false;
  const at = performance.now();
  waiting = 0;
  stream.transcribe();
  busy += performance.now() - at;
  if (sound - told >= 10) { told = sound; postMessage({ k: 'pass', busy, sound, behind: waiting }); }
}
onmessage = async ({ data: d }) => {
  try {
    if (d.k === 'load') {
      const t = await Transcriber.load({ language: 'en', modelArch: ARCH[d.size], options: d.tune, onProgress: (got, all, file) => { files[file] = all ?? got; } });
      if (d.terms) t.setKeyterms(d.terms);
      stream = t.createStream({ updateInterval: d.every });
      const tell = (done) => ({ line }) => postMessage({ k: 'line', text: line.text ?? '', done });
      stream.addListener({ onLineTextChanged: tell(false), onLineCompleted: tell(true), onError: (e) => postMessage({ k: 'fail', why: String(e.error) }) });
      stream.start();
      cut = d.cut;
      postMessage({ k: 'ready', bytes: files });
    } else {
      stream.addAudio(d.x, 16000);
      sound += d.x.length / 16000;
      waiting += 1;
      if (cut && ended(d.x)) { postMessage({ k: 'cut' }); const at = performance.now(); stream.stop(); stream.start(); busy += performance.now() - at; }
      if (!due) { due = true; setTimeout(pass, 0); }
    }
  } catch (e) { postMessage({ k: 'fail', why: String(e.stack ?? e).slice(0, 400) }); }
};
