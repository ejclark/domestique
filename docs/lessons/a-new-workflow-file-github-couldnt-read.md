# GitHub couldn't read a new workflow file (Dec 30)

An `if:` with ": " inside its quotes broke the whole file: every push failed it and mailed the owner, while a test that only searched its text passed.

Rule: after the first push of a new workflow, look at the list of runs; a hand-run measurement ends green and prints its score.
