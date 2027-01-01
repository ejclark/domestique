# A name made from a file's text changed when only its notes did (Jan 1)

Moving every script to TypeScript left what each one does the same, yet 2 tests said that films of the lifter were out of date: their names were made from the very text of a source file, types and notes included.
A tool that plays the source had the same trouble from the other side: it looked for a file by the name the browser asks for, and the disk had another.

Rule: what a change must not alter is compared as running code, squeezed (the project folder's `typescript/same.mjs` did it for 1,706 files in 3 s), never as text. And a name is either one on the disk (`.ts`) or one in the browser (`.js`); what goes from one to the other goes through `tools/ts/js.mts`.
