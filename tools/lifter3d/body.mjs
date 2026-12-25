/** The baked body for tools and tests that run in Node. */
import { readFileSync } from 'node:fs';
import { opened, unpack } from '../../src/lifter3d/body.js';

export const DIR = new URL('../../src/lifter3d/body/', import.meta.url);
/** Read and open it, as loadBody() does on a page. */
export async function readBody() { return unpack(JSON.parse(readFileSync(new URL('body.json', DIR), 'utf8')), await opened(Uint8Array.from(readFileSync(new URL('body.bin', DIR))).buffer)); }
