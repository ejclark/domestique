# Every draft wrote the same last line (Dec 30, four releases in a row)

Finished work lost its place up to four times in one night: each pull request added its lesson at the end of `LESSONS.md` and its number to the same rule line, so every merge made all the others clash and run ten minutes of checks again. `merge=union` in `.gitattributes` hid it: git joins such files by itself on our machines, GitHub doesn't.

Rule: what every change adds to gets a file each, never a line in a shared one; try a clash the way GitHub merges, without `merge=union`.
