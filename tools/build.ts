// Local single-file build: `bun run build` (extra flags pass through, e.g.
// `bun run build --outfile dist/slay.exe`).
//
// Windows embeds assets/icon.ico as the executable icon and then repairs the
// icon resource tables Bun writes wrong (see tools/fix-windows-icon.ts). A
// single-file Bun build on the other platforms has no icon slot, so the flag
// is omitted there.

import { spawnSync } from "node:child_process";
import { patchWindowsIcon } from "./fix-windows-icon.ts";

const passthrough = [...process.argv.slice(2)];
const win32 = process.platform === "win32";
let outfile = win32 ? "dist/slay.exe" : "dist/slay";
const outIndex = passthrough.indexOf("--outfile");
if (outIndex >= 0) {
  outfile = passthrough[outIndex + 1] ?? outfile;
  passthrough.splice(outIndex, 2);
}

const args = ["build", "--compile", "src/cli/main.ts", "--outfile", outfile];
if (win32) args.push("--windows-icon=assets/icon.ico");
args.push(...passthrough);

const result = spawnSync(process.execPath, args, { stdio: "inherit" });
if (result.status !== 0) process.exit(result.status ?? 1);

if (win32) {
  const icon = patchWindowsIcon(outfile);
  console.log(
    `windows icon: ${icon.groups} group(s), ${icon.groupEntries} entries checked, ` +
      `${icon.groupsRedirected} group(s) redirected, ${icon.changed ? "patched" : "already valid"}`,
  );
}
