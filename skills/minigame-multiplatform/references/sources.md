# 出处和借鉴说明

## 平台官方文档

| 平台 | 文档 | 读取日期 |
| --- | --- | --- |
| 小红书 | 小工具容器能力清单 <https://miniapp-sandbox.xiaohongshu.com/minitool/doc>（12-03 读时已有 12-07 AI 模型下线通知、静态资源外移、Worker 等新内容） | 2026-12-03 |
| 小红书 | 包内文件数上限实测：274 个文件的合集包，`redapp preview`（redapp 1.0.6，正式环境）返回 `API_REJECTED`；`minitool-zip-builder` 的 `zip-artifact-spec.md` 和审计脚本里都没有这个上限，线上文档写没写没核对 | 2026-12-04 |
| 微信 | 小游戏接入指引 <https://developers.weixin.qq.com/minigame/introduction/guide/> | 2026-11-30 |
| 微信 | 认证指引 <https://developers.weixin.qq.com/minigame/product/renzheng.html> | 2026-11-30 |
| 微信 | 小程序备案指引 <https://developers.weixin.qq.com/minigame/product/record/guidelines.html> | 2026-11-30 |
| 微信 | 服务条款 <https://developers.weixin.qq.com/minigame/product/service.html> | 2026-12-01 |
| B站 Toy | 权限介绍页 <https://www.bilibili.com/toy/intro>；官方 skill 和 CLI <https://github.com/bilibili/toy> | 2026-11-30 |
| B站 Toy | 《Toy开发者FAQ》<https://www.bilibili.com/opus/1241171666570051585>（标题写更新至 2026-12-01，页面显示 12-03 编辑） | 2026-12-03 |
| B站 Toy | 《使用协议》<https://www.bilibili.com/toy/publish/agreement>（要登录） | 2026-12-03 |
| B站 Toy | SDK 文档 <https://www.bilibili.com/toy/publish/sdk>（要登录） | 2026-12-27 |
| B站 Toy | 更新日志 [12-16](https://www.bilibili.com/opus/1282361334969663494)、[12-23](https://www.bilibili.com/opus/1284939230136500231)；《Toy开发者FAQ》重读，内容仍是 12-03 编辑的版本 | 2026-12-27 |
| 抖音小站 | `douyin-interact-bridge-skill` 1.3.1 的 `SKILL.md`、`references/container.md`、`checklist.md`、`pc/index.md` | 2026-12-27 |
| 抖音兴趣卡 | `@open-dy/interest-card-cli` 0.1.24 自带 skill：`douyin-interest-card-cli` 的 `SKILL.md`、`references/publish.md`，`douyin-interest-card-generate` 的 `leaderboard.md`，关注接口两页 | 2026-12-27 |
| 小红书 | 小工具容器能力清单重读（页面标注 12-26 更新）；`redapp-cli` skill（`redskillhub-upload` 1.0.7）的 `workflows.md`、`form-limits.md` | 2026-12-27 |
| B站 Toy | 官方 skill（`bilibili/toy` 的 1b6fbef8）和 CLI 0.9.2 的帮助 | 2026-12-27 |
| TapTap | CLI 2026.12.25 的更新记录、`taptap-app-edit` 和 `taptap-publish-game` skill；没有实际提交过 | 2026-12-27 |
| 海外网页平台 | CrazyGames 开发文档首页、要求、技术要求；Poki 合作类型页；GameDistribution 开发者协议 | 2026-12-27 |
| 各平台安装方法 | `scripts/check_tools.py` 里的命令：Toy、抖音小站取自各自官方 skill 的安装说明；小红书、兴趣卡取自 npm 包自带的 skill 目录；TapTap 取自 CLI 官方页；butler 取自 <https://itch.io/docs/butler/installing.html> | 2026-12-27 |
| B站 Toy | `toy create --help`（CLI v0.6.7） | 2026-12-03 |
| TapTap | 审核规范 <https://developer.taptap.cn/minigameapidoc/tap-operation/operation-standards/review-standards/> | 2026-11-30 |
| TapTap | CLI <https://developer.taptap.cn/v3/cli/>、命令参考 <https://developer.taptap.cn/v3/cli/command-reference/>；`taptap-cli --help`（2026.12.1） | 2026-12-04 |
| TapTap | 资质评估实测：一份不公开的 H5 草稿上跑 `qualification get-assessment` 和 `preview-assessment` | 2026-12-04 |
| TapTap | 《创意工坊内容授权协议》<https://www.taptap.cn/doc/ugcgame-agreement>（2026-03-11 生效） | 2026-12-04 |
| TapTap | 论坛官方帖「创意工坊升级」<https://www.taptap.cn/moment/866740403422888849>、「ICP 和小游戏备案，到底是什么？」<https://www.taptap.cn/moment/867168403658378513> | 2026-12-04 |

## 创作者公开分享

2026-12-27 读的 X 帖子，都是作者自述或自己的统计，没有核过后台，用时带上原来的限定：

- [@benshandebiao](https://x.com/benshandebiao/status/2135596750807453775)（121 个抖音小站样本）、[@Re7_AI](https://x.com/Re7_AI/status/2135545420210466955)（先验证一次点按）：platform-douyin-site
- @huawei6868 的[放量](https://x.com/huawei6868/status/2129871385984147824)和[搜一搜](https://x.com/huawei6868/status/2131260394098602197)、[@x6n2s](https://x.com/x6n2s/status/2130703676683452683)（自然流量）：platform-wechat

方法参考：[HKUDS/Game-Anything](https://github.com/HKUDS/Game-Anything)（MIT，只借方法）：acceptance

## 借鉴的开源项目

只借结构和规则，用自己的话重写，没有复制原文或代码。例外是 [opengame-templates.json](opengame-templates.json)：条目里的标题、介绍、操作说明直接取自 OpenGame 的模板元数据，按 Apache-2.0 附带，许可证全文在 [opengame-LICENSE.txt](opengame-LICENSE.txt)。改动只有一处：从 475 个 `game.json` 里抽出这些字段，合成一个文件。

| 项目 | 许可 | 借了什么 | 用在哪 |
| --- | --- | --- | --- |
| [nexu-io/opengame](https://github.com/nexu-io/opengame) | Apache-2.0 | `game-brief`：类型辨识三句、高光时刻、验收硬约束、调参项、需求来源标记；`game-lookup`：设计前查参考游戏的规则基线；`game-gates`、`review-rubric`：验收分层、P0/P1/P2、3 轮止损、不放宽阈值；`taptap-h5-publish`：TapTap 包结构和 CLI 步骤 | kickoff、research、acceptance、platform-taptap |
| OpenGame [nexu-io/opengame](https://github.com/nexu-io/opengame)，固定提交 [d15b06e9](https://github.com/nexu-io/opengame/commit/d15b06e9c1297977932f823c4e25ecc44d4cb8c9)，2026-12-08 核对 | Apache-2.0 | `skills/openmotion-game/references/xiaohongshu-minitool-publish.md`、`wechat-minigame-port.md`、`taptap-h5-publish.md` 及小红书包体预检和微信上传代码。外部资料，作者没有实测 | platform-xhs、platform-wechat、platform-taptap |
| OhMyGame [WhiteTowerAI/ohmygame-plugins](https://github.com/WhiteTowerAI/ohmygame-plugins)，固定提交 [2919ddb](https://github.com/WhiteTowerAI/ohmygame-plugins/commit/2919ddb60f8fbaa7c171037f5ba0936fd3e15ff0)，2026-12-08 核对 | Apache-2.0 | `plugins/taptap/` 下的发布 skill、打包脚本、回查和绑定实现、验收记录。外部资料，作者没有实测 | platform-taptap、known-pitfalls |
| 同上，其中 `game-stylization` 移植自 [higgsfield-ai/skills](https://github.com/higgsfield-ai/skills) | MIT | 画风规格五要素、固定风格段落 | art-direction |
| [zseven-w/dsh-game-studio](https://github.com/zseven-w/dsh-game-studio) | MIT | 自动试玩没报错不等于玩完一局，验收分开记 | acceptance |
| [Olivia295/toy-maker](https://github.com/Olivia295/toy-maker) | MIT | Toy SDK 接口说明（模板按它自己写类型声明；2026-12-03 按它 952c14d 转存的 11-17 版核对过） | platform-toy、platform-features、模板 |

opengame 的游戏模板只当玩法参考：按固定提交建了索引（2026-12-27 起用 `d0421e2c`，475 个；上表借鉴的文字规则仍出自 `d15b06e9`）（见 [template-library.md](template-library.md)），第 1 步查规则、第 4 步可改来做可丢弃原型，正式工程不复制模板代码和素材。它的宣传图和模板名里有商业 IP，素材许可要逐项核。opengame 要求每款游戏加一个独有机制，这条没有照搬：成熟玩法的变体沿用原版规则，不硬加新系统。

OpenGame `d15b06e9` 的 `studio/src/super-agent/gamePublish/gamePackage.ts` 把小红书文件数上限设为 500（外部资料，作者没有实测）。本 skill 按 2026-12-04 正式环境实测的 200 执行。同一提交的 `skills/openmotion-game/references/xiaohongshu-minitool-publish.md` 第 37–39 行列出使用 `localStorage` 并在失败时退到内存的路线（外部资料，作者没有实测）。本 skill 继续只用容器存储，不回退到 `localStorage`。

没有采用代码和文字的：oscargzh/wechat-minigame-publisher-skill（没写许可证，`wechat-minigame-release` 只参考了步骤思路）、GameFactory-3A（偏引擎和 3D）、leigest519/OpenGame（另一个学术仓库）。

## 方法依据

| 步骤 | 依据 | 核实状态 |
| --- | --- | --- |
| 改不了的选择先定 | 单向门和双向门决策，Jeff Bezos 2015 年致股东信 | 基于已有知识，未在本轮外部核实 |
| 竞品评价归类 | Kano 模型，狩野纪昭等 1984 | 同上 |
| 画风多方向样张 | Bill Buxton，《Sketching User Experiences》，2007 | 同上 |
| 核心与平台壳分离 | 端口与适配器，Alistair Cockburn 2005 | 同上 |
| 不按平台拆长期分支 | 主干开发：分支活得越久，合并越贵 | 同上 |
| 基础版做完再接平台功能 | 延迟到最后责任时刻，Mary 与 Tom Poppendieck《精益软件开发》，2003 | 同上 |
| 平台功能对照表 | 单一事实来源；决策表 | 同上 |
| 可选能力关掉也能玩 | 渐进增强，Steve Champeon 2003 | 同上 |
| 打包脚本超限即失败 | 防错（poka-yoke），新乡重夫 1986 | 同上 |
| 上架前置清单 | 检查单，Atul Gawande《清单革命》，2009 | 同上 |
| 证据分层记录 | 暂未找到足够匹配的理论，来自作者几款游戏的真机经验 | — |
| 奖励数值（「当天每局 +1，最多 +3」） | 只有一款游戏的案例，只写成案例，不写成规则 | — |
