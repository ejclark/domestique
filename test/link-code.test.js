import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compact, expand } from '../src/link-code.js';

const FP = 'A1:B2:C3:D4:E5:F6:07:18:29:3A:4B:5C:6D:7E:8F:90:A1:B2:C3:D4:E5:F6:07:18:29:3A:4B:5C:6D:7E:8F:90';
const chromeOffer = [
  'v=0', 'o=- 4611731400430051336 2 IN IP4 127.0.0.1', 's=-', 't=0 0', 'a=group:BUNDLE 0', 'a=extmap-allow-mixed', 'a=msid-semantic: WMS',
  'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 0.0.0.0',
  'a=candidate:3442447574 1 udp 2122260223 4b2f7c1e-9a77-4c1f-8f0e-1e2d3c4b5a69.local 54321 typ host generation 0 network-id 1',
  'a=candidate:3442447574 1 udp 2122260223 4b2f7c1e-9a77-4c1f-8f0e-1e2d3c4b5a69.local 54321 typ host generation 0 network-id 1',
  'a=candidate:1 1 tcp 1518280447 4b2f7c1e-9a77-4c1f-8f0e-1e2d3c4b5a69.local 9 typ host tcptype active',
  'a=ice-ufrag:Zq3k', 'a=ice-pwd:a8Ghq0/lWwXb3n+Vy6TzP1kL', 'a=ice-options:trickle',
  `a=fingerprint:sha-256 ${FP}`, 'a=setup:actpass', 'a=mid:0', 'a=sctp-port:5000', 'a=max-message-size:262144', '',
].join('\r\n');

test('A session description shrinks to a short code and comes back intact', () => {
  const code = compact({ type: 'offer', sdp: chromeOffer });
  assert.equal(code, 'D1~o~Zq3k~a8Ghq0/lWwXb3n+Vy6TzP1kL~obLD1OX2BxgpOktcbX6PkKGyw9Tl9gcYKTpLXG1+j5A~x~4b2f7c1e-9a77-4c1f-8f0e-1e2d3c4b5a69.local@54321');
  assert.ok(code.length < 220, `${code.length} chars`);
  const back = expand(code);
  assert.equal(back.type, 'offer');
  for (const want of ['a=ice-ufrag:Zq3k', 'a=ice-pwd:a8Ghq0/lWwXb3n+Vy6TzP1kL', `a=fingerprint:sha-256 ${FP}`, 'a=setup:actpass',
    'a=candidate:1 1 udp 2122260223 4b2f7c1e-9a77-4c1f-8f0e-1e2d3c4b5a69.local 54321 typ host generation 0']) {
    assert.ok(back.sdp.includes(want), want);
  }
  assert.equal(compact(back), code);
});

test("An answer keeps its setup role", () => {
  const ans = chromeOffer.replace('a=setup:actpass', 'a=setup:active');
  const code = compact({ type: 'answer', sdp: ans });
  assert.match(code, /^D1~a~.*~a~/);
  assert.equal(expand(code).type, 'answer');
  assert.match(expand(code).sdp, /a=setup:active/);
});

test('Other QR codes and damaged scans are refused', () => {
  assert.equal(expand('https://example.com'), null);
  assert.equal(expand('D1~o~Zq3k'), null);
  assert.equal(expand('D1~o~Zq 3k~pw~AAAA~x~'), null);
  assert.equal(expand('D1~o~Zq3k~pw~AAAA~x~'), null);
  const good = compact({ type: 'offer', sdp: chromeOffer });
  assert.equal(expand(good.replace('@54321', '@99999')), null);
  assert.equal(expand(good.replace('.local@', '.local\r\na=x@')), null);
});
