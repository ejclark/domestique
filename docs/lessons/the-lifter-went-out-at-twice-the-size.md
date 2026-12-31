# The lifter went live at twice the size he needed (Dec 29, ADR 0130)

The performance reader woke for a list of files made before he existed, and the one size limit that did stop the release was tripled by the one who was releasing. A limit only knows a number somebody chose. Plain code now weighs every file: `tools/weight/check.mjs`.

Rule: when a limit is hit, find out what fills it before touching it; a check covers every kind of file and refuses one it doesn't know.
