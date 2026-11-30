# 软件设计小组作业 · CLI、VSCode 与 DSH 插件

基于 [Resona-02/svg_software_lab1](https://github.com/Resona-02/svg_software_lab1) 的 Phase 1，交付插件式 SVG CLI、VSCode SVG 扩展，以及 DSH Code Atlas 和鲸归 3D 小屋。整包目录、安装步骤、设计模式与验收边界见 [完整作业说明](doc/complete-coursework-guide.md)。

本次完整源码在 **`feat/dsh-whale-haven` 分支**；此前包含小屋 0.2 的综合交付使用 `coursework-complete-2026-11-30-r1` 标签；本次小屋升级单独交付为 `whale-haven-v0.3.0`。`final` 保留 Phase 1，`p2-complete` 是历史 CLI / VSCode 补齐快照。原已发布的 `p2` 缺少 VSCode 源码，尚未获授权改写；因此课程要求的 `p2` 标签交付仍需处理，不能把新压缩包等同于这一标签要求已完成。

**Code Atlas 0.3 在 `feat/dsh-code-atlas` 分支**：以任务为中心的只读代码审阅工作台，提供运行流程、设计取舍、小步重构计划及两次扫描间的文件变化核验。SVG 关系图保留为辅助视图。适配本机 Desktop 2.0.16 / DSH 0.2.0-rc.1，使用独立 profile。见 [安装与使用](extensions/dsh-code-atlas/README.md)、[本次设计与后续方向](doc/code-atlas-v3.md)、[实际验收范围](doc/code-atlas-verification.md)。

**鲸归 0.3.0**：三维生活小屋、可移动角色与家具、聊天抽屉、人格版本、可回溯记忆、问候与学习收件箱。已完成文档列明的 DSH 原生主路径验收，跨位置长按拖放由使用者实际确认。本次新增点击跳跃、床边躺下、窗边哼歌，以及上海明日天气和五种窗景。见 [生活互动与天气](doc/whale-haven-life-interactions.md)、[安装与卸载](extensions/dsh-whale-haven/README.md)；历史 0.2 验收保留在 [三维小屋验收](doc/whale-haven-3d-verification.md)。

| 部分 | 代码 | 说明与验证 |
|---|---|---|
| VSCode 插件 | [extensions/vscode-svg](extensions/vscode-svg) | [安装、模式分析、复用评估与截图](doc/vscode.md)；SVG 文件旁的 `[]`、嵌套大纲、点击定位和编辑更新 |
| 插件式 CLI | [src](src)、[plugins](plugins) | [四个扩展点、架构图、ADR](doc/README.md)；stats/dir/box/标签、双装配和原子回滚 |
| DSH Code Atlas | [extensions/dsh-code-atlas](extensions/dsh-code-atlas) | [0.3 代码审阅与设计辅助](doc/code-atlas-v3.md)；浅/深色任务工作台、四种意图、快照路径比较、七个工具与源码核验 |
| 鲸归 / Whale Haven | [extensions/dsh-whale-haven](extensions/dsh-whale-haven) | [0.3 三维小屋](doc/whale-haven-3d-quickstart.md)；三分区、家具编辑、人格、检查点分支与带来源学习 |
| 旧 DSH SVG 工具（附加） | [extensions/dsh-svg](extensions/dsh-svg) | [安装与实测说明](doc/dsh.md)；七个 SVG 会话工具，宿主版本与上述两个插件不同 |

## 获取与启动

```sh
git clone git@github.com:Resona-02/svg_software_lab1.git
cd svg_software_lab1
git checkout feat/dsh-whale-haven
npm ci
npm run setup:extensions
```

CLI 需要 Node.js 22.12+；完整测试建议 **Node.js 24.9+**，CI 使用 Node 24。各插件按宿主版本安装：

| 组件 | 目标宿主 |
|---|---|
| VSCode SVG | VSCode 1.95+；本次真实宿主检查使用 1.146.0 |
| Code Atlas 0.3 / 鲸归 0.3 | Desktop 2.0.16 / DSH 0.2.0-rc.1 / Cordis 4.0.4 |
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

0.2 综合交付时 468 项 Node 测试通过；0.3 小屋升级后的最新数量与逐项范围见 [生活互动验收记录](doc/whale-haven-life-verification.md)。另有新构建 VSIX 在真实 VSCode 宿主中的 14 项检查通过；它们不计入上述 468 项。宿主测试会启动临时编辑器窗口，Linux CI 使用 `xvfb-run -a`。

鲸归原生验收覆盖安装、页面、移动、编辑、草稿保留及卸载恢复；低功耗 / 二维切换仅在真实组件浏览器预览和离线检查中验证。本机系统屏幕选择返回不支持，没有采集或上传画面。本轮整包验证没有新增模型调用，具体历史在线验证范围以各版记录为准。

- [验收总表](doc/verification.md)：测试、安装包检查和截图证据。
- [AI 协作检查与修正](doc/ai-review.md)：逐项记录对生成方案的检查。
- [Git 插件接入证据](doc/extension-proof.md)：box A/B 独立接入提交，核心与既有插件零改动。
- [可回放 CLI 会话](doc/transcript/README.md)：对照 final，代码与配置装配逐字节一致。
- [指标](docs/metrics/README.md)：CLI 与 VSCode/DSH 分开统计，脚本从 Git 历史生成。

完成构建、验证并提交源码后，运行 `npm run package:coursework -- --local-extras` 生成四部分总交付包。总包含已提交源码、CLI 编译结果、VSIX、两个主要 DSH 安装包、示例、文档、截图及版本历史；本机附加资料含角色素材和课程文件，仅供本次本地交付。依赖、私有存档与凭据不打包。

历史命令 `npm run package:assignment` 只生成早期 CLI / VSCode / 旧 DSH SVG 三部分交付，不包含 Code Atlas 与鲸归，不能用于本次完整交付。
