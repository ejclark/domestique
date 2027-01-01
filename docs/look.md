# A browser for any job

Nobody starts a browser from a shell. Whatever needs one runs on GitHub's machine, and you fetch what came out (ADR 0103).

```sh
node tools/ci/push.mjs --draft                                      # the commit has to be on GitHub; a held draft may go up unread
node tools/look/ask.mjs critic                                      # the critics' walk of the lifting page, then their prompts
node tools/look/ask.mjs critic --page ride.html                     # the ride page
node tools/look/ask.mjs critic --solid                              # the lifting page with the 3D lifter, as a laptop draws him
node tools/look/ask.mjs e2e --device all --only "a whole lift"      # a rehearsal, or the whole browser run without --only
node tools/look/ask.mjs e2e --only "lifts from the laptop" --shots "{out}"   # and the pictures it takes on the way
node tools/look/ask.mjs states --size phone,laptop,tv --only progress    # lifting screens with a made-up lifter
node tools/look/ask.mjs shots --at today.html --size phone,1512x860 # any page, any size
node tools/look/ask.mjs shots --at "strength.html?look=u4a" --size 412x785 --seed tools/look/lifting-week.json --camera --from <your branch> --ref <old commit>   # a before, taken by today's camera, of a made-up lifter's week
node tools/look/ask.mjs run tools/look/opens.mjs --out "{out}" --at ride.html --part night-ride --seed tools/look/night.json   # does a part make a page open slower, jump or flash? With and without it, one machine
node tools/look/ask.mjs run tools/x/y.mjs --out "{out}"             # any tool of ours; {out} is the folder that is kept
node tools/look/ask.mjs fetch <key>                                 # one asked for before
```

`--ref <commit>` looks at another commit, `--to <dir>` says where it lands (else the temp folder, `looks/<key>`), `--wait 0` only asks, `--minutes 45` gives a long one its time (20 without it, 60 at most).
Until this is on main, or to try a change to `browser.yml`, add `--from <branch>`: whose workflow runs.

`--camera` has the tools of `--from`'s branch look at `--ref`'s page: a before and an after taken by one camera, or an older version whose own
tools can't take the picture (not for `e2e`).

Two jobs may ask at once: each ask has a name of its own, and a name that is taken is refused, never written over.

What comes home: the tool's own files, `log.txt` (all it said) and `result.json` (how it ended, how long). Exit 0 passed, 1 failed, 2 not done.
A look that fails is an answer: you get it here, and the run on GitHub is green. So is one that was cut off when its time was up: you get code 124 and what it said until then. It is red only when the tool never ran.
Pictures, words and numbers are kept for a week; `LEFT-OUT.txt` names what wasn't. All of it is public: made-up data only.

## From a changed page to a released one
1. Commit, `push.mjs --draft`, open the pull request as a draft. GitHub tests all of it and calls it held: no critic has read this version.
2. `ask.mjs critic`. It ends with the critics' prompts, or says that nothing they judge changed: then there is nothing to write down, and GitHub's own check clears the page (ADR 0129).
3. Let the critics read, record as `docs/critics.md` says, commit the receipt, `push.mjs`. The draft's last check is then "held, still a draft", and green.
4. Release as in `docs/ship-safety.md`. Marking it ready runs everything again and gives `test`, which main asks for; a draft never has it (ADR 0110).
