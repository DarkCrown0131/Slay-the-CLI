简体中文 | [English](CONTRIBUTING.en.md)

# 参与贡献

欢迎提交缺陷报告和修复。有一个特定方向的标准很高：
这是一个复刻项目，所以“与原版一致”每次都胜过“读起来更舒服”。

正在借助编程智能体工作？仓库根目录的 [`AGENTS.md`](../AGENTS.md) 就是为它编写的，
其中载有本文不再重复的既定决策。

## 环境准备

```sh
git clone https://github.com/DarkCrown0131/Slay-the-CLI-zh.git
cd Slay-the-CLI-zh
bun install
```

参与贡献需要 [Bun](https://bun.sh)，尽管游玩并不需要：每个测试文件都会
导入 `bun:test`，而二进制文件由 `bun build` 编译。

在你发起 pull request 之前：

```sh
bun test        # the whole suite, all of it must pass
```

这就是必须通过的关卡，CI 会在每个 PR 上再次运行它，同时还有另外两项
检查项：快照夹具和截图重新生成后仍逐字节一致，以及游戏仍能通过 tsx
在 Node 下加载。

`bun run audit` 是维护者工具，不是贡献者要执行的步骤。它会把
`data/corpus` 与 `references/` 下的参考克隆进行交叉核对，而这些克隆
被刻意排除在 Git 之外，因此在普通检出中运行它时，它会退出并给出说明。
不靠它也能覆盖内容一致性：`tests/audit/contentAudit.test.ts` 仅凭 `data/corpus`
就验证全部 370 张卡牌、181 件遗物、42 瓶药水、65 个怪物和 51 个事件，
而且它作为测试套件的一部分运行。

## 变更如何合入

`main` 当前没有分支保护，维护者可以直接向 `main` 推送提交。外部贡献可以
创建分支或 fork，然后向 `main` 发起 pull request。CI 会在 pull request 和
推送到 `main` 时运行三项检查：

1. **`test`**：运行全量 `bun test`。
2. **`generated files`**：重新生成快照夹具与截图，确认 `tests/cli/fixtures`
   与 `docs/shots` 没有未提交的差异。
3. **`node`**：在 Node 20 下执行 `npm install`，再用
   `npm start --silent -- --help` 确认整个模块图能够加载并输出帮助文本。

这些检查是贡献者自查的标准，但当前仓库设置并没有强制要求 pull request、
审批审查、分支与 `main` 同步，也没有强制仅允许 squash 合并或自动删除分支。

提交信息和 PR 标题写成一句简短的祈使句，不带前缀标签。`main` 上的
`git log` 展示了本仓库的行文风格。

## 脚本

每个任务都有对应的包脚本，因此 `npm run <name>`、`pnpm <name>`、
`yarn <name>` 和 `bun run <name>` 都能调用到它。这些脚本通过 shell
调用 Bun，因为测试运行器和编译器都是 Bun 的。

```sh
bun test           # npm test       full suite
bun run audit      # npm run audit  corpus audit (needs references/, see above)
bun run fuzz       # npm run fuzz   long-run combat fuzzing
bun run build      # npm run build  compile a single binary to dist/slay
bun run fixtures   #                regenerate the UI snapshots
bun run shots      #                regenerate the README screenshots
bun run dev:bun    # npm run dev    watch mode
```

## 发布

`package.json` 的 `version` 是仓库中唯一的版本号。标题界面会打印它，
README 横幅也写着相同的版本号，所以**请在引入这次改动的同一次提交中提升它**，
然后运行 `bun run fixtures && bun run shots` 并提交结果。
修复用补丁版本，新的玩家可见行为用次版本，任何破坏现有存档或标志的
变更用主版本，仅文档变更则不用提升。
完整表格见 [`AGENTS.md`](../AGENTS.md#9-何时升级版本号)。

推送到 `main` 后，`.github/workflows/release.yml` 会读取新的版本号。
如果 `v<version>` 标签尚不存在，它会打上该标签，并创建一个 GitHub 发布版本，
其说明由 `main` 上的提交生成，随后附加各平台的单文件二进制。
如果标签已经存在，它什么也不做，这是正常情况。

## 目录结构

| 路径 | 说明 |
| --- | --- |
| `src/engine` | 纯确定性核心：逐位精确的 RNG、动作队列、伤害管线 |
| `src/content` | 可供 fork 的游戏内容包 |
| `src/cli` | TUI：一个经过快照测试的纯渲染器，加上一层轻薄的终端驱动 |
| `data/corpus` | 经审计的事实基准数据，由 `tests/`、`tools/` 与 `src/cli/text/` 的文案表读取，不被引擎导入 |
| `tools` | 生成器和审计工具，包括字符肖像生成器和截图生成器 |

在 `src/cli` 内部，`render/ input/ state/ text/` 是纯的；终端侧只有
`term/ io/ app.ts main.ts` 可以接触操作系统，浏览器侧的 DOM、localStorage
与 xterm.js 访问集中在 `src/cli/web/`。正是这种划分使 `renderFrame` 和
`buildView` 可以进行快照测试，而且这一点由 `tests/cli/boundaries.test.ts`
强制执行，而不是靠约定。

## 会让 PR 被退回的规则

1. **数字来自语料，绝不凭记忆。** `data/corpus/*.json` 是
   事实基准。如果你认为某个值有误，请附上来源修正语料，并让审计来证明。
   绝不要为了通过测试而调整数字。
2. **有意的偏差要写标记注释。** 如果引擎尚不能做到游戏所做的事，
   就把它标记出来（`ENGINE-GAP`、`VERIFY-JAR` 等），而不是悄悄地
   进行近似处理。
3. **绝不手动编辑快照。** `tests/cli/fixtures/` 中的文件就是
   预期的 UI。修改渲染器，运行 `bun run fixtures`，然后像看截图一样
   阅读 diff。为了让测试通过而直接编辑快照夹具的 PR，是唯一保证
   会被拒绝的改动。
4. **帧只包含可显示文本与 ANSI 颜色码**，允许 ASCII 与中文；中文按终端
   双列宽计算，不得含 tab 或替换字符。在每个尺寸下行数都恰好为 rows，
   每行显示宽度都恰好为 cols。布局计算位于 `src/cli/render/layout.ts`，
   并且必须在所有尺寸下保持全定义（经钳制），包括 80x24。
5. **遵守分层边界**，这些边界由测试强制执行，而不是靠自觉。
   `src/engine` 是纯净且确定性的：没有时钟、没有 I/O，也没有种子 RNG
   之外的随机性。在 `src/cli` 中，终端侧只有 `term/ io/ app.ts main.ts`
   可以接触操作系统，浏览器侧的 DOM、localStorage 与 xterm.js 访问集中在
   `src/cli/web/`。
6. **绝不让启动过程等待网络**，也绝不在 TUI 占用屏幕时打印任何内容。
   `src/cli/io/update.ts` 中的更新检查就是围绕这一点构建的；
   看看它如何将本地读取与分离式抓取分开。
7. **无运行时依赖。** `dependencies` 保持为空。开发依赖
   需要有理由。
8. **文案规则：** 在文案或注释中，都不使用长破折号或其他排版标点。
   UI 文本保持游戏自身简洁的语气。
9. **不要编辑生成文件。** 字符肖像
   （`src/cli/render/heroPortraits.ts`、`monsterPortraits.ts`）和截图
   （`docs/shots/*.svg`）来自 `tools/` 中的生成器。请修改生成器，
   然后重新运行它。

## 真正有用的内容

- 一种偏离原版的机制，并附上能够证明这一点的语料引用。
- 一次崩溃，并附上触发它的种子和楼层。
- 一种在某个终端尺寸下会出错的布局。
- 一只意图预告有误的怪物。

## AI 辅助贡献

这个代码库的大部分内容是由一个大型语言模型编写的，因此不必担心
存在双重标准：**在 PR 描述中披露 AI 辅助**，它就会像其他任何
贡献一样，按照上述规则接受评审。

如果你原则上反对 AI 生成的代码，请不要参与贡献。这是一种自洽的
立场，这里没有人会试图说服你放弃。
完整情况请参阅
[README 中的说明](../README.md#about-the-ai-in-this-repository)。
