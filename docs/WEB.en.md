[简体中文](WEB.md) | English

# Web build

Play the same game in a browser. The browser build reuses the whole CLI
unchanged: `runApp` is injected with an xterm.js terminal and a localStorage
save backend, so `engine/`, `content/`, `render/`, `state/`, `text/` and
`input/` are byte-for-byte the ones the terminal build runs.

## Build and serve

```sh
bun run web          # bundle src/cli/web/index.html into dist-web/
bun run web:serve    # serve dist-web/ on http://127.0.0.1:3030
PORT=3040 bun run web:serve
```

`bun run web` needs Bun (HTML entry bundling); the terminal build does not.

## What lives where

| file | role |
| --- | --- |
| `src/cli/web/term.ts` | `TerminalPort` on xterm.js. Key presses arrive as the same raw byte sequences a terminal sends, so `parseKeys` is reused as-is |
| `src/cli/web/saves.ts` | `SaveIo` on localStorage, plus `exportSaveText` / `importSaveText` |
| `src/cli/web/main.ts` | page entry: wires the toolbar to the save helpers and calls `runApp` |
| `src/cli/web/index.html` | page shell with the export/import toolbar |
| `src/cli/web/page.css` | page layout; the game frame itself is styled by xterm |
| `tools/build-web.ts` | `Bun.build` of the HTML entry into `dist-web/` |
| `tools/serve-web.ts` | static file server for `dist-web/` |

Nothing under `src/cli/render`, `input`, `state`, `text` or `src/engine` knows
this exists.

## Saves

Storage keys mirror the CLI's files one for one:

```text
slay-the-cli:save       current run (same JSON as save.json)
slay-the-cli:save.bak   previous run
slay-the-cli:prefs      seed / character / ascension / color / theme / vimKeys
```

localStorage is per browser and per origin, so every player keeps their own
run on their own machine, and `http://127.0.0.1:3030` and
`http://127.0.0.1:3040` do not share saves.

The toolbar exports `slay-the-cli-save-<date>.json`, which is exactly what the
CLI writes to `~/.slay-the-cli/save.json`. Import validates the file with the
same `validateSavedRun` the file backend uses and reloads the page.

## Ports

On Windows, Hyper-V / WinNAT reserves blocks of ports (for example
`3011-3110`), and a non-elevated process cannot bind inside one. If the server
exits with `EADDRINUSE` while nothing is listening, check:

```powershell
netsh interface ipv4 show excludedportrange protocol=tcp
```

Then pick a port outside the excluded ranges, or free the block from an
elevated shell with `net stop winnat` (restart it afterwards).

## Terminal size

The frame is still `cols x rows`; the page asks xterm.js to fit the container.
Below 80x24 the game shows its own `终端太小` screen (terminal too small), with
a second line giving the required 80x24 minimum and the current size. Use a wide
window, and a small font size if the browser window is narrow.

The browser terminal keeps no scrollback, and the mouse wheel or trackpad
neither scrolls the frame nor moves list selections: every frame repaints the
whole screen, so scrolling into old rows is pointless and would push the live
frame up by a line, hiding its bottom hint.
