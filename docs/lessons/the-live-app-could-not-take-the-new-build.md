# The live app couldn't take the version that would have made it faster (Dec 29, ADR 0131)

On the way to a new version the app reads its scripts for the files they name. In the bundle one line reads as a file called "./", so a ride would never have been offered it. All unit tests passed; the browser that went from the live version to this one, mid-ride, did not. The rehearsal had also sent its second release out unbundled, and said so to nobody.

Rule: a change to how releases are made is tried from what is live now, mid-ride and mid-workout; and a fallback in a rehearsal is a failure.
