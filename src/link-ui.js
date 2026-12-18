/**
 * Group ride: the Host and Join controls in the Lab, and the sheet that
 * walks two riders through linking their phones by scanning codes.
 *
 *   Host  shows a QR code, then scans the guest's reply
 *   Join  scans the host's code, then shows a reply for the host to scan
 *
 * Each step says in one line what to do next, because both riders are
 * looking at a phone held at arm's length, not reading. Without a camera
 * or a code reader, a code can be copied and pasted instead (any chat).
 *
 * The link itself is link.js; once it opens, the riders' numbers travel
 * through the Lab's group ride (lab.js) and show under the dial.
 */

import qrcode from './qrcode.js';
import { peer, createLink } from './link.js';
import { PREFIX } from './link-code.js';

const NAME_KEY = 'ride-coach:rider-name';
const $ = (id) => globalThis.document?.getElementById(id);

/** The name other riders see, as saved on this phone. */
export function riderName(storage = globalThis.localStorage) {
  try {
    return (storage?.getItem(NAME_KEY) ?? '').trim() || 'Rider';
  } catch {
    return 'Rider';
  }
}

/** A code as a QR code drawn in SVG, dark on white so any camera reads it. */
export function qrSvg(code) {
  const q = qrcode(0, 'L');
  q.addData(code);
  q.make();
  return q.createSvgTag({ cellSize: 4, margin: 16, scalable: true, alt: 'Group ride link code' });
}

/** A code with no network address can't link: the phone is offline or on mobile data only. */
export const NO_NETWORK = "This phone isn't on Wi-Fi the link can use. Join the same Wi-Fi as your friend, then try again.";
const hasAddress = (code) => !code.endsWith('~');

let stopCam = () => {};
let myCode = '';

/** Fill the sheet for one step. */
function step({ title, say, code = '', scan = false, scanReply = false }) {
  const t = $('ls-title');
  const s = $('ls-say');
  if (t) t.textContent = title;
  if (s) s.textContent = say;
  myCode = code;
  const qr = $('ls-qr');
  if (qr) {
    qr.hidden = !code;
    qr.innerHTML = code ? qrSvg(code) : '';
  }
  const copy = $('ls-copy');
  if (copy) copy.hidden = !code;
  const again = $('ls-scan');
  if (again) again.hidden = !scanReply;
  stopCam();
  if (scan) startCam();
}

/** Watch the camera for one of our codes, then hand it to onCode. */
async function startCam() {
  const video = $('ls-cam');
  if (!video) return;
  const Detector = globalThis.BarcodeDetector;
  if (!Detector || !navigator.mediaDevices?.getUserMedia) {
    note('This phone cannot read codes with its camera. Paste a code below instead.');
    return;
  }
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
  } catch {
    note('No camera access. Paste a code below instead.');
    return;
  }
  let live = true;
  stopCam = () => {
    live = false;
    stream.getTracks().forEach((tr) => tr.stop());
    video.hidden = true;
    video.srcObject = null;
  };
  video.hidden = false;
  video.srcObject = stream;
  await video.play().catch(() => {});
  const det = new Detector({ formats: ['qr_code'] });
  const look = async () => {
    if (!live) return;
    const found = await det.detect(video).catch(() => []);
    const hit = found.find((c) => c.rawValue?.startsWith(`${PREFIX}~`));
    if (hit) { stopCam(); useCode(hit.rawValue); } else setTimeout(look, 250);
  };
  look();
}

function note(text) {
  const s = $('ls-say');
  if (s) s.textContent = text;
}

let role = '';

/** A code arrived, by camera or paste: the next step for this phone. */
async function useCode(code) {
  try {
    if (role === 'host') {
      await peer.finish(code);
      step({ title: 'Linking…', say: 'Hold on while the phones find each other.' });
    } else {
      step({ title: 'Reading…', say: 'Making your reply.' });
      const reply = await peer.join(code);
      if (!hasAddress(reply)) return note(NO_NETWORK);
      step({ title: 'Show the host', say: 'Let the host scan this. You link as soon as they do.', code: reply });
    }
  } catch (e) {
    note(`${e.message}. Try again.`);
  }
}

function open(asRole) {
  role = asRole;
  const sheet = $('link-sheet');
  sheet?.showModal?.();
  if (asRole === 'host') {
    step({ title: 'Host a ride', say: 'Making your code…' });
    peer.host().then(
      (code) => hasAddress(code) ? step({ title: 'Host a ride', say: 'Have your friend tap Join a ride and scan this. Then scan their reply.', code, scanReply: true }) : note(NO_NETWORK),
      (e) => note(e.message),
    );
  } else {
    step({ title: 'Join a ride', say: "Point the camera at the host's code.", scan: true });
  }
}

function close() {
  stopCam();
  $('link-sheet')?.close?.();
}

/** Show on the start screen whether this phone is linked. */
function showState(state) {
  document.body.dataset.linked = state === 'open' ? 'true' : 'false';
  const s = $('link-status');
  if (s) s.textContent = state === 'open'
    ? 'Linked. Start your ride; you both show under the dial.'
    : state === 'failed' ? 'The phones could not reach each other. Check you are on the same Wi-Fi, not a guest network, then try again.'
    : 'Both phones need to be on the same Wi-Fi.';
  if (state === 'open') {
    step({ title: 'Linked', say: 'Start your ride. You both show under the dial.' });
    setTimeout(close, 1500);
  }
}

/**
 * A check for developers: open the page with #duo-selftest to link two
 * pretend phones inside this one page, codes and all. The result shows
 * in the tab title. Riders never see it.
 */
async function selfTest() {
  const say = (t) => { document.title = `selftest: ${t}`; console.log('selftest', t); };
  // Control: the same link with full session descriptions, no codes.
  const raw = async () => {
    const a = new RTCPeerConnection({ iceServers: [] });
    const b = new RTCPeerConnection({ iceServers: [] });
    const ch = a.createDataChannel('t');
    const opened = new Promise((done) => { ch.onopen = () => done('open'); setTimeout(() => done(a.connectionState), 8000); });
    await a.setLocalDescription(await a.createOffer());
    await new Promise((r) => setTimeout(r, 1500));
    await b.setRemoteDescription(a.localDescription);
    await b.setLocalDescription(await b.createAnswer());
    await new Promise((r) => setTimeout(r, 1500));
    await a.setRemoteDescription(b.localDescription);
    const cands = (a.localDescription.sdp.match(/a=candidate/g) || []).length;
    return `raw ${await opened} cands ${cands}`;
  };
  let control = '';
  try { control = await raw(); } catch (e) { control = `raw error ${e.message}`; }
  try {
    const a = createLink();
    const b = createLink();
    const got = new Promise((done) => { b.onMessage = done; });
    const opened = new Promise((done) => { a.onState = (s) => s === 'open' && done(); });
    const offer = await a.host();
    const reply = await b.join(offer);
    await a.finish(reply);
    await Promise.race([opened, new Promise((_, no) => setTimeout(() => no(new Error('no link in 10 s')), 10000))]);
    a.send('ping');
    say(`ok ${await got} ${offer.length}+${reply.length} chars | ${control}`);
  } catch (e) {
    say(`fail ${e.message} | ${control}`);
  }
}

/** Wire the Host and Join controls and the linking sheet. */
export function setupLinkUi() {
  const host = $('link-host');
  if (!host) return;
  const name = $('link-name');
  if (name) {
    name.value = riderName() === 'Rider' ? '' : riderName();
    name.addEventListener('change', () => localStorage.setItem(NAME_KEY, name.value.trim().slice(0, 12)));
  }
  host.addEventListener('click', () => open('host'));
  $('link-join')?.addEventListener('click', () => open('join'));
  $('link-off')?.addEventListener('click', () => { peer.close(); showState('closed'); });
  $('ls-close')?.addEventListener('click', close);
  $('ls-scan')?.addEventListener('click', () => step({ title: 'Scan their reply', say: "Point the camera at your friend's reply code.", scan: true }));
  $('ls-use')?.addEventListener('click', () => useCode($('ls-code')?.value ?? ''));
  $('ls-copy')?.addEventListener('click', () => navigator.clipboard?.writeText(myCode).then(() => note('Copied. Send it to your friend.'), () => {}));
  $('link-sheet')?.addEventListener?.('close', () => stopCam());
  peer.onState = showState;
  if (globalThis.location?.hash === '#duo-selftest') selfTest();
}
