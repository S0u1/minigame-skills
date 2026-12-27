# 小红书小工具

平台资料核实到 2026-12-27（线上文档标注最后更新 12-26）。动手和送审前，先拉 <https://miniapp-sandbox.xiaohongshu.com/minitool/doc> 核对，以线上文档为准。打包细则以 `minitool-zip-builder` 为准。功能开不开看 [platform-features.md](platform-features.md)。

## 单款换成合集

原地换成合集可行：用原来那款的 appId 送新版本，连名字、图标、简介一起换，作者这样过审过。存档键和榜位编号要沿用，老玩家的记录才接得上，上线后要用老账号点开核对一次。换成合集后，老笔记点进来先到选择页，宣传文案要跟着改。

## 2026-12 的新规（更新老作品前先看）

- **没勾的权限会被拦**：2026-12-22 起，小工具调用了送审时没勾选的权限就会被拦截，**已上线的作品也算**。补救办法是勾上权限、送一个新版本。能勾的有五项（2026-12-27 用 `redapp config` 查到）：相册照片与视频 `photos`、摄像头 `camera`、麦克风 `microphone`、位置 `location`、用户头像和昵称 `apiCloudStore`。
  - 送审前按代码逐项对：存相册勾 `photos`，排行榜勾 `apiCloudStore`。勾了哪些记进发布日志，因为 `redapp status` 的回执里没有已勾的权限（2026-12-27 实查）。
- **关注状态查询要下线**：2026-12-31 起逐步下线，之后一律返回「已关注」，也不影响真实关系。凡是「关注后解锁」的写法都会失效或白送，要从包里拿掉。右上角自带的关注入口不受影响。

## 运行时

- 离线 H5，跑在小红书 App 的 WebView 容器里。**完全不能联网**，所有资源必须打进 zip。
- 官方文档（2026-12-03 读）写的系统门槛是 Android 10 以上、iOS 18.4 以上。构建的兼容目标仍按 `minitool-zip-builder` 的 Chrome/WebView 61：交付的 JS 最高用 ES2017，不用 module 脚本，入口是普通的 `<script src>`，不能 eval、不能内联脚本、不能用 WebAssembly。
  - 检查产物里的可选链 `?.`、空值合并 `??`、省略异常变量的 `catch {}`、对象展开、类字段（含私有字段）、逻辑赋值（如 `??=`）。转译这些语法，移除或改写正则后行断言和 Unicode 属性转义（`\p{...}`、`\P{...}`）。出处：OpenGame `d15b06e9` 的 `skills/openmotion-game/references/xiaohongshu-minitool-publish.md` 第 19、32 行（外部资料，作者没有实测）。
  - 语法转译后，仍要检查运行时 API。用到 `globalThis`、`Array.prototype.flat` / `flatMap`、`Object.fromEntries`、`Promise.prototype.finally`、`Promise.allSettled`、`String.prototype.replaceAll`、`Object.hasOwn` 时补 polyfill 或改写。`DecompressionStream`、`structuredClone`、`ResizeObserver` 用兼容实现替代。CSS 的 `aspect-ratio` 和 flex `gap` 要 Chrome 84，改用百分比 padding 盒子和 margin。出处：OpenGame `d15b06e9` 的 `skills/openmotion-game/references/xiaohongshu-minitool-publish.md` 第 30–34 行（外部资料，作者没有实测）。
- 存储走容器接口，不回退到 localStorage。iOS 读不存在的 key 返回 `""`，见 [known-pitfalls.md](known-pitfalls.md)。
- SDK 在 `window.xhs.miniTool`。客户端版本从启动参数 `miniToolEnv.buildVersion` 读，除以 1000 后和下表比较。
- 2026-12-03 文档新增的两项，模板都没用：
  - 静态资源外移（9.53.3 起）：把较大、非首屏的图片和字体作为独立文件放进包根目录的 `assets/`，平台会把它们移出主包按需取回。上传的 zip 里仍要带全；只对新发布的版本生效；内联成 base64 的不参与。不保证离线可用，页面要准备加载失败的占位。首屏必需的小图放在 `assets/` 外面。包体吃紧时可以考虑。
  - Worker（9.53 起）：只能用包内的 classic 脚本，同时最多一个，页面隐藏 30 秒会被回收。
- 网页的传感器接口（加速度计、陀螺仪、朝向）被禁用了。倾斜类玩法要用平台的陀螺仪接口（见下表），在网页壳里调好的传感器代码在小红书里不能直接用。

## 能力

| 能力 | 客户端版本 | 说明 |
| --- | --- | --- |
| 存储 | 9.46 起 | 必须用它；读到 `""` 当作没存 |
| 窗口和安全区 `getWindowInfo` | 9.49 起 | 顶部要让开右上角胶囊 |
| 振动 `vibrateShort` | 9.50 起 | 模板限制了 80 毫秒内只振一次 |
| 陀螺仪 `startGyroscope`、`onGyroscopeChange` | 9.50 起 | 返回角速度（rad/s），不是姿态角；采样 60 ms 或 200 ms；页面隐藏时暂停。模板没接 |
| 排行榜 | 9.51 起，内测 | 5 个榜位，日、周、月、总榜，返回前 100 名；分数 ±1,000,000，超了报 1004；送审时「高级能力」和「用户头像和昵称」两处都要有，没勾报 1005，命令行出的预览码没开通榜单、报 10003，两种都隐藏入口；榜单没就绪报 2002，有限次退避，别当空榜；`getMyRank` 先看 `status`，500 名以外返回 `OVER_LIMIT`，名次和分数都是空；每个接口 150 QPS，超了报 2009 |
| 分享卡片和图片 | 9.53 起，只在全屏时可用 | 每人每天每个小工具最多拉起 10 次，带不了参数；接口正常返回只说明拉起了分享，玩家可能取消，也确认不了发出去了。传进去的图只用于站内私信，站外渠道用平台截的页面海报 |
| 写笔记 `postNote` | — | 可以直接带图；成功只代表玩家在发布页点了发布 |
| 赞赏 `rewardAuthor` | 9.533 起，内测 | 要平台先给小工具开通；显示自定义入口前先查发布配置里的赞赏开关 |
| 关闭挽留 | 9.533 起 | 要先开通赞赏 |
| 屏幕常亮 `setKeepScreenOn` | 9.55 起 | 游戏中传 true，结束传 false；Web 的 Wake Lock 被禁用 |
| 云存档 | 9.51 起，内测 | 按 collection 存 JSON 对象，单条不超过 64 KB，一批最多 100 条；没授权报 1006，要隐藏入口；每个接口 150 QPS；官方说别当唯一的存档。模板没接 |
| 关注作者 | **2026-11-30 已下线** | 不接，容器右上角自带关注入口 |
| 存视频和实况图 `saveMediaToPhotosAlbum` | 实况图 9.56 起 | 可以把图片和视频混着批量存；相册权限被拒时整批失败 |
| 付费（玩家花钱用） | 看账号有没有开放 | 送审时设价格，资格和价格区间以 `redapp config` 返回为准。收不收费只能用户定 |
| 广告 | 没有 | — |

模板的 `xhs.ts` 按上表的版本号设置 `can`。开发时在地址后加 `?xhs` 用假 SDK 跑，假 SDK 不进构建产物。

## 打包

`minitool-zip-builder` 没有公开的安装命令，也查不到最新版本号。官方要求每次从创作服务平台的小工具上传页，完整复制第一步的改写口令，按口令下载当前版本，不要沿用手工存下的旧口令（能力清单 §01 和 FAQ，2026-12-27 读）。口令要用户登录后复制。

```bash
npm run pack:xhs
python3 <minitool-zip-builder 目录>/scripts/audit_artifact.py <release/slug-xhs.zip 或 dist-xhs>
```

- 产物：`dist-xhs/` 和 `release/<slug>-xhs.zip`；zip 根目录直接是 `index.html` 和 `app.js`。
- 限制：zip 超过 2 MiB 警告，超过 10 MiB 失败；解压后合计不超过 30 MiB；只允许白名单里的扩展名，不能有隐藏文件和软链接。
- 文本预算按解压后的字节数算：单个 `.html`、`.css`、`.js`、`.json` 文件 ≤ 2 MiB，这四类文件合计 ≤ 5 MiB。单段 Base64 音频解码后保持 < 1 MiB。出处：OpenGame `d15b06e9` 的 `skills/openmotion-game/references/xiaohongshu-minitool-publish.md` 第 18、23 行及 `studio/src/super-agent/gamePublish/gamePackage.ts` 的 `evaluateXiaohongshuChecks`（外部资料，作者没有实测）。
- **音频文件可以直接进包**：官方文档（2026-12-27 读）列明 `.mp3`、`.m4a`、`.aac`、`.wav`、`.mp4` 可随 zip 上传，用包内路径引用。以前记的「独立音频会被拒收」来自外部资料，作废。`data:` 和 `blob:` 的音视频仍被拦，`.ogg`、`.glb` 不在允许的清单里。作者还没有传过带独立音频的包，第一次用要先出预览码试；Web Audio 合成和「base64 放进 `.js` 再解码」两种老办法照样能用。
- 允许的文件类型以外的一律别放：`.html`（只能有一个）、`.css`、`.js`、`.json`、`.png`、`.jpg`、`.jpeg`、`.gif`、`.webp`、`.svg`、`.woff`、`.woff2`，加上面几种音视频。
- **包内文件不超过 200 个。** 超了平台直接拒收，`redapp preview` 报 `API_REJECTED 代码包文件数量超过 200 个上限。请删除不必要的文件，精简至 200 个文件以内后重新打包上传`（2026-12-04，redapp 1.0.6，正式环境实测）。`minitool-zip-builder` 的两个审计脚本（`.py` 和 `.mjs`）都不查文件数，超了照样报 PASS；模板的 `pack:xhs` 超过 200 个直接失败。精灵图多的游戏怎么减，见 [known-pitfalls.md](known-pitfalls.md)。

## 上架

1. 账号：个人身份能上。小工具还在内测，入口要平台开放。
2. 上传、预览：交给 `redapp-cli`。上传 zip 后出手机预览码，用户在安卓和 iOS 上都扫一遍。每次预览平台都给一个新的 appId，旧码作废；它和正式作品的 appId 不是一回事，送审和查状态别用错。预览环境没有排行榜，榜单只能上线后再看。
3. 送审：用户明确说「预览通过，可以送审」后再送。
   - 用 CLI 送审：先 `--dry-run` 拿到确认码给用户看，用户说通过再带码提交（作者这样过审过）。
   - 排行榜从 `redskillhub-upload` 1.0.7 起也能用 CLI 送：送审文件里 `advancedAbilities` 和 `authorizations` 两个列表都写上 `apiCloudStore`。这两个列表是整份替换，漏写的权限等于取消。**这条路作者还没实际走过**，走不通就用网页。
   - 走创服平台网页「更新版本」时：勾上高级能力，勾《小工具发布安全规范》前面的小方框（点文字只会打开协议页，CLI 代替不了这一步），「所需权限」和代码实际用到的一致。
   - 每次出预览码前，把付费、赞赏、排行榜、AI 对话四项的现状告诉用户，由用户定，不替用户开。
   - 网页表单没有权限要申请时，在「所需权限 *」手动选「不需要权限」。留空会让「发布小工具」按钮一直置灰。出处：OpenGame `d15b06e9` 的 `skills/openmotion-game/references/xiaohongshu-minitool-publish.md` 第 24 行（外部资料，作者没有实测）。
4. 审核：作者有一次送审约 11 分钟通过，不代表每次都这么快。
5. 名称、简介最多 14 字。图标和封面在送审前上传。
   - 网页表单还要填版本号和场景标签。3:4 封面四周各留约 8–10% 的同色背景边距，上传后确认裁剪框没有切掉顶部文字。出处：OpenGame `d15b06e9` 的 `skills/openmotion-game/references/xiaohongshu-minitool-publish.md` 第 24 行（外部资料，作者没有实测）。
6. 每次预览和送审记一条：包的提交号、大小、校验值、预览 appId、当时的状态。命令的原始记录放在 `~/Library/Application Support/redapp-cli/<项目>/<slug>-release-<日期>/`，里面有 preview.json 和提交记录，查进度用 `redapp status`。

## 红线

不能联网，不能内联脚本和 eval；AI 生成的内容要过内容审核；没有广告和内购，整个小工具能不能设成付费看账号资格。分享换奖励可以做，作者做过并过审；关注换奖励不能再做，见上面「2026-12 的新规」。
