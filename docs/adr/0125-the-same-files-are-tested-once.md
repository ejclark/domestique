# 0125. The same files are tested once

- Status: accepted (the owner's rule: a cheaper check goes in once a test shows it still catches everything)
- Goes on from: ADR 0009, 0048, 0049

## Context
On Dec 30 four finished changes stood in line one behind the other. Each had passed all its tests in its pull request. Then main tested it again, some eight minutes, and only one release runs on main at a
time, so the next one waited for that too. Of the last 31 merges, 29 left main with exactly the files of the pull request's last commit: the push tool merges main in before it pushes. For those the second
run can only repeat the first.

## Decision
- Right after a merge a short job compares the files (git's tree) of the merge with those of the pull request's last commit, and asks GitHub whether every `test` on that commit ended green.
- Both true: the ship starts at once. Its own check of the live page and the way back to the last good build stay as they are.
- Anything else is tested in full on main, as before: two changes that never met before the merge, a push without a pull request, a run by hand, an answer that didn't come.
- A held draft can't use it: its check isn't called `test` (ADR 0110).

## What it costs
Nothing is checked less: the pull request runs every test main runs, the put-back bugs included, and more. A test that fails now and then gets one chance to say so and not two.

## Taking it back
Take the `same` job out of `deploy.yml`, and its name out of the four conditions that ask for it.
