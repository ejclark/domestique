# 0070 Our helpers reach cloud jobs as a plugin

- Status: accepted (the owner said to package them); proven once a new cloud job starts a `domestique:` helper
- Date: 2026-12-23
- Structural: new top-level folder `.claude-plugin/`; how the kit loads

## Context
Our jobs run as cloud threads of a project. Tested on Dec 23, such a job lists none of `.claude/agents/` and refuses
`blind-rider` by name, so riders, judges and reviewers start as general helpers. A general helper opens at 137,797 tokens;
one limited to two tools, as a rider is, at 73,133; ours are not measured yet. Anthropic's guide says these jobs should load a
repo's agents except in a few cases that don't seem to fit us, so why ours are skipped is unknown. It also says plugins turned
on for an account do load there (`docs.mjs plugins/loading synced`).

## Decision
- The repo is also a plugin marketplace: `.claude-plugin/marketplace.json` lists one plugin, `domestique`.
- The plugin's root is `.claude/agents/` itself, with a manifest beside the four files. No copies: a helper is edited in one place.
- Skills stay out. A plugin's skills load in every Claude app the owner uses, and ours only make sense here; agents are ignored in
  chat (claude.com/docs/plugins/platform-support).
- A helper that isn't listed is still started by hand, as `CLAUDE.md` says.

## Options weighed
- A zip uploaded by hand: works before a merge, but every edit needs another upload.
- A second copy of the agent files in a plugin folder: two versions of one helper.
- Finding out why the repo's own agents are skipped: outside our reach, and nothing in the guide explains it. If they start to
  load, remove the plugin, or every helper is listed twice.
- Moving the agents out of `.claude/agents/`: breaks a session opened in this folder.

## Consequences
- The owner adds it to the account once. Whether later edits arrive by themselves there is not confirmed; check after the first one.
- About 240 tokens of names and descriptions in every session on that account (`claude plugin details`, an estimate).
- A session opened in this folder on a signed-in computer lists each helper twice. The bare name is the one in the working tree;
  use that there, since `domestique:<name>` can be an older copy.
- Left for its own change: `omitClaudeMd` on `blind-rider` would hide this repo's instructions from riders. It alters the test
  method, so it needs a round before and after.
