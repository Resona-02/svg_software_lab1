# CLI 与 VSCode 作业专项验收

验收日期：2026-11-27。依据为仓库内原始 `phase_cli_2.md` 的第一部分 A.1～A.3、第二部分第 1～7 节，以及此前提供的设计原则、Adapter、Decorator、Strategy、Observer 课件。本轮按用户要求处理 CLI 和 VSCode，DSH 的后续设计另行进行。

**结论：当前两部分的功能、设计与测试符合已逐项核验的要求；补全本文所列文档后，仍有一项发布交付要求未满足，不能宣布整份作业完全合规：远程 tag `p2` 只有 CLI，不包含 VSCode。** 完整源码在 `p2-complete`，但它的名字不能替代题目指定的 `p2`。

本轮核验的源码提交为 `e00e85a628c91b5a4c5972247b5353836d45de28`。CLI 的 `src/`、`plugins/` 与 VSCode 的 `extensions/vscode-svg/` 相对 `p2-complete` 无差异。本轮只补充验收与设计说明，没有为通过检查改写运行逻辑或测试预期。

## 1. VSCode：A.1～A.3

| 要求 | 结论 | 依据 |
|---|---|---|
| Explorer 的 SVG 文件旁显示 `[]`，不改文件名和内容 | 满足 | `SvgFileDecorations.provideFileDecoration` 只返回附加信息；真实文件字节断言；既有截图 |
| 非 SVG、普通目录、名为 folder.svg 的目录不标记 | 满足 | 后缀与 `workspace.fs.stat` 文件类型共同判断；真实文件系统断言 |
| 使用原生 Outline，包含根、嵌套容器、叶子 | 满足 | `registerDocumentSymbolProvider` 与 `DocumentSymbol.children`；实际宿主原生命令返回层级 |
| 有 id 显示标签名#id，无 id 显示标签名 | 满足 | parser 测试及实际宿主检查 `rect#start`、`text` |
| 点击定位源代码 | 满足 | 实际宿主断言 selectionRange 为第 3 行、第 6 列；既有真实点击截图 |
| 未保存编辑更新大纲 | 满足 | 修改当前缓冲区 start→edited 后重新查询原生命令 |
| 不完整 XML 清空，恢复后可继续查询 | 满足 | parser 与真实宿主检查，扩展保持激活 |
| 先观察原生大纲 | 已交付 | [TypeScript 基线截图](../docs/images/vscode-outline-baseline.png)、baseline.ts、设计说明 |
| 源码、安装/启动、示例、真实截图 | 已交付 | [扩展 README](../extensions/vscode-svg/README.md)、[示例 SVG](../extensions/vscode-svg/examples/example.svg)、[实际界面](../docs/images/vscode-svg-review-2026-11-25.png) |
| 宿主职责、注册与回调、模式差异、Phase 1 复用分析 | 已交付 | [VSCode 说明](vscode.md)、[复用评估](../extensions/vscode-svg/REUSE.md) |

本次重新运行 10 项 parser 测试、类型检查和最终 VSIX 的 **14 项真实宿主检查**，全部通过。包内运行入口与本次构建入口逐字节相同；包不包含 node_modules、开发编译目录和测试编译目录。安装包 SHA-256：

```text
74071b8982f354f7579dc3239e269cf3ecb241f6f3ef520d5603e3733ab5293e
```

测试使用独立临时工作区、用户设置和扩展目录。当前环境下直接启动测试进程遇到 SIGABRT，随后使用允许启动桌面进程的执行方式完成同一测试，退出码为 0。原生符号查询执行包内注册入口；文件标记的直接断言使用源码编译的 provider 和真实 `workspace.fs`。既有真实截图另行证明界面显示，本轮没有把自动测试描述成重新完成了鼠标点击验收。

本轮宿主原始检查记录：[vscode-vsix-2026-11-27.json](evidence/vscode-vsix-2026-11-27.json)。

## 2. CLI：第 1～6 节

| 要求 | 结论与已核验边界 | 依据 |
|---|---|---|
| 四个核心扩展点 | 接口在内核，插件通过公开 API 注册；各类有实现、注册、调用和缺省行为 | `ShapeProvider`、`CommandProvider`、`TreeDecorator`、`AttributeHandler`；[具体清单](README.md#3-四个扩展点清单) |
| 关闭可选插件保留 Phase 1 | 内置六种图形和原有命令继续可用；与 final 的会话输出及保存结果逐字节一致 | 架构测试、原有回归、`verify-phase2.mjs` |
| stats 独立插件 | DFS、首次出现类型顺序、叶子 total、容器计数、根排除、空文档和只读历史均有断言 | `command-plugins.test.ts`、`plugin-integration.test.ts` |
| dir 独立插件及 Adapter | 无文档也可用；无参数；进程 cwd；隐藏项；目录在前、组内稳定排序；标记后两个空格；空目录与失败消息；不改变内容、dirty、cwd 或历史 | 替身与临时真实目录测试、[Adapter 角色](README.md#6-dir-的-adapter-模式) |
| 属性先查询 handler 再回退 | 唯一命中执行，多命中拒绝；零命中沿用白名单；失败不回退 | `extensions.test.ts`、ADR 001 |
| 一次 set 一个 undo 单元 | 多部件修改整体 undo/redo；部分写入失败恢复内容并保留 undo/redo；关闭后写和异步 handler 明确拒绝 | `extensions.test.ts`、`box-plugin.test.ts` |
| box 模板与容器行为 | 默认 fill、派生子 ID、文本偏移；in、整体 move、嵌套、分组、删除；ungroup 拒绝 | 独立插件测试与集成测试 |
| box 结构与读回边界 | 全子树 ID 冲突原子失败；保护必要子部件；有插件时损坏 box 拒绝整次 read；无插件降级普通 g；重复 ID 始终拒绝 | `box-plugin.test.ts`、ADR 002 |
| 两个独立树标签 | `(box)` 与 `modified-star` 共存、顺序可换、实例状态隔离；内容 dirty 向祖先传播；undo 回保存点消星 | `tree-star.test.ts`、ADR 003 |
| 不装标签保持原 tree | 无标签时逐字节不变 | 独立断言及历史基线回放 |
| A/B 共用注册路径 | 代码及配置装配都经 PluginLoader → ExtensionRegistry；options、数组顺序、禁用项、配置目录相对路径、ESM 包解析均有检查 | `plugin-loader.test.ts`、[加载边界](plugin-loading.md) |
| 规定的错误、重复和回滚 | 四类规定失败、重复注册、清单不匹配、部分激活抛错、内部依赖失败、非法配置；失败保留此前成功项并继续启动 | `plugin-loader.test.ts`、ADR 004 |
| box 接入 A：只改一处装配 | 真提交 `dfcbe29`：新增插件，仅改 CodePlugins 顶层装配；核心、加载器、既有插件不变 | `verify-extension-diffs.mjs` |
| box 接入 B：只新增插件及配置 | 独立演示分支真提交 `04b315b`：既有运行源码不变 | 同上，并检查 phase2-box-config 引用 |
| 新标签不修改核心与渲染器 | 真提交 `fdffd8d`：保护路径差异为空；先验证路径存在并含源码 | 同上 |
| 固定会话逐字节一致 | 基础会话、box 会话、stats/dir 会话的 A/B 输出和保存文件一致；dir 日志在固定目录外 | 4 组 raw-byte 比较全部通过 |

CLI 类型检查、**198 项测试**均通过，0 失败、0 跳过；198 项包含原 Phase 1 回归，不等于全部都是新插件测试。

## 3. 课件设计原则

- **信息隐藏与独立变化**：图形构造、命令分发、行尾标签、属性语义分别通过四个接口扩展。box 内部子部件知识由插件持有，目录平台类型留在 Adapter，XML 编解码留在 Codec。内核不枚举 box、stats、dir 等可选名称。
- **深模块和复杂性下移**：Registry 用一次 activate 封装暂存、清单比较、重复检查和原子发布；AttributeEdit 封装局部补偿，插件不用直接操作历史栈。
- **Command**：命令保留请求参数并委托 Receiver，Invoker 负责执行及历史迁移；插件命令使用同一入口。
- **Adapter**：DirectoryReader 是客户端需要的 `list(path)` 接口，NodeDirectoryAdapter 转换真实文件系统条目。VSCode 大纲 provider 转换独立源码节点和宿主 Symbol/Range。
- **Strategy**：图形 provider 与属性 handler 承载可变化行为；选择由注册和装配负责，核心依赖接口。
- **Decorator 的准确边界**：树标签是有序装饰规则，VSCode 文件标记是宿主附加信息协议；文档说明它们与经典“同接口、持有上游、委托后增强”的结构差异，不因名称含 Decorator 就声称实现了完整 GoF 类层次。
- **Observer 的适用边界**：文件 watcher 通过宿主事件请求重新查询；CLI dirty 使用内容比较，不为凑齐模式添加事件总线。没有需求的模式不强加。

这些结论基于源码、独立测试及实际接入提交，不能只靠类名、搜索无结果或行数变少判断。插件是受信任的进程内代码；绕过约定写入口的任意副作用不在事务保证内。

## 4. 文档、指标与过程材料

重构前后 PlantUML、四份 ADR、独立插件测试、回放输入及预期输出、真实截图、安装说明、AI 检查修正记录均已存在。本轮对清单作以下补充：

1. 按四个扩展点列出实际实现类和源码、禁用后的行为，避免只列接口而无法核验实现。
2. 补齐具体调用函数与失败契约，包括非字符串树标签、错误图形 ID、多 handler、属性事务生命周期和回滚边界。
3. 将目录访问 Target 的方法说明从误写的 `read(path)` 改为实际 `list(path)`。
4. 明确 `p2` 的交付差异，不再把 `p2-complete` 描述为已经满足题面指定标签。

指标重新从 Git 对象生成并核对：

| 范围 | 核验结果 |
|---|---|
| final → p2 | 生成的完整 JSON 与 `docs/metrics/report.json` 完全相同 |
| final → 当前源码 | CLI 源码摘要与 `docs/metrics/complete/report.json` 一致；类别、职责和文件数据一致 |
| VSCode 单独范围 | 文件清单及统计与 `docs/metrics/extensions/report.json` 的 vscode-svg 类完全相同 |

当前 CLI 为内核 61 个文件、2212 行、圈复杂度 643；装配 5 个文件、220 行、圈复杂度 61；插件 27 个文件、516 行、圈复杂度 148。VSCode 单独为 5 个源码文件、217 行、圈复杂度 74，未混入 CLI 增量。以上数值来自现有脚本，不按工作区或手填估算；详细口径见[指标说明](../docs/metrics/README.md)。

## 5. 尚未满足的发布项

本轮直接查询远程 Git 引用得到：

| 远程标签 | 指向的源码提交 | CLI / VSCode |
|---|---|---|
| p2 | `5c0f634bc53465fc4bf2a9d7235ae344e0b00b54` | CLI 有；VSCode 目录不存在 |
| p2-complete | `dda88798e983a1a35c4c87c3192a50b35b989522` | 两者都有；与本轮核验的两部分源码相同 |

严格按题面，**只提交现有 p2 会漏掉 VSCode，不能直接交作业**。需要在最终发布时：保留旧 p2 的明确备份引用，提交最终说明与对应 Git 指标，再把题目指定的 p2 指向完整验收版本，并核对远程引用和该提交的 CI。

本轮没有覆盖已发布标签或推送远程。修改已发布 p2 会改变按该名字检出旧版本的结果，需要用户明确决定后执行。若课程允许不同标签名，也应获得认可后记录依据；本文不自行假定允许。

本轮只报告实际完成的本地检查，不把历史 CI 的成功推断为当前提交重新运行 CI 已成功。汇总记录见 [cli-vscode-2026-11-27.json](evidence/cli-vscode-2026-11-27.json)。

## 6. 复核命令

```sh
npm run check
npm test
npm run verify
npm run verify:extensions
npm --prefix extensions/vscode-svg run check
npm --prefix extensions/vscode-svg test
npm --prefix extensions/vscode-svg run test:vsix
node scripts/metrics.mjs final p2 /tmp/svg-review-p2 p2
node scripts/metrics.mjs final HEAD /tmp/svg-review-current reviewed-head
node scripts/metrics-extensions.mjs HEAD /tmp/svg-review-extensions reviewed-head
```

在已有依赖、安装包和 final / p2 / p2-complete 引用的环境中执行。VSIX 需要时按扩展 README 构建；宿主检查需要能启动 VSCode，Linux 无图形会话时使用 Xvfb。`metrics-extensions` 的现有脚本会生成多个扩展分类，本轮仅核对其中 vscode-svg 类，未据此宣称完成 DSH 的新一轮验收。
