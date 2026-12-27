---
name: minigame-multiplatform
description: 游戏多平台选型、移植、按目标出包与发行交接。用于新游戏要上多个平台、已有工程加平台、评估 Steam 版能否移植、询问上架条件。覆盖小红书小工具、微信小游戏、B站 Toy、TapTap H5、抖音小站、抖音兴趣卡、itch.io 和海外网页平台，前四个有内置 Canvas 模板。仅打磨玩法、美术或推进 Demo 用 game-production。
---

# 游戏跨平台开发与发行交接

先分清品质目标、主要开发入口、本轮交付平台和远期候选。按[平台与版本选择](references/targets.md)判断技术路线。精品游戏的阶段目标、进度维护、玩法和美术打磨由 `game-production` 负责。两者共用项目设计和进度，不重复立项。

## 不变量

1. **范围跟随请求。** 只评估时不改工程。仅原型走第 4 步。正式新作按第 3 步确认设计，已有项目只补与这次变更有关的缺口。
2. **优先共享规则、数据与测试。** 同一运行时尽量复用核心，输入、界面、资源、存储与平台接口按需适配。模板的 `src/core/` 与 `src/platform/` 分离规则只适用于该架构。跨引擎移植先做最小可行性验证，保留原工程。
3. **早查限制，按需接入。** 立项核对目标端账号、主体、类目、授权、联网、存档与资源预算。第 2、10 步重新查对应官方资料，给出核实日期与出处。历史账号状态、参考表和样例参数只作线索，作品现状用平台工具只读查询。
4. **证据分层。** 分版本列出源码、可玩入口、打包产物、实际运行和后台状态。网页端通过不能代替平台实测。
5. **外部操作独立授权。** 注册、联系平台、备案、上传、送审和发布各按用户明确授权执行。准备材料不自动提交。付费服务先报价，用户同意后再用。
6. **保留原创表达。** 可以借鉴常见玩法和交互规律，名称、素材、角色与关卡按本作设计。已确认玩法不因移植擅自增加系统。

## 先判断任务落在哪

| 情况 | 做法 |
| --- | --- |
| 明确只想先试手感或先搭可丢弃原型，即使已有多个目标平台 | 直接进入第 4 步，交付指定动作的原型和验证结果。转正式制作时补齐第 1～3 步并确认一页设计。 |
| 正式新作，多端轻量小游戏 | 第 1～5 步明确体验与目标，再按所选技术路线进入开发。只有选用 Canvas 模板时才运行生成器 |
| 已有游戏加平台 | 沿用原工程。先做开工检查，拉目标平台最新官方文档查限制，建立差异表，验证高风险点，再按需走第 7～11 步。查对应的 `platform-*.md` 和 [历史问题](references/known-pitfalls.md)，内置四端另看[功能表](references/platform-features.md) |
| 要上抖音小站或兴趣卡 | 先读 [小站](references/platform-douyin-site.md) 或 [兴趣卡](references/platform-douyin-card.md)，重新设计第一屏的操作，再交给官方 skill 起工程。不套模板命令 |
| 更新已上线的作品 | 先查这个平台上次发布后的规则变化，再改包。Toy 必查安全区、文字输入和外部域名；小红书必查勾选的权限；兴趣卡必查作品形态和封面锁定；抖音小站投稿后不能更新 |
| 已上线，想知道效果 | 按平台工具只读查数据。微信的分步和入口记法见 [platform-wechat.md](references/platform-wechat.md)「上线后看什么」，Toy 用 `toy stats` 看人数和次日留存 |
| 桌面、独立引擎、Web 或其他非模板组合 | 按[平台与版本选择](references/targets.md)评估与验证，按本项目构建，不套模板命令 |
| 只做微信原生 JavaScript 小游戏 | 交给 `wechat-minigame-dev` |
| 已有工程只出指定本地包 | 先做开工检查，再走第 8～9 步，核对本轮产物与自检结果。无需重新立项、准备商店资料或上传 |
| 已有构建，只做上传、预览、送审、查状态 | 先做开工检查，再按下文交接表交给发布 skill |
| 只问「能不能上某平台」「要准备什么」 | 查目标官方文档，分开回答技术可行性、资格、合同与未核实项。四端另看[前置资料](references/prerequisites.md)。只做分析 |

## 开工检查

这次要动手做的平台一定下来就跑一次，只填这几个平台。新作在第 3 步确认之后，已有工程加平台、出包或送审在动手之前。只评估、只试手感时不跑，中途加了平台再补查。

```bash
python3 <本 skill 目录>/scripts/check_tools.py xhs toy
```

可填 `xhs`、`wechat`、`toy`、`taptap`、`douyin-site`、`douyin-card`、`itch`。它只看工具在不在，不安装、不联网，也不查登录和版本新旧。

- **报「缺」**：把缺什么、影响哪一步、处理办法一次列给用户，**用户同意后才装**，装完重跑一次。没同意就继续做不依赖它的部分，交付时写明哪一步卡着。
- **报「提醒」**：当前用的这个助手看不到该技能时按缺处理，否则提一句就行。
- 这次不上的平台不查，也不顺手装。
- 工具都在但要升级时，先告诉用户要升哪个、升到几，同意后再升。

## 流程

### 立项

**1. 锁形态和参考（按需）。** 名字能对应多种形态时（钓鱼游戏有等鱼上钩和收线拉扯两种），第一个问题先让用户选形态，把各形态并列列出。用户已经点名参考游戏，形态就按它定，写明默认值后进第 2 步。可先查 [OpenGame 模板索引](references/template-library.md) 找相近玩法，再按 [research.md](references/research.md) 查规则和参数基线，写 5～8 行摘要。查不到就写查不到。

**2. 调研。** 按 [research.md](references/research.md) 做四件事：
- 竞品：找 3～5 款同类玩法，收集好评和差评，每条带出处，按 Kano 归成基础项、期望项、魅力项。
- 真实物件（手作、模拟类按需）：查真实套装或作品的步骤、工具和材料行为，必要时做复刻对比。
- 平台：拉每个目标平台的最新官方文档，和 `platform-*.md` 对比，列出禁用接口、审核规则和新变化。
- 查已有积累：按技术点查用户做过的项目、收藏的资料和模板索引，写清哪些可直接用、哪些供参考、哪些不用。

调研在同一轮里做完，把竞品表、平台变化、可复用资产和第 3 步要问的问题一起交给用户。依据：Kano 模型，差评里反复出现的问题是玩家默认要有的东西。

**3. 确认设计和版本范围。** 复用现有设计。新作按 [kickoff.md](references/kickoff.md) 拟定一页设计，明确核心体验、验收条件、不可逆选择和每个目标端的版本范围。按[功能表](references/platform-features.md)记录本作要开的能力、可选降级、奖励和限制。待定项保持待定。平台定下来后做一次[开工检查](#开工检查)。采用生成器时先在对话或项目外确认，待第 6 步生成后再填入 `docs/DESIGN.md`，不要提前占用空目标目录。

### 原型

**4. 手感原型。** 只试手感时，按 [验收说明](references/acceptance.md) 分层记录指定动作的实测结果、假设和未测项，不要求完成整局、出包或送审。用最少的代码验证核心动作，可按 [template-library.md](references/template-library.md) 改相近模板。文件头写明「可丢弃」。按目标设备试玩。移动网页提供局域网地址，传感器需要安全上下文时配置可信 HTTPS。收到试玩反馈后可以回到第 3 步改设计。核心循环连续两轮不成立，就提替代玩法，不要一直调参数。

**5. 画风确认。** 按 [art-direction.md](references/art-direction.md) 在目标画幅和实际操作距离比较样板。已有定稿沿用，仅验证适配对可读性、资源和性能的影响。

### 开发

**6. 建立可玩基线。** 已有项目复用实际入口。新建轻量 Canvas 2D 工程时才运行以下命令，目标必须是新路径或空目录。

```bash
python3 <本 skill 目录>/scripts/new_game.py <新游戏目录> --slug <英文slug> --title <中文名>
```

将确认稿填入生成的设计文档，更新进度页首和项目约定。参见[模板接口](references/platform-interface.md)。在 `src/core/` 用 TypeScript 编写玩法，文字集中于 `text.ts`。只借鉴 OpenGame 的规则与参数，不直接复制代码或素材。Three.js 微信适配见[微信说明](references/platform-wechat.md)。

先在主入口跑通核心动作、反馈、结果或回访和存档。手机项目验证真机手感，有条件先让用户试玩；缺反馈时标为待验，继续不依赖该判断的工作。提前验证可能推翻技术路线的限制，平台社交与奖励等依赖界面和存档的功能待基础体验稳定再接。

**7. 按目标接能力。** 先验证缺少可选服务时基础体验仍可用。模板按 `social.can.*` 和 `rules` 控制按钮与奖励，玩法不按 `host` 分支。平台默认值变化同步修改对应壳与 `tests/capabilities.test.ts`。按目标检查[已知问题](references/known-pitfalls.md)。

**8. 按确认范围构建。** 模板先跑 `npm run test`。按[命令表](references/platform-interface.md)执行 `npm run check` 和本次目标命令。若明确需要模板全部四端，用 `npm run build:all` 一次完成检查及四端构建。独立 Web 包另跑 `npm run build:web`。已有项目按原脚本执行。修复目标构建失败，不放宽阈值。逐项执行本次产物在下方交接表中的对应自检，上传前按验收说明独立复核。

### 上架

**9. 验收。** 按 [acceptance.md](references/acceptance.md) 分开记录脚本、正常启动、目标流程和真人体验。问题按影响分级，技术通过不代替真人复玩。

**10. 上架材料和前置。** 再查所选平台最新官方要求与实际账号状态。模板四端按 [prerequisites.md](references/prerequisites.md) 准备资质、备案、隐私、适龄、版本号等。商店图标和封面从游戏画面渲染。列出剩余步骤和负责人。

**11. 送审交接。** 用户预览对应版本并明确授权送审后，再按下表交接。其他平台使用其实际预览方式与发布工具。宣传片另外做。

| 平台 | 包和自检 | 上传、预览、送审 |
| --- | --- | --- |
| 小红书小工具 | `npm run pack:xhs`，再跑 `minitool-zip-builder` 审计 | `redapp-cli`。代码用到的权限和高级能力逐项勾上，漏勾会被拦；《小工具发布安全规范》只能用户在网页勾 |
| 微信小游戏 | `npm run build:wechat`，再跑 `wechat-minigame-release` 的 preflight | `wechat-minigame-release`。开发者工具导入 `dist-wechat` |
| B站 Toy | `npm run pack:toy`，再按 `toy` 的内容自检 | `toy`：先预览，用户确认后才加 `--yes` 提交 |
| TapTap H5 | `npm run pack:taptap` | `taptap-cli`，步骤见 [platform-taptap.md](references/platform-taptap.md) |
| 抖音小站 | 官方工具的 `check`、自检和 `pack` | `douyin-interact-bridge-skill`。上传要用户同意并带作品编号；**投稿只能用户本人点，投后不能改** |
| 抖音兴趣卡 | 同步到沙箱后校验，看截图 | `douyin-interest-card-cli`。送审要用户当次同意；首次发布要用户在网页点一次确认，封面发布后不能换 |
| itch.io | 按 [platform-itch.md](references/platform-itch.md) 出网页包，放进跨来源的框里试 | `itch-publish`。页面由用户建 |

## 正式制作的交付说明

- 工程目录、当前阶段、入口与进度链接。本轮每个目标列出实际产物路径、大小、验证结果和缺口。未出包时说明原因。候选平台不计为交付失败。
- 区分浏览器、模拟器、真机或桌面实跑、真人试玩与后台。列明本次查过的官方资料、日期、变化和待办，避免沿用旧测试结论。
- 用到开源仓库、OpenGame 模板时，说明来源和用途。

## 参考资料

| 文件 | 什么时候读 |
| --- | --- |
| [平台与版本选择](references/targets.md) | 选技术路线、评估既有游戏移植、确定本轮交付范围 |
| [kickoff.md](references/kickoff.md) | 第 1、3 步：形态、设计模板、改不了的选择 |
| [research.md](references/research.md) | 第 1、2 步：竞品、参考游戏、真实物件、平台文档、已有积累 |
| [template-library.md](references/template-library.md) | 第 1、2、4、6 步：找玩法模板、试手感、正式开发边界 |
| [art-direction.md](references/art-direction.md) | 第 5 步 |
| [platform-features.md](references/platform-features.md) | 第 3、7 步：每个平台开哪些功能、奖励怎么算；给已有游戏加平台时也读 |
| [platform-interface.md](references/platform-interface.md) | 第 6、7 步，或给已有游戏对照接口 |
| [platform-xhs.md](references/platform-xhs.md)、[platform-wechat.md](references/platform-wechat.md)、[platform-toy.md](references/platform-toy.md)、[platform-taptap.md](references/platform-taptap.md) | 第 2、7、8、10 步，按目标平台读 |
| [platform-douyin-site.md](references/platform-douyin-site.md)、[platform-douyin-card.md](references/platform-douyin-card.md)、[platform-itch.md](references/platform-itch.md) | 目标是抖音或 itch.io 时读，从选题阶段就要看 |
| [known-pitfalls.md](references/known-pitfalls.md) | 第 7 步，以及给已有游戏加平台时 |
| [acceptance.md](references/acceptance.md) | 第 4、9 步 |
| [prerequisites.md](references/prerequisites.md) | 第 3、10 步，以及回答「能不能上」 |
| [sources.md](references/sources.md) | 需要核对出处或许可时 |
