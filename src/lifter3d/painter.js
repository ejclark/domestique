/** The other thread of painting.js: paints the picture it is asked for and hands it over without a copy. */
import { PAINT } from './muscles.js';

globalThis.onmessage = ({ data: name }) => {
  const made = PAINT[name]();
  globalThis.postMessage(made, [...new Set(Object.values(made).map((v) => v?.buffer).filter(Boolean))]);
};
