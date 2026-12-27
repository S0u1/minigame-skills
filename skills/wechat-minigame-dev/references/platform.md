# 引用与查询

- **工程骨架**参考 [Bootstrap 的工作流](https://github.com/binyuli/wechat-minigame-bootstrap-skill/blob/master/SKILL.md)。随包 starter 为独立实现，可直接复制。需要后端或云开发时再扩展。
- **wx API 与类型**查 [wx-minigame-helper](https://github.com/VaJoy/wx-minigame-helper/tree/main/skills/wx-minigame-helper)。在 references 搜接口全名，在 scripts/types 核对参数和回调。已安装该助手时优先本地检索；独立使用本 Skill 时也可直接查[微信小游戏 API](https://developers.weixin.qq.com/minigame/dev/api/)。涉及基础库版本、开放条件以微信当前文档为准。
- **可运行的官方例子**来自 [minigame-demo](https://github.com/wechat-miniprogram/minigame-demo)。按问题打开对应目录的实现，先摘出 API 调用及成功/失败路径，再接入自己的游戏。导入整套官方工程需要自己的小游戏 AppID，云功能还需按仓库说明配置。

| 开发任务 | 查找入口 |
| --- | --- |
| 帧循环、画布和绘制 | [官方 rendering 示例](https://github.com/wechat-miniprogram/minigame-demo/tree/master/miniprogram/js/api/rendering)，查 wx.createCanvas |
| 存最高分、缓存资源 | 简单数值查 wx.getStorageSync / wx.setStorageSync；文件操作查[官方文件示例](https://github.com/wechat-miniprogram/minigame-demo/tree/master/miniprogram/js/api/storage-fileSystem) |
| 声音、网络、广告 | [媒体](https://github.com/wechat-miniprogram/minigame-demo/tree/master/miniprogram/js/api/media)、[网络](https://github.com/wechat-miniprogram/minigame-demo/tree/master/miniprogram/js/api/network)、[广告](https://github.com/wechat-miniprogram/minigame-demo/tree/master/miniprogram/js/api/AD) |
| 触摸和前后台 | 查 wx.onTouchStart / onTouchMove 的 clientX、clientY，以及 wx.onHide / wx.onShow |

## 查接口版本与性能问题

接口不确定时先在 [wechat-dev-docs 的小游戏导航](https://github.com/Zacklinkk/wechat-dev-docs-skill/blob/main/skill/wechat-dev-docs/maps/minigame.md) 按完整接口名或功能找官方页面。只读取该页，核对签名、最低基础库和平台限制，并记录验证所用基础库。文档索引与当前官方页面冲突时采用当前官方说明。

参考 [weixin-game-skill 的适配与性能实践](https://github.com/wukaikailive/weixin-game-skill)。触控偏移先比对窗口逻辑尺寸、画布 backing store 和像素比，在两种宽高比上检查四角。掉帧先在能复现的关卡采样：大量短命对象且伴随回收尖峰时尝试复用对象；静态图层反复重绘时尝试离屏缓存。每次改一处，用同场景比较帧耗时与内存，模拟器和设备分别记录。
