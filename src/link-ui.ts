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
 * The link itself is link.ts; once it opens, the riders' numbers travel
 * through the Lab's group ride (lab.ts) and show in the Riders view.
 *
 * In Simulate the same sheet runs with a pretend friend, Sam (link-sim.ts):
 * Sam's phone shows in a frame where the camera would be, and is scanned
 * after a moment, so the whole flow can be tried and tested on one phone.
 */

import qrcode from './qrcode.ts';
import { peer } from './link.ts';
import { simPeer, simulating, fakeCode, FRIEND } from './link-sim.ts';
import { PREFIX } from './link-code.ts';
import { tracker } from './close-reasons.ts';
import { box } from './kit/open/open.ts';
import { phone } from './saved.ts';
import { K } from './saved-keys.ts';
import { say as tell } from './kit/say/said.ts';

const NAME_KEY = K.riderName;
const $ = (id) => globalThis.document?.getElementById(id);

/** The name other riders see, as saved on this phone. */
export function riderName(storage: ReadsShelf = phone) {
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

/** The link this page uses: Sam's in Simulate, the real one otherwise. */
export const currentLink = (): typeof peer & {sim?: boolean, friendCode?: string|null} => (simulating() ? simPeer : peer);
/** How long the pretend phone takes to be scanned, in ms. */
const SIM_SCAN_MS = 2500;
let simTimer = null;

let stopCam: (...a: any[]) => any = () => {};
let myCode = '';
/** The sheet, set up in setupLinkUi. */
let sheet = null;

/** Fill the sheet for one step. */
function step({ title, say, code = '', scan = false, scanReply = false, friend = '' }) {
  const t = $('ls-title');
  if (t) t.textContent = title;
  tell($('ls-say'), say);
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
  const f = $('ls-friend');
  if (f) {
    f.hidden = !friend;
    const box = f.firstElementChild ?? f.children?.[0];
    if (box) box.innerHTML = friend ? qrSvg(friend) : '';
  }
  stopCam();
  clearTimeout(simTimer);
  if (friend) simTimer = setTimeout(() => useCode(friend), SIM_SCAN_MS);
  else if (scan) startCam();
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
  let live = true, stream;
  const stop = () => { // heard while the phone still asks whether it may use the camera, too
    live = false;
    stream?.getTracks().forEach((tr) => tr.stop());
    if (stopCam !== stop) return; // the sheet was opened again meanwhile: the picture is the next one's
    video.hidden = true;
    video.srcObject = null;
  };
  stopCam = stop;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
  } catch {
    if (live) note('No camera access. Paste a code below instead.');
    return;
  }
  if (!live) return void stop(); // the sheet went meanwhile: no camera stays on behind it
  video.hidden = false;
  video.srcObject = stream;
  await video.play().catch(() => {});
  const det = new Detector({ formats: ['qr_code'] });
  const look = async () => {
    if (!live) return;
    const found = await det.detect(video).catch(() => []);
    const hit = found.find((c) => c.rawValue?.startsWith(`${PREFIX}~`));
    if (hit) { stop(); useCode(hit.rawValue); } else setTimeout(look, 250);
  };
  look();
}

const note = (text) => tell($('ls-say'), text, { again: true });

let role = '';

/** A code arrived, by camera or paste: the next step for this phone. */
async function useCode(code) {
  try {
    const link = currentLink();
    if (role === 'host') {
      await link.finish(code);
      step({ title: 'Linking…', say: 'Hold on while the phones find each other.' });
    } else {
      step({ title: 'Reading…', say: 'Making your reply.' });
      const reply = await link.join(code);
      if (!hasAddress(reply)) return note(NO_NETWORK);
      step({ title: 'Show the host', say: 'Let the host scan this. You link as soon as they do.', code: reply });
    }
  } catch (e) {
    note(`${e.message}. Try again.`);
  }
}

function open(asRole) {
  role = asRole;
  sheet.open();
  if (asRole === 'host') {
    step({ title: 'Host a ride', say: 'Making your code…' });
    const link = currentLink();
    link.host().then(
      (code) => {
        if (!hasAddress(code)) return note(NO_NETWORK);
        step({ title: 'Host a ride', say: 'Have your friend tap Join a ride and scan this. Then scan their reply.', code, scanReply: !link.sim });
        if (link.sim) {
          clearTimeout(simTimer);
          simTimer = setTimeout(() => step({ title: 'Scan their reply', say: `${FRIEND.name} scanned your code. Now scan ${FRIEND.name}'s reply.`, friend: link.friendCode }), SIM_SCAN_MS);
        }
      },
      (e) => note(e.message),
    );
  } else if (simulating()) {
    step({ title: 'Join a ride', say: "Point the camera at the host's code.", friend: fakeCode('o') });
  } else {
    step({ title: 'Join a ride', say: "Point the camera at the host's code.", scan: true });
  }
}

/** Show on the start screen whether this phone is linked. */
function showState(state) {
  document.body.dataset.linked = state === 'open' ? 'true' : 'false';
  const s = $('link-status');
  if (s) s.textContent = state === 'open'
    ? 'Linked. Start your ride; you both show in the Riders view.'
    : state === 'failed' ? 'The phones could not reach each other. Check you are on the same Wi-Fi, not a guest network, then try again.'
    : simulating() ? `Simulating: ${FRIEND.name}, a pretend friend, links when you host or join.`
    : 'Both phones need to be on the same Wi-Fi.';
  if (state === 'open') {
    step({ title: 'Linked', say: 'Start your ride. You both show in the Riders view.' });
    setTimeout(() => sheet?.close('completed'), 1500);
  }
}

/** Wire the Host and Join controls and the linking sheet. */
export function setupLinkUi() {
  const host = $('link-host');
  if (!host) return;
  const name = $('link-name');
  if (name) {
    name.value = riderName() === 'Rider' ? '' : riderName();
    name.addEventListener('change', () => phone.setItem(NAME_KEY, name.value.trim().slice(0, 12)));
  }
  host.addEventListener('click', () => open('host'));
  $('link-join')?.addEventListener('click', () => open('join'));
  $('link-off')?.addEventListener('click', () => { currentLink().close(); showState('closed'); });
  $('ls-close')?.addEventListener('click', () => sheet.close('close-button'));
  $('ls-scan')?.addEventListener('click', () => step({ title: 'Scan their reply', say: "Point the camera at your friend's reply code.", scan: true }));
  $('ls-use')?.addEventListener('click', () => useCode($('ls-code')?.value ?? ''));
  $('ls-copy')?.addEventListener('click', () => navigator.clipboard?.writeText(myCode).then(() => note('Copied. Send it to your friend.'), () => {}));
  sheet = box($('link-sheet'), { track: tracker('link-sheet'), onShut() { stopCam(); clearTimeout(simTimer); } }); // whatever shut it: Escape let Sam link two seconds later
  peer.onState = showState;
  simPeer.onState = showState;
  // Simulate switches on and off on the start screen; keep the hint in step.
  if (globalThis.MutationObserver) {
    new MutationObserver(() => {
      if (!simulating()) simPeer.close();
      if (!currentLink().open) showState('closed');
    })
      .observe(document.body, { attributes: true, attributeFilter: ['data-sim'] });
  }
}
