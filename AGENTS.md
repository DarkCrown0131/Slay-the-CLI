简体中文 | [English](AGENTS.en.md)

# AGENTS.md

本仓库中编码代理的工作规则。这个代码库的大部分内容是由其中一个代理写成的，而这些规则是之前的代理们必须遵守的，其中也包括那些不得不向他们重复两遍的规则。

阅读 [`CLAUDE.md`](CLAUDE.md) 了解目录布局和命令，阅读 [`docs/CONTRIBUTING.md`](docs/CONTRIBUTING.md) 了解拉取请求如何合入。本文件讲的是代码中不那么显而易见的部分。

## 1. 这是什么

Slay the Spire V2.3.4 的机械级精确克隆，经改编以适配终端。exact（精确）这个词就是整个项目的全部：**“与原版一致”永远胜过“读起来更舒服”。** 一个更简洁的公式只要改变了数值，就是 bug。一句听起来更漂亮、但游戏并没有说的文案，同样是 bug。

## 2. 事实基准

`data/corpus/*.json` 是每一个游戏数值与行为的事实基准。

- **绝不凭记忆写任何数值。** 请到语料中查证。
- **绝不为让测试通过而调整数值。** 如果你认为某个值有误，请附上来源修正语料，并让 `bun test` 证明它。
- 语料由 `tests/`、`tools/` 和 `src/cli/text/` 的文案表导入，绝不被引擎导入。
- 如果引擎尚做不到游戏所做的事，**请在注释中标记出来**（`ENGINE-GAP`、`VERIFY-JAR`），而不是悄悄做近似。被标记的差距是诚实的债务；未被标记的差距是代码中的谎言。

## 3. 边界，由测试强制保证，而非依赖自觉

- `src/engine` 是纯粹且确定性的：没有 DOM，没有 Bun 或 node API，没有时钟，在带种子的 RNG 之外没有任何随机性，也不导入具体内容。
- 在 `src/cli` 中，`render/ input/ state/ text/` 是纯粹的。终端侧只有 `term/ io/ app.ts main.ts` 可以接触操作系统；浏览器侧的 DOM、localStorage 与 xterm.js 访问集中在 `src/cli/web/`。正是这种划分，使得 `renderFrame` 和 `buildView` 可以做快照测试。
- `render/` 和 `input/` 只能看到 View，在运行时绝不接触内容包。

`tests/architecture/boundaries.test.ts` 和 `tests/cli/boundaries.test.ts` 用 grep 检查以上所有内容。不要绕过它们；它们就是设计本身。

## 4. 生成文件，绝不手改

有三组文件是输出产物，而非源文件。直接编辑其中任何一个，是最可能被直接拒绝的改动。

| 文件 | 应改为编辑 | 然后运行 |
| --- | --- | --- |
| `tests/cli/fixtures/*.txt` | 渲染器 | `bun run fixtures` |
| `docs/shots/*.svg` | `tools/gen-readme-shots.ts` | `bun run shots` |
| `src/cli/render/{heroPortraits,monsterPortraits}.ts` | `tools/gen-*-portraits.ts` | 该生成器，针对本地图像目录运行 |

快照夹具**就是**预期的 UI。重新生成之后，在提交之前**像看截图一样阅读 diff**：一个你并不打算产生的 diff，就是你刚刚发现的一个 UI bug。字符肖像的源图是刻意不提交的，并且这些肖像衍生自美术作品，因此仅供私人使用。

## 5. 文案规则

这些规则适用于 UI 文案、代码注释、文档、PR 文本以及你的回复。

- **帧允许 ASCII 与中文（CJK）。** 中文等宽字符按终端双列宽度计算，禁止 tab 与替换字符 `U+FFFD`，每行的显示宽度必须恰好等于终端列数。
- **不使用长破折号**，也不使用任何其它排版标点：不使用短破折号，不使用间隔号，不使用省略号字符，不使用乘号。`toAscii()` 会把混入的这类标点折叠成 ASCII 形式；仅有的例外是映射表本身（`src/cli/text/ascii.ts`）和直接测试该映射的测试文件。
- **使用游戏自身简洁的语态和词汇。** 用 Enemy（敌人），不用 monster（怪物）。用 Merchant（商人），不用 shop（商店）。休息操作只用一个词：REST、SMITH、RECALL、LEAVE。“造成双倍伤害。受到双倍伤害。”而不是对此的一番解释。

## 6. 既定决策，已经敲定，不要重新争论

- **`Enter` 在每个界面上始终激活当前高亮的任何内容。** 手牌、药水、敌人、列表行、地图路径、浮层。早先那条战斗中悬停只读的规则已经作废；不要恢复它。
- `hjkl` 仅在设置开启时才移动光标。默认关闭。
- 自有种子。RNG 是对 `RandomXS128` 的逐位精确移植，但与真实 Slay the Spire 的种子之间不存在逐位精确的整局一致性，这没有问题。
- 一切已解锁，没有进度系统。仅限标准攀爬：没有 Daily，没有 Custom，没有 Endless。
- **零运行时依赖。** `dependencies` 保持为空。开发依赖需要有理由。
- **启动时绝不等待网络，并且只要 TUI 占有屏幕，就绝不打印任何内容。** `src/cli/io/update.ts` 只读取本地 git refs（约 15ms），而刷新它们的 fetch 是分离运行的，因此按照设计，通知总是滞后一次启动。
- 存档位于 `~/.slay-the-cli`，可用 `SLAY_DIR` 覆盖。
- 最小终端尺寸为 80x24。`src/cli/render/layout.ts` 中的布局计算保持全域（total）：在任何尺寸下都被钳制，行数与列数精确为 rows x cols。
- 事件与规则说明是转述改写的，绝不照抄原版散文；卡牌、遗物、状态等名称采用官方简体中文译名。机制则精确一致。

## 7. 按此顺序验证

```sh
bun test                  # 整套测试；大约耗时 20s，所以请运行它
bun run fixtures          # 然后像看截图一样阅读 diff
bun run shots             # 只要 UI 有任何改动
bun run fuzz              # 引擎或运行层有改动时
```

然后**在真实终端里实际玩一遍**：`bun src/cli/main.ts`。过去的会话曾交付过这样的交互 bug：所有测试都通过，但实际游玩一分钟就抓到了。pty 不是终端，快照也不是。

`bun run audit` 仅供维护者使用：它会把 `data/corpus` 与被 git 忽略的 `references/` 进行交叉核对，因此无法在裸检出上运行。内容一致性仍由 `tests/audit/contentAudit.test.ts` 仅凭语料来把关。

## 8. 研究规则

- **Slay the Spire 2 会污染每一次网络搜索。** 只使用 StS1 来源，并丢弃任何名为 `StS2_*` 的内容。
- `slaythespire.wiki.gg` 的 Lua 数据模块通过 `?action=raw` 获取，并使用浏览器 user agent。不要用 Fandom。也不要用 Cargo 表：两者都被 StS2 污染。
- `gamerpuppy/sts_lightspeed` 是行为规范（RNG、地图生成、奖励、商店、怪物 AI）。`nkhoit/spire-archive` 的 `data/sts1/` 是内容转储。
- Wiki 文件名遵循游戏的内部名称，这些名称常常与显示名称不同：Sneaky Gremlin 是 `GremlinThief.png`，Shield Gremlin 是 `GremlinTsundere.png`，Mystic 是 `Healer.png`。

## 9. 何时升级版本号

`package.json` 中的 `version` 是仓库中唯一的版本号。`src/cli/version.ts` 是它唯一的读取者，标题界面会打印它，README 的横幅也写着同样的内容，所以**一次版本升级就是玩家可见的改动**，并按这样的改动来对待。

**在描述该改动的同一次提交中升级版本号**，然后运行 `bun run fixtures && bun run shots` 并提交结果。跳过这一步，`generated files` 检查就会失败，因为快照中带有版本号。

| 升级类型 | 适用情形 |
| --- | --- |
| **patch**（补丁升级）`0.2.0 -> 0.2.1` | 修复 bug、文案、文档加代码、测试，或没有新增玩家可见行为的重构 |
| **minor**（次版本升级）`0.2.0 -> 0.3.0` | 新增玩家可见行为：一个新界面、一项设置、一个按键、一个 flag、新内容，或某个原本与游戏不一致的机制现在与游戏一致 |
| **major**（主版本升级）`0.2.0 -> 1.0.0` | 对现有玩家造成破坏的改动：`src/cli/text/runlogic.ts` 中的存档封装版本（它会丢弃旧存档）、移除或重命名的 flag、移动的存档目录。同时保留给 1.0.0 的完全对齐声明 |

仅涉及文档、仅涉及 CI 或仅涉及工具的改动，不要升级版本号。没有任何玩家可见的改动，版本号也就不会改变。

每次版本升级只对应一项改动。如果两个升级几乎同时合入，第二个需要变基并重新升级版本号。**绝不要为了让任何东西通过而编辑版本号。**

版本升级推送到 `main` 后，`.github/workflows/release.yml` 会读取新版本号。如果标签 `v<version>` 尚不存在，它会推送该标签，用生成的发布说明创建一个 GitHub 发布，随后附加五个平台的单文件二进制。它从不写入 `main`。如果标签已经存在，它什么也不做，这是通常的情况。

## 10. 工作如何合入

- 任何涉及多文件或行为变更的工作都要**先制定计划**，并在写代码之前获得批准。交付完整的范围，然后说明你哪些没有做以及原因。
- `main` 当前没有分支保护，维护者可以直接向 `main` 推送。外部贡献仍可创建分支或 fork，然后向 `main` 发起拉取请求；CI 会在拉取请求和推送到 `main` 时运行三项检查（`test`、`generated files`、`node`）。仓库设置没有强制要求审批、分支同步、squash 合并或自动删除分支。
- **提交信息和拉取请求标题写成一句简短的祈使句**，不带前缀标签。`main` 上的 `git log` 就是本仓库的行文风格。
- **在描述中披露 AI 协助。** 这里的每个人都会这么做。
- 关联 issue 有助于追溯，但当前没有强制要求每个拉取请求都对应一个 issue。

## 11. 多智能体卫生

- **在本项目中，绝不恢复一个已经完成任务的旧代理，也不要给它发消息。** 曾有一个代理擅自这么做了，不停做出没人要求的编辑，结果所有改动都必须回滚。请启动一个新的代理。
- 不做未被要求的工作。不要因为你在文件里时觉得某个功能不错，就顺手加上它。
- 如果任务进行中的某个请求与第 6 节的既定决策冲突，**请指出来并询问。** 不要悄悄改变该决策，也不要悄悄拒绝该请求。

## 12. 说明文字放在哪里

README 保持简短并向外链接。详细内容位于 [`docs/INSTALL.md`](docs/INSTALL.md)（安装、包管理器、更新、flag、故障排查）、[`docs/CONTROLS.md`](docs/CONTROLS.md)（按键、布局、存档）、[`docs/CONTRIBUTING.md`](docs/CONTRIBUTING.md)（环境搭建、脚本、拉取请求规则）和 [`docs/LEGAL.md`](docs/LEGAL.md)。新增的说明文字请放进正确的那一篇，而不是让 README 越写越长。
