# A page passed its walk and its real engine never started (Dec 31, the test with two microphones)

The page got its two headers from a service worker of its own, and every check ran green, because the walk put a made-up worker in the engine's place. With the real one Chrome refused to start it: a worker's file is asked for by the service worker of the file's own address, not of the page that starts it, and that address stood outside the scope, so it came without the headers. The benches never met it, since their server sent the headers with everything.

Rule: a stand-in for a part ends with one step without it: start the real file once, in the release check, the way the live site will serve it.
