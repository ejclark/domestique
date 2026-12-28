/**
 * The Mac stays awake while the gym runs (Eric, Dec 27: with the screen shared and nobody touching it, the laptop went to sleep in the
 * middle of a workout). The page keeps its own screen on only while its tab can be seen. macOS has a program for this: it holds off the
 * screen's sleep and the machine's, changes no setting, and with -w it ends by itself when this process does, however that ends.
 */
import { spawn } from 'node:child_process';

/** @param {{platform?: string, pid?: number, run?: typeof spawn}} [o] @returns {import('node:child_process').ChildProcess|null} null where there is no such program */
export function keepAwake({ platform = process.platform, pid = process.pid, run = spawn } = {}) {
  if (platform !== 'darwin') return null;
  try {
    const p = run('caffeinate', ['-di', '-w', String(pid)], { stdio: 'ignore' });
    p.on('error', () => {}); // not there: the gym runs as ever
    p.unref();
    return p;
  } catch { return null; }
}
