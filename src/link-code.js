/**
 * Group ride link codes: the text inside the QR codes two phones scan to
 * link directly, with no server in between.
 *
 * Linking two browsers directly (WebRTC) needs each side to hand the other
 * a session description: a page of text. Most of it is fixed for a
 * data-only link, so a code carries just the parts that change:
 *
 *   D1~o~<ufrag>~<pwd>~<fingerprint>~<setup>~<addr>@<port>|<addr>@<port>
 *
 *   o / a        offer (the host's code) or answer (the guest's reply)
 *   ufrag, pwd   the link's one-time credentials
 *   fingerprint  the phone's encryption key fingerprint, base64
 *   setup        which side starts the encryption handshake
 *   addr@port    where the phone can be reached on the local network
 *
 * That keeps a code near 200 characters, small enough for a QR code a
 * phone camera reads at arm's length. compact and expand turn a session
 * description into a code and back; both are pure, for tests.
 */

export const PREFIX = 'D1';

const SETUP = { actpass: 'x', active: 'a', passive: 'p' };
const SETUP_BACK = { x: 'actpass', a: 'active', p: 'passive' };

const hexToB64 = (hex) => btoa(String.fromCharCode(...hex.split(':').map((h) => parseInt(h, 16)))).replace(/=+$/, '');
const b64ToHex = (b64) => [...atob(b64)].map((c) => c.charCodeAt(0).toString(16).padStart(2, '0').toUpperCase()).join(':');

/**
 * A session description as a short code.
 * @param {{type: 'offer'|'answer', sdp: string}} desc
 * @returns {string}
 */
export function compact(desc) {
  const line = (k) => desc.sdp.match(new RegExp(`^a=${k}:(.*)$`, 'm'))?.[1]?.trim() ?? '';
  const fp = line('fingerprint').replace(/^sha-256\s+/i, '');
  const cands = [...desc.sdp.matchAll(/^a=candidate:\S+ 1 udp \d+ (\S+) (\d+) typ (host|srflx)/gim)]
    .map((m) => `${m[1]}@${m[2]}`)
    .filter((c, i, all) => all.indexOf(c) === i)
    .slice(0, 4);
  return [PREFIX, desc.type === 'offer' ? 'o' : 'a', line('ice-ufrag'), line('ice-pwd'), hexToB64(fp), SETUP[line('setup')] ?? 'x', cands.join('|')].join('~');
}

/**
 * A code back into a session description, or null when it isn't one of
 * ours (a different QR code, a damaged scan).
 * @param {string} code
 * @returns {{type: 'offer'|'answer', sdp: string}|null}
 */
export function expand(code) {
  const parts = String(code ?? '').trim().split('~');
  if (parts.length !== 7 || parts[0] !== PREFIX) return null;
  const [, t, ufrag, pwd, fp64, setup, candList] = parts;
  const ice = /^[A-Za-z0-9+/]+$/;
  if (!['o', 'a'].includes(t) || !ice.test(ufrag) || !ice.test(pwd) || !SETUP_BACK[setup]) return null;
  let fp;
  try { fp = b64ToHex(fp64); } catch { return null; }
  if (fp.length !== 95) return null;
  const cands = candList ? candList.split('|') : [];
  const lines = [];
  for (const [i, c] of cands.entries()) {
    const at = c.lastIndexOf('@');
    const addr = c.slice(0, at);
    const port = Number(c.slice(at + 1));
    if (at < 1 || !/^[\w.:-]+$/.test(addr) || !(port > 0 && port < 65536)) return null;
    lines.push(`a=candidate:${i + 1} 1 udp ${2122260223 - i * 256} ${addr} ${port} typ host generation 0`);
  }
  const sdp = [
    'v=0', 'o=- 1 2 IN IP4 127.0.0.1', 's=-', 't=0 0', 'a=group:BUNDLE 0', 'a=msid-semantic: WMS',
    'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 0.0.0.0',
    ...lines,
    `a=ice-ufrag:${ufrag}`, `a=ice-pwd:${pwd}`, `a=fingerprint:sha-256 ${fp}`, `a=setup:${SETUP_BACK[setup]}`,
    'a=mid:0', 'a=sctp-port:5000', 'a=max-message-size:262144', '',
  ].join('\r\n');
  return { type: t === 'o' ? 'offer' : 'answer', sdp };
}
