// Local single-file build: `bun run build`.
//
// Windows embeds assets/icon.ico as the executable icon. A single-file Bun
// build on the other platforms has no icon slot, so the flag is omitted there.

import { spawnSync } from "node:child_process";

const args = ["build", "--compile", "src/cli/main.ts", "--outfile", "dist/slay"];
if (process.platform === "win32") args.push("--windows-icon=assets/icon.ico");
args.push(...process.argv.slice(2));

const result = spawnSync(process.execPath, args, { stdio: "inherit" });
process.exit(result.status ?? 1);
