# A walk said that a question was missing, and it had only run out (Dec 31)

The pile walk looks at a workout at four sizes, again with the mouse moved and with the menu open, and then taps the answer to "how many more?". That question stays for 20 seconds. The made-up clock went on by itself during every look, so on a busy machine the looks used up the 20 seconds, and the walk went red at its last size as if that size were the fault.

Rule: a walk that looks for long holds the page's clock (`rehearsal.held`), so that only its own steps make time pass; and it is tried with slow looks (`--lag`, tools/e2e/lift-pileups.mjs) before its red is read as a fault of the app.
