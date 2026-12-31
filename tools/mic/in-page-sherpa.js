/** Sherpa-onnx's own web build with its streaming English model (Apache 2.0), as its makers release it, in a worker. */
let stream = null, ears = null, sound = 0, busy = 0, told = 0, last = '';
const ready = (bytes) => {
  /* global createOnlineRecognizer */
  ears = createOnlineRecognizer(self.Module, {
    featConfig: { sampleRate: 16000, featureDim: 80 },
    modelConfig: { transducer: { encoder: './encoder.onnx', decoder: './decoder.onnx', joiner: './joiner.onnx' }, paraformer: { encoder: '', decoder: '' }, zipformer2Ctc: { model: '' }, nemoCtc: { model: '' }, toneCtc: { model: '' }, tokens: './tokens.txt', numThreads: 1, provider: 'cpu', debug: 0, modelType: '', modelingUnit: 'cjkchar', bpeVocab: '' },
    decodingMethod: 'greedy_search', maxActivePaths: 4, enableEndpoint: 1, rule1MinTrailingSilence: 2.4, rule2MinTrailingSilence: 0.8, rule3MinUtteranceLength: 20,
    hotwordsFile: '', hotwordsScore: 1.5, ctcFstDecoderConfig: { graph: '', maxActive: 3000 }, ruleFsts: '', ruleFars: '',
  });
  stream = ears.createStream();
  postMessage({ k: 'ready', bytes });
};
onmessage = ({ data: d }) => {
  if (d.k === 'load') {
    let bytes = 0;
    self.Module = { locateFile: (f) => `/tools/mic/engine/${f}`, print() {}, printErr() {}, setStatus: (s) => { bytes = Number(/\/(\d+)\)/.exec(s)?.[1] ?? bytes); }, onRuntimeInitialized: () => { try { ready(bytes); } catch (e) { postMessage({ k: 'fail', why: String(e.stack ?? e).slice(0, 400) }); } } };
    importScripts('/tools/mic/engine/sherpa-onnx-asr.js', '/tools/mic/engine/sherpa-onnx-wasm-main-asr.js');
    return;
  }
  const at = performance.now();
  stream.acceptWaveform(16000, d.x);
  sound += d.x.length / 16000;
  while (ears.isReady(stream)) ears.decode(stream);
  const { text } = ears.getResult(stream), done = ears.isEndpoint(stream);
  if (text !== last || (done && text)) postMessage({ k: 'line', text: text.toLowerCase(), done });
  last = text;
  if (done) { ears.reset(stream); last = ''; }
  busy += performance.now() - at;
  if (sound - told >= 10) { told = sound; postMessage({ k: 'pass', busy, sound, behind: 0 }); }
};
