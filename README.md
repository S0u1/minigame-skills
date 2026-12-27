# 多平台小游戏 skill 1.5.0

给 AI 看的说明书。装上以后，你跟 Claude Code 或 Codex 说想做个什么小游戏，它会按四步带你做：立项、试手感、正式做、上架。

作者：B站 Drewniverse（小D）

## 里面有什么

| 文件夹 | 干什么用 |
| --- | --- |
| `minigame-multiplatform` | 主角。从点子到上线的整套流程、各平台规矩、踩坑清单，还有一个能直接改的游戏模板 |
| `game-production` | 打磨玩法、画面，记进度 |
| `wechat-minigame-dev` | 只做微信小游戏时用 |
| `wechat-minigame-release` | 微信小游戏上传前检查 |

四个一起装，它们会互相调用。

## 安装

先装好 [Node.js](https://nodejs.org) 22.12 以上和 Python 3.9 以上，再装 Claude Code 或 Codex。

**一行命令**：在终端里运行下面这条，按提示选装到哪个 AI 工具，四个 skill 都选上。

```bash
npx skills add S0u1/minigame-skills
```

**下载安装**：点这个页面右上方绿色的 Code 按钮，选 Download ZIP，然后解压。

解压后，在这个文件夹里打开 Claude Code 或 Codex，跟它说「按 README 帮我把这几个 skill 装好」。

**自己动手**：在这个文件夹里打开终端，运行下面对应的一条。如果你已经装过同名的 skill，先把旧的那个文件夹挪走。

Claude Code：

```bash
mkdir -p ~/.claude/skills && cp -R skills/* ~/.claude/skills/
```

Codex：

```bash
mkdir -p ~/.agents/skills && cp -R skills/* ~/.agents/skills/
```

Windows 上把 `skills` 里的四个文件夹复制到 `C:\Users\你的用户名\.claude\skills`（Codex 是 `.agents\skills`）。装完重开一次 Claude Code 或 Codex。

## 怎么用

直接说人话就行，比如：

- 我想做个叠叠乐小游戏，先让我试试手感
- 帮我把这个游戏上到小红书和 B站
- 这个点子能上微信小游戏吗，要准备什么

要动手做某个平台时，它会先查你电脑上缺哪些工具，列给你看，你同意了才装。

小红书有一样要你自己动手：打包检查用的 `minitool-zip-builder` 没有安装命令，要登录小红书创作服务平台，在小工具上传页复制第一步的口令，发给 AI。

## 用之前知道一下

- 平台规矩核实到 2026 年 12 月，大多标了日期。规矩变得很快，它会在动手前重新查，最后以平台官方为准。
- 内置模板能出小红书、微信、B站 Toy、TapTap 四家的包。抖音小站和兴趣卡要用抖音官方的工具，这里只有做法和坑。
- 作者在 Mac 上用。Windows 没有试过，TapTap 和 itch.io 还没有真正上传过。
- 它不保证过审，也不保证好玩。注册、实名、点提交这些事都要你自己来。

## 许可

除下面说明的内容外，用 MIT 许可，见 [LICENSE](LICENSE)。

`minigame-multiplatform/references/opengame-templates.json` 里的模板名称和介绍取自 [OpenGame](https://github.com/nexu-io/opengame)，用 Apache-2.0 许可，全文在同一目录的 `opengame-LICENSE.txt`。这里只有文字索引，没有它的代码和素材。其他借鉴过的项目，主要列在 `minigame-multiplatform/references/sources.md`，两个微信 skill 的写在各自的文件里。
