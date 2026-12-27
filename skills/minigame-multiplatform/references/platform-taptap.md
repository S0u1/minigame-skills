# TapTap H5

平台规则核实到 2026-12-04，CLI 核对到 2026.12.25 版（2026-12-27）。**整条路线未实测**，作者还没真传过包。下面 CLI 步骤里的命令名和参数，2026-12-04 用 `@taptap/cli` 2026.12.1 的 `--help` 和官方命令参考核对过；包结构和步骤顺序来自 opengame 的 `skills/openmotion-game/references/taptap-h5-publish.md`（它写明 2026-11-30 用 2026.11.27 端到端跑过）。动手前读：

- CLI：<https://developer.taptap.cn/v3/cli/>、<https://developer.taptap.cn/v3/cli/command-reference/>
- 审核规范：<https://developer.taptap.cn/minigameapidoc/tap-operation/operation-standards/review-standards/>
- 商店素材：<https://developer.taptap.cn/docs/store/release/publish/material/>

## 两条路线

- **H5 游戏**（本 skill 走这条）：网页包部署在 TapTap 域名下运行。
- **创意工坊「关卡」**：建游戏时 `is_level:true`，普通资质不适用，但要签《创意工坊内容授权协议》（<https://www.taptap.cn/doc/ugcgame-agreement>，2026-03-11 生效），授予发行方上海创巴科技全球**独占**、免费、可再许可的权利（可撤回，要提前 30 日书面通知）。这和多平台同发冲突，本 skill 不走这条。
- **Tap 小游戏**：WebGL 运行时，要用官方打包工具，包体 20 MB 以下。本 skill 不覆盖。CLI 已经有这条路线的命令（`upload-mini-app-package`、`leaderboard`、`mini-app-share`、`mini-app-ad`），要不要改走这条还没评估。

## 运行时和能力

- 普通网页，模板的 `taptap.ts` 用 localStorage，不接 SDK。
- 官方有云存档（每档不超过 10 MB，每分钟最多上传 1 次）和排行榜接入指南，H5 能不能用、怎么接还没查，模板没接。
- 分享能力没查到。
- 广告：H5 广告收益全归开发者；实测要累计 1000 次游玩并完成财务认证，按月结算；休闲 H5 实测每月几元到几十元。
- 没有版号不能有任何内购。

## 打包

```bash
npm run pack:taptap
```

产物 `release/<slug>-taptap.zip`，结构必须是：

```text
<slug>-taptap.zip
└── <slug>/
    ├── index.html
    └── ...
```

根目录直接放 `index.html` 能上传，但解析时报 `INVALID_ROOT_DIRECTORY`。打包脚本会检查只有一个顶层文件夹。

打包前检查生产构建目录。遇到符号链接、`.env` / `.env.*`、`.git` 或 `node_modules` 时停止打包，清理后重跑。排除 `__MACOSX`、`.DS_Store` 和 `._*` 等 macOS 元数据。出处：OhMyGame `2919ddb` 的 `plugins/taptap/skills/taptap-h5-publish/scripts/package-h5.mjs` 第 12–16、27–45 行（外部资料，作者没有实测）。

## 上架前置

| 项目 | 要求 | 谁来做 |
| --- | --- | --- |
| 开发者身份 | 快速入驻（不审核）就能建游戏、传包、填商店页；提审和上线要认证开发者，个人用身份证，约 2 个工作日 | 用户 |
| 软著 | 2026-12-04 实测：非关卡 H5 草稿按单机、无内购、无 IP 授权、目标正式上线做资质评估，服务端把软著标为**可选**。《小游戏审核规范》6.5.1 写要原始取得的软著，人工审核会不会援引它仍未知；有软著时名称要一致 | 用户 |
| 版号 | 有内购或文字剧情模拟类要版号。同一次实测里版号也是可选（opengame 说没版号只能以试玩版上线，和实测不一致，以资质评估为准） | 用户 |
| 隐私、AI 声明、适龄 | 同一次实测里只有这三项是**必须**：隐私合规（隐私政策加隐私检测，不收集个人信息可走「不处理个人信息」声明）、AI 接入声明、适龄分级 8/12/16 | 用户确认，我们备草稿 |
| 备案 | H5 走 TapTap 自己的「H5 游戏备案」（`qualification save-h5-game-filing`）：只选包体版本、写简介，著作权人按认证主体自动生成，没有软著字段；平台核验约 1 个工作日（官方论坛帖）。同一次实测里资质评估没把它列为必需，ICP 为可选。旧说法「工信部前置备案约 20 个工作日、材料含软著权人」是普通小游戏的流程 | 用户 |
| 图标 | 至少 512×512，直角，背景不能是白、黑或透明 | 我们从游戏画面渲染 |
| 截图 | 至少 3 张不同的，方向一致：横屏至少 1280×720，竖屏至少 720×1280，每张 2 MB 以内；真实游戏画面占每张至少一半。中国区用简体中文游戏界面截图，全英文界面可能被 `PREAUDIT` 拦。出处：OpenGame `d15b06e9` 的 `skills/openmotion-game/references/taptap-h5-publish.md` 第 21 行（外部资料，作者没有实测） | 我们从游戏里截，竖屏可能要用户手机截 |
| 16:9 横图 | 至少 1920×1080，2 MB 以内，只能有游戏名一行字，不能是截图拼贴 | 我们做 |
| 实机视频 | 素材规则写必填，CLI 的模块标为可选，**待核**。需要提交时，录至少 15 秒的真实玩法。出处：OpenGame `d15b06e9` 的 `skills/openmotion-game/references/taptap-h5-publish.md` 第 24、47–54 行（外部资料，作者没有实测） | — |
| 简介 | 关键信息放在前 50 个字 | 我们写草稿 |

结论：单机、无内购的 H5 游戏，软著不一定是卡点。用户决定要上时，先建一个不公开的草稿，跑资质评估（见下文第 4 步），按服务端列出的必需项准备材料。评估是预检，正式提交会重新校验。

## CLI 步骤（用户决定要上时）

用户明确要发布到 TapTap 后再做。每个写操作先加 `--dry-run`，确认后用同样的输入和同一个 `--idempotency-key` 加 `--yes`。接受协议、实名认证、资质问答、提交审核都留给用户。不处理密码、验证码和 token，也不打印 CLI 输出的 token。

1. `taptap-cli version`；没装时用官方命令 `npm i -g @taptap/cli --registry=https://registry.npmjs.org/`，升级也重跑这条。不要用 `taptap-cli update` 或 `taptap-cli install`，原因见 [known-pitfalls.md](known-pitfalls.md)。官方 skill 已经内嵌在 CLI 里，用 `taptap-cli skills list`、`taptap-cli skills read <名称>` 读，不用另装。
2. 先跑 `taptap-cli auth status`。没登录时，先备齐本地包体、截图、商店图和实机视频，就绪后再跑 `taptap-cli auth login --no-wait --json`，立即把有效期 5 分钟的验证链接给用户。出处：OpenGame `d15b06e9` 的 `skills/openmotion-game/references/taptap-h5-publish.md` 第 109、118 行（外部资料，作者没有实测）。
3. `taptap-cli overview --json` 取 `developer_id`；数量为 0 说明还没入驻，请用户去 <https://developer.taptap.cn/> 入驻。
4. 建游戏：`app create --dev-id … --data '{"title":…,"category":…,"developer_role":"developer","package_type":"h5","is_level":false}'`，名称、分类由用户确认，`is_level:false` 要显式传。`create-app` 是它的别名，两个都能用。H5 备案在 `qualification save-h5-game-filing` / `submit-h5-game-filing`（非关卡 H5），H5 隐私声明在 `qualification prepare-privacy-scan` / `submit-privacy-review`，提交类命令都交给用户决定。建好后跑 `qualification preview-assessment --dev-id … --app-id … --data '{"app_features":{"package_types":["h5"],"is_internet_required":false,"has_in_app_purchase":false,"has_ai_content":…,"has_ip_authorization":false,"has_text_story_simulation":false,"release_intent":"launch"}}'`（只读，按这款游戏的实际情况填），把 `required` 的资质原样报给用户。
5. 预检：`upload-h5-package <zip> --app-id … --dev-id … --screen-orientation <0 横 / 1 竖> --dry-run`，`violations` 和 `warnings` 都要为空。
6. 上传：同一命令加 `--yes`。保存回执中的 `artifactId` 和 `h5VersionId`，有 `cliTaskId` 和 `h5PackageId` 也一并保存。读回失败或上传中断时，先用 `task +get` 核对原任务，或把 `artifactId` 作为 `artifact_id` 传给 `package-management get-h5-package-upload-status` 查解析状态。同一意图不重传。出处：OhMyGame `2919ddb` 的 `plugins/taptap/skills/taptap-h5-publish/SKILL.md` 第 98–109 行和 `plugins/taptap/docs/acceptance.zh-CN.md` 第 12–14 行（外部资料，作者没有实测）。
7. 绑定主包：先用 `app list-packages` 找到 `ready` 的 H5 候选。若 `package_slots.main` 不可用或缺 `expected` 快照，停止绑定。用读到的 `expected` 调 `app select-package`，快照过期就重新读，别用 `force` 覆盖。H5 只用 `main`，别用 Windows 或 Spark 槽。写完再用 `app list-packages` 读回，`current_bindings` 里 `main` 槽是这个版本才算绑好。出处：OhMyGame `2919ddb` 的 `plugins/taptap/skills/taptap-h5-publish/SKILL.md` 第 111–118 行及 `plugins/taptap/native/service.mjs` 的 `bind`，读回字段见 OpenGame `d15b06e9` 的 `skills/openmotion-game/references/taptap-h5-publish.md` 第 113、123 行（外部资料，作者没有实测）。
8. 传商店图：一次传一张，有限流（每秒 1 张、每分钟 10 张）。收到 HTTP `429` 时退避，再用同一个 `--idempotency-key` 重试该文件。出处：OpenGame `d15b06e9` 的 `skills/openmotion-game/references/taptap-h5-publish.md` 第 111 行（外部资料，作者没有实测）。
9. 填商店页：`app save-changes`，写完逐项读回。图片沿用上传回执的 `{url, info}`，`info` 的 `size`、`format`、`width`、`height`、`image_ave.rgb` 都要带齐，缺字段会报 HTTP `400`。账号未实名时，视频可能通过预检，但实际上传会报「上传视频用户未实名认证」。遇到这一错误，继续保存图片和文字，保留本地视频并记录待实名。出处：OpenGame `d15b06e9` 的 `skills/openmotion-game/references/taptap-h5-publish.md` 第 112、124–125 行（外部资料，作者没有实测）。
10. `app analyze-status` 看还有什么卡着提审，原样报给用户。`app +readiness` 会把缺的素材、没选的广告设置、要单独审的资质一起列出来。
11. 生成快照：`app prepare-review-snapshot`（只读），记下返回的 `revision` 和 `version_id`。
12. 预检：`app precheck-review --data @review-precheck.json`（只读，不算提审），上线方式 `release_schedule` 在这一步定下。结果分通过、内容未通过、暂时无法检查三种，原样报给用户。
13. 提审：用户明确说「预览通过，可以送审」后，才跑 `app submit-review --data @review-submit.json --idempotency-key <key> --yes`。`release_schedule` 要和预检时完全一样，返回的 `version_id` 要和快照一致。定时上线的时间要晚于当前 6 小时以上，否则报 400。协议同意和 `--yes` 是两回事，协议留给用户在后台点。预检通过不代表审核一定通过。

CLI 只认当前工作目录里的文件，先 `cd` 到放 zip 和图片的目录。预检干净只说明包结构对，不代表素材、资质和审核没问题。

已有关联游戏时，先核对当前账号下该游戏的 H5 能力。权限缺失或 H5 能力不可用时，停在原游戏，不新建重复游戏、不改包类型。出处：OhMyGame `2919ddb` 的 `plugins/taptap/skills/taptap-h5-publish/SKILL.md` 第 53–58 行（外部资料，作者没有实测）。

交付按 [known-pitfalls.md](known-pitfalls.md#toy-和-taptap) 的 TapTap 状态口径记录。

## 红线

不能做简单网页打包或套模板（审核规范 1.4 会拒）；不能诱导付费；现金奖励类不收录；和已有游戏重名会被拒。

游戏名称避免加「测试版」「AI 演示」等版本或演示后缀，可能被 `PREAUDIT` 拦。出处：OpenGame `d15b06e9` 的 `skills/openmotion-game/references/taptap-h5-publish.md` 第 18 行（外部资料，作者没有实测）。

### 2026.12.25 版要注意的

- **`app +publish-game` 是一条龙**：上传、绑定、提审，过审后立刻对玩家开放。平时按上面的步骤分开走；只有用户明确说「上传、提审、过审就上线」才用它，并先 `--dry-run`。
- 提审时可以选「审核通过后手动发布」，之后再用 `app publish-now` 上线。第一次上架建议选这个，给用户留最后一眼。
- H5 的小游戏广告开不开，提审前要由用户选一次；选过的不会被改。
- `development check` 能扫出 H5 里用错平台接口的地方（比如 `tap.getUpdateManager`），只看代码，不能代替真机。
- 普通小游戏的隐私声明改成了先存草稿、再单独提交（`qualification submit-privacy-review`）。我们走 H5，用的是隐私检测那条，不受影响。
- 装完 CLI 后仍然别用它自带的更新命令，升级用 npm。
