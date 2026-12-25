/**
 * Before Chrome opens: does the coach answer? Finding out in the middle of a set is too late (the first dry run, ADR 0075).
 * `claude auth status` says whether anyone is signed in; only a question shows that the sign-in still works, so one short
 * question is asked, as any other. Signing in stays the lifter's own step, in Claude Code's own window.
 */
const HELLO = { said: 'Are you there? One or two words.', situation: 'The workout has not started.', history: [] };

export const TODO = {
  key: 'The coach needs Claude Code signed in. In another Terminal tab, paste this and follow it:\n\n  claude auth login\n',
  missing: "The coach needs Claude Code, and `claude` wasn't found in this window. Install it (claude.com/claude-code), or open a new Terminal window if you just did.\n",
};

/**
 * Waits for a sign-in, however long it takes, or for `skip` (Return: lift without the coach's thinking). Any other trouble is
 * said once and lets the workout start: the sets run without it.
 * @param {{status: () => Promise<{loggedIn?: boolean, missing?: boolean}>, ask: (turn: object) => Promise<{text?: string, error?: string, detail?: string, parts?: {allMs: number}}>, trouble: Record<string, string>, say: (s: string) => void, skip?: Promise<void>|null, pause?: () => Promise<void>}} o skip: null when nobody is at the keys, so nothing is waited for
 * @returns {Promise<'ready'|'without'>}
 */
export async function coachReady({ status, ask, trouble, say, skip = null, pause = () => new Promise((ok) => setTimeout(ok, 2000)) }) {
  let skipped = false;
  skip?.then(() => { skipped = true; });
  let told = '';
  say('Asking the coach if it is there...');
  while (!skipped) {
    const s = await status();
    let error = s.missing ? 'missing' : s.loggedIn === false ? 'key' : null;
    if (!error) {
      const a = await ask(HELLO);
      if (!a.error) {
        say(`The coach is there. It answered in ${(a.parts.allMs / 1000).toFixed(1)} s.`);
        return 'ready';
      }
      ({ error } = a);
      if (told !== error) say(`No answer: ${trouble[error] ?? error}${a.detail ? `\nClaude Code said: ${a.detail}` : ''}`);
    }
    if (!TODO[error] || !skip) {
      if (TODO[error]) say(TODO[error]);
      return 'without';
    }
    if (told !== error) say(`\n${TODO[error]}\nChrome opens by itself once that is done. To lift without the coach's answers, press Return here.`);
    told = error;
    await Promise.race([pause(), skip]);
  }
  return 'without';
}
