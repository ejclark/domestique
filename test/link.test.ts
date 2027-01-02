import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLink } from '../src/link.ts';
import { riderName, qrSvg } from '../src/link-ui.ts';

const FP = 'A1:B2:C3:D4:E5:F6:07:18:29:3A:4B:5C:6D:7E:8F:90:A1:B2:C3:D4:E5:F6:07:18:29:3A:4B:5C:6D:7E:8F:90';
const sdp = (setup, port) => [
  'v=0', 'o=- 1 2 IN IP4 127.0.0.1', 's=-', 't=0 0', 'm=application 9 UDP/DTLS/SCTP webrtc-datachannel',
  `a=candidate:1 1 udp 2122260223 abc.local ${port} typ host generation 0`,
  'a=ice-ufrag:Zq3k', 'a=ice-pwd:a8Ghq0lWwXb3nVy6TzP1kL', `a=fingerprint:sha-256 ${FP}`, `a=setup:${setup}`, '',
].join('\r\n');

/** Just enough of RTCPeerConnection to walk the steps; records what it was given. */
class FakePeer {
  declare cfg: any; declare iceGatheringState: RTCIceGatheringState; declare channel: any; declare localDescription: any; declare remote: any;
  declare closed: boolean;
  static made = [];
  constructor(cfg) { this.cfg = cfg; this.iceGatheringState = 'complete'; FakePeer.made.push(this); }
  createDataChannel(label, opts) { this.channel = { label, opts, readyState: 'connecting', sent: [], send(t) { this.sent.push(t); }, close() {} }; return this.channel; }
  async createOffer() { return { type: 'offer' as const, sdp: sdp('actpass', 5000) }; }
  async createAnswer() { return { type: 'answer' as const, sdp: sdp('active', 6000) }; }
  async setLocalDescription(d) { this.localDescription = d; }
  async setRemoteDescription(d) { this.remote = d; }
  close() { this.closed = true; }
}

test('Host, join and finish pass codes, not pages of text, and use no server', async () => {
  const host = createLink(FakePeer);
  const guest = createLink(FakePeer);
  const offer = await host.host();
  assert.match(offer, /^D1~o~/);
  assert.ok(offer.length < 220);
  assert.deepEqual(FakePeer.made[0].cfg.iceServers, []);
  const reply = await guest.join(offer);
  assert.match(reply, /^D1~a~/);
  assert.equal(FakePeer.made[1].remote.type, 'offer');
  await host.finish(reply);
  assert.equal(FakePeer.made[0].remote.type, 'answer');
  assert.match(FakePeer.made[0].remote.sdp, /abc\.local 6000/);
});

test('A code for the wrong step is refused with a plain reason', async () => {
  const host = createLink(FakePeer);
  const offer = await host.host();
  await assert.rejects(host.finish(offer), /not a reply code/);
  await assert.rejects(createLink(FakePeer).join('https://example.com'), /not a host code/);
});

test('The link sends only while open, unordered, and tells its listener', async () => {
  const link = createLink(FakePeer);
  await link.host();
  const ch = FakePeer.made.at(-1).channel;
  assert.equal(ch.opts.ordered, false);
  link.send('early');
  assert.deepEqual(ch.sent, []);
  const heard = [];
  link.onState = (s) => heard.push(s);
  link.onMessage = (m) => heard.push(m);
  ch.readyState = 'open';
  ch.onopen();
  ch.onmessage({ data: '{"v":1}' });
  link.send('hi');
  assert.deepEqual(ch.sent, ['hi']);
  assert.deepEqual(heard, ['open', '{"v":1}']);
});

test('A rider with no saved name shows as Rider', () => {
  assert.equal(riderName({ getItem: () => null }), 'Rider');
  assert.equal(riderName({ getItem: () => '  Sam ' }), 'Sam');
});

test('A code draws as a dark-on-white QR code', () => {
  const svg = qrSvg('D1~o~Zq3k~pw~AAAA~x~abc.local@5000');
  assert.match(svg, /^<svg/);
  assert.match(svg, /fill="white"/);
  assert.match(svg, /fill="black"/);
});
