/** An idea from a workout, through the home online (ADR 0110): the clean line goes to the public list, the words behind it stay with this person's account. */
import { K } from '../saved.js';
import { asker, pack, signedIn, unpack } from './sync.js';
import { WHERE } from './where.js';

/** The way to file one, or null: signed in, copying on, and the home has its key for the list. @param {Storage} storage */
export function ideaDoor(storage, where = WHERE, get = undefined) {
  const me = where.home && (where.notes || where.ideas) && !storage.getItem(K.homeOff) ? signedIn(storage) : null;
  return me ? asker(where.home, me.token, get) : null;
}

const WHY = { full: 'Today’s list is full. Try again tomorrow.', bad: 'It couldn’t be taken as it is. Shorten it.' };
const LATER = 'It didn’t get through. Nothing is lost: tap again in a moment.';

/**
 * The same workout and mark always ask under the same name, so a second try, from any device, never files a second issue.
 * @param {ReturnType<typeof asker>} ask @param {{workout: number, mark: string, line: string, build: string, half: object}} o @returns {Promise<{n: number, ref: string}|{why: string}>}
 */
export async function fileIdea(ask, { workout, mark, line, build, half }) {
  const bytes = await pack(half);
  const body = btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''));
  const r = await ask('/note', { method: 'POST', body: JSON.stringify({ op: 'add', id: `lift-${workout}-${mark}`, line, build, context: { workout: String(workout), body } }) }).then((x) => x.json()).catch(() => null);
  return r?.ok ? { n: r.n, ref: r.ref } : { why: WHY[r?.why] ?? LATER };
}

/** The words behind one, or null. @param {ReturnType<typeof asker>} ask @param {string} ref */
export async function readIdea(ask, ref) {
  try {
    const half = await unpack(new Uint8Array(await (await ask(`/note/${ref}`)).arrayBuffer()));
    return Array.isArray(half?.lines) ? half : null;
  } catch {
    return null;
  }
}
