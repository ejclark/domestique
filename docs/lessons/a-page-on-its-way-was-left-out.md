# A page on its way was left out (Jan 1, the pause walk)

The pause walk lost its service worker twice in the gate. The release waited, because its version looked guilty: 0 of 144 runs on others. But a first visit left at seven set moments (336 tries) never met it, and that read as "not this". The moment is a gap between two events, the worker getting ready and the next page coming, and it was met every time once the server held back one until the other. The live version failed the same way.

Rule: a fault that lies between two events is looked for by holding one back until the other has happened, never by trying a list of waits; and the old version gets the same treatment before the new one is blamed.
