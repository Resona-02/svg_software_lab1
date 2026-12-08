# 鲸归 0.7 窗景与共伴验证记录

日期：2026-12-08。实现提交：`7a7c71d0481e61e164debc8d5ba72acd27649558`。版本引用：`whale-haven-v0.7.0-preview`。

**结论：自动检查、隔离浏览器交互和已安装包的真实 Desktop SDK 接口通过；本轮没有新的 DSH 原生窗口人工验收。** 因此按可安装预览交付，`desktopAcceptance: false`。原窗口未退出，旧版本及私人存档未用于这次验证。0.6 原生动作记录保留原范围。

## 自动检查

`npm run check:all` 全部通过；`npm run test:all` 的五组为：

| 范围 | 通过数 |
|---|---:|
| SVG CLI | 198 |
| VSCode 解析 | 10 |
| 早期 DSH SVG | 14 |
| Code Atlas | 84 |
| 鲸归 | 444 |
| 合计 | 750 |

零失败、零跳过。最终紧凑的共伴卡片样式另复跑 5 项 UI 测试和小屋类型检查；重复执行不另计入总数。包构建也通过。原始日志位于 `doc/verification/whale-atmosphere-*.txt`。

重点新增断言：日期匹配缓存、首次缺少今日缓存、跨上海午夜、手动预览/关闭；共伴暂停余量、绝对结束时间、重启到点一次结算、提前结束、重复请求、落盘失败、时钟倒退、备份恢复暂停；输入草稿不被迟到快照覆盖、隐藏页面停用显示定时器；窗景范围、太阳不被完全遮挡、雪帽、减少动态效果、切换与释放；镜头精确还原以及低画质保留真实累计时间。

先前审阅指出的 Code Atlas Adapter 错误、参数和订阅检查已经存在并在本轮回归：`extensions/dsh-code-atlas/test/remote-adapter.test.mjs` 验证所有单次返回方法的参数顺序、接收者和 false 值，错误封装/异常原样传递，流句柄不被提前消费且可释放。它们属于 84 项 Atlas 测试，不额外重复累计，也不代替桌面手动操作。

## 已安装包与原生 SDK

将最终本机 tgz 安装到新建的 `/private/tmp/whale-070-sdk-home` 独立环境，通过已安装文件挂载实际 Desktop 的 Cordis、Session、Typert 和 Gateway，使用虚构私有目录。原日常/0.6 小屋窗口保持原状。

通过房间/用量、布置取消、共伴便笺及开始/暂停/继续/结束、手选雪景和清除预设、本地聊天与主会话隔离、卸载后服务不可用。注册的原生方法共 8 个，这是方法数，不是再增加 8 项产品测试。记录在 `verification/whale-atmosphere-native-sdk.json`。

目标宿主 Desktop 2.0.16 / DSH 0.2.0-rc.1 / Cordis 4.0.4，SDK 检查进程 Node.js 24.16.0。安装软件依赖访问软件源；插件验证没有发出天气查询或模型请求。安装成功不证明其他宿主版本兼容。

## 独立浏览器预览

实际 `SceneHome`、`RoomScene`、`ThreeRuntime`、`WeatherBackdrop` 和 `FocusCorner` 在无窗口 Chrome 中运行，服务端为真实 WhaleEngine，使用新建虚构存档，关闭天气联网与模型。

检查了房间与近窗视角、晴/雨/雪/雷雨切换、保存便笺、开始/暂停/刷新恢复/继续/结束，以及 500px 窄屏；页面没有脚本异常，没有外部网络请求，没有横向溢出。记录在 `verification/whale-atmosphere-browser-check.json`。截图位于本地总包的 `screenshots/whale-haven/current/`；公开文档的窗景对照图只含窗口，不含角色原图。

![晴雨雪渲染对照 浏览器预览](discussion-assets/whale-weather-preview.png)

本轮没有把图片称为原生 DSH 截图。仍需在真实窗口人工复核前后端版本、原生字体/焦点、长按拖放和窄窗口操作。真实每日联网、天气模型提醒和其他付费模型没有再次在线验收；离线替身只证明约定下的参数和状态行为。

## 安装包与交付

最终两个 tgz 的字节数、SHA-256、原始角色来源哈希及 7 张本地预览截图哈希统一保存在 `whale-haven-atmosphere-verification.json`，打包时逐个复核。公开占位包与本机角色包的业务相同，素材模式不同；不将本机角色素材提交到公开 Git。

完整课程包按显式预览模式整合，保持 `preview: true`、`desktopAcceptance: false`，附加领域模型课件、本轮讨论报告和旧版证据。源码与提交逐文件比较，离线 Git 历史可恢复；不覆写旧版压缩包或已发布标签。
