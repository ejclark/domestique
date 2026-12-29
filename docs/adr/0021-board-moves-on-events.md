# 0021 The project board moves on GitHub events

- Status: superseded by 0117
- Date: 2026-12-19

## Context
The owner keeps a GitHub project board (user project 3) to see flow. Our
sessions reach GitHub by REST only and can't call the GraphQL API that
project boards use, so a board tended by agents falls behind and shows stale
status. The owner asked that cards move on event triggers instead.

## Decision
A small workflow (.github/workflows/board.yml) runs on issue events (opened,
reopened, assigned, closed) and pull request events (opened, reopened,
ready for review, back to draft, closed). It sets the card's Status through
GraphQL with a repo secret PROJECT_TOKEN (classic token, project scope):
issue opened or reopened to Todo, assigned to In progress, closed as done to
Done; a PR and every issue it closes or names (#n) to In progress while a
draft, In review when ready (In progress if there's no review column), Done
when merged. The mapping lives in tools/board/map.mjs with tests. Without the
secret the job logs one line and passes.

Agents open an issue for a work item they pick from the ranked list and name
it (#n) in commits and PRs, so the board is a byproduct. The repo work list
(metrics/findings.jsonl, npm run loop) stays the source of truth; the board
is a view of it.

## Consequences
- Nobody tends the board; it can't drift from issue and PR state.
- Pushes straight to main (our usual path until 0048) don't move cards; closing the
  issue (or "fixes #n" in a merged PR) does.
- One more token to keep; it only needs project scope.
