/** The rider's own Claude key: where the way to it is, and what is said when it is at its limit. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { WHY, askClaude } from '../../src/talk-claude.js';

test('a key at its spending limit says so, and whom to ask; it is not called our mistake', async () => {
  const say = (message) => askClaude('k', {}, { fetchImpl: async () => ({ ok: false, status: 400, json: async () => ({ error: { message } }) }) });
  for (const m of ['You have reached your specified API usage limits. You will regain access on 2027-01-01 at 00:00 UTC.', 'You have reached your specified workspace API usage limits. You will regain access on 2027-01-01.']) assert.equal((await say(m)).error, 'cap');
  assert.match(WHY.cap, /spending limit.*someone gave it to you, ask them/); assert.equal((await say('Your credit balance is too low')).error, 'limit'); assert.equal((await say('messages: bad')).error, 'request');
});

test('the way to the coach is on the first screen, and the key steps cover a given key, a limit and the scope that works', () => {
  const html = readFileSync(new URL('../../ride.html', import.meta.url), 'utf8'); assert.match(html, /id="talk-first"[^>]*><b>Talk with the coach/);
  const talk = html.slice(html.indexOf('id="talk"'), html.indexOf('id="talk-key"')); assert.match(talk, /Were you given a key\?/); assert.match(talk, /spending limit, such as \$5/); assert.match(talk, /pick a workspace, not Organization/); assert.match(talk, /auto-reload is off/);
});

