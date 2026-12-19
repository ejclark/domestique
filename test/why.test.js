/** Tests for the Why Domestique screen's text. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { whyHtml, siteOf, PROMISES } from '../src/why.js';

test('a source link reads as its site, without www', () => {
  assert.equal(siteOf('https://www.trainingpeaks.com/learn/x'), 'trainingpeaks.com');
  assert.equal(siteOf('https://www8.garmin.com/manuals'), 'garmin.com');
  assert.equal(siteOf('https://pubmed.ncbi.nlm.nih.gov/1/'), 'pubmed.ncbi.nlm.nih.gov');
  assert.equal(siteOf('not a url'), 'not a url');
});

test('source text is escaped and the count is shown', () => {
  const html = whyHtml({ a: { url: 'https://x.org/?a=1&b=2', note: 'Over <5> & "on"' } });
  assert.match(html, /Over &lt;5&gt; &amp; &quot;on&quot;/);
  assert.match(html, /href="https:\/\/x\.org\/\?a=1&amp;b=2"/);
  assert.match(html, /\(1 source\)</);
  assert.match(whyHtml({ a: { url: "https://x.org", note: "a" }, b: { url: "https://y.org", note: "b" } }), /\(2 sources\)</);
  assert.match(html, /rel="noopener"/);
});

test('promises claim nothing the default ride does not do', () => {
  // a new best is said only in Lab, so it is not promised
  assert.doesNotMatch(PROMISES.map((p) => p.text).join(' '), /best/i);
});
