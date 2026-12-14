简体中文 | [English](PULL_REQUEST_TEMPLATE.en.md)

## 这次改了什么

<!-- 一两句话。如果修复 issue，请写 "Fixes #123"。 -->

## 检查

<!-- CI 会再跑一遍，并附带生成文件检查和 Node 加载检查。 -->

- [ ] `bun test` 通过

## 规则

<!-- 删除不适用于本 PR 的条目，但请先逐条阅读： -->
<!-- docs/CONTRIBUTING.md#会让-pr-被退回的规则 -->

- [ ] 数值来自 `data/corpus`，不是凭记忆。改动数值时附上来源。
- [ ] 对原版的有意偏差带有标记注释。
- [ ] 没有手改 `tests/cli/fixtures/` 中的任何快照。帧的变化只通过修改渲染器并运行 `bun run fixtures` 产生。
- [ ] 帧仍然是纯 ASCII，并且在每种尺寸下都恰好是 rows x cols。
- [ ] 分层边界成立：`src/engine` 保持纯净，`src/cli` 中只有 `term/ io/ app.ts main.ts` 接触操作系统。
- [ ] `dependencies` 仍然为空。
- [ ] 文案和注释中没有长破折号或其他排版标点。
- [ ] 没有手改生成文件（字符肖像、`docs/shots/*.svg`）。

## AI 参与

<!-- 本仓库的大部分代码由大型语言模型写成，所以这是披露，不是忏悔。
     请说明 AI 提供了什么帮助，以及你检查了多少。 -->
