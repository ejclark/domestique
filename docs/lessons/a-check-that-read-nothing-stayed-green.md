# Two checks read nothing for a night, and stayed green (Jan 1, the move to TypeScript)

The move renamed every script from .js to .ts. Two tests went over "every file that ends in .js": the lessons (`test/lessons.test.ts`) and the one on saved names (`test/saved.test.ts`). Both found no file, so both passed. Nothing had crept in by the time it was seen, by reading the test for another reason.

Rule: a test that goes over files says how many it found and fails when that is too few; after a move or a rename, compare the names of the tests that ran, not only their count.
