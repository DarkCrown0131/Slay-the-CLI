---
description: 默认使用 Bun，而不是 Node.js、npm、pnpm 或 vite。
globs: "*.ts, *.tsx, *.html, *.css, *.js, *.jsx, package.json"
alwaysApply: false
---
简体中文 | [English](CLAUDE.en.md)

默认使用 Bun，而不是 Node.js。

- 使用 `bun <file>`，而不是 `node <file>` 或 `ts-node <file>`
- 使用 `bun test`，而不是 `jest` 或 `vitest`
- 使用 `bun build <file.html|file.ts|file.css>`，而不是 `webpack` 或 `esbuild`
- 使用 `bun install`，而不是 `npm install`、`yarn install` 或 `pnpm install`
- 使用 `bun run <script>`，而不是 `npm run <script>`、`yarn run <script>` 或 `pnpm run <script>`
- 使用 `bunx <package> <command>`，而不是 `npx <package> <command>`
- Bun 会自动加载 .env，因此不要使用 dotenv。

## API

- `Bun.serve()` 支持 WebSockets、HTTPS 和路由。不要使用 `express`。
- 使用 `bun:sqlite` 操作 SQLite。不要使用 `better-sqlite3`。
- 使用 `Bun.redis` 操作 Redis。不要使用 `ioredis`。
- 使用 `Bun.sql` 操作 Postgres。不要使用 `pg` 或 `postgres.js`。
- `WebSocket` 是内置的。不要使用 `ws`。
- 优先使用 `Bun.file`，而不是 `node:fs` 的 readFile/writeFile
- 使用 Bun.$`ls` 代替 execa。

## 测试

使用 `bun test` 运行测试。

```ts#index.test.ts
import { test, expect } from "bun:test";

test("hello world", () => {
  expect(1).toBe(1);
});
```

## 前端

配合 `Bun.serve()` 使用 HTML 导入。不要使用 `vite`。HTML 导入完全支持 React、CSS、Tailwind。

服务器：

```ts#index.ts
import index from "./index.html"

Bun.serve({
  routes: {
    "/": index,
    "/api/users/:id": {
      GET: (req) => {
        return new Response(JSON.stringify({ id: req.params.id }));
      },
    },
  },
  // optional websocket support
  websocket: {
    open: (ws) => {
      ws.send("Hello, world!");
    },
    message: (ws, message) => {
      ws.send(message);
    },
    close: (ws) => {
      // handle close
    }
  },
  development: {
    hmr: true,
    console: true,
  }
})
```

HTML 文件可以直接导入 .tsx、.jsx 或 .js 文件，Bun 的打包器会自动转译并打包。`<link>` 标签可以指向样式表，Bun 的 CSS 打包器会进行打包。

```html#index.html
<html>
  <body>
    <h1>Hello, world!</h1>
    <script type="module" src="./frontend.tsx"></script>
  </body>
</html>
```

`frontend.tsx` 的内容如下：

```tsx#frontend.tsx
import React from "react";
import { createRoot } from "react-dom/client";

// import .css files directly and it works
import './index.css';

const root = createRoot(document.body);

export default function Frontend() {
  return <h1>Hello, world!</h1>;
}

root.render(<Frontend />);
```

然后运行 index.ts

```sh
bun --hot ./index.ts
```

更多信息请阅读 `node_modules/bun-types/docs/**.mdx` 中的 Bun API 文档。

## 本项目（Slay the CLI）

在机制上精确还原《Slay the Spire》的克隆版，适配终端：`bun src/cli/main.ts`。
- 仓库根目录下的 AGENTS.md 是面向智能体的完整规则手册：事实基准、既定决策，以及何时提升版本号。修改任何内容之前请先阅读它。
- `package.json` 的 `version` 是唯一的版本号。`src/cli/version.ts` 是它唯一的读取方；标题界面和 README 横幅会打印它，因此每次提升版本号都要重新生成快照夹具和截图。提升规则见 AGENTS.md。
- `src/engine`：纯确定性核心。不使用 DOM、Bun API，且除带种子的 RNG 外不使用随机性（由 tests/architecture 强制执行）。
- `src/content`：可分叉的内容包；对照 `data/corpus/*.json` 进行语料审计（事实基准；由 `tests/`、`tools/` 和 `src/cli/text/` 的文案表导入，引擎不导入）。
- `src/cli`：TUI。`render/ input/ state/ text/` 都是纯模块（不使用 process、Bun.、node:，由检查强制执行）；终端侧由 `term/ io/ app.ts main.ts` 接触操作系统，浏览器侧的 DOM、localStorage 与 xterm.js 集中在 `src/cli/web/`。帧采用快照测试；每帧只允许可显示文本（ASCII 与中文）和 ANSI 颜色码。
- 精确性规则：游戏数值与行为来自语料，绝不凭记忆。偏差处要用标记注释标出（`ENGINE-GAP`、`VERIFY-JAR` 等）。
- 文案规则：文案或注释中不得使用长破折号或其他排版标点；UI 文案保持游戏自身简洁凝练的语气。
- 字符肖像（`src/cli/render/{heroPortraits,monsterPortraits}.ts`）属于生成物：请编辑 `tools/gen-hero-portraits.ts` / `tools/gen-monster-portraits.ts`，并针对本地图片目录重新运行它们，绝不要直接编辑生成文件。源图片有意不提交。
- 截图（`docs/shots/*.svg`）由真实的快照夹具生成，属于生成物：请编辑 `tools/gen-readme-shots.ts` 并重新运行它（`bun run shots`），绝不要直接编辑这些 SVG 文件。它们是 `renderFrame` 在真彩色下的真实输出，因此不会与 UI 产生偏差。
- 文档：README 保持简短，并通过链接指向其他文档。详细内容位于 `docs/INSTALL.md`（安装、包管理器、更新、命令行开关、故障排查）、`docs/CONTROLS.md`（按键、布局、存档）、`docs/CONTRIBUTING.md`（环境配置、脚本、PR 规则）、`docs/LEGAL.md`。请将新增的说明文字放入对应的文档，而不是不断扩充 README。
- 更新检查（`src/cli/io/update.ts`）：启动时仅读取本地 git 引用（不访问网络，约 15ms）；用于刷新这些引用的 `git fetch` 以分离、未引用（detached/unref'd）的方式运行，因此按设计，提示信息会滞后一次启动。绝不要让启动路径等待网络，也不要在 TUI 占用屏幕时打印任何内容。可通过 `--no-update-check` / `SLAY_NO_UPDATE_CHECK=1` 关闭；不在仓库中时保持静默。
- 完整测试套件：`bun test`。语料审计：`bun tools/corpus/check-all.ts`。

## TUI 快照

`tests/cli/fixtures/*.txt` 下的文件就是预期的 UI。绝不要手动编辑
它们：应修改渲染器，运行 `bun tests/cli/gen-fixtures.ts`，并在提交前
像审阅截图一样审阅差异。帧允许 ASCII 与中文，中文按双列宽计算，不得含
tab 或替换字符；在每种尺寸下行数都恰好为 rows，每行显示宽度都恰好为
cols；布局计算位于 `src/cli/render/layout.ts`，并且必须在所有
尺寸下保持全定义（经钳制）。
