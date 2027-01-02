# 0158 One command on a new machine, with mise

- Status: accepted (the owner, Jan 1, shown mise beside a plain start and told it was suggested for the starter kit only: "Use mise here too")
- Date: 2027-01-01

## Context
The app needs Node and nothing else: no package is installed to run it. But nothing tells a new machine which Node. `package.json` says 22.18 or newer, the release
checks use 24, the README names none, and `npm run serve` on a machine without Node ends in "npm: command not found".

## Decision
- `mise run start` is the way to start the app on a new machine. mise is installed once; it gets the Node that `mise.toml` names, for this folder only.
- **`mise.toml` alone names the exact Node.** The release checks keep naming the major (`setup-node@v4` can't read `mise.toml`) and `package.json` the least it takes;
  `test/node-version.test.ts` stops the release when either disagrees.
- `mise.toml` holds tools and the start, no second list of commands: everything else stays in `package.json`.
- A copy on somebody's own machine no longer offers Google's button, which Google refuses there. You says so, and where signing in works.

## What was tried
mise 2026.12.23, by Homebrew on a Mac as the README says, elsewhere from its official npm package (its own site can't be reached from the cloud machine), on machines with no Node on the
path and an empty home folder. `tools/look/fresh-machine.mts` is the trial, asked for when the way in changes: real clone, real Chrome, on Linux and on a Mac.

| From a clean clone | Commands | Time on this network, clone included |
|---|---|---|
| Before, no Node | find out which Node, install it, `npm run serve` | the machine's part is under 10 s; a person's search for the version isn't timed |
| Before, Node there | `npm run serve` | 5 s |
| mise, not there yet | install mise, `mise run start` | Linux 7 to 11 s (8 runs); Mac 16 to 33 s, 30 s with `brew install mise` itself |
| mise there | `mise run start` | 8 s, and 0.6 s from the second time on |
| `./start`, 18 lines of our own that fetch the pinned Node and check its sum | `./start` | 8 s, and 0.6 s from the second time on |

Running is also usable: in that Chrome a lifter with no microphone does the first warm-up set, and it is still there after a refresh; the demo ride runs and its numbers move.
Not bare: git, curl and Chrome were there already, and a new Mac asks to install git's own tools first. Windows wasn't tried.

## Options weighed
- **mise** (chosen): one more program on each machine, 88 MB to fetch, 247 MB on the disk, plus 208 MB for Node. Here it manages one tool; it earns more as tools are added.
- `./start`, 18 lines of our own that fetch Node and check its sum: nothing to install first, as quick, tried on Linux by hand. One more thing of ours to keep, no Windows.
- Only naming the version: each person still has to get that Node by themselves.

## Consequences
- A new major of Node is one line in `mise.toml`, and the check names each workflow that has to follow.
- The release checks run the newest Node 24, a machine with mise the exact one: the same major, not always the same build.
- A new machine still lacks the sign-in, the Claude key, sensors and the real weights. The app says each.
- Started twice, the app used to end in a stack trace. It now says where it already runs.
- No release check runs `mise run start` itself: what is checked is the version, the server's start and the sign-in's words. The whole way in is walked by hand with
  `fresh-machine.mts` when `mise.toml` or `serve.mts` changes. Two small jobs of the release check (`same`, `inside`) name no Node and use the one GitHub's machine has.
- A page on localhost that is told no home shows the signed-out You of a copy, not the public one. To see that one, set `globalThis.domestiqueHome`, as `tools/e2e/home.mts` does.
