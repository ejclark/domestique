# 0008 Static site, no build step, no dependencies

- Status: accepted; what goes live is bundled since [0131](0131-a-release-is-bundled.md)
- Date: 2026-12-19

## Context
A phone web app hosted on GitHub Pages, built by many agents in parallel,
where push-to-live time is a tracked measure and package installs are off
the table for agents.

## Decision
Plain HTML, CSS and ES modules served as written. Tools and tests use Node
built-ins only (`node:test`, Chrome over the DevTools protocol with Node's
own WebSocket). `.github/workflows/build-site.sh` only copies files and
stamps each asset with the commit (`?v=<sha>`) so a browser never mixes
two builds.

## Options weighed
- Bundler or framework: build minutes, dependency churn, slower ships.
- Native app: store review and no instant deploy or rollback.

## Consequences
Push-to-live in seconds, nothing to install in CI, any old commit rebuilds.
Costs: no type checker or tree-shaking; the asset stamp must cover every new
file pattern; DOM code is tested through a fake DOM and headless Chrome.
