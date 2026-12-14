[简体中文](PULL_REQUEST_TEMPLATE.md) | English

## What this changes

<!-- One or two sentences. If it fixes an issue, "Fixes #123". -->

## Checks

<!-- CI runs this again, plus a generated-file check and a Node load check. -->

- [ ] `bun test` passes

## The rules

<!-- Delete any line that does not apply, but read them first: -->
<!-- docs/CONTRIBUTING.en.md#the-rules-that-will-get-a-pr-sent-back -->

- [ ] Numbers come from `data/corpus`, not from memory. Value changes cite a source.
- [ ] Deliberate deviations from the original carry a flagging comment.
- [ ] No snapshot in `tests/cli/fixtures/` was hand-edited. Frames changed only by
      changing the renderer and running `bun run fixtures`.
- [ ] Frames contain only printable text (ASCII and Chinese) and ANSI color
      codes; wide characters take two columns, and every size is exactly rows x cols.
- [ ] Layer boundaries hold: `src/engine` stays pure; in `src/cli`,
      `render/ input/ state/ text/` stay pure, terminal I/O lives in
      `term/ io/ app.ts main.ts`, and browser I/O lives in `src/cli/web/`.
- [ ] `dependencies` is still empty.
- [ ] No em dashes or other typographic punctuation, in copy or comments.
- [ ] No generated file edited by hand (portraits, `docs/shots/*.svg`).

## AI assistance

<!-- Most of this codebase was written by an LLM, so this is a disclosure, not
     a confession. Say what helped and how much you checked it. -->
