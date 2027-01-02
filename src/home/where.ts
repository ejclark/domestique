/**
 * Where the home online is (ADR 0067), or null while there is none: then no page mentions it, nothing is loaded and nothing
 * leaves the phone. Both are public by nature: every visitor's browser is told the address and the Google client ID.
 * laptop: where the lifting app runs on the owner's own machine, the one address the window devices.html#laptop hands a sign-in to (laptop.ts).
 * A test puts its own in place before the page's scripts run, and so does the laptop's own server (tools/local/serve.mts): its home goes through
 * that server, `door` is the public window to sign in by, `kinds` what is copied there and `place` what the device is called.
 */
const PUBLIC = { home: 'https://domestique-home.ejclark.workers.dev', google: '732755185275-2fbqs7nuv0qdqqq9v0dh03jgq23v71k3.apps.googleusercontent.com', laptop: 'http://localhost:8765' };
/** A page of the laptop's own server, or of its practice, that nobody told where its home is: that server was started before it knew one. Google signs nobody in there (origin_mismatch, Dec 27). */
/** Any other copy on somebody's own machine (`mise run start`): Google turns its address down, so You says where signing in works (copy). */
const HERE = /^(localhost|127\.0\.0\.1)(:\d+)?$/;
export const whereFor = (host, told) => told ?? (/^(localhost|127\.0\.0\.1):876[56]$/.test(host ?? '') ? { home: null, startAgain: true } : HERE.test(host ?? '') ? { ...PUBLIC, copy: true } : PUBLIC);
export const WHERE = whereFor(globalThis.location?.host, globalThis.domestiqueHome);
