/**
 * Whose key is this? Settings has two key boxes, and Eric pasted his Claude key into the intervals.icu one (Dec 21): it
 * was kept, sent to intervals.icu and would have been sent again on later opens, while the coach stayed deaf. Each box
 * now turns the other's key down before anything is kept or sent. Pure: no key is stored or logged here.
 */
/** Claude API keys start this way (platform.claude.com, Get your Claude API key). @param {string} key */
export const isClaudeKey = (key) => /^sk-ant-/i.test(String(key ?? '').trim());

/** What the intervals.icu box says to a Claude key, or null when it may go on. @param {string} key */
export const notForIcu = (key) => (isClaudeKey(key) ? "That's a Claude key, so it wasn't kept or sent. It goes under Talk to the coach. This box takes your intervals.icu key." : null);

/** What the Claude box says to a key that isn't one, or null when it may go on. @param {string} key */
export const notForClaude = (key) => (isClaudeKey(key) ? null : "That doesn't look like a Claude key, so it wasn't kept or sent. Claude keys start with sk-ant-. Copy the whole key from the Claude Console.");

/** A Claude key found already kept in the intervals.icu box, from before it turned them down. */
export const KEPT_CLAUDE = 'A Claude key was saved here by mistake, and it may have been sent to intervals.icu. It is gone from this box now. Delete that key in the Claude Console, then paste your intervals.icu key here.';
