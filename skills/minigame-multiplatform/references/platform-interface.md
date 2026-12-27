# 模板和统一平台接口

第 6、7 步读。给已有游戏加平台时，拿这里的接口和各平台实现做对照，不要求把已有游戏迁过来。

## 新建游戏

```bash
python3 <本 skill 目录>/scripts/new_game.py <新游戏目录> --slug <英文slug> --title <中文名> [--port <端口>]
cd <新游戏目录>
npm install
npm run dev
```

- 目标目录必须是新路径或空目录，否则拒绝并退出 1。生成后填写 `docs/DESIGN.md` 与 `docs/PROGRESS.md`，核对 `AGENTS.md`。
- 需要 Node.js 22.12 以上、Python 3.9 以上；打包脚本只用 Python 标准库。
- 开发服务器监听局域网，手机连同一网络用终端里的 Network 地址打开。地址后加 `?xhs` 用小红书假 SDK 跑，刷新就清空假存档。
- 端口别和别的游戏撞。模板默认 5291，同时做几款时用 `--port` 另选一个。

## 目录

```text
game.config.json        slug、中文名 title、devPort、orientation、wechatAppId、toyAuthorMid
src/core/               玩法：只能 import 平台接口类型
  text.ts               界面上所有文字，只能是中文和标点
  copy.ts               读取 text.ts
  round.ts              一局的规则和状态（示例：戳泡泡）
  game.ts               绘制、按钮、流程
src/platform/           各平台的壳
  types.ts              统一接口
  web.ts  xhs.ts  xhs-mock.ts  wechat.ts  toy.ts  taptap.ts
  audio.ts              共用音频端口
src/main.ts             网页、小红书、Toy、TapTap 的入口，按构建模式选壳
src/wechat-main.ts      微信入口
tools/                  打包和检查脚本（Python 标准库）
tests/                  Vitest 和 Python unittest
```

换成自己的玩法时，改 `src/core/` 下的 `round.ts`、`game.ts`、`text.ts`，平台层一般不用动。

## 接口要点（`src/platform/types.ts`）

| 成员 | 说明 |
| --- | --- |
| `host` | `'web' \| 'xhs' \| 'wechat' \| 'toy' \| 'taptap'`，只用于显示和统计，玩法不要按它分支 |
| `canvas`、`createCanvas(w, h)` | 屏幕画布和离屏画布，只用 Canvas 2D |
| `viewport()` | 逻辑宽高、dpr、四边安全区；微信顶部算上胶囊；Toy 在 App 里用平台给的安全区，网页端用 CSS 边距。安全区变化会触发 `onResize`，要重新排版 |
| `onResize`、`onPointer`、`onLifecycle` | 指针事件带 id 和逻辑坐标（和绘制坐标一致）；`hide` 时暂停，`show` 时重置计时 |
| `loadImage(path)` | 相对路径，例如 `sprites/gleam.png`；五个目标都从同一路径读 |
| `frame(cb)` | 下一帧 |
| `audio` | `unlock`、`setMuted`、`decode`、`play`；`pop()` 是示例音效，换玩法时改掉 |
| `storage.get/set` | 异步；读到 `""`、`null`、`undefined` 都返回 `null`；写失败返回 `false`，不抛异常，界面要提示「存档失败」 |
| `vibrate(level)` | `light`、`medium`、`heavy`，不支持时静默 |
| `social.can` | `rank`、`share`、`shareImage`、`postNote`、`rewardAuthor`、`follow`，调用前必须先看；排行榜周期看 `social.periods`。各平台开哪些见 [platform-features.md](platform-features.md) |
| `social.follow()`、`social.isFollowing()` | 只有 Toy 有。`follow()` 跳到作者的 B站主页，必须在点击处理里直接调用，前面不能有 `await`；`isFollowing()` 查不到时返回 `null`。作者 UID 填 `game.config.json` 的 `toyAuthorMid`，空着就不开 |
| `rules.shareReward` | 能不能给分享奖励 |

小红书的关注接口已经下线，容器自带关注入口；微信没有关注。所以 `can.follow` 只在 Toy 上可能为 true，而且不给奖励（要给就按 [platform-features.md](platform-features.md) 的奖励规则放在复活等环节）。

## 各平台实现

各壳打开哪些能力、给不给分享奖励，以 [platform-features.md](platform-features.md) 的「模板默认」为准，`tests/capabilities.test.ts` 按那张表断言。这里只记存档方式和实测状态。

| 壳 | 存档 | 实现要点 | 实测状态 |
| --- | --- | --- | --- |
| `web.ts` | localStorage | 能力都关 | 浏览器 |
| `xhs.ts` | 容器存储（不回退 localStorage） | 按客户端版本开能力；赞赏要传 `{ rewardAuthorEnabled: true }`；分享续玩每局最多一次 | 用假 SDK 测过；模拟器和真机未测 |
| `wechat.ts` | `wx.setStorageSync` | 只开右上角菜单分享 | 单元测试；开发者工具和真机未测 |
| `toy.ts` | 云存档的读写都能用时用云存档（不合规的 key 自动换成合法字符），否则退回 localStorage | 每项能力先过 `isSupport`；只对 307044 指数退避，最多重试 3 次；`follow()` 用 `navigate` 跳作者主页；安全区读一次再监听变化 | 单元测试覆盖 SDK 各分支；安全区用假 SDK 在 Chrome 里看过；**模板自己的包没在 B站 App 里测过** |
| `taptap.ts` | localStorage | 能力都关 | 浏览器打开解压后的包，**未实测平台** |

## 命令和产物

先运行测试和检查，再从表中选本次目标。仅全部四端都在范围内时用 `build:all`。

| 命令 | 产物 |
| --- | --- |
| `npm run test` | Vitest 加 Python unittest |
| `npm run check` | tsc、核心层禁用调用检查、界面文字英文检查 |
| `npm run build:web` | `dist-web/`，独立 Web 构建 |
| `npm run pack:xhs` | `dist-xhs/`、`release/<slug>-xhs.zip` |
| `npm run build:wechat` | `dist-wechat/`，直接导入开发者工具 |
| `npm run pack:toy` | `dist-toy/`、`release/<slug>-toy.zip` |
| `npm run pack:taptap` | `dist-taptap/`、`release/<slug>-taptap.zip`（内部是 `<slug>/index.html`） |
| `npm run build:all` | check 加四个平台全部出包 |

打包脚本的阈值见各 `platform-*.md`。脚本失败时修代码或资源，不改阈值；平台官方限制变了才改，并写进设计变更记录。

## 3D 游戏

模板只覆盖 Canvas 2D。3D 游戏的核心和平台壳照同样的分层写，微信版要加 DOM 适配器，见 [platform-wechat.md](platform-wechat.md)。
