简体中文 | [English](INSTALL.en.md)

# 安装 Slay the CLI

这里涵盖让它运行起来、保持更新，以及将它卸载的全部内容。
如果你只想玩一次，[快速开始](#快速开始) 只需四行，
读到这里就可以停下。

- [环境要求](#环境要求)
- [快速开始](#快速开始)
- [选择包管理器](#选择包管理器)
- [正式安装](#正式安装)
  - [Linux 和 macOS](#linux-和-macos)
  - [Windows](#windows)
  - [不使用 Bun](#不使用-bun)
- [文件存放位置](#文件存放位置)
- [更新](#更新)
- [命令行参数与环境变量](#命令行参数与环境变量)
- [故障排查](#故障排查)
- [卸载](#卸载)

## 环境要求

- `git`
- [Bun](https://bun.sh) 与 Node 18 及以上版本任选其一。Bun 直接运行 TypeScript；
  Node 则通过 [tsx](https://tsx.is) 运行它。
- 终端至少为 80x24，并支持 ANSI。越大越好：达到 120x36
  及以上时，每个生物都会有一幅 ASCII 肖像。

Bun 并非游玩所必需。不过有两件事确实需要它，且都与游玩无关：
测试套件（每个测试文件都会导入 `bun:test`）以及 `bun run build`，后者负责编译
独立二进制文件。

## 快速开始

```sh
git clone https://github.com/DarkCrown0131/Slay-the-CLI-zh.git ~/.slay-the-cli/app
cd ~/.slay-the-cli/app
bun install          # or npm / pnpm / yarn install
bun src/cli/main.ts  # or npm start
```

这已足以让你一直玩下去。下面的一切都只是为了更方便。

## 选择包管理器

你已有哪个就用哪个。常用的是 Bun 与 npm，CI 会验证这两种；pnpm 和 Yarn 也可以使用。

| | 安装 | 游玩 |
| --- | --- | --- |
| **Bun** | `bun install` | `bun src/cli/main.ts` |
| **npm** | `npm install` | `npm start` |
| **pnpm** | `pnpm install` | `pnpm start` |
| **Yarn** | `yarn install` | `yarn start` |

Bun 本身无需安装任何东西，因为它原生运行 TypeScript，且项目没有
运行时依赖。其余三种方式都要经过 `tsx`，也就是 `npm start` 所调用的程序。
开发依赖共有四个：`tsx` 用于 Node 启动入口，`@types/bun` 用于类型声明，
`@xterm/xterm` 与 `@xterm/addon-fit` 用于浏览器版；它们都不是运行时依赖。

无论哪种方式，参数传给游戏的方式都相同，只有 npm 需要先加 `--`，
以免它自己把参数吞掉：

```sh
bun src/cli/main.ts --seed SPIRE --character WATCHER --ascension 20
npm start -- --seed SPIRE --character WATCHER --ascension 20
```

直接运行 `node src/cli/main.ts` **行不通**，随之而来的错误是令人困惑的
`ERR_MODULE_NOT_FOUND`。Node 的 ESM 解析器无法解析这棵目录树中
省略扩展名的导入，它的类型剥离功能还会拒绝引擎中的一个 TypeScript 参数属性。
在 Node 上请使用 `npm start`（也就是 `tsx`）。

## 正式安装

`bun run build` 会将独立二进制文件编译到 `dist/slay`。它约 95 MB，
因为内置了 Bun 运行时，而且运行它无需安装任何东西。把它所在的目录
加入 `PATH`，`slay` 就能在任何位置使用。

### 无需工具链：下载二进制文件

每个发布版本都提供 Linux、macOS 和 Windows 的单文件构建。每个文件
约 95 MB，因为打包了 Bun 运行时，但它没有任何运行时依赖，也能离线游玩；
存档仍位于 `~/.slay-the-cli`。

- 任何平台：[最新发布版本](https://github.com/DarkCrown0131/Slay-the-CLI-zh/releases/latest)。
- Linux 和 macOS，一条命令即可（会安装到 `~/.slay-the-cli/app/dist/slay`）：

  ```sh
  curl -fsSL https://raw.githubusercontent.com/DarkCrown0131/Slay-the-CLI-zh/main/install.sh | sh
  ```

- Windows：下载 `slay-the-cli-windows-x64.zip`，解压后在 Windows Terminal 中
  运行其中的 exe。SmartScreen 可能会对未签名的二进制文件发出警告。
- 在 macOS 上，通过浏览器下载的文件会带有隔离标记；用
  `xattr -d com.apple.quarantine ./slay-the-cli-darwin-arm64` 清除一次即可（Apple Silicon
  上使用 arm64 构建，Intel 上使用 x64 构建）。

离线游玩与从源码安装完全一样：启动时从不访问网络。`--update` 只适用于
git 检出目录，因此使用二进制文件的用户要升级时，需要重新运行安装脚本或
下载新的发布版本。

### Linux 和 macOS

```sh
git clone https://github.com/DarkCrown0131/Slay-the-CLI-zh.git ~/.slay-the-cli/app
cd ~/.slay-the-cli/app && bun install && bun run build
```

然后将以下内容追加到 `~/.bashrc`（bash）或 `~/.zshrc`（zsh）：

```bash
# ---- Slay the CLI --------------------------------------------------------
export SLAY_HOME="$HOME/.slay-the-cli"
export PATH="$SLAY_HOME/app/dist:$PATH"
# -------------------------------------------------------------------------
```

打开一个新的 shell（或运行 `source ~/.zshrc`），然后运行 `slay`。整个安装就是这些。
[更新](#更新) 功能已内置于应用，因此无需粘贴任何 shell 函数，也
没有任何需要保持同步的内容。

更倾向于使用符号链接而不是修改 `PATH`？下面这条命令也能达到同样的效果：

```sh
ln -sf "$HOME/.slay-the-cli/app/dist/slay" /usr/local/bin/slay
```

`SLAY_HOME` 并非运行游戏所必需，但更新检查会用它来
找到检出目录；如果你把二进制文件移到了别处，这一点就很重要。

### Windows

请使用 Windows Terminal 或 PowerShell 7。TUI 需要 ANSI 和真实控制台，
因此旧版模式下的 `cmd.exe` 无法满足要求。WSL 也可以使用，此时请在
其中按照 Linux 部分的说明操作。

```powershell
git clone https://github.com/DarkCrown0131/Slay-the-CLI-zh.git $HOME\.slay-the-cli\app
cd $HOME\.slay-the-cli\app; bun install; bun run build
```

然后将以下内容追加到你的配置文件（`notepad $PROFILE`；如果文件不存在，
则创建它）：

```powershell
# ---- Slay the CLI --------------------------------------------------------
$env:SLAY_HOME = "$HOME\.slay-the-cli"
$env:Path = "$env:SLAY_HOME\app\dist;$env:Path"
# -------------------------------------------------------------------------
```

重启终端并运行 `slay`。二进制文件会位于 `app\dist\slay.exe`，
而 `slay` 能找到它。

### 不使用 Bun

跳过二进制文件，改为给 Node 路径设置别名。它的行为完全相同，
只是启动时要稍等片刻，让 tsx 完成编译：

```bash
alias slay='npm --prefix "$HOME/.slay-the-cli/app" start --silent --'
```

`npm --prefix` 会以项目为工作目录来运行脚本，因此
无论身处哪个位置都能使用。

## 文件存放位置

游戏拥有的一切都位于同一个目录 `~/.slay-the-cli` 下：检出目录在 `app/` 中，
存档则位于根目录下，与它并列。

```
~/.slay-the-cli/
  app/              the clone, with the compiled binary in app/dist/
  save.json         the run in progress, written after every action
  save.json.bak     the previous save, used if the main one is unreadable
  prefs.json        last character, seed, ascension, color, vim keys
```

存档刻意放在检出目录之外。更新、重新构建，甚至
在 `app/` 内执行 `git clean`，都不会影响正在进行的一局游戏。

如果想把存档放在别处，可以用 `SLAY_DIR` 覆盖存档位置。

## 更新

更新功能内置于应用，不需要你自行配置。每次启动都会检查
检出目录是否落后于 `origin/main`，如果是，菜单会给出提示：

![带有一条金色提示的菜单，提示写着“尖塔已更新: 领先 3 个提交。运行 slay --update”](shots/menu-update.svg)

`slay --update` 会对克隆目录执行快进，重新安装依赖，重新编译
二进制文件，并打印最终所在的提交。它只改动
`~/.slay-the-cli/app`，因此正在进行的一局游戏绝无风险。已经是最新版本时
运行它，会跳过重新安装和重新构建，所以代价只是一次抓取，
别无其他。

### 这项检查为何没有代价

在启动时询问远程仓库，意味着必须先等待网络才能开始游玩；
而游戏占用屏幕期间，任何打印内容都会把画面弄乱。因此它两件事都不做，
而是把工作拆成两部分：

- **启动时**，它只读取 git 已存在于磁盘上的 `origin/main` 引用。
  这是本地操作，耗时约 15 ms，从不访问网络。
- 用于刷新该引用的 **`git fetch`** 以分离方式运行，并已 unref，因此它
  不会延迟启动或退出，也不会向终端写入任何内容。它的结果
  只是留在那里，供下一次启动读取。

因此，按设计，这条提示会滞后一次启动。这就是全部的诀窍：git 自己的
引用存储就是这两半之间的缓存。

检查会自动进行，但应用更新刻意不自动。重新编译一个运行中的进程
正在使用的二进制文件，不是不经询问就该做的事。

### 关闭更新检查

- `--no-update-check` 会在一次运行中跳过检查。
- `SLAY_NO_UPDATE_CHECK=1` 会永久禁用该检查，连同相关网络访问一并关闭。

如果不存在 git 检出目录（比如只复制了二进制文件）、`PATH` 中没有 `git`，
或者没有网络，这项检查也会静默地不做任何事。它从不阻塞，也从不报错。

## 命令行参数与环境变量

```
slay [--seed FOO] [--character IRONCLAD] [--ascension 0] [--no-color]
slay --update
```

| 参数 | 含义 |
| --- | --- |
| `--seed FOO` | 起始种子 |
| `--character ID` | `IRONCLAD`、`SILENT`、`DEFECT` 或 `WATCHER` |
| `--ascension N` | 0 到 20，超出范围时会钳制到边界 |
| `--no-color` | 纯文本输出，不使用 ANSI 颜色 |
| `--update` | 拉取、重新安装、重新构建，然后退出而不启动游戏 |
| `--no-update-check` | 本次运行跳过启动时的更新检查 |
| `--help` | 用法 |

| 环境变量 | 含义 |
| --- | --- |
| `SLAY_HOME` | 安装根目录，用于定位检出目录以进行更新 |
| `SLAY_DIR` | 存档和偏好设置所在的位置（默认 `~/.slay-the-cli`） |
| `SLAY_NO_UPDATE_CHECK` | 设为 `1` 即可永不检查更新 |
| `NO_COLOR` | 设为任意非空值，以使用纯文本输出 |

## 故障排查

**`slay: needs an interactive terminal (stdin and stdout must be TTYs).`**
游戏正在通过管道传输或被重定向。它需要 stdin 和 stdout
两端都是真实终端，因此无法在管道、CI 任务或输出被捕获的
子进程中运行。

**`终端太小`。** 当终端少于 80x24 时，游戏会显示这条消息，第二行说明
至少需要 80x24 以及你当前的尺寸。每个界面都有紧凑布局，可恰好适配这个最小尺寸。

**在 `node src/cli/main.ts` 上出现 `ERR_MODULE_NOT_FOUND`。** 这是预期情况。请使用 `npm start`
（也就是 `tsx`）；参见[选择包管理器](#选择包管理器)。

**终端被留在异常状态。** 如果进程曾被强制终止，请运行
`reset`。正常退出（`q`、Ctrl+C，甚至崩溃）都会在退出时
恢复终端。

**没有颜色。** 请检查 `NO_COLOR` 未设置，并且未传入 `--no-color`。

**`slay: no git checkout found to update`。** `--update` 找不到克隆目录。
请将 `SLAY_HOME` 设置为安装根目录（即包含 `app/` 的目录）。

**某个已保存的对局不见了。** 存档位于 `~/.slay-the-cli`，而不是检出目录。
如果你某次启动设置了 `SLAY_DIR`，下一次却没有设置，两次启动查找的就会是
不同的位置。无法读取的 `save.json` 会自动回退到 `save.json.bak`；来自旧版引擎
构建的存档会被丢弃，并在菜单上显示一条消息，
而不是让程序崩溃。

## 卸载

删除该目录，以及你添加到 shell 配置文件中的那些行：

```sh
rm -rf ~/.slay-the-cli
```

这会一并删除检出目录、编译好的二进制文件以及你的存档，
因为它们全都位于同一个根目录下。如果你曾在 `/usr/local/bin` 中创建符号链接，
也请执行 `rm /usr/local/bin/slay`。
