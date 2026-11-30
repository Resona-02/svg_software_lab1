# 大肥鱼 3D 小屋 0.2.0 验证记录

日期：2026-11-30。实现提交 `a7cb892dade31af9a854a95c77af69fd14ed19a4`，分支 `feat/dsh-whale-haven`。安装包哈希、场景路径及验证边界见 [机器可读记录](whale-haven-3d-verification.json)。

本版在原 whale-haven profile 安装、卸载并重装本机角色包，完成下列原生主路径。公共包不含角色图片，其资源排除与构建单独检查；低画质及二维切换使用相同真实组件的浏览器预览和离线测试验证，未声称这两项已经做完原生手工覆盖。

## 自动检查

| 分组 | 通过 | 范围 |
|---|---:|---|
| CLI | 198 | 既有 Phase 1/2 回归 |
| VSCode SVG | 10 | 大纲解析等既有检查 |
| DSH SVG | 14 | 既有会话工具检查 |
| Code Atlas | 84 | 既有分析、服务与界面检查 |
| Whale Haven | 162 | 领域、导航、存档、预算、原生适配、订阅、界面与资源生命周期 |
| 合计 | **468** | 0失败、0取消、0跳过 |

前3组即原有222项，连同Code Atlas共306项回归；不是把历史通过数当成本轮结果。各组类型检查通过，CLI字节输出和扩展差异契约通过。原始日志见 [鲸归162项](verification/whale-3d-tests.txt)、[类型检查](verification/whale-3d-typecheck.txt)、[CLI](verification/whale-3d-cli-regression.txt)、[VSCode](verification/whale-3d-vscode-regression.txt)、[DSH SVG](verification/whale-3d-svg-regression.txt)、[Atlas](verification/whale-3d-atlas-regression.txt)。本轮未重做 VSCode 的鼠标验收。

新增覆盖包括：连续扫圆防擦墙、门洞路线、保存失败原子性、请求去重及重启不续跑、恢复时的写屏障、编辑基线隔离、完整人格预算、持久预留先于分发、实际/未知计量、取消与断流、UTC跨日、旧用量桥接、页面及纹理释放、隐藏停止动画、抽屉草稿保留、屏幕晚到回调释放。场景RPC额外字段过滤的回归来自真实长按放下暴露的问题。

## 真实 DSH 验收

宿主为 Desktop 2.0.16 / DSH 0.2.0-rc.1 / Cordis 4.0.4，使用原 `/private/tmp/whale-dsh-home` 与 `whale-haven` profile。没有新建另一套 profile 或工作树。

| 路径 | 结果 |
|---|---|
| 侧栏打开房间，原生加载场景与本机角色资源 | 通过；原生加载 client.scene.js，未依赖CDN |
| 前后端版本及环境状态 | 0.2.0一致，显示whale-haven；当前模型deepseek-flash，无活动模型请求 |
| 旋转、缩放、重置镜头 | 通过；画面实际改变 |
| 点击地板行走、跨门洞到阳台、本地热点完成 | 通过；角色实际位移，到达后才发出本地休息通知 |
| 停止路线、完成后清除进行中状态 | 通过；不残留“正在走过去”及停止按钮 |
| 旋转、撤销、保存、取消布置 | 通过；用户已保存的贝壳摆放保留 |
| 重新布置的撤销边界 | 通过；新事务撤销禁用，添加后可撤销，回基线后恢复“尚无改动” |
| 原地长按放下 | 通过；额外facing字段不会进入严格RPC |
| 跨位置长按拖放 | **用户协助手工确认成功**，另有2条已提交drop完成事实；未伪称自动工具完成连续手势 |
| 关闭并重新打开聊天抽屉 | 通过；未发送的验收草稿保留，随后已清除；没有模型调用 |
| 小屋隐藏重复角落伙伴，回编程页恢复 | 通过；避免重复挂件覆盖操作区 |
| 卸载后入口、挂件与服务释放 | 通过；原生入口/挂件消失，8个RPC卸载后不可用 |
| 重装保留人格、分支与旧布局 | 通过；人格v1/v2仍在，当前v2，原3份文档校验值一致 |

[已安装tgz的原生SDK检查](verification/whale-3d-installed.json)使用独立虚构验收数据，不在用户主存档里生成测试聊天。[原始文档保留检查](verification/whale-3d-preservation.json)只记录校验结论，未公开私人正文。

标准画面的一次原生状态采样约60fps、214次绘制，不能当作所有机器的性能保证。浏览器低功耗采样105次绘制，只说明本次场景减少阴影等工作量。

真实角色截图保存在本机角色交付包的screenshots/；角色图片没有明确公开分发许可，因此不放入公开Git。公开可查看的原生卸载证据：

![真实卸载后没有入口或挂件](images/whale-3d-native-uninstalled.jpg)

## 一起看：实际降级

在原生界面点击“选择共享窗口”，当前宿主返回 `NotSupportedError`；页面显示“当前 DSH 窗口不支持系统屏幕选择。可以改用字幕或链接共读”。没有打开屏幕选择器、没有取得帧、没有传输帧，也没有模型评论调用。

这是当前已安装旧宿主的实测结果，不推广为所有版本均不支持。现阶段可以导入字幕、文字或视频链接；仅有链接不能声称看过视频画面。

## 响应式和降级预览

下图复用真实WhalePage/Controller/Engine/RoomScene，只有虚构存档、无模型连接、公共占位角色。它们是本机浏览器预览，**不是DSH截图**。

| 视口 | 结果 |
|---|---|
| 1366×768 | 三维房间、镜头、热点与底部聊天分区可用 |
| 1920×1080 | 场景和侧抽屉并排；截图内容区1910像素宽，另有浏览器滚动条 |
| 390×844 | 图标导航及全宽抽屉，无水平溢出，画布实例保持 |
| 2D与低功耗 | 实际切换、保留热点；可重试恢复3D |

![1366宽度预览](images/whale-3d-preview-1366.jpg)

![窄屏聊天抽屉](images/whale-3d-preview-390-chat.jpg)

![二维回退预览](images/whale-3d-preview-2d.jpg)

## 设计与未承诺的范围

[职责与模式说明](whale-haven-3d-design.md)解释Adapter、Observer、Command与对象组合；[阳台热点扩展](whale-haven-hotspot-extension.md)及提交 `b1e2956` 展示只新增Provider和注册项，不修改聊天、记忆或渲染核心。房间记录校验位于纯领域模块，备份不反向依赖宿主服务。

本轮没有新增真实模型调用，不能证明供应方可用、在线人格效果、真实账单或视觉理解。没有接入QQ或外部管家程序，没有把私人存档/凭据放入Git或ZIP。原课程及Code Atlas保留原职责。

使用步骤见 [上手指南](whale-haven-3d-quickstart.md)，详细安装/卸载见 [插件README](../extensions/dsh-whale-haven/README.md)。
