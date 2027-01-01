# A planted bug came along into the commit (Jan 1, releasing messages and typing)

The planted-bug run was cut off halfway, and the bug it had just put in `src/` stayed there. The next commit took it along. Reading the whole difference before the push found it; no check had.

Rule: after a planted-bug run, finished or cut off, look at `git diff -- src` before the next commit, and expect nothing you didn't write.
