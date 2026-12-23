/**
 * Where the home online is (ADR 0067), or null while there is none: then no page mentions it, nothing is loaded and nothing
 * leaves the phone. Both are public by nature: every visitor's browser is told the address and the Google client ID.
 * notes: the server has its key for the feedback list, so a ride's feedback can go through it (send-note.js).
 * A test puts its own in place before the page's scripts run.
 */
export const WHERE = globalThis.domestiqueHome ?? { home: 'https://domestique-home.ejclark.workers.dev', google: '732755185275-2fbqs7nuv0qdqqq9v0dh03jgq23v71k3.apps.googleusercontent.com', notes: true };
