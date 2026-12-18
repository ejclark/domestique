/**
 * Group ride phone link: two phones talking directly over the local Wi-Fi
 * (WebRTC), with no server in between.
 *
 * Browsers link directly once each has the other's session description.
 * With no server to pass them, the riders pass them by camera:
 *
 *   host   host() makes a code; the phone shows it as a QR code
 *   guest  join(code) reads the host's code and makes a reply code
 *   host   finish(reply) reads the reply; the link opens on both phones
 *
 * There is no relay or address-lookup server (no STUN or TURN), so the
 * phones find each other only on the same network. That keeps the promise
 * "no accounts, no servers" and means nothing leaves the room.
 *
 * The channel is unordered and drops late packets: a rider's numbers are
 * sent every second, so an old one is never worth waiting for.
 *
 * createLink takes the RTCPeerConnection class so tests can pass a fake.
 * `peer` is this page's one link, shared by the Lab (lab.js) and the
 * Host and Join controls (link-ui.js).
 */

import { compact, expand } from './link-code.js';

/** How long to wait for the phone to list its network addresses, in ms. */
export const GATHER_MS = 3000;

/**
 * A phone link. Set onMessage and onState to hear from it.
 * @param {typeof RTCPeerConnection} [RTC]
 */
export function createLink(RTC) {
  let pc = null;
  let ch = null;
  const self = {
    /** @type {(raw: string) => void} */ onMessage: () => {},
    /** @type {(state: 'open'|'closed'|'failed') => void} */ onState: () => {},
    get open() { return ch?.readyState === 'open'; },
    host, join, finish, send, close,
  };

  function wire(c) {
    ch = c;
    c.onopen = () => self.onState('open');
    c.onclose = () => self.onState('closed');
    c.onmessage = (e) => self.onMessage(String(e.data));
  }

  function fresh() {
    close();
    const Peer = RTC ?? globalThis.RTCPeerConnection;
    if (!Peer) throw new Error('This browser cannot link phones');
    pc = new Peer({ iceServers: [] });
    pc.onconnectionstatechange = () => {
      if (pc?.connectionState === 'failed') self.onState('failed');
    };
    return pc;
  }

  /** Resolves once the phone has listed its addresses, or after GATHER_MS. */
  function gathered(p) {
    return new Promise((done) => {
      if (p.iceGatheringState === 'complete') return done();
      const t = setTimeout(done, GATHER_MS);
      p.onicegatheringstatechange = () => {
        if (p.iceGatheringState === 'complete') { clearTimeout(t); done(); }
      };
    });
  }

  /** Host: the code to show the guest. */
  async function host() {
    const p = fresh();
    wire(p.createDataChannel('duo', { ordered: false, maxRetransmits: 0 }));
    await p.setLocalDescription(await p.createOffer());
    await gathered(p);
    return compact(p.localDescription);
  }

  /** Guest: read the host's code, and return the reply code to show back. */
  async function join(code) {
    const d = expand(code);
    if (d?.type !== 'offer') throw new Error('That is not a host code');
    const p = fresh();
    p.ondatachannel = (e) => wire(e.channel);
    await p.setRemoteDescription(d);
    await p.setLocalDescription(await p.createAnswer());
    await gathered(p);
    return compact(p.localDescription);
  }

  /** Host: read the guest's reply code. The link opens soon after. */
  async function finish(code) {
    const d = expand(code);
    if (d?.type !== 'answer') throw new Error('That is not a reply code');
    if (!pc) throw new Error('Tap Host a ride first');
    await pc.setRemoteDescription(d);
  }

  /** Send text if the link is open; otherwise drop it. */
  function send(text) {
    if (self.open) ch.send(text);
  }

  function close() {
    try { ch?.close(); } catch { /* already closed */ }
    try { pc?.close(); } catch { /* already closed */ }
    ch = null;
    pc = null;
  }

  return self;
}

/** This page's phone link. */
export const peer = createLink();
