# 软件设计小组作业完整交付说明

整理日期：2026-12-04。本交付将插件式 CLI、VSCode SVG 扩展、DSH Code Atlas 0.3.0 和鲸归小屋 0.6.0 统一收录到 **`软件设计小组作业完整交付-2026-12-04-0.6.0.zip`**。课程任务原文、设计原则阅读笔记、六人分工指南、源码、示例、安装包和验证证据一并保留。各版验收使用其实际日期；本次整合不将历史证据重新标成新版验收。

本说明中的路径以**总压缩包解压后的根目录**为基准。若从 Git 仓库直接阅读本文件，源码部分就是仓库自身，不需要再寻找一层 `source/`。安装包、校验值、功能实现提交和最终交付提交以根目录 `manifest.json` 为准，完整源码版本标签为 `whale-haven-v0.6.0`；该标签包含四部分代码，并非只有小屋。Atlas 沿用已完成原生验收的 0.3.0 原包；此前小屋各版证据保留原日期、版本和哈希。

## 一、先看什么、提交什么

| 部分 | 实现与主要用途 | 建议演示内容 |
|---|---|---|
| 插件式 CLI | 保留 Phase 1 SVG 编辑、分组、读写与撤销；通过扩展点接入命令、图形、属性和树标签 | `stats`、`dir`、创建 box、修改其属性、撤销、保存；对比代码装配与配置装配 |
| VSCode SVG | Explorer 中 SVG 普通文件显示 `[]`；原生 Outline 展示 SVG 元素嵌套并定位源码 | 普通文件/目录不标记；有 id 与无 id 的节点；未保存编辑更新；不完整 XML 不崩溃 |
| DSH Code Atlas 0.3.0 | 当前会话工作区的只读代码审阅工作台；局部关系、源码导航、流程解释、设计取舍、重构计划及快照变化核验 | 建索引、定位符号、后退、局部关系、源码定位；说明模型报告和静态关系各自的边界 |
| DSH 鲸归小屋 0.6.0 | 3D 小屋及独立伙伴；摸摸、QwQ 抓起、坐下翻书和盖被；保留逐页共读、自主生活、天气、人格与日记 | 四种本地动作、人工接管、实际摘录及来源；区分房间翻页表现、活动完成和真正阅读游标 |

`optional/legacy-dsh-svg/` 额外保留早期 SVG 会话工具及示例，是演进材料。它面向另一版 DSH，**不是本次要求的两个 DSH 插件之一**，不要把它安装到本机 rc.1 宿主中混用。

## 二、总包目录

```text
README-作业说明.md                  本说明
manifest.json                       源码版本、安装包及材料清单/校验信息
source/                             完整项目源码、锁文件、测试、示例与文档
  src/、plugins/                    CLI 内核、宿主、公开 API 与插件包
  dist/                             本次编译的 CLI；依赖仍需 npm ci
  extensions/vscode-svg/            VSCode 扩展源码
  extensions/dsh-code-atlas/        Code Atlas 源码
  extensions/dsh-whale-haven/       鲸归小屋源码
  extensions/dsh-svg/              早期 DSH SVG 工具源码
  doc/、docs/                       架构、ADR、指标、截图与历史验收
packages/                           可安装 VSIX / tgz
optional/legacy-dsh-svg/             旧宿主工具包及兼容说明
screenshots/whale-haven/current/     本次小屋版本的真实 DSH 截图
evidence/current/integrated-delivery/ 整合、源码/Git、安装包及 CLI 检查
evidence/history/previous-complete/  旧完整包证据与截图，保留其原始内容
materials/                          任务原文、提供的课件/笔记与实施计划
history/svg-software-lab1.bundle     可离线恢复的选定 Git 历史
```

源码中保留全部必要实现文件和依赖锁文件。没有塞入可重新安装的 `node_modules`、缓存、临时测试 profile、私人人格/聊天存档、真实备份或凭据。安装包已经准备好；重新开发及运行源码测试时再安装依赖。总包重建脚本另需 Git、tar 与 Python 3（标准库 ZIP）；安装、重新构建和官方宿主测试下载可能访问软件源，这与插件运行时调用模型是两回事。

本完整包包含课程参考 PDF、小屋的公开占位安装包与本机角色安装包、登记的角色源图片及真实 DSH 截图，供本次本机交付使用。公开 Git 只提交源码、文档和允许公开的占位素材；原角色与新衍生动作图尚无明确公开分发许可，不把整包直接发布为公共 Release。三个基础原图及 `actions-v1.webp` 共四份登记素材放在源码角色目录，便于重建本机效果；私人聊天、人格自定义存档和备份仍不打包。

## 三、运行环境与安装顺序

| 项目 | 版本/要求 | 说明 |
|---|---|---|
| CLI | Node.js 22.12+ | 完整课程检查统一建议 Node.js 24 |
| VSCode | 扩展声明 1.95+；历史真实宿主验证为 1.146.0 | 安装 VSIX 不需要另装扩展的开发依赖 |
| Code Atlas、鲸归 | Desktop 2.0.16 / DSH 0.2.0-rc.1 / Cordis 4.0.4 | 按本机实际宿主契约适配；不凭安装成功推断其他版本兼容 |
| 早期 DSH SVG 工具 | DSH 0.2.2-rc.5 / Cordis 4.1.0，Node.js 24.9+ | 与上面两个当前 Desktop 插件分开使用 |
| 开发编译器 | 扩展锁定 TypeScript 7.0.2 | 采用各目录锁文件重新安装 |

进入 `source/` 后先运行：

```sh
npm ci
```

如果需要重建全部扩展，再运行 `npm run setup:extensions`。仅安装已提供的 VSIX/tgz 时，无需先完成所有源码开发环境的安装。

### 3.1 CLI：SVG 编辑与插件扩展

在 `source/` 中：

```sh
npm run build
node dist/src/main.js
```

进入交互模式后可逐行演示：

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

默认入口采用代码装配，启用 `stats`、`dir`、`box` 和树标签插件。配置装配执行 `node dist/src/main.js --config plugins.config.json`，应表现一致；`--builtin-only` 保留 Phase 1 内置能力，关闭可选插件。`help` 来自实际注册的命令，不是另写的一份静态命令表。

`dir` 列出进程当前目录，与当前 SVG 的 read/save 路径无关，不进入撤销历史。`box` 是具有内部矩形和文字的复合图形；其属性、完整性和读回规则由插件负责。`tree` 的修改星号依据内容与最近成功 read/save 的基准比较，撤销回保存内容时可消除星号。

主要说明：`source/doc/README.md`、`source/doc/plugin-loading.md`、`source/doc/adr/`、`source/doc/extension-proof.md`、`source/doc/transcript/` 和 `source/docs/metrics/`。

### 3.2 VSCode：文件标记与原生大纲

在 VSCode 的扩展菜单中选择“从 VSIX 安装”，安装 `packages/vscode/svg-software-lab-0.1.0.vsix`；随后重新加载窗口。

打开 `source/extensions/vscode-svg/examples/`：

1. Explorer 中 `example.svg` 右侧显示 `[]`，文件名及内容不变。`notes.txt`、普通目录和名为 `folder.svg` 的目录不应显示该标记。
2. **以文本编辑器打开** `example.svg`，展开 VSCode 原生“大纲”。图片预览不是文本编辑器，不能用它验证源码大纲。
3. 观察根元素、分组和叶子节点；有 id 显示如 `rect#start`，无 id 的元素显示如 `text`。
4. 点击 `rect#start`，定位到第 3 行对应开标签。
5. 临时改 id，未保存时大纲也更新；输入不完整 XML 时允许清空，撤销后恢复，扩展不崩溃。

开发调试可用仓库的 `Run SVG Extension`（F5）；先运行 `npm --prefix extensions/vscode-svg ci` 与 `npm --prefix extensions/vscode-svg run compile`。截图位于 `source/docs/images/`，详细 A.1～A.3 分析在 `source/doc/vscode.md`。

宿主负责 Explorer、文本缓冲区、原生大纲、点击定位和重新查询。扩展的 `activate` 注册文件装饰 provider 与文档符号 provider，由 VSCode 回调；注册对象、事件和 watcher 随扩展释放。

### 3.3 Code Atlas：先围绕任务阅读，再按需查看关系

在 `source/` 中将所带安装包放入独立测试环境：

```sh
node extensions/dsh-code-atlas/scripts/local-desktop.mjs install ../packages/dsh-code-atlas/dsh-code-atlas-0.3.0.tgz
node extensions/dsh-code-atlas/scripts/local-desktop.mjs verify
node extensions/dsh-code-atlas/scripts/local-desktop.mjs launch
```

默认使用 `/private/tmp/atlas-dsh-home` 的 `code-atlas` profile，不覆盖日常 profile。原生应用可能限制同时运行的窗口/实例；按需要保存工作并切换环境，不要为了演示随意结束未保存的窗口。临时目录不承诺经过系统清理后仍保留，此版本本机辅助脚本固定使用上述临时目录；长期使用应按插件 README 的官方安装方式另建持久环境，不能仅设置 `DSH_HOME` 就假定该辅助脚本已经切换目录。

在 DSH 打开以项目为工作区的会话，侧栏进入“代码审阅”，选择会话并“建立索引”。首次扫描只建立起点；修改项目后再次成功扫描，才有相邻快照的变化列表。

对多文件和大型工程，推荐从“创建 box 的命令从哪里进入，如何验证并保存”之类的**具体任务**开始。打开文件搜索选定入口，查看源码，再选择“运行流程”“设计取舍”“重构计划”或“变更核验”。首屏不再要求展开整张工程图。任务选择只填入问题；点击生成按钮才把有界代码摘录发送给 DSH 默认模型，可能产生费用。没有模型时，扫描、搜索、源码导航和静态关系仍可使用。

报告提供代码引用、材料缺口及检查建议，可导出 Markdown；设计/重构是只读建议，不能把报告中的检查框当作测试通过。文件和源码面板可调整宽度，有专注模式、字号及浅/深色外观；工具栏提供后退/前进，支持 `Alt+←/→` 返回此前节点。

“关系参考”用于回答局部问题：

- **一跳**：从当前节点沿所选关系走一步。例如 A 依赖 B，只展示直接相邻的 B。
- **两跳**：再看一步，如 A → B → C。它表示关系距离，不是第几次函数执行，也不是完整的运行先后顺序。
- **依赖/使用者**：分别看当前对象依赖谁、谁依赖当前对象。结构关系与静态调用分开查看；清晰列表适合关系较多的情况。
- 点击关联节点核对文件和带行号源码，按需标记已读或导出局部 SVG。源码摘要不一致时提示刷新，不能继续拿旧行号导航。

分析只覆盖工作区内已收录的 TS/JS 与配置；跳过依赖、Git、构建目录及符号链接，并遵循 `.gitignore`。上限为 2,000 文件、单文件 1 MiB、总计 32 MiB、10,000 目录。模型上下文同样有界，不是把整个大型工程完整发送并核验。变更列表是同一会话相邻成功扫描的文件哈希比较，**不是 Git diff**，没有旧正文、精确改动行或 AI 作者识别；基线、已读及报告等实例状态不跨重启保存，需要留档时主动导出。

卸载测试包：`node extensions/dsh-code-atlas/scripts/local-desktop.mjs uninstall`。停用实例会释放入口、工具、订阅及模型任务。详见 `source/extensions/dsh-code-atlas/README.md`、`source/doc/code-atlas-v3.md` 与验收记录。

### 3.4 鲸归 0.6：摸摸、抱书、盖被与逐页共读

在 `source/` 中安装本机角色包：

```sh
node extensions/dsh-whale-haven/scripts/local-desktop.mjs install ../packages/dsh-whale-haven/dsh-whale-haven-0.6.0-local.tgz
node extensions/dsh-whale-haven/scripts/local-desktop.mjs verify
node extensions/dsh-whale-haven/scripts/local-desktop.mjs launch
```

公开占位包为 `dsh-whale-haven-0.6.0.tgz`，业务相同，不含本机角色图片。默认独立 home `/private/tmp/whale-dsh-home`、profile `whale-haven`；长期使用可为安装、启动及卸载统一设置 `WHALE_DSH_HOME`。PDF 解析需要 Node.js 24+，实际原生宿主为 24.18.1。先保存工作，再完整退出对应测试应用并重新启动；仅重新加载界面可能出现前端新、后台旧。在状态中核对两端均为 0.6.0，沿用旧存档和历史包，不要求清空重建。

**0.6 四种动作。** 点击地面仍用于走动，拖动空白处操作镜头；聊天从“聊一会儿”进入。轻点角色改为摸摸，旧版轻点跳跃的截图保留其原日期。

| 动作 | 怎样操作 | 表现与边界 |
|---|---|---|
| 摸摸 | 轻点角色后松开 | 先停下当前动作，歪头回应，显示爱心与“哼～” |
| 抓起 | 原地长按约 450 毫秒，等待反馈后拖动并放到空地 | QwQ 表情与被拎起的轻晃；落点仍校验边界和碰撞 |
| 坐下翻书 | 点书架或“去书架” | 实际走到书架附近再坐下，纸面朝上，书页有弯曲、翻动和阴影 |
| 躺下盖被 | 点床或“去床” | 到达后躺下盖被；叫醒时先掀被，再过渡起身，随后响应走动/抓取 |

四种互动均为本地表现，不调用模型，默认静音；小屋声音须显式开启，使用本地合成短音。手动书架动画**不推进真实 PDF 或文章游标**，道具纸页不显示原 PDF 版式。真正的阅读仍按下文的本地摘录或已许可自主完成流程提交。二维模式保留轻点、长按和移动等输入，不具备新增图集及三维书页、被子效果；角色仍是 2.5D 原画与姿态插值，不是完整三维骨骼人物。

布置模式继续支持移动、旋转、增删、撤销、保存和取消。底部操作只覆盖画布，天气和生活状态各自占位，日记抽屉使用单列布局并限制头像边界。完整动作与资源说明见 `source/doc/whale-haven-motion-guide.md`。

**PDF 共读。** 打开“学习收件箱”，点“添加 PDF”，选择本机带文字的文件。卡片显示实际页数和阅读位置。“读下一小段”保存真实摘录并推进位置，不调用模型；“让小鲸鱼讲讲”先展示准确内容，明确确认后才将这一段发给当前 DSH 模型写简短笔记。一次最多 3 页、6,000 字符，长页保留页内位置，不能把截断的一部分当作整页已读。模型笔记最多输出 400 tokens；失败、取消、过期预览或写盘失败不推进位置。

0.5 历史原生验收实际导入用户提供的设计原则 PDF：65 页、14,453 个提取字符；本地读取第 1–3 页后位置变为第 4 页，保留摘录，并核对下一段第 4–6 页的确认界面。没有为该次 PDF 发送真实付费模型请求；模型参数、返回、取消及用量使用真实适配器的离线流验证。本次动作升级保留这份证据的原有范围，不把它称作重新完成的 0.6 PDF 全流程实机验收。

本机 PDF 上限 40 MiB、2,000 页；单本提取文字 6 MiB、整个书架 8 MiB，最多 20 份材料及 100 条阅读记录。原始 PDF 二进制不持久保存，私人备份包含提取正文、来源摘要、位置和记录。扫描图片、加密或损坏 PDF 会明确失败；本版不提供 OCR、图表视觉理解或原 PDF 页面的精确排版。

**文字与链接。** 本机文字支持 TXT、Markdown、SRT、VTT，原有入口最多 1 MiB / 100,000 字符。指定公共 HTTPS 文章和 RSS 实际取得正文后，点材料卡的“加入共读书架”分段阅读。网页不使用登录状态或执行脚本，远端正文最多 1 MiB；读取失败明确报告。PDF 链接请先下载再添加；视频链接仍只记录来源，不能声称看过视频，需导入实际字幕。屏幕共看目前是本机预览，不是模型看屏幕。

**空闲时接着读。** 每份书默认不允许自主阅读。先勾选“空闲时接着读”，再开启“小屋自由时间”；真实完成一次连续观察的 3 分钟看书活动后，才处理绑定书籍的下一小段。中途新授权、手动接管、离开或重启不追记旧活动。自动续读仅保存本地摘录，不暗中付费总结；以后显式发起普通模型聊天时，最近两条已读摘录可以作为外部材料进入上下文，旧检查点分支不混入后来的摘录。

自主生活总开关默认关闭，默认每 30 分钟最多选择一次、每日最多 6 次；看书 3 分钟、休息 8 分钟、看风景 2 分钟。设置里的可选模型决策仍独立默认关闭，只能选择活动；用户操作、输入与宿主忙碌优先。生活小结来源与保留规则沿用 0.4，详见 `source/doc/whale-haven-autonomous-life.md`，该文档保留其历史版本含义。

**简短天气。** 首页只留天气结果与一句提醒；来源、更新时间、概率及许可放在展开详情中，天气结果本身可点击查看来源。仍只查询上海明日预报：成功保存一次即停止，失败后等待 15 分钟、1 小时，最多三次尝试。提醒用天气专用提示和称呼，最多每日一次模型尝试、96 输出 tokens、2,500 tokens 输入加输出预留；不会附带私人聊天、书籍或完整人格提示。没有模型、超预算或失败则使用与缓存预报对应的简短本地提醒，独立额度不随旧备份恢复而重置。0.5 验收当天的早期完整人格尝试在分发前超预算，未产生供应方请求；修正后仍保留当天额度并显示本地短句。该记录不能冒称天气模型在线成功，也不是本轮动作的模型调用。

卸载：`node extensions/dsh-whale-haven/scripts/local-desktop.mjs uninstall`。保留私人存档及历史安装包；卸载服务释放入口、订阅、定时器、模型任务及 PDF worker。共读背景见 `source/doc/whale-haven-reading-guide.md` 和 0.5 历史验收；本版实际验证范围以 0.6 动作验收记录及整包清单为准。

## 四、课程设计原则及模式如何落实

评价重点是减少变更放大、认知负荷和隐含依赖；不是类越多、模式名称越多或总行数越少越好。职责按所隐藏的知识划分，外部 SDK 和具体图形表示不泄漏到所有层。

| 位置 | 接口、组合与实际调用 | 对应原则/模式及注意点 |
|---|---|---|
| CLI | `ShapeProvider`、`CommandProvider`、`AttributeHandler`、`TreeDecorator`；宿主通过注册上下文装配 | 真实变化点成为扩展点；核心不枚举可选插件名字。注册暂存、清单校验及整包回滚藏在 Registry 中 |
| CLI dir | Receiver 面向 `DirectoryReader`，`NodeDirectoryAdapter` 将 Node Dirent 转成简单目录项 | 明确的对象 Adapter；命令不理解文件系统细节，替身可独立测试 |
| CLI 撤销与 box | 薄 Command 转发给 Receiver，属性事务保存准确补偿；box 插件拥有内部结构 | Command、信息隐藏与失败原子性；不能靠全局深拷贝代替局部撤销契约 |
| CLI 树标签 | 按注册顺序叠加规则，图形内容不存显示标志 | 装饰规则组合；没有同接口递归包装的完整结构，不冒称经典 GoF Decorator 已全部具备 |
| VSCode | parser 输出普通节点/范围，`SvgDocumentSymbols` 实现宿主接口并转换表示 | Adapter 更直接；原生大纲属于 VSCode，插件仅提供数据，不自造另一套 Explorer |
| VSCode 文件装饰 | provider 返回附加 badge，由宿主合并渲染 | 保留装饰意图，但 provider 不包装 Explorer 同接口对象；API 名为 Decoration 不等于经典 Decorator 结构 |
| Atlas | `LanguageProvider` 隐藏 TS 编译器；两种 `ReadingStrategy`；标签实现同接口包装与委托 | Adapter、Strategy、Decorator 各自解决明确变化；公开 API、已读和测试文件标签不侵入模型或 SVG |
| Atlas 同步 | 实例事件经原生远程订阅到视图，关闭/卸载释放 | Observer；事件负责视图同步，不冒充持久版本历史 |
| 鲸归 | 领域校验、存储、模型流、远程结果、三维运行时各有边界；场景事件同步视图 | 深模块、Adapter、Observer；渲染器不拥有唯一业务状态，模型文字不决定动作完成或权限 |
| 鲸归家具/热点 | 编辑命令与逆操作；热点 Provider 组合接入现有互动 | Command 与对象组合；阳台小憩扩展只增加 Provider/注册项，不修改聊天、记忆或渲染核心 |
| 鲸归自主生活 | `Life.ts` 负责活动/证据/摘要规则，`WhaleLifeService` 调度；复用原模型端口、场景移动与存储 | 本地与模型选择均走相同执行流程；模型只返回活动枚举，完成事实和人工优先由程序保证，不为模式数量制造空壳类 |
| 鲸归天气重试 | 天气服务隐藏持久额度、等待与外部获取，领域只解释日期和预报 | Adapter 与信息隐藏；恢复旧备份不能回滚网络额度，预设画面不冒充真实天气 |
| 鲸归 0.6 动作 | `CharacterMotion` 定义过渡，`Rig/Props` 组合原画和道具，`PoseAtlas` 解码确认素材，`SceneLifetime` 持有资源 | 表现、资源所有权与宿主事实分别隐藏；Observer 订阅和异步加载明确释放，不把视觉层误称经典 Decorator |

Phase 1/2 的 `box`、`line`、`SvgDocument`、`SvgCodec` 继续用于 Atlas SVG 关系图和旧房间投影。VSCode 大纲只复用 XML 库及 Composite 遍历思路：CLI 可编辑模型会补 id、限制图形种类且不保留源范围，强行复用反而不符合大纲要求。真正 3D 小屋采用独立 Three.js 适配器；旧 SVG 投影不被说成当前 3D 导出。

具体证明见 `source/doc/extension-proof.md`、`source/doc/adr/`、`source/extensions/vscode-svg/REUSE.md`、`source/doc/code-atlas-v3.md`、`source/doc/whale-haven-hotspot-extension.md`、`source/doc/whale-haven-autonomous-life.md`、`source/doc/whale-haven-motion-guide.md`。指标与真实 Git 扩展差异是辅助证据，不能代替功能与失败分支的验证。

## 五、验证结果应怎样理解

| 分组 | 结果依据 | 证明范围 |
|---|---:|---|
| CLI Node 测试 | 198 项通过 | Phase 1/2 回归、扩展、事务及加载契约 |
| VSCode 解析 Node 测试 | 10 项通过 | 层级、无 id、源范围、编辑及损坏 XML |
| 早期 DSH SVG Node 测试 | 14 项通过 | 原会话工具契约 |
| Atlas Node 测试 | 84 项通过 | 分析、快照、两种策略、标签组合、远程参数/错误/流及释放 |
| 鲸归 Node 测试 | 412 项通过 | 新动作优先级、抓取时序、道具/图集与资源释放，连同 PDF、生活、天气及既有回归 |
| 全部 Node 测试 | **718 项通过** | 五个分组相加，不重复计数 |
| 真实 VSCode 宿主检查 | 历史 14 项，2026-11-30 | 所交付同一 VSIX 的真实激活与大纲/文件类型契约；本轮不冒称重新执行 |
| CLI 与版本历史 | 整合时另检 | 新安装依赖并构建；两种装配输出/SVG 相同、bundle 恢复及源码逐文件一致 |
| 原生界面、包与服务 | 按版本分项记录 | 0.6 的范围见本版验收；历史路径不自动算作本轮重做 |

最终道具表现微调后，另复跑了 29 项专项回归并通过；这些是既有相关检查的再次运行，不把总数加成新的独立测试数量。准确运行日志、实现/交付提交、安装包哈希及原生操作结果以本版动作验收记录和整包清单为准。整合打包只重做其清单列明的安装包/源码检查及 CLI smoke，不借此宣称再次执行全部产品测试。

0.6 已保存真实 DSH 的摸摸、QwQ 抓起、坐下阅读、盖被和先起身再摸摸画面；详细范围见本版动作记录。**“先长按，再连续拖到另一处放下”的完整手势时序由专项行为测试覆盖，不声称本轮自动工具已在原生界面完整复现并通过。** 此前用户协助确认的跨位置拖放仍属于其历史版本范围。

历史 0.2 的原生记录涵盖打开、镜头、跨门走动、停止、热点、布置、草稿、挂件与卸载/重装；跨位置长按拖放由用户手工确认。历史 0.3 另有跳跃、躺床、窗边音符、窗景、显式声音开关和一次天气请求记录，声音未录制或独立听评。0.4 的自主生活和 0.5 的真实 PDF/单列抽屉验收继续按原版范围留档。低功耗与 2D 的浏览器/离线覆盖不改称本轮原生手工覆盖，各版文件保持原义。

VSCode 的真实界面截图保留历史日期；2026-11-30 的 14 项 VSIX 宿主检查与鼠标截图验收分别记录。Atlas 0.3 的浅/深色、任务选择、扫描对比和源码定位截图在 `source/doc/images/code-atlas-0.3/`；更早的地图及一次获准模型调用独立留档。自主选择、共读和简短天气的模型端口通过离线流验证，没有据此宣称真实供应方共读/提醒成功。0.6 新动作本身不调用模型，也不扩大历史在线验收范围。

当前源码验收及原始日志在 `source/doc/verification/` 和本版验收文件中；整合检查位于 `evidence/current/integrated-delivery/`。本版角色截图在 `screenshots/whale-haven/current/`，旧完整包的证据和截图归入 `evidence/history/previous-complete/`。公开占位预览继续明确使用虚构存档，不当作真实 DSH 截图。

需要复验时，在 `source/` 安装全部开发依赖后运行：

```sh
npm run check:all
npm run test:all
npm run verify
npm run verify:extensions
npm --prefix extensions/vscode-svg run test:vsix
```

`npm run verify` 与 `npm run verify:extensions` 需要 Git 历史，在无 `.git` 的源码副本中不能凭空工作。应使用下述历史恢复方式或克隆原仓库，再执行 Git 证明/指标脚本。真实宿主检查会启动临时编辑器窗口；DSH 的本机脚本则要求对应 Desktop 已安装。

## 六、版本回溯与课程提交的一个待处理点

源码的准确提交及选定 refs 记录在 `manifest.json`。历史包不复制原工作目录 `.git`、凭据、工作树配置或 reflog；需要恢复版本时可运行：

```sh
git clone --branch whale-haven-v0.6.0 history/svg-software-lab1.bundle coursework-repo
cd coursework-repo
git log --oneline --decorate -15
```

这会检出四部分完整源码对应的 0.6 标签。功能实现提交与其后的文档交付提交分别记录在清单中，回溯时按标签及清单检出，不把上一轮实现哈希写成最终交付提交。恢复后先执行 `npm ci`（需要所有扩展测试时再执行 `npm run setup:extensions`），再运行 Git 证明与指标脚本。`final` 保留 Phase 1，`p2-complete` 包含 CLI 与 VSCode，后续 Code Atlas 和鲸归有各自分支及阶段提交。登记的本机角色图片不在公开 Git 中；需要重建本机角色与新动作时，从总包 `source/extensions/dsh-whale-haven/assets/characters/dafeiyu/` 复制同样位置的四份登记素材，公开占位构建不需要它们。

本次使用 `source/scripts/package-integrated-coursework.py` 整合，参数为旧完整 ZIP、已验收小屋本机 ZIP、完整源码提交、`whale-haven-v0.6.0` 标签、`0.6.0` 版本、`2026-12-04` 日期及新输出路径。小屋归档只是内部构建输入，**最终交付给小组的是一个包含四部分的完整作业 ZIP**。脚本从旧包白名单保留课程资料及未变的 VSIX/Atlas/旧 SVG 包；新源码来自已验收版本，源码说明不再在打包时被字符串替换。它在临时环境合并历史、恢复标签、逐文件核对已提交源码和登记素材，重新安装 CLI 依赖、构建并对比两种装配，最后核对全部文件哈希与 UTF-8 文件名。

既有完整 ZIP、各版验收及截图保持原样，新输出使用 `软件设计小组作业完整交付-2026-12-04-0.6.0.zip`。整合清单同时记录两个输入的哈希、保留资料、当前安装包及全部检查结果；历史证据归档不代表本轮重做了那些界面操作。旧脚本 `package:assignment` 和早期 `package:coursework` 保留历史流程，不直接代替本次新版本的整合检查。

**课程原文第 7 部分要求使用 `p2` 标签。目前已发布的旧 `p2` 只指向原 CLI 快照，不含 VSCode；完整实现此前放在 `p2-complete`，本次总包也包含完整源码。** 改写公开 `p2` 会改变他人按该标签检出的内容，需要单独确认后保留备份再处理；不能因已生成完整压缩包，就宣称这个严格标签要求已经完成。提交前应按最终版本清单核对这一点。

## 七、建议的汇报顺序

先展示 CLI 的真实扩展和行为兼容，再展示 VSCode 的宿主回调与大纲源码定位；接着说明 Atlas 如何从全量图转向具体任务和局部证据，最后演示鲸归的摸摸、抓起、抱书和盖被，区分画面动作、活动完成与 PDF 阅读游标，再说明本地自主生活、日记来源和模型入口。每部分都结合一个成功路径、一个失败/降级分支和实际模块调用关系讲清楚，避免只展示截图或堆模式名称。

完整资料已按用途保留，但并非每个历史方案都代表最终实现。涉及实际功能、包哈希、测试数量或界面覆盖时，优先采用本次清单和对应版本验收记录。
