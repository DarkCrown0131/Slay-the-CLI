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

// The tab icon is the same mark the Windows build wears as its executable icon.
// It is linked from script because Bun's HTML loader would try to resolve a
// <link rel="icon"> href as a module and fail on the static file.
const icon = document.createElement("link");
icon.rel = "icon";
icon.href = "./favicon.ico";
document.head.append(icon);

// Label the buttons from script: Bun's HTML loader re-encodes text nodes as
// latin1, so non-ASCII copy written straight into index.html comes out as
// mojibake in the built file.
const label = (id: string, text: string): void => {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
};
label("export", "导出存档");
label("import", "导入存档");
label("download", "下载终端版");
label("feedback", "反馈问题");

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

// The default seed (a content word plus today's month-day) comes from the app;
// ?seed=WORD pins one for sharing or reproducing a run.
const urlSeed = new URLSearchParams(location.search).get("seed");

const app = runApp({
  term,
  saves: makeWebSaveIo(),
  options: urlSeed && urlSeed.trim() !== "" ? { seed: urlSeed } : {},
});
void app.then(() => {
  // Quitting means the page is done. A tab the browser lets us close goes away;
  // one the user opened cannot be closed by script, so blank it instead.
  window.close();
  setTimeout(() => {
    window.location.replace("about:blank");
  }, 120);
});
