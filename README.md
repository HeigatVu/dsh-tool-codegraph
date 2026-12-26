# @ducvu/dsh-tool-codegraph

Local, editable fork of [`@m1khal3v/dsh-tool-codegraph`](https://github.com/m1khal3v/dsh-tool-codegraph)
v1.0.4 (MIT, © Anton Mikhalev — see [LICENSE](LICENSE)) owned by this repo.

It mounts the ten `codegraph_*` agent tools into DSH. Every tool shells out to
the local `codegraph` CLI (https://github.com/colbymchenry/codegraph) through
`ctx.shell`; the plugin itself contains no codegraph logic.

## Why this fork exists

- The npm plugin pins `peerDependencies` to `@deepseek-ai/* ^0.1.1-rc.1`, which
  dsh skips at boot unless an exact-version exemption is granted. This fork
  declares `engines.dsh` instead, open across the 0.2.x, 0.3.x and 0.4.x releases and
  prereleases, so a harness patch update needs no change here and no exemption.
- Since dsh 0.2.1 the shell service exposes `resolve()` and `execute()` and no
  longer `run()`; this fork calls the current API, so a boot on a 0.2.0
  harness is not supported.
- Owning the source here means tool behavior (names, descriptions, argv
  building, timeouts, rendering) can be modified freely to match changes in the
  upstream codegraph CLI.

## Layout

- `lib/index.js` — compiled plugin entry (tools registration + system-prompt
  section). Plain ESM; edit directly, no build step.
- `lib/invariant.js` — package-ownership invariant companion.
- `lib/*.d.ts` — type declarations kept from upstream.
- `cordis.patch.yml` — bundle patch inserting the `tool-codegraph` entry.

## Wiring

`profiles/web/package.json` lists this directory as a `link:` dependency and
`@ducvu/dsh-tool-codegraph` in `dsh.profile.bundles`. Edits to `lib/*.js` take
effect after `systemctl --user restart deepseek-harness` — no `pnpm install`
needed (the link is a live symlink).

## Compatibility

`engines.dsh` is the whole contract: when a plugin declares `engines.dsh`, dsh
checks that range and ignores the plugin's `peerDependencies`
(`evaluatePluginCompatibility` in `@deepseek-ai/dsh-app-boot`). Ranges are
matched with `includePrerelease: true`, so `>=0.2.1-rc.1 <0.5.0-0` already
covers every later 0.2.x, 0.3.x and 0.4.x rc and patch — installing a new harness patch
needs no edit here, which is why other plugins never carry per-release peer
edits.

Two things still need a reviewed change:

- A new harness **minor** (`0.5.0`) may be semver-breaking: bump the range and
  re-check `ctx.shell` plus the `codegraph_*` tool schema.
- A shell API change (as `ctx.shell.run` → `execute` was in 0.2.1) breaks the
  code at runtime; `tests/peers.test.mjs` guards that call.

Restart the harness afterwards (`systemctl --user restart deepseek-harness`)
so the bundle is composed again.

## Config (entry `tool-codegraph` in cordis.patch.yml)

- `executable` — codegraph binary name or path (default `codegraph`). Point it
  at a modified build that is not on PATH.
- `queryTimeoutMs` — timeout for light commands (default 10000).
- `initTimeoutMs` — timeout for index-building commands like `sync`
  (default 60000).
