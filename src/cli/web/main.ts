// Browser entry: the same app loop as src/cli/main.ts, with the two OS-facing
// ports swapped for xterm.js and localStorage. Everything the loop renders
// comes from renderFrame, so this file stays a thin shell.

import "@xterm/xterm/css/xterm.css";
import "./page.css";
import { runApp } from "../app";
import { webTerminal } from "./term";
import { exportSaveText, importSaveText, makeWebSaveIo } from "./saves";

const screen = document.getElementById("screen") as HTMLElement;
const status = document.getElementById("status") as HTMLElement;
const fileInput = document.getElementById("file") as HTMLInputElement;
const term = webTerminal(screen);

// Label the buttons from script: Bun's HTML loader re-encodes text nodes as
// latin1, so non-ASCII copy written straight into index.html comes out as
// mojibake in the built file.
const label = (id: string, text: string): void => {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
};
label("export", "导出存档");
label("import", "导入存档");

const say = (message: string): void => {
  status.textContent = message;
};

new ResizeObserver(() => {
  term.fit();
}).observe(screen);

// The first fit runs before the webfont has loaded, so it measures a fallback
// face and fits one row too many; measure again once the real font is ready.
if (document.fonts) void document.fonts.ready.then(() => term.fit());
window.addEventListener("resize", () => term.fit());

document.getElementById("export")?.addEventListener("click", () => {
  const text = exportSaveText();
  if (text === null) {
    say("当前没有存档");
    return;
  }
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `slay-the-cli-save-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
  say("存档已导出");
  term.raw.focus();
});

document.getElementById("import")?.addEventListener("click", () => {
  fileInput.click();
});

fileInput.addEventListener("change", async () => {
  const file = fileInput.files?.[0];
  fileInput.value = "";
  if (!file) {
    term.raw.focus();
    return;
  }
  const accepted = importSaveText(await file.text());
  if (!accepted) {
    say("导入失败：这不是一份有效的存档");
    term.raw.focus();
    return;
  }
  say("已导入，正在重新载入...");
  setTimeout(() => {
    location.reload();
  }, 500);
});

// A fresh seed per page load, so "new game" is not the same climb every time;
// ?seed=WORD pins one for sharing or reproducing a run.
const randomSeed = (): string => {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let out = "";
  for (let i = 0; i < 10; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return out;
};
const urlSeed = new URLSearchParams(location.search).get("seed");

const app = runApp({
  term,
  saves: makeWebSaveIo(),
  options: { seed: urlSeed && urlSeed.trim() !== "" ? urlSeed : randomSeed() },
});
void app.then(() => {
  // Quitting means the page is done. A tab the browser lets us close goes away;
  // one the user opened cannot be closed by script, so blank it instead.
  window.close();
  setTimeout(() => {
    window.location.replace("about:blank");
  }, 120);
});
