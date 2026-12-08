# 软件设计小组作业完整交付说明

整理日期：2026-12-08。本包统一收录插件式 CLI、VSCode SVG、DSH Code Atlas 0.3.0 和鲸归 0.7.0，并附课程讨论报告、原任务、课件、设计笔记、源码、测试、安装包、截图与离线 Git 历史。

**鲸归 0.7 是可安装预览版。** 本轮全套 750 项测试、类型检查、独立浏览器操作和原生 SDK 接口检查分别留档；尚无 0.7 的 DSH 原生窗口人工验收。0.6 动作、0.5 PDF、VSCode 和 Atlas 的历史证据继续保留其版本及日期。源码版本由 `manifest.json` 中的提交和 `whale-haven-v0.7.0-preview` 确定，不覆盖旧标签。

## 先阅读讨论报告

课程讨论重点已整理到 `source/doc/软件设计课程讨论报告.docx`，可直接作为讨论提交稿；对应 Markdown 为 `source/doc/course-discussion-report.md`。内容包括 VSCode 的宿主职责及模式差异、SVG 的模块/依赖/四个扩展点/撤销与失败恢复、两个 DSH 插件的需求与演示，以及根据真实对话整理的智能体协作经验。

报告用源码和设计取舍解释功能，不将模式名称、生成代码量或测试总数当作设计质量的充分证明。六人讲述分配需由小组确认，报告没有虚构个人贡献或工时。

## 包内目录

```text
README-作业说明.md                    本说明
manifest.json                         版本、安装包、哈希和预览状态
source/                               完整源码、锁文件、示例、文档与测试
  src/ plugins/                       插件式 CLI
  extensions/vscode-svg/              VSCode 文件标记与 Outline
  extensions/dsh-code-atlas/           代码阅读与审阅工作台
  extensions/dsh-whale-haven/          小屋、动作、共读、窗景与共伴
  extensions/dsh-svg/                  早期会话工具，保留作演进材料
  doc/软件设计课程讨论报告.docx          讨论提交稿
  doc/course-discussion-report.md      可修改的报告正文
packages/                             VSIX 与两个当前 DSH 插件的 tgz
optional/legacy-dsh-svg/               旧宿主工具安装包
screenshots/whale-haven/current/       本轮隔离浏览器预览截图
materials/                            作业、设计课件、领域模型 PDF 与笔记
history/svg-software-lab1.bundle       可恢复的 Git 历史
evidence/current/integrated-delivery/ 整合与源码复核记录
evidence/history/previous-complete/   历史证据，保留原日期
```

没有包含 node_modules、凭据、测试 profile、私人聊天、人格存档或真实备份。本地交付保留已登记的角色素材，供本机运行与重新构建；公开包使用占位角色。整包包含用户提供课件与尚无明确公开分发许可的角色图片，请勿直接作为公共 Release 上传。

## 环境和初次准备

| 部分 | 环境 | 当前包 |
|---|---|---|
| CLI | Node.js 22.12+，完整开发建议 24 | 源码及构建的 dist |
| VSCode | 声明 1.95+，历史验证 1.146.0 | `packages/vscode/svg-software-lab-0.1.0.vsix` |
| Atlas | Desktop 2.0.16 / DSH 0.2.0-rc.1 / Cordis 4.0.4 | `packages/dsh-code-atlas/dsh-code-atlas-0.3.0.tgz` |
| 鲸归 | 同上，PDF worker 使用 Node.js 24+ | `packages/dsh-whale-haven/dsh-whale-haven-0.7.0-local.tgz` |
| 早期 DSH SVG | 另一版 DSH 0.2.2-rc.5 / Cordis 4.1.0 | optional 目录，不混装到 rc.1 |

下文命令均在总包的 `source/` 中执行。开发源码先 `npm ci`；需要检查全部扩展时再运行 `npm run setup:extensions`。仅安装已提供的 VSIX/tgz 无需先安装所有开发依赖。

## CLI 演示

```sh
npm ci
npm run build
node dist/src/main.js
```

交互中逐行运行：

```text
init 800 600
create box n1 120 100 160 60 "开始"
create box n2 520 100 160 60 "处理数据"
create line arrow1 280 130 520 130 black
group flowchart n1 n2 arrow1
set n2 label "处理数据 v2"
undo
stats
tree
save flowchart.svg
```

默认使用代码装配。配置方式运行 `node dist/src/main.js --config plugins.config.json`；`--builtin-only` 关闭可选扩展、保留 Phase 1。`dir` 列出进程当前目录，不进入文档撤销历史。新增 box、标签及装配的真实提交证明见 `doc/extension-proof.md`，设计取舍见 `doc/adr/`。

## VSCode 演示

从 VSIX 安装 `svg-software-lab-0.1.0.vsix`，重新加载窗口，打开 `extensions/vscode-svg/examples/`。

1. `.svg` 普通文件显示 `[]`；普通文件、目录和 `folder.svg` 目录不标记，文件名不变。
2. 使用**文本编辑器**打开 `example.svg`，看原生 Outline 的根、组和叶子；有 id 显示 `rect#start`，无 id 显示 `text`。
3. 点击 `rect#start` 定位第 3 行；改 id 后不保存也更新；临时破坏 XML 时清空，修复后恢复。

安装与开发见扩展 README；真实截图在 `docs/images/`。文件装饰是宿主扩展协议，不把它直接说成经典 Decorator；源码节点到 DocumentSymbol 的转换才是明确的 Adapter。

## Code Atlas 演示

```sh
node extensions/dsh-code-atlas/scripts/local-desktop.mjs install ../packages/dsh-code-atlas/dsh-code-atlas-0.3.0.tgz
node extensions/dsh-code-atlas/scripts/local-desktop.mjs verify
node extensions/dsh-code-atlas/scripts/local-desktop.mjs launch
```

在工作区会话打开“代码审阅”并建索引。从具体问题开始，例如“set label 的失败怎样恢复”；搜索 `AttributeHandler`，核对 `BoxAttributes` 的接口关系、源码和调用位置，用后退返回。关系参考支持依赖/使用者、一跳/两跳、已读和 SVG 导出。跳数是关系距离，不是执行次数。

四类报告分别组织运行流程、设计取舍、重构计划和变化核验。主动生成才向配置模型发送有界摘录，可能产生费用；无模型时扫描和静态导航仍可用。变化核验是相邻成功扫描的文件摘要比较，**不是 Git diff**；首次扫描不能还原以前的修改。只读计划不修改源码，也不运行被分析项目的测试。

默认测试环境 `/private/tmp/atlas-dsh-home`；临时目录可能被系统清理。卸载用同一脚本的 `uninstall`。大工程限额、来源过期、订阅释放和模型边界见扩展 README 与 `doc/code-atlas-v3.md`。

## 鲸归 0.7 预览演示

```sh
node extensions/dsh-whale-haven/scripts/local-desktop.mjs install ../packages/dsh-whale-haven/dsh-whale-haven-0.7.0-local.tgz
node extensions/dsh-whale-haven/scripts/local-desktop.mjs verify
node extensions/dsh-whale-haven/scripts/local-desktop.mjs launch
```

默认独立环境 `/private/tmp/whale-dsh-home`，不覆盖日常 profile。长期使用可通过 `WHALE_DSH_HOME` 指向持久的独立目录，安装、验证、启动、状态和卸载均用同一个值。原生应用可能限制多实例；切换窗口前保存工作。`verify` 使用虚构存档，不表示已经人工操作新版窗口。

点空地走动、轻点摸摸、长按约半秒抓起 QwQ；去书架坐下翻书、去床边盖被、起身先掀被。角色是 2.5D，书与被子是 3D 道具。布置有碰撞检查、撤销、保存和取消；二维兼容回退保留操作，但不展示全部新动作道具。

0.7 在“窗外与光线”预览晴、云、雨、雪和雷雨。点“看窗外”，再“回到小屋”恢复此前镜头。自动天气仍只查上海明日预报；今日画面使用已有的日期匹配缓存，首次缺少缓存时标为布景，手选标为预览。每天成功一次即停止；失败按既有规则最多三次，应用关闭时不另建系统任务。天气模型提醒仍需单独启用，本轮没有付费调用。

共伴可选 15/25/45 分钟，支持暂停、继续、结束及 600 字符接续便笺。运行时暂停本插件主动打扰，不读取主会话，不推断任务完成，不自动把角色移动到书桌。普通重启保留结束时间；导入旧备份时先暂停计时。

学习支持文字、Markdown、SRT/VTT、可提取正文的本机 PDF，以及真实取得正文的公共文章/RSS。PDF 最多 40 MiB / 2,000 页，单次最多 3 页 / 6,000 字符；扫描件无 OCR 会失败。只有实际保存的阅读推进游标，动画不算读书。模型解释需显式选择；自动续读默认关闭。屏幕共看是本机预览，不是模型视觉理解。

卸载使用 `node extensions/dsh-whale-haven/scripts/local-desktop.mjs uninstall`，保留私人存档与历史安装包。完整步骤、备份、模型和材料边界见扩展 README 以及 `doc/whale-haven-atmosphere-design.md`。

## 本轮验证与版本恢复

五组测试为 198 + 10 + 14 + 84 + 444 = **750 项通过**；类型检查通过。原生 SDK 检查覆盖安装包、Typert 接口、共伴操作、布景选择及卸载释放，独立浏览器检查覆盖窗景、镜头、便笺、计时和窄屏。它们都不冒充 0.7 的原生窗口人工验收，详细结果见 `doc/whale-haven-atmosphere-verification.md`。

历史 VSCode 14 项宿主检查、Atlas 0.3 截图、0.5 PDF 和 0.6 动作原生记录保留原范围。当前报告也列出尚未实现的真正 Git diff、自动重构和大工程可用性评估，不以通过数量证明所有设计都好。

```sh
npm run check:all
npm run test:all
npm run verify
npm run verify:extensions
```

整合过程另外验证全部源文件与提交一致、安装包清单/哈希、ZIP 完整性、UTF-8 文件名、离线历史恢复，以及全新安装 CLI 依赖后两种装配的输出/SVG 相同。不把打包检查重复加进 750 项产品测试。

恢复版本：`git clone history/svg-software-lab1.bundle restored-repo`，检出 manifest 的 sourceTag/sourceCommit。角色源图是登记的本地附加文件，不在公开 Git 中；需要从交付包 source 相同位置复制。旧 `p2` 保留为历史 CLI 标签，不是本次完整源码；若评分必须使用该名称，应另行确认后保留旧引用再处理，不擅自覆盖已发布版本。
