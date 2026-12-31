/** Moonshine's own streaming recogniser (@moonshine-ai/moonshine-wasm, MIT), in a worker. The model comes from its maker, download.moonshine.ai. */
import { Transcriber } from './engine/index.js';
const ARCH = { tiny: 2, small: 4, medium: 5 };
let stream = null, due = false, sound = 0, busy = 0, waiting = 0, told = 0;
const files = {};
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
      postMessage({ k: 'ready', bytes: files });
    } else {
      stream.addAudio(d.x, 16000);
      sound += d.x.length / 16000;
      waiting += 1;
      if (!due) { due = true; setTimeout(pass, 0); }
    }
  } catch (e) { postMessage({ k: 'fail', why: String(e.stack ?? e).slice(0, 400) }); }
};
