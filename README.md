# 软件设计小组作业 · CLI、VSCode 与 DSH 插件

基于 [Resona-02/svg_software_lab1](https://github.com/Resona-02/svg_software_lab1) 的 Phase 1，交付插件式 SVG CLI、VSCode SVG 扩展，以及 DSH Code Atlas 和鲸归 3D 小屋。整包目录、安装步骤、设计模式与验收边界见 [完整作业说明](doc/complete-coursework-guide.md)。

本次将 **CLI、VSCode、Code Atlas 0.3.0 与鲸归 0.4.0 整合到一个完整作业 ZIP**，源码在 `feat/dsh-whale-haven` 分支，正式版本标签为 `whale-haven-v0.4.0`。准确提交、安装包哈希和整包验证见交付清单。原 0.2、0.3 归档与验收保留历史日期，不改写为新版证据。

`final` 保留 Phase 1，`p2-complete` 是历史 CLI / VSCode 补齐快照。原已发布的 `p2` 缺少 VSCode 源码，尚未改写；课程要求的 `p2` 标签交付仍需单独处理，完整 ZIP 不等于这一标签要求已完成。

**Code Atlas 0.3**：以任务为中心的只读代码审阅工作台，提供运行流程、设计取舍、小步重构计划及两次扫描间的文件变化核验。SVG 关系图保留为辅助视图；升级历史在 `feat/dsh-code-atlas`，本完整分支已包含其源码。适配本机 Desktop 2.0.16 / DSH 0.2.0-rc.1，使用独立 profile。见 [安装与使用](extensions/dsh-code-atlas/README.md)、[设计与后续方向](doc/code-atlas-v3.md)、[原生验收范围](doc/code-atlas-verification.md)。

**鲸归 0.4.0**：保留原角色、三维小屋、跳跃/躺床/哼歌、家具编辑、人格、聊天与来源记忆，新增自主看书、休息、看风景，以及有完成证据的每日小结和期限整理。小屋下方点“开启自主生活”先使用本地节律；AI 决策默认关闭，需展开设置、核对每日模型次数与 Token 预留并点击“保存生活设置”。模型选择只决定三种活动之一，实际到达与完成由程序核验。上海明日天气每天成功一次，失败最多补查两次，分别等待 15 分钟和 1 小时。见 [自主生活、日记与天气重试](doc/whale-haven-autonomous-life.md)、[0.4 验收记录](doc/whale-haven-autonomy-verification.md)、[安装与卸载](extensions/dsh-whale-haven/README.md)。

| 部分 | 代码 | 说明与验证 |
|---|---|---|
| VSCode 插件 | [extensions/vscode-svg](extensions/vscode-svg) | [安装、模式分析、复用评估与截图](doc/vscode.md)；SVG 文件旁的 `[]`、嵌套大纲、点击定位和编辑更新 |
| 插件式 CLI | [src](src)、[plugins](plugins) | [四个扩展点、架构图、ADR](doc/README.md)；stats/dir/box/标签、双装配和原子回滚 |
| DSH Code Atlas | [extensions/dsh-code-atlas](extensions/dsh-code-atlas) | [0.3 代码审阅与设计辅助](doc/code-atlas-v3.md)；浅/深色任务工作台、四种意图、快照路径比较、七个工具与源码核验 |
| 鲸归 / Whale Haven | [extensions/dsh-whale-haven](extensions/dsh-whale-haven) | [0.4 自主生活](doc/whale-haven-autonomous-life.md)；三维房间、自主活动、日小结、天气重试与既有人格/记忆 |
| 旧 DSH SVG 工具（附加） | [extensions/dsh-svg](extensions/dsh-svg) | [安装与实测说明](doc/dsh.md)；七个 SVG 会话工具，宿主版本与上述两个插件不同 |

## 获取与启动

```sh
git clone git@github.com:Resona-02/svg_software_lab1.git
cd svg_software_lab1
git checkout whale-haven-v0.4.0
npm ci
npm run setup:extensions
```

CLI 需要 Node.js 22.12+；完整测试建议 **Node.js 24.9+**，CI 使用 Node 24。各插件按宿主版本安装：

| 组件 | 目标宿主 |
|---|---|
| VSCode SVG | VSCode 1.95+；已保存的真实宿主验证使用 1.146.0 |
| Code Atlas 0.3 / 鲸归 0.4 | Desktop 2.0.16 / DSH 0.2.0-rc.1 / Cordis 4.0.4 |
| 旧 DSH SVG 工具 | DSH 0.2.2-rc.5 / Cordis 4.1.0 / Node.js 24.9+；不要混装到上述旧版 Desktop |

CLI：

```sh
npm run cli
# 或先 build 后运行两种装配
npm run build
node dist/src/main.js
node dist/src/main.js --config plugins.config.json
node dist/src/main.js --builtin-only
```

```text
dir
init 800 600
create box n1 120 100 160 60 "开始"
create box n2 520 100 160 60 "处理数据"
create line arrow1 280 130 520 130 black
group flowchart n1 n2 arrow1
set n2 fill #f5a623
set n2 label "处理数据 v2"
undo
stats
tree
save flowchart.svg
```

VSCode：运行仓库里的 **Run SVG Extension** 调试配置（F5），或生成并安装 VSIX。示例工作区为 `extensions/vscode-svg/examples`，以文本编辑模式打开 example.svg，在 Explorer 展开“大纲”。

DSH：Code Atlas 与鲸归的独立测试环境安装命令分别见 [Atlas README](extensions/dsh-code-atlas/README.md) 和 [鲸归 README](extensions/dsh-whale-haven/README.md)。旧 SVG 工具可用 `npm --prefix extensions/dsh-svg run demo` 离线回放，不需要 API key。

## 验证和交付

```sh
npm run check:all
npm run test:all
npm run verify
npm run verify:extensions
npm run package:extensions
npm --prefix extensions/vscode-svg run test:vsix
npm --prefix extensions/dsh-svg run verify:package
```

本轮类型检查、分组测试数量、安装包与原生操作范围统一见 [0.4 验收记录](doc/whale-haven-autonomy-verification.md)。历史 VSIX 的 14 项真实 VSCode 宿主检查保留其 2026-11-30 日期，与 Node 测试分开统计；本轮没有把它们冒称为重新验收。宿主测试会启动临时编辑器窗口，Linux CI 使用 `xvfb-run -a`。

0.2 的移动、拖放、布局及卸载，0.3 的生活动作、窗景及一次天气查询，分别保留在对应历史记录中。低功耗 / 二维切换的浏览器和离线覆盖不当作本轮原生手工覆盖；系统屏幕选择的历史实测为不支持。0.4 的自主模型适配使用离线流替身，**本轮付费模型调用为 0，尚未验证真实供应方的自主决策效果**。Atlas 与 VSCode 的原生截图沿用注明日期的历史验收。天气属于独立网络服务，无模型调用不等于没有天气请求。

- [验收总表](doc/verification.md)：测试、安装包检查和截图证据。
- [AI 协作检查与修正](doc/ai-review.md)：逐项记录对生成方案的检查。
- [Git 插件接入证据](doc/extension-proof.md)：box A/B 独立接入提交，核心与既有插件零改动。
- [可回放 CLI 会话](doc/transcript/README.md)：对照 final，代码与配置装配逐字节一致。
- [指标](docs/metrics/README.md)：CLI 与 VSCode/DSH 分开统计，脚本从 Git 历史生成。

最终交付为一个总包：完整已提交源码、CLI 编译结果、VSIX、Code Atlas 与鲸归 0.4 的安装包、示例、文档、当前/历史截图、课程资料及 Git 历史。私有存档、凭据、依赖和缓存不打包；含角色素材的总包仅供本次本机交付，不公开上传。

整合使用 [通用整包脚本](scripts/package-integrated-coursework.py)：以新版本已验收的小屋归档作为内部构建输入，从旧完整包白名单保留其他安装包及课程资料，再核对源码与 Git、重新构建 CLI、检查两种装配及完整校验值。源码文档保持与提交一致，旧 0.3 证据按原义归档。旧完整 ZIP 保留，输出采用新文件名；使用方式见脚本开头和完整作业说明。

历史命令 `npm run package:assignment` 只生成早期 CLI / VSCode / 旧 DSH SVG 三部分交付；`package:coursework` 保留早期清单打包流程。二者不能直接代替本次经过验证的新版本完整整合包。
