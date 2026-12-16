简体中文 | [English](WEB.en.md)

# 浏览器版

在浏览器中游玩同一款游戏。浏览器版原样复用整个 CLI，不做任何改动：`runApp` 被注入一个 xterm.js 终端和一个 localStorage 存档后端，因此 `engine/`、`content/`、`render/`、`state/`、`text/` 和 `input/` 与终端版所运行的逐字节完全相同。

## 构建与提供服务

```sh
bun run web          # 将 src/cli/web/index.html 打包到 dist-web/
bun run web:serve    # 在 http://127.0.0.1:3030 上提供 dist-web/ 服务
PORT=3040 bun run web:serve
```

`bun run web` 需要 Bun（HTML 入口打包）；终端版不需要。

## 各部分的位置

| 文件 | 作用 |
| --- | --- |
| `src/cli/web/term.ts` | 基于 xterm.js 的 `TerminalPort`。按键以终端所发送的相同原始字节序列到达，因此 `parseKeys` 原样复用 |
| `src/cli/web/saves.ts` | 基于 localStorage 的 `SaveIo`，外加 `exportSaveText` / `importSaveText` |
| `src/cli/web/main.ts` | 页面入口：将工具栏接入存档辅助函数，并调用 `runApp` |
| `src/cli/web/index.html` | 带有导出/导入工具栏的页面外壳 |
| `src/cli/web/page.css` | 页面布局；游戏画面本身由 xterm 设置样式 |
| `tools/build-web.ts` | 用 `Bun.build` 将 HTML 入口构建到 `dist-web/` |
| `tools/serve-web.ts` | 为 `dist-web/` 提供服务的静态文件服务器 |

`src/cli/render`、`input`、`state`、`text` 或 `src/engine` 下的任何内容都不知道它的存在。

## 存档

存储键与 CLI 的文件一一对应：

```text
slay-the-cli:save       当前对局（与 save.json 相同的 JSON）
slay-the-cli:save.bak   上一次对局
slay-the-cli:prefs      seed / character / ascension / color / theme / vimKeys
```

localStorage 按浏览器和来源（origin）隔离，因此每位玩家都在自己的机器上保有自己的对局，并且 `http://127.0.0.1:3030` 与 `http://127.0.0.1:3040` 不共享存档。

工具栏导出 `slay-the-cli-save-<date>.json`，其内容与 CLI 写入 `~/.slay-the-cli/save.json` 的完全一致。导入时用文件后端所用的同一个 `validateSavedRun` 校验该文件，并重新加载页面。

## 端口

在 Windows 上，Hyper-V / WinNAT 会预留端口块（例如 `3011-3110`），非提权进程无法在这些端口块内绑定端口。如果服务器在没有任何进程监听的情况下以 `EADDRINUSE` 退出，请检查：

```powershell
netsh interface ipv4 show excludedportrange protocol=tcp
```

然后选择一个在排除范围之外的端口，或者在提权 shell 中用 `net stop winnat` 释放该端口块（之后重新启动它）。

## 终端尺寸

画面仍是 `cols x rows`；页面会让 xterm.js 适配容器。低于 80x24 时，游戏会显示自己的“终端太小”屏幕，第二行提示至少需要 80x24 以及当前尺寸。请使用较宽的窗口；如果浏览器窗口较窄，请使用较小的字号。

浏览器终端不保留回滚历史，鼠标滚轮或触控板也不会滚动画面或移动列表选中项：每帧都会整屏重绘，滚回旧行既没有意义，也会把画面顶起一行并遮住底部提示。
