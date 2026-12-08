# 鲸归功能取舍与 DSH 插件调研

核对日期：2026-12-08。以下参考实际开源代码；未在当前 DSH 中安装这些第三方插件，不承诺其宿主版本与本项目兼容。

## 可靠计时而不是逐秒保存

[dsh-plugin-pomodoro 的计时核心](https://github.com/atzx/dsh-plugin-pomodoro/blob/main/src/timer-core.js)将计时状态和运行行为分离，使用结束时刻与暂停余量。本项目借鉴这一思路：共伴轮次按绝对结束时间重算，页面刷新不重置；每秒显示更新不每秒写盘。实现为本项目自己的 `Focus.ts` 和 `FocusService.ts`，保留只有当前轮次的简单范围，不建立积分或排行。调研源码 blob 为 `9eae3eecb10ff776a07ab6fd703ea3311f74ecad`。

## 留下返回入口而不是读取所有聊天

[dsh-focus-overlay 的客户端模型](https://github.com/boogoo619/dsh-focus-overlay/blob/master/src/client/model.ts)使用消息顺序和回复完成状态组织紧凑工作上下文。本项目从中得到“离开以后能接着做”的启发；0.7 选择使用者手写的接续便笺，不直接读取主会话全文，也不声称自动识别真实任务完成。这样更容易核验来源与权限，但需要人补上一句话。调研源码 blob 为 `7f36b7676fa6bd502de7e98e0238e579859a8215`。

## 协作时少打扰

[deepseek-peak 的宿主入口](https://github.com/YMRYMR/deepseek-peak/blob/main/harness-plugin/src/index.ts)展示模型请求排队及状态提示的处理。本项目借鉴“请求协调比增加弹窗更有用”的判断，只在自己的活动中设置忙碌和安静条件；不拦截或替换宿主 `llm.stream`。共伴开始后，让主动问候、生活决策和天气模型提醒暂缓，显式点击和本地聊天仍由用户决定。

## 本轮选择与代价

本轮同时完成天气氛围、共伴续接和课程设计解释三个方向。它们共用当前宿主、实例事件和存档边界，没有再引入独立常驻进程或新的模型服务。最有价值的创新点是把“计划、表现、完成事实”区分清楚：窗景不冒充实时天气，翻书动作不冒充真实阅读，计时结束不冒充编码任务完成。

代价是本轮不自动概括主会话、不做跨设备同步、也不保证关闭应用时整点联网。已有任务阅读与设计建议由 Code Atlas 负责，小屋负责休息、共读与轻量续接，避免两个插件各自再造完整的代码智能体。

官方 [Slots](https://deepseek-harness.github.io/deepseek-harness/en/reference/subsystems/slots) 和 [Web Client](https://deepseek-harness.github.io/deepseek-harness/en/reference/subsystems/web-client) 文档用作总体参考。实际兼容性仍以项目锁定的 Desktop 2.0.16、DSH 0.2.0-rc.1、Cordis 4.0.4 源码契约和安装检查为准，不能从当前在线文档反推旧宿主必然支持。
