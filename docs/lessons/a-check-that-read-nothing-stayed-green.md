# Three checks read nothing for a night, and stayed green (Jan 1, the move to TypeScript)

The move renamed every script from .js to .ts. The lessons (`test/lessons.test.ts`) and the check on saved names (`test/saved.test.ts`) went over "every file that ends in .js" and found none. The check that a lifting rule names its source looked each file up in a list by its old name. A fourth, on the push tool, asked whether a word with the old ending stood in it. All passed. Nothing had crept in by the time it was seen, by reading a test for another reason; then every test file was run with its lists of files emptied, which found ten more that would have passed on nothing.

Rule: a check that goes over our files gets them from `tools/ci/files.mts`, which stops when it finds none; after a move or a rename, compare the names of the tests that ran, and run the checks once with no file to read.
