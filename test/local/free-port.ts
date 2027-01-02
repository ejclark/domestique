/** A port nobody is on: the system names it. A number by chance met one in use now and then (EADDRINUSE on GitHub, Dec 27). */
import { createServer, type AddressInfo } from 'node:net';

export const freePort = () => new Promise<number>((ok, no) => {
  const s = createServer().once('error', no);
  s.listen(0, '127.0.0.1', () => { const { port } = s.address() as AddressInfo; s.close(() => ok(port)); });
});
