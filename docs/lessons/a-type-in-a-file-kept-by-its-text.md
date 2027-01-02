# One line of types made every picture of the lifter out of date (Jan 1, clearing the old complaints)

His pictures are kept by what they were drawn from, and for one file (src/lifter3d/film-man-bend.ts) that is its exact text. I wrote a better type in it, nothing in the drawing changed, and six tests said that 200 pictures had to be made again. The quick check before a commit had been green: it doesn't know who reads a file as text.

The same again a few hours later: the critics' check holds the text of everything in src/lifter3d, since no walk shows the lifter, so 38 typed
files there owed a whole reading, and a reading asks for old points to be mended. They went out of this change and wait for the next one to Lifting.

Rule: before changing only the words of a file, look for who reads it as text (`grep -rn "readFileSync.*<name>" test tools`); where its text is a key, leave it, or change it in the same step as the thing it keeps.
