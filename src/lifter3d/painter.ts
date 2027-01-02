/** The other thread of painting.ts: paints the picture it is asked for and hands it over without a copy. */
import { PAINT } from './muscles.ts';

globalThis.onmessage = ({ data: name }) => {
  const made = PAINT[name]();
  // a worker takes the list itself; the checker only knows a page's own way
  globalThis.postMessage(made, [...new Set(Object.values<{ buffer: ArrayBuffer }|null>(made).map((v) => v?.buffer).filter(Boolean))] as Transferable[] & WindowPostMessageOptions);
};
