// Bundle the browser build into dist-web/. Run with bun:
//   bun tools/build-web.ts
// The HTML entry pulls in main.ts, page.css and xterm.css; Bun writes the
// hashed assets next to a ready index.html.

import { copyFileSync, rmSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dir, "..");
const outdir = join(root, "dist-web");

rmSync(outdir, { recursive: true, force: true });

const result = await Bun.build({
  entrypoints: [join(root, "src", "cli", "web", "index.html")],
  outdir,
  target: "browser",
  sourcemap: "linked",
  minify: false,
});

if (!result.success) {
  for (const log of result.logs) console.error(log);
  process.exit(1);
}

// The same official icon the Windows build wears as its executable icon.
copyFileSync(join(root, "assets", "icon.ico"), join(outdir, "favicon.ico"));

const files = result.outputs.map((o) => o.path.replace(root, "").replace(/^[/\\]/, ""));
console.log(`built ${files.length} files into dist-web/`);
for (const f of files) console.log(`  ${f}`);
