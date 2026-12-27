# 戳泡泡小游戏模板

需要 Node.js 22.12 或更高版本、npm 和 Python 3.9 或更高版本。在 skill 根目录运行生成器，目标可以是新目录或已有的空目录。

```sh
python3 scripts/new_game.py ./my-bubbles --slug my-bubbles --title 浮光泡泡 --port 5291
cd my-bubbles
npm install
npm run dev
```

生成后按 [项目约定](AGENTS.md) 填入[设计](docs/DESIGN.md)和[进度](docs/PROGRESS.md)。出包先运行测试、检查，再选本轮目标命令。只有四端全选才用 `build:all`，独立 Web 包另建。

浏览器打开终端显示的地址。手机连同一局域网后使用 Network 地址。开发地址加 `?xhs` 可试小红书内存模拟器；刷新即清空模拟存档。项目名、中文标题、开发端口、方向及微信 AppID 在 `game.config.json` 配置。

| 命令 | 产物与用法 |
| --- | --- |
| `npm run test` | 运行 Vitest 和 Python unittest。 |
| `npm run check` | 检查 TypeScript、核心层平台调用和中文文案。 |
| `npm run playtest` | 构建网页包，用本机 Chrome 无头试玩一局并保存截图和 JSON 报告。 |
| `npm run build:web` | 将 `dist-web/` 放在静态服务器上试玩。 |
| `npm run pack:xhs` | 将 `release/<slug>-xhs.zip` 导入小红书小工具模拟器。根目录含唯一的 HTML 和经典脚本 `app.js`。 |
| `npm run build:wechat` | 在微信开发者工具中以「小游戏」导入 `dist-wechat/`。默认游客模式；正式项目优先取环境变量 `WECHAT_APPID`，其次取配置项 `wechatAppId`。 |
| `npm run pack:toy` | 可通过 HTTP 试玩 `dist-toy/`。Toy 发布包为 `release/<slug>-toy.zip`，入口位于根目录。平台实测和发布权限按当前项目核对。 |
| `npm run pack:taptap` | 将 `release/<slug>-taptap.zip` 用作 TapTap H5 包。解压后从 `<slug>/index.html` 试玩。平台未实测。 |
| `npm run build:all` | 执行检查，再出小红书、微信、Toy、TapTap 四个平台的包。 |

玩法与文案位于 `src/core/`。在 `text.ts` 的中文表中添加按钮和提示。浏览器、TapTap 及无 SDK 的 Toy 使用当前站点的本地存档；带 SDK 的 Toy 和小红书各自使用容器存档。微信使用原生存档，顶部预留胶囊区域。

验收 Toy 与 TapTap 解压包时通过 HTTP 分别打开，使用不同端口或独立浏览器上下文，避免同源路径共享最高分。分别用新档和重开验证。

自动试玩默认使用 390×844 竖屏和 20 秒时限。可以用 `npm run playtest -- --width 430 --height 932 --timeout-ms 25000` 调整，也可以用 `CHROME_PATH` 指定 Chrome 可执行文件的路径。每次运行的开始、过程、结算截图和 `report.json` 都保存在 `artifacts/playtest/` 下独立的运行目录。

接入社交功能时先查 `social.can`，排行榜周期取 `social.periods`。小红书的分享续玩每局限一次，SDK 返回成功表示已触发分享。赞赏入口需先在发布配置中启用，再向 `createXhsPlatform` 传入 `{ rewardAuthorEnabled: true }`。微信通过右上角菜单分享，游戏内分享按钮关闭，分享无奖励。
