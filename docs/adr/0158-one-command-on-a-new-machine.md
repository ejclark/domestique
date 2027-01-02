# 0158 One command on a new machine, tried with mise

- Status: proposed (a trial the owner asked for, Jan 1: "a single script to start the app on any environment"; not merged until he decides)
- Date: 2027-01-01

## Context
The app needs Node and nothing else: no package is installed to run it. But nothing tells a new machine which Node. `package.json` says 22.18 or newer, the release
checks use 24, the README names none, and `npm run serve` on a machine without Node ends in "npm: command not found".

## What was tried
mise 2026.12.23 from its official npm package (its own site and GitHub's download page can't be reached from the cloud machine), on machines with no Node on the
path and an empty home folder. `tools/look/fresh-machine.mts` is the trial, in this branch: real clone, real Chrome, on Linux and on a Mac.

| From a clean clone | Commands | Time on this network, clone included |
|---|---|---|
| Before, no Node | find out which Node, install it, `npm run serve` | the machine's part is under 10 s; a person's search for the version isn't timed |
| Before, Node there | `npm run serve` | 5 s |
| mise, not there yet | install mise, `mise run start` | Linux 7 to 11 s (7 runs), Mac 16 to 33 s (mostly the clone) |
| mise there | `mise run start` | 8 s, and 0.6 s from the second time on |
| `./start`, 18 lines of our own that fetch the pinned Node and check its sum | `./start` | 8 s, and 0.6 s from the second time on |

Running is also usable: in that Chrome a lifter with no microphone does the first warm-up set, and it is still there after a refresh; the demo ride runs and its numbers move.
Not bare: git, curl and Chrome were there already, and a new Mac asks to install git's own tools first. Windows wasn't tried.

## Options weighed
- **mise here**: one more program on each machine (88 MB to fetch, 247 MB on the disk, plus 208 MB for Node) to manage one tool. It can't be the only command: it has to be installed first.
  Its generator for a script that fetches mise itself (`mise generate install-script`) needs its own site and wasn't tried.
- **`./start` here**: nothing to install, one file to keep, Linux and Mac only. Tried on Linux, by hand; not in this branch.
- **mise in the starter kit**: a new project there has several tools and several tasks, which is what mise is for. Not tried.

## What a new machine still lacks, and whether the app says so
Said plainly: the gym buddy's Claude key, a blocked microphone, sensors, FTP and heart rate as guesses, starter weights, Claude Code for `npm run gym`.
Not said: **Sign in with Google is offered at this address, and Google turns this address down (403)**. So past rides and lifts don't come along.

## Consequences
- If merged, Node's version stands in one more place. GitHub's `setup-node` can read `mise.toml` (`node-version-file`), so the release checks could follow it: a change of its own, not made.
- Kept whatever he decides: the app started twice used to end in a stack trace. It now says where it already runs.
