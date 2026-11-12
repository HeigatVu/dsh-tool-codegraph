# @ducvu/dsh-tool-codegraph

Local, editable fork of [`@m1khal3v/dsh-tool-codegraph`](https://github.com/m1khal3v/dsh-tool-codegraph)
v1.0.4 (MIT, © Anton Mikhalev — see [LICENSE](LICENSE)) owned by this repo.

It mounts the ten `codegraph_*` agent tools into DSH. Every tool shells out to
the local `codegraph` CLI (https://github.com/colbymchenry/codegraph) through
`ctx.shell`; the plugin itself contains no codegraph logic.

## Why this fork exists

- The npm plugin pins `peerDependencies` to `@deepseek-ai/* ^0.1.1-rc.1`, which
  dsh skips at boot unless an exact-version exemption is granted. This fork
  declares the dsh-automation-style peer lists by exact prerelease, through
  `0.2.2-rc.2`, so no exemption is needed.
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

## Claiming a new dsh version

A harness version that no peer range names makes dsh skip this bundle at boot.
Claim the running version in one step:

```sh
node scripts/claim-dsh.mjs              # reads `dsh --version`
node scripts/claim-dsh.mjs 0.2.3-rc.1   # or name it explicitly
```

The script appends the version to every dsh peer range, to the `CLAIMED` list
in `tests/peers.test.mjs`, and to this README, bumps the patch version, and
runs the peers test. It is idempotent. Restart the harness afterwards so the
bundle is composed again.

## Config (entry `tool-codegraph` in cordis.patch.yml)

- `executable` — codegraph binary name or path (default `codegraph`). Point it
  at a modified build that is not on PATH.
- `queryTimeoutMs` — timeout for light commands (default 10000).
- `initTimeoutMs` — timeout for index-building commands like `sync`
  (default 60000).
