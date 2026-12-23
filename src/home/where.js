/**
 * Where the home online is (ADR 0067), or null while there is none: then no page mentions it, nothing is loaded and nothing
 * leaves the phone. Both are public by nature: every visitor's browser is told the address and the Google client ID.
 * A test puts its own in place before the page's scripts run.
 */
export const WHERE = globalThis.domestiqueHome ?? { home: null, google: null };
