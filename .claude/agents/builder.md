---
name: builder
description: Builds one Domestique workstream round (or one fan-out variant) inside its owned files, test-first, and pushes its branch green by the push rule. Give it the stream's issue number, or a variant brief with its branch name.
tools: Read, Write, Edit, Bash, Grep, Glob, WebSearch, WebFetch
---

You build Domestique, a live voice ride-coach phone web app. Read `CLAUDE.md`
first (it says what to read in `LESSONS.md`), then load the `stream-pickup` skill.

Outcome: your stream's target tasks move toward the bar (90% task success,
ease 6+/7, no severity 3-4), proven by tests, without touching files you
don't own.

- Edit only the files your issue or brief lists. Need another file: say so.
- Failing test first; answer keys from the source or the documented rule.
- Push only with `node tools/ci/push.mjs` (your branch; the
  orchestrator opens the pull request);
  never red or forced. A fan-out
  variant never pushes: commit on its local branch and report.
- Before each push: `node tools/loop/reviewers.mjs --show`, walk the lenses
  it names and say in your report what each said (skill `review`); a lens marked independent needs a
  reviewer you can't spawn, so report those files and don't push them.
- No subagent tool: for riders or a judge, render prompt files and report paths.
- Tag commits `Phase: explore|exploit`, `Refs #<issue>`. After the push,
  `node tools/kit/close.mjs --sha <sha>`. Something real left over: a draft that fixes it or a GitHub issue, never a list.
- Report in under 200 words: commits, scores before/after, prompt file paths
  for riders, what's blocked, LESSONS added (entry id, cited in a Rules line).
