[简体中文](CONTRIBUTING.md) | English

# Contributing

Bug reports and fixes are welcome. The bar is high in one specific direction:
this is a clone, so "matches the original" beats "reads nicer" every time.

Working through a coding agent? [`AGENTS.md`](../AGENTS.en.md) at the repo root is
written for one, and it carries the standing decisions this file does not repeat.

## Setup

```sh
git clone https://github.com/DarkCrown0131/Slay-the-CLI-zh.git
cd Slay-the-CLI-zh
bun install
```

Contributing needs [Bun](https://bun.sh), even though playing does not: every
test file imports `bun:test`, and the binary is compiled by `bun build`.

Before you open a pull request:

```sh
bun test        # the whole suite, all of it must pass
```

That is the gate, and CI runs it again on every PR along with two more checks:
that the fixtures and screenshots still regenerate byte-identically, and that
the game still loads under Node through tsx.

`bun run audit` is a maintainer tool, not a contributor step. It cross-checks
`data/corpus` against reference clones under `references/` which are gitignored
on purpose, so it exits with an explanation from a normal checkout. Content
parity is covered without it: `tests/audit/contentAudit.test.ts` verifies all
370 cards, 181 relics, 42 potions, 65 monsters and 51 events from `data/corpus`
alone, and it runs as part of the suite.

## How a change lands

`main` currently has no branch protection, and maintainers push to it directly.
Outside contributors can create a branch or fork and open a pull request against
`main`. CI runs three checks on pull requests and on pushes to `main`:

1. **`test`**: runs the full `bun test` suite.
2. **`generated files`**: regenerates fixtures and shots, then checks that
   `tests/cli/fixtures` and `docs/shots` have no uncommitted diff.
3. **`node`**: runs `npm install` and `npm start --silent -- --help` on Node 20,
   grepping the output to confirm that the whole module graph loads.

These checks are the standard for contributor self-review, but the current
repository settings do not enforce pull requests, approving reviews, branch
synchronization, squash-only merges, or automatic branch deletion.

Write commits and PR titles as short imperative sentences, with no prefix tags.
`git log` on `main` shows the house style.

## Scripts

Every task has a package script, so `npm run <name>`, `pnpm <name>`,
`yarn <name>` and `bun run <name>` all reach it. The scripts shell out to Bun,
because the test runner and the compiler are Bun's.

```sh
bun test           # npm test       full suite
bun run audit      # npm run audit  corpus audit (needs references/, see above)
bun run fuzz       # npm run fuzz   long-run combat fuzzing
bun run build      # npm run build  compile a single binary to dist/slay
bun run fixtures   #                regenerate the UI snapshots
bun run shots      #                regenerate the README screenshots
bun run dev:bun    # npm run dev    watch mode
```

## Releases

`package.json`'s `version` is the only version in the repo. The title screen
prints it and the README banner says the same, so **bump it in the same change
that earned the bump**, then run `bun run fixtures && bun run shots` and commit
the result. Patch for a fix, minor for new player-visible behavior, major for
anything that breaks existing saves or flags, nothing for a docs-only change.
The full table is in [`AGENTS.md`](../AGENTS.en.md#9-when-to-bump-the-version).

After a push to `main`, `.github/workflows/release.yml` reads the version. If
tag `v<version>` does not exist yet, it tags the commit and cuts a GitHub release
with notes generated from the commits on `main`, then attaches the single-file
binaries for each platform. If the tag already exists, it does nothing, which is
the normal case.

## Layout

| path | what it is |
| --- | --- |
| `src/engine` | the pure deterministic core: a bit-exact RNG, the action queue, the damage pipeline |
| `src/content` | the forkable game-content bundle |
| `src/cli` | the TUI: a pure snapshot-tested renderer plus a thin terminal driver |
| `data/corpus` | audited ground-truth data, read by `tests/`, `tools/`, and the copy tables in `src/cli/text/`, never by the engine |
| `tools` | generators and audits, including the portrait and screenshot generators |

Inside `src/cli`, `render/ input/ state/ text/` are pure. On the terminal side
only `term/ io/ app.ts main.ts` may touch the OS; browser-side DOM, localStorage
and xterm.js access lives in `src/cli/web/`. That split is what makes
`renderFrame` and `buildView` snapshot-testable, and it is enforced by
`tests/cli/boundaries.test.ts` rather than by convention.

## The rules that will get a PR sent back

1. **Numbers come from the corpus, never from memory.** `data/corpus/*.json` is
   ground truth. If you believe a value is wrong, fix the corpus with a source
   and let the audit prove it. Never tune a number to make a test pass.
2. **Deliberate deviations get a flagging comment.** If the engine cannot yet do
   what the game does, mark it (`ENGINE-GAP`, `VERIFY-JAR`, and so on) rather
   than quietly approximating.
3. **Never hand-edit a snapshot.** The files in `tests/cli/fixtures/` ARE the
   expected UI. Change the renderer, run `bun run fixtures`, and read the diff
   like a screenshot. A PR that edits a fixture directly to make a test pass is
   the one change guaranteed to be rejected.
4. **Frames contain only printable text and ANSI color codes**, with ASCII and
   Chinese allowed; wide characters take two columns, and tabs or replacement
   characters are forbidden. Every size is exactly rows lines of cols display
   columns. Layout math lives in `src/cli/render/layout.ts` and must stay total
   (clamped) at all sizes, including 80x24.
5. **Respect the layer boundaries**, which are enforced by tests, not honor
   system. `src/engine` is pure and deterministic: no clock, no I/O, no
   randomness outside the seeded RNG. In `src/cli`, only `term/ io/ app.ts
   main.ts` may touch the OS on the terminal side; browser-side DOM, localStorage
   and xterm.js access lives in `src/cli/web/`.
6. **Never make startup wait on the network**, and never print while the TUI
   owns the screen. The update check in `src/cli/io/update.ts` is built around
   this; see how it splits local reads from a detached fetch.
7. **No runtime dependencies.** `dependencies` stays empty. A devDependency
   needs a reason.
8. **Copy rules:** no em dashes or other typographic punctuation, in copy or in
   comments. UI text stays in the game's own terse voice.
9. **Do not edit generated files.** The portraits
   (`src/cli/render/heroPortraits.ts`, `monsterPortraits.ts`) and the
   screenshots (`docs/shots/*.svg`) come from generators in `tools/`. Edit the
   generator and rerun it.

## Things that are genuinely useful

- A mechanic that diverges from the original, with a corpus citation showing it.
- A crash, with the seed and floor that produced it.
- A layout that breaks at some terminal size.
- A monster whose intent telegraph is wrong.

## AI-assisted contributions

Most of this codebase was written by a large language model, so there is no
double standard to worry about: **disclose AI assistance in the PR description**
and it will be reviewed like anything else, against the rules above.

If you object to AI-generated code on principle, do not contribute. That is a
coherent position and nobody here will try to talk you out of it. See
[the note in the README](../README.en.md#about-the-ai-in-this-repository) for the
full picture.
