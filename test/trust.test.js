/** Answer key for the trust block: every edge on both sides, worst first, three lines at most. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { trustLines, trustHtml, SPIKE_W, GAP_SHARE, ABOUT_HOUR_S } from '../src/trust.js';

const secs = (n, s) => Array.from({ length: n }, () => ({ ...s }));
const kinds = (r) => trustLines(r).map((l) => l.kind);

test('trust: the edges are 2500 W, 2% and 63 minutes', () => {
  assert.equal(SPIKE_W, 2500);
  assert.equal(GAP_SHARE, 0.02);
  assert.equal(ABOUT_HOUR_S, 3780);
});

test('trust: threshold heart rate is flagged only past 63 minutes at or above it', () => {
  const at = (n) => [...secs(n, { hr: 173, watts: 200 }), ...secs(100, { hr: 150, watts: 200 })];
  assert.deepEqual(kinds({ samples: at(3780), np: 190, movingMs: 3880000, ftp: 200, lthr: 173 }), ['clean']);
  assert.deepEqual(kinds({ samples: at(3781), np: 190, movingMs: 3881000, ftp: 200, lthr: 173 }), ['lthr']);
  assert.deepEqual(kinds({ samples: at(3781), np: 190, movingMs: 3881000, ftp: 200, lthr: null }), ['clean']);
});

test('trust: FTP is flagged when normalized power reaches it over more than 63 minutes', () => {
  const s = secs(10, { hr: 150, watts: 200 });
  assert.deepEqual(kinds({ samples: s, np: 200, movingMs: 3780001, ftp: 200 }), ['ftp']);
  assert.deepEqual(kinds({ samples: s, np: 200, movingMs: 3780000, ftp: 200 }), ['clean']);
  assert.deepEqual(kinds({ samples: s, np: 199.9, movingMs: 5000000, ftp: 200 }), ['clean']);
  assert.match(trustLines({ samples: s, np: 204.6, movingMs: 5000000, ftp: 200 })[0].text, /normalized power \(205 W\) matched or beat your FTP \(200 W\)/);
});

test('trust: a dropout needs more than 2% of the ridden seconds, and only for a sensor that was there', () => {
  const ride = (gaps, key = 'hr') => {
    const s = secs(1000, { hr: 150, watts: 200 });
    for (let i = 0; i < gaps; i++) s[i * 10] = { ...s[i * 10], [key]: null };
    return s;
  };
  assert.deepEqual(kinds({ samples: ride(20), np: 200, movingMs: 1e6, ftp: 200 }), ['clean']); // exactly 2%
  assert.deepEqual(kinds({ samples: ride(21), np: 200, movingMs: 1e6, ftp: 200 }), ['gap-hr']);
  assert.deepEqual(kinds({ samples: ride(21, 'watts'), np: 200, movingMs: 1e6, ftp: 200 }), ['gap-power']);
  assert.deepEqual(kinds({ samples: secs(100, { hr: null, watts: 200 }), np: 200, movingMs: 1e5, ftp: 200 }), ['clean']); // no strap at all
});

test('trust: the dropout names the minute with most missing seconds, the earliest on a tie', () => {
  const s = secs(600, { hr: 150 });
  for (let i = 0; i < 10; i++) {
    s[250 + i] = { hr: null }; // minute 4
    s[130 + i] = { hr: null }; // minute 2: same count, earlier
  }
  assert.equal(trustLines({ samples: s, np: null, movingMs: 6e5, ftp: 200 })[0].text, 'Heart rate dropped out for 0:20 (3% of the ride), mostly around 2 min in.');
  const t = secs(100, { hr: 150 });
  for (let i = 70; i < 75; i++) t[i] = { hr: null };
  assert.equal(trustLines({ samples: t, np: null, movingMs: 1e5, ftp: 200 })[0].text, 'Heart rate dropped out for 0:05 (5% of the ride), mostly around 1 min in.');
});

test('trust: spikes count from 2500 W, with plurals', () => {
  const s = secs(100, { watts: 200 });
  s[1] = { watts: 2499 };
  assert.deepEqual(kinds({ samples: s, np: 200, movingMs: 1e5, ftp: 200 }), ['clean']);
  s[2] = { watts: 2500 };
  s[3] = { watts: 4000 };
  assert.equal(trustLines({ samples: s, np: 200, movingMs: 1e5, ftp: 200 })[0].text, '2 power spikes over 2500 W were left out.');
});

test('trust: worst first, three lines at most; a clean ride still says what was estimated', () => {
  const s = secs(5000, { hr: 175, watts: 200 });
  for (let i = 0; i < 200; i++) s[i * 20] = { ...s[i * 20], hr: null };
  s[7] = { ...s[7], watts: 3000 };
  assert.deepEqual(kinds({ samples: s, np: 210, movingMs: 5e6, ftp: 200, lthr: 173, speedEst: true }), ['lthr', 'ftp', 'gap-hr']);
  assert.deepEqual(kinds({ samples: secs(10, { watts: 200 }), np: 200, movingMs: 1e4, ftp: 200, speedEst: true }), ['clean', 'estimated']);
  assert.deepEqual(kinds({ samples: [], np: null, movingMs: 0, ftp: 200 }), ['clean']);
});

test('trust: the block is a heading and one item per line, or nothing', () => {
  assert.equal(trustHtml([]), '');
  assert.equal(trustHtml(null), '');
  assert.equal(trustHtml([{ kind: 'clean', text: 'Fine.' }]), '<div class="sm-trust"><p class="sm-trust-h">Can you trust these numbers?</p><ul><li data-kind="clean">Fine.</li></ul></div>');
});

test('trust: the dropout share rounds to the nearest percent', () => {
  const s = secs(1000, { hr: 150 });
  for (let i = 0; i < 35; i++) s[i] = { hr: null };
  assert.match(trustLines({ samples: s, np: null, movingMs: 1e6, ftp: 200 })[0].text, /\(4% of the ride\)/);
});
