/** A dead microphone and a quiet room, by the raw sound (mic-level.ts). Made-up microphones: what a real one gives is asked of real ones. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { micLevel } from '../../src/strength/mic-level.ts';
import { madeUp } from '../../tools/types/made-up.mts';

const wait = async () => {};
const made = ({ peak = 0, state = 'granted', agent = 'Macintosh', fails = null, ticks = true, muted = false }: { peak?: number; state?: PermissionState; agent?: string; fails?: any; ticks?: boolean; muted?: boolean } = {}) => {
  const seen = { opened: 0, stopped: 0, closed: 0 };
  const track = { muted, readyState: 'live' as const, stop: () => { seen.stopped += 1; } };
  const nav = { userAgent: agent, permissions: { query: async () => ({ state }) }, mediaDevices: { getUserMedia: async () => { seen.opened += 1; if (fails) throw Object.assign(new Error(fails), { name: fails }); return { getAudioTracks: () => [track], getTracks: () => [track] }; } } };
  class Context {
    time = 0;
    get currentTime() { return ticks ? (this.time += 0.1) : 0; }
    createAnalyser() { return { fftSize: 8, getFloatTimeDomainData: (d) => d.fill(0).set([-peak], 3) }; }
    createMediaStreamSource() { return { connect() {} }; }
    async resume() {}
    async close() { seen.closed += 1; }
  }
  return { seen, look: () => micLevel(madeUp({ nav, Context, wait })) };
};

test('nothing at all is dead, the hush of a still room is alive, and it is let go of each time', async () => {
  for (const [o, is] of [[{ peak: 0 }, 'dead'], [{ peak: 1 / 32768 }, 'dead'], [{ peak: 0.0003 }, 'alive'], [{ peak: 0.4 }, 'alive']] as const) {
    const m = made(o);
    assert.equal(await m.look(), is, JSON.stringify(o));
    assert.deepEqual(m.seen, { opened: 1, stopped: 1, closed: 1 });
  }
});

test('gone or taken away is dead', async () => {
  for (const fails of ['NotFoundError', 'NotReadableError']) assert.equal(await made({ fails }).look(), 'dead');
});

test('what it can\'t measure it doesn\'t call dead', async () => {
  assert.equal(await made({ ticks: false }).look(), 'unknown', 'the sound never ran');
  assert.equal(await made({ ticks: false, muted: true }).look(), 'dead', 'and yet Chrome says it is muted');
  assert.equal(await made({ fails: 'SecurityError' }).look(), 'unknown');
  assert.equal(await micLevel({ nav: madeUp({ userAgent: 'x' }), wait }), 'unknown');
});

test('it never asks for the microphone, and on a phone it never opens one beside the listener\'s', async () => {
  for (const o of [{ state: 'prompt' }, { state: 'denied' }, { agent: 'Linux; Android 16; Pixel 6' }] as { state?: PermissionState, agent?: string }[]) {
    const m = made(o);
    assert.equal(await m.look(), 'unknown');
    assert.equal(m.seen.opened, 0);
  }
});
