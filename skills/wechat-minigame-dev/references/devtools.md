# 原生小游戏调试

首次运行用 IDE 的「小游戏 → 导入」选择工程。确认窗口显示“小游戏模式”；提示缺少 app.json 时，核对工程入口 game.js、compileType、小游戏 AppID 与导入类别。游客原型可在 IDE 的小游戏导入表单选择游客身份；用 IDE 生成的配置保留 isGameTourist。CLI 返回 open 仅代表窗口已打开。

使用 [wechat-dev-skill](https://github.com/jiawei686/wechat-dev-skill) 的排查顺序和 [wechat-dev-mcp 小游戏工具](https://github.com/jiawei686/wechat-dev-mcp/blob/main/docs/MINIGAME_GUIDE.md)。没接这个 MCP 就跳过下面的自动化，直接在开发者工具的模拟器里手动操作验证。要用的话先接到你的助手里，再列工具，须有 game_touch、game_canvas_screenshot 和 check_health。作者接入时 npm 默认版 1.0.1 缺少小游戏工具，用的是上游提交 f357c6a 的 2.0.0。先检查你机器上的实际工具列表。

1. 在 IDE 开启服务端口，在独立测试副本上 launch；若工程已打开，可用官方 CLI 的 auto --project <绝对路径> --auto-port <空闲端口>，然后 connect 指定同一工程与端口。若 automator 仅握手，按上游指南使用该小游戏的 CDP 端点，或直接在 IDE 模拟器交互。check_health 之外再读取窗口尺寸或核实起始画面，避免把工具注册当作游戏就绪。
2. 从构建面板确认入口和编译结果；查调试器的首条异常和堆栈；按报错核对输出目录的脚本与资源；仅对联网步骤检查请求和响应。标明日志从何时开始采集。工具缺日志时打开对应 IDE 面板。
3. 用串行输入验证：获取开始画面、按下、拖动、松开、看角色位置和分数、碰撞后重开。每个状态变化用模拟器画面或游戏内可观察值验收。截图纯色时检查实际模拟器窗口或小游戏专用截图，触点偏移时核对模拟器缩放和逻辑像素。记录实际输入方式。

### macOS 原生 Canvas 的实测连接

在作者的 Mac（开发者工具 Stable 2.01.2510290）上，自动化端口能监听但没有可靠提供游戏画布。可在启动该测试用 IDE 时传入 NW.js 参数 `--remote-debugging-address=127.0.0.1 --remote-debugging-port=<空闲端口>`。调试端口只监听本机；已打开的普通实例需在方便时正常退出，再启动带参数的实例。用官方 CLI open 打开已导入的小游戏。读取该端口的 /json/list，在测试工程对应的窗口中选择 URL 路径为 /game/gamePage.html 的 webview；若同时有多个小游戏，先明确目标窗口。取其 webSocketDebuggerUrl，调用 connect({projectPath, cdpEndpoint})，再确认 check_health 的 projectType=game、cdpConnected=true。可用 game_canvas_screenshot 写 PNG，用 game_touch 依次传 tap 或 touchStart、touchMove、touchEnd。每次重新编译后重新发现端点。结束该 IDE 进程即关闭本次临时调试端口。
