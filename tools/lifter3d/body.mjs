/** The baked body for tools and tests that run in Node. */
import { readFileSync } from 'node:fs';
import { opened, unpack } from '../../src/lifter3d/body.js';
import { readTank } from '../../src/lifter3d/tank-file.js';

export const DIR = new URL('../../src/lifter3d/body/', import.meta.url);
/** Read and open it, as loadBody() does on a page. */
export async function readBody() {
  const file = (name) => opened(Uint8Array.from(readFileSync(new URL(name, DIR))).buffer), body = unpack(JSON.parse(readFileSync(new URL('body.json', DIR), 'utf8')), await file('body.bin'));
  return { ...body, tank: readTank(await file('tank.bin'), body.info.points) };
}
