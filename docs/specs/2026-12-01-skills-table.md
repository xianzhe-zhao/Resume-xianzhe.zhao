---
spec_version: 2
hash_scope: sections_1_8_a_normalized
spec_revision: 1
status: accepted
sign_prompt: "刚才的说明可能造成误解：是否要签约？如果需要签约，请发送“签约”两个字才可以；不发送“签约”两个字，我不会开始编码。只发送这两个字，不要加标点、引号或其他内容。"
sign_requested_at: "2026-12-01T13:14:53+08:00"
signed_by: "用户（会话内发送「签约」）"
signed_at: "2026-12-01T13:14:53+08:00"
sign_quote: "签约"
sign_hash: "85d8208c5cf9d530da25fb5c89ecdaa2de458468a89a3a44c7bd4a7589ac961e"
confirmed_clauses: "C1-C12"
decisions: "方案 02 整行分组表；图标收敛为分组级 9 个；4 长名改短；版本 1.9.3→1.10.0；不启用目标管理（用户只回「签约」）；J1 修订属签约前编辑，rev1 即签约版本"
accept_prompt: "刚才的说明可能造成误解：是否需要验收？如果需要验收，请发送“验收”两个字才可以；不发送“验收”两个字，我不会进入 PR。只发送这两个字，不要加标点、引号或其他内容。"
accept_requested_at: "2026-12-01T13:55:42+08:00"
accepted_by: "用户（会话内发送「验收」）"
accepted_at: "2026-12-01T13:55:42+08:00"
accept_quote: "验收"
accept_commit: "df14b8210fa9b68e27c6d0e3cf6566f7a2b7996d"
accepted_items: "A1,A2,A3,A4,A5,A6,A7,A8"
---

# 2026-12-01 技能区改造（整行分组表）— spec 契约

> 本文件是本次需求的唯一事实来源。
> `status` ∈ {draft, signed, paused, accepted}；改契约先置 `paused` 并落 pause 记录，重新签约后恢复。
> 签约唯一判定：用户消息 `strip()` 后严格等于“签约”；验收唯一判定：严格等于“验收”。

---

## 1. 背景与目标（what & why）

线上 `/ai` 的 03/SKILLS 区块用“图标在上、名称在下”的徽章墙：54 项技能里 24 项（44%）没有专属图标，全部回落成同一个对话气泡；同一行卡片被强制等高，AI 编程工具卡高 573px、内容仅 332px，空白 241px；区块总高 1766px，一屏放不下；说明文案写着「7 个方向 · 28 项技能」，与实际 9 组 54 项不符。
目标：改为单卡整行分组表（方案 02），技能改胶囊标签，图标收敛到分组级 9 个，区块高度降到约 1044px，文案与计数从数据实时生成。
需求来源：用户原话「简历中的这些技能卡片显示太乱了。能帮我优化吗 并给出解决方案」，经 10 套方案评审后选定「02」。

### 需求澄清记录（Step 1 产出，签约时展示给用户确认）

- **原始需求**：「简历中的这些技能卡片显示太乱了。能帮我优化吗 并给出解决方案」。
- **优化后需求**：把 `/ai`（及 `/fullstack` `/erp` `/pm` 四方向共用）03/SKILLS 区块由“3 列等高徽章卡”改为“单卡整行分组表”：每行左侧为分组图标 + 分组名，右侧为该组技能的胶囊标签；图标由逐项（54 个）收敛为分组级（9 个）；说明文案的“方向数 · 技能数”由数据实时计算；4 个超长技能名改为短名；打印、手机断点、入场动效同步适配。
- **优化说明**：补了可验收的量化口径（区块高度、图标数、空白像素、断点数）；把“好看/不乱”拆成可测的结构断言；把“图标墙”定位为数据与渲染的覆盖率问题而非审美问题；确认了部署真源是 `public/app.js.gz`（明文 `public/app.js` 是陈旧副本，`git ls-tree` 显示其 57348 字节，gz 解压 68540 字节）。
- **用户问答（分轮决策清单）**：
  - R1｜本轮查验：用生产产物（解压 `app.js.gz` + 线上 `style.css`）在本地重建页面，量得 24/54 项图标兜底、单卡空白 241px、区块 1766px、文案 7/28 过期；据此提问：三套排版（胶囊卡 / 整行表 / 主次分层）选哪套；用户答：先要求「给我设计 10 个 我再挑一下 整点不同的风格」。
  - R2｜本轮查验：按真实 9 组 54 项数据渲染 10 套排版并逐套截图（含卡片、行表、目录、深墨、色带、技能栈、极简、砖块等），实测区块高度 835–1143px；据此提问：从 10 套里挑编号，可组合；用户答：「02」（整行分组表）。
- **用户约束（裁判员规则源）**：项目 `CLAUDE.md`（暖色 8 区设计系统直读 hub `living-styleguide`、零依赖、admin 禁原生弹窗、主站不引 admin.css）；全局 `AGENTS.md`（ship-it 9 步、禁止 AI 合并 PR、凭据不入库、批量文本 UTF-8）；`docs/ci-cd-guide.md`（双分支部署：test→3002、main→3000）。
- **决策展示记录**：10 套方案以截图 + 单文件预览 `tmp/skills-10-options.html` 完整列出，逐套给出气质/密度/打印/手机/代价五列对比；用户回复「02」确认。
- **四零件清晰度自评**：角色 高（AI 应用开发岗求职者本人查看简历）、任务 高（技能区排版重构）、背景 高（图标墙 + 空白 + 文案过期已量化）、要求 高（结构、图标数、断点、打印、动效均有可测口径）。

## 2. 方案自审（怎么做）

- **复用盘点**：`public/app.js` 的 `skills()` 渲染器、`ICONS` 图标表与 `icon()` 函数、`secHead()` 区块头、`esc()` 转义；`public/style.css` 的暖色令牌（`--surface/--accent-soft/--accent-ink/--ink/--muted`）、区块间距规则、`@media print` 与 `html.print-portrait/landscape` 打印框架；`test/test.py` 的 283 项断言与 `test/cdp-print.mjs` 的打印实测；`public/admin.js` 的技能编辑（分组名 + 每行一项的 textarea）。
- **决策**：B 扩展 —— 复用现有渲染器、图标函数与令牌，替换技能区的结构与样式，新增 9 个分组图标，不改数据结构与接口。放弃了 A 复用（仅调 CSS 无法覆盖 24 项缺失图标，等高卡片空白仍在）；放弃了 C 新建（新建组件体系要连带改 admin 编辑与 12 处测试断言，复用成本更低）。
- **影响面**：页面 `/ai` `/fullstack` `/erp` `/pm` 的 03/SKILLS 区块（四方向共用同一 base.skills）；接口与调用方无变更；表/字段无变更；配置/缓存无变更；测试侧 `test/test.py` 约 12 处技能断言、`test/cdp-print.mjs` 2 处打印列数断言需同步；打印样式 `@media print` 与 preview-mode 镜像共 36 条技能样式规则需替换（含 4 条网格列规则、4 条 `.skills` 内边距、28 条组件规则；以部署真源 `style.css.gz` 44116 字节版为基线，不以明文 32191 字节陈旧版为基线）。
- **入口清单**：① 导航「技能档案」锚点 `#skills`（四个方向页共用）；② 直达 URL `/ai` `/fullstack` `/erp` `/pm`；③ 页脚无技能入口；④ 管理后台 `/admin` → 技能编辑 → 保存 → 前台刷新。
- **兼容性**：`admin` 新增分组名不在映射表时回落通用图标，不报错；旧长名数据仍可正常换行显示；`en` 版本（7 组）走同一渲染器，计数文案随数据变化。
- **成本预算**：无（纯前端渲染，无 LLM/付费 API 调用）。
- **安全增量**：自上次周期审查（`docs/security-review-log.md` 最近一次）无新增依赖、无新增外部输入面；本次只改渲染字符串与 CSS，仍走 `esc()` 转义。
- **测试策略**：契约用例按 C1–C12 派生（结构、计数、图标数、断点、打印、动效、数据治理、产物一致、回归）；坐标断言量行高、标签列宽、`scrollWidth` 无横向滚动；回归范围＝核心功能回归（四方向页面 200、数据 API、鉴权、保存、上传、404、静态资源），因触及 `.skills` 共用区块与 `style.css` 共用样式。`test/test.py` 现为 251 条 `check()` 静态调用（运行时展开 283 项断言），本 spec 统一按运行时 283 项口径引用。异常路径（超长技能名、空分组）用 `/admin` 保存接口注入构造，测试后立即还原 `data/resume.json` 并校验 SHA-256 一致。
- **前端演示**：`docs/specs/2026-12-01-skills-table/preview.html`（左“现状”右“方案 02”，同一份真实数据渲染；覆盖 1290px 桌面档与 390px 单列档；560–1023px 中档由 `test/cdp-skills.mjs` 断言；仅评审用，不进产物）。
- **方案分析产出物**：`docs/reviews/2026-12-01-skills-analysis.html`（10 选项决策树 + 最危险假设验证方式）。
- **变更涉及的文件清单**：提交 `public/app.js.gz`、`public/style.css.gz`、`test/test.py.gz`、`data/resume.json`、`test/cdp-print.mjs`、`test/cdp-skills.mjs`（新建，承载 C6/C8/C10）、`docs/specs/2026-12-01-skills-table.md`、`docs/specs/2026-12-01-skills-table/preview.html`、`docs/reviews/2026-12-01-*.md`、`docs/reviews/2026-12-01-skills-analysis.html`、`docs/deploy-runbook.md`（§3 核心功能清单第 1 行补记技能区行表断言）、`CHANGELOG.md`、`package.json`。`public/app.js`、`public/style.css`、`test/test.py` 是本地解包产物，按 P2 不提交。
- **降级声明**：Playwright 可用（Python playwright 1.64.1 + 本机 Chromium 1248），坐标断言用真实浏览器；`test/cdp-print.mjs` 需本机 Chrome/Edge（已确认可用）；ast-grep/LSP 未安装 → 影响面分析用 grep，精度低于符号级引用。
- **执行形态/角色矩阵**：形态 1 小改（多文件但单模块、低风险、无外部输入）；必派 代码安全员 + 监察员 + 测试员 + 裁判员（J1/J3/J4）；未启用 需求分析师（需求已由 10 套方案评审收敛）、性能工程师（无性能敏感点）、深度安全审计（无新增攻击面）。
- **闸门**：开工前 `check_roles.py --stage start`；核销 `--stage verify`；验收 `--stage accept`；签约后改契约先置 `paused` 并落 pause 记录。

**流程规则（P1..P3）**：

- **P1** 部署真源是 `public/app.js.gz`、`public/style.css.gz`、`test/test.py.gz`（CI `deploy-test.yml` / `deploy-prod.yml` 均以 `gunzip -kf` 还原这三件）。当前三个明文都落后于 `.gz`（`public/app.js` 57348 vs 68540、`public/style.css` 32191 vs 44116、`test/test.py` 52375 vs 56490 字节）：编辑前必须先 `gunzip -kf public/app.js.gz public/style.css.gz test/test.py.gz` 还原，改完用 `gzip -9 -n` 重新打包并解压比对 SHA-256 一致。
- **P2** `public/app.js` 已在 `.gitignore` 登记但仍被 git 跟踪；`public/style.css` 与 `test/test.py` 同样被跟踪。三个明文解压后为 68540 / 44116 / 56490 字节，超过公司防火墙 36KB 单文件上传阈值，本次只提交 `.gz`，不提交三个明文的变更；提交前用 `git status` 确认明文未进暂存区。`.gitignore` 补登与 `git rm --cached` 另开 spec 处理，不在本单范围。
- **P3** 测试断言按本契约重写，不从代码实现反推。

## 3. 技术蓝图（按涉及领域填，不涉及写“无变更”）

- **前端**：`app.js` 的 `skills(D)` 改为输出 `<div class="skill-table">` + 每分组 `<div class="skill-row">`（`<div class="skill-row-head"><span class="skill-row-ico">svg</span><h3>分组名</h3></div>` + `<div class="skill-chips"><span class="skill-chip" title="数据技能名">数据技能名</span></div>`）；新增 `GROUP_ICON` 映射与 9 个 24×24 线性图标（`code/server/monitor/database/sparkles/cpu/cloud/briefcase/terminal`），未命中回落 `chat`；`secSkillsNote` 改为 `skills()` 内按 `非空分组数` 与 `技能总数` 实时拼装（中英两套文案）；GSAP 入场目标由 `.skill-badge` 改为 `.skill-row`（stagger 0.06s、位移 16px），ScrollTrigger 的 `items` 由 `.skill-card` 改为 `.skill-row`；移除 `.skill-badge` 的 yoyo 漂浮动画。
- **UI 坐标断言点**：1290×900 视口下 `.skills` 区块高度 ≤ 1200px；每行 `.skill-row` 高度 40–80px；`.skill-row` 左侧标签列 172px ±1px；390×844 视口下 `document.documentElement.scrollWidth ≤ 391`；胶囊不裁切（`scrollWidth ≤ clientWidth + 1`）。
- **后端**：无变更。
- **数据库**：无变更。
- **环境依赖**：无新增依赖（`package.json` 依赖保持为空）；无新增端口与环境变量。

## 4. 非目标（out of scope）

- 不做：分组语义重组（仍是语言/后端/前端/数据/AI 工程/模型/架构与运维/企业系统/AI 编程工具 9 组，组名不改）。
- 不做：技能熟练度、进度条、等级评分（无客观依据，不虚构）。
- 不做：管理后台技能编辑 UI 改版（沿用现有 textarea 编辑）。
- 不做：其他区块（Hero/About/Experience/Projects/Education/Off Duty）的视觉改动。
- 不做：暗色模式与玻璃拟态（项目 Known Gaps 明示不做）。
- 不做：引入任何前端库或构建工具（零依赖约束）。

## 变更类型

轨道：**feature**（新增需求）。步骤序列：1 澄清 → 2 spec + 前端演示 → 3 编码 → 4 测试 → 5 核销 → 6 验收 → 7 PR → 8 发布 → 9 清理。

## 5. 契约条款（C1 / C2 / …）

### C1 技能区渲染为单卡整行分组表（revision: 1）

- **验收方式**：ai
- **前置条件**：`data.resume.json` 的 `base.skills` 为非空对象，值为字符串数组。
- **后置条件**：`.skills` 内只有一个 `.skill-table` 容器；`.skill-row` 数量等于非空分组数（当前数据 9）；页面不再出现 `.skill-cards` / `.skill-card` / `.skill-badge` 类名。
- **失败行为**：`base.skills` 为空对象或全部为空数组时，`skills()` 返回空字符串，区块不渲染，页面不出现空容器。
- **不变式**：任意时刻 `.skill-row` 数 + 跳过数 = `Object.keys(base.skills).length`。
- **修订台账**：rev1（原始）：技能区为单卡整行分组表 —— 签约时确立，authority: user。

### C2 每行左侧为分组图标 + 分组名（revision: 1）

- **验收方式**：ai
- **前置条件**：分组名为非空字符串。
- **后置条件**：每个 `.skill-row` 含一个 `.skill-row-head`，其中 `.skill-row-ico` 内含一个 `svg.ic`，分组名以 `h3` 呈现；9 个中文分组名映射到 9 个互不相同的图标；技能区 `svg` 总数等于分组数（当前 9）；英文态 7 个分组名同样有专属映射（`Backend`→server、`Frontend`→monitor、`Database / Automation`→database、`ERP / Reporting`→briefcase、`AI / Cloud / Systems`→cloud、`AI Coding Tools`→terminal、`LLM Models`→cpu），EN 态 7 行图标互不相同。
- **失败行为**：分组名未在映射表中时回落 `chat` 图标，不抛异常、不输出空 `svg`。
- **不变式**：技能区不再逐项渲染图标（`svg` 数不随技能数增长）。
- **修订台账**：rev1（原始）：分组图标 + 分组名，未知分组回落 —— 签约时确立，authority: user。

### C3 每项技能为一个胶囊标签（revision: 1）

- **验收方式**：ai
- **前置条件**：技能名为非空字符串。
- **后置条件**：每项技能渲染为一个 `.skill-chip`，文本等于数据中的技能名，`title` 属性等于同一数据名（C5 改短名后 title 与文本同为短名，本次不引入别名结构）；胶囊数等于技能总数（当前 54）；胶囊在行内换行排列，不横向溢出。
- **失败行为**：展示名超过 40 个字符时胶囊允许折行到 2 行，不撑破卡片、不产生横向滚动条。
- **不变式**：`.skill-chip` 数 = `base.skills` 全部数组长度之和。
- **修订台账**：rev1（原始）：技能胶囊 + title 全名 + 超长折行 —— 签约时确立，authority: user。

### C4 区块说明文案由数据实时计算（revision: 1）

- **验收方式**：ai
- **前置条件**：`skills()` 已统计出非空分组数 N 与技能总数 M。
- **后置条件**：`.skills .sec-note` 文本为「N 个方向 · M 项技能，分组呈现。」；英文版为「N directions · M skills, grouped.」；当前数据下为「9 个方向 · 54 项技能，分组呈现。」。
- **失败行为**：区块不渲染时文案随区块一并消失，不残留。
- **不变式**：文案中的 N 与 M 等于当次渲染实际使用的分组数与技能数（不再出现硬编码 7/28）。
- **修订台账**：rev1（原始）：计数文案实时计算 —— 签约时确立，authority: user。

### C5 4 个超长技能名改为短名（revision: 1）

- **验收方式**：ai + human
- **前置条件**：`base.skills` 中 4 条带全角括号或过长的名称。
- **后置条件**：数据中改为 `PostgreSQL`、`通义千问`、`BGE`、`LB + Nginx + WAS`；分组数与组名不变（9 组）；技能总数不变（54 项）；详细描述仍保留在 `experience` / `projects` 段落。
- **失败行为**：9 组、54 项、4 个短名任一不符即判失败（由 C5 用例断言）。
- **不变式**：不丢失技能事实（技术名与能力点仍在简历其他段落出现）。
- **修订台账**：rev1（原始）：4 个长名改短名 —— 签约时确立，authority: user。

### C6 响应式三档（revision: 1）

- **验收方式**：ai
- **前置条件**：视口宽度 W。
- **后置条件**：W ≥ 1024px 时 `.skill-row` 为两列（标签列 172px）；560px ≤ W < 1024px 时仍为两列（标签列 148px）；W < 560px 时标签列在上、胶囊列在下，单列堆叠。
- **失败行为**：W = 390px 时 `document.documentElement.scrollWidth ≤ 391`，不出现横向滚动。
- **不变式**：任意断点下胶囊文本完整可见，不被裁切。
- **修订台账**：rev1（原始）：三档响应式 + 无横向滚动 —— 签约时确立，authority: user。

### C7 打印保持行表结构（revision: 1）

- **验收方式**：ai
- **前置条件**：`html.print-portrait` 或 `html.print-landscape` 类生效。
- **后置条件**：打印态保留 `.skill-table` 行表结构；`.skill-row` 应用 `break-inside: avoid`；打印样式中不再存在 `.skill-cards` 的两列/三列网格规则；打印态与应用内打印预览（`html.preview-mode` + `html.print-portrait/landscape`）共用同一行表结构，`style.css` 中 preview-mode 镜像的技能规则一并替换为 `.skill-table` / `.skill-row` / `.skill-chip`。
- **失败行为**：行不被分页截断；打印产物不出现空白页。
- **不变式**：打印态胶囊文本与屏幕态一致（短名一致）。
- **修订台账**：rev1（原始）：打印行表不跨页 —— 签约时确立，authority: user。

### C8 动效（revision: 1）

- **验收方式**：ai
- **前置条件**：页面滚动到 `#skills`。
- **后置条件**：`.skill-row` 以 stagger 0.06s、位移 16px 依次入场；`.skill-chip` hover 时背景变为 `--accent-soft`；技能区不再有 yoyo 漂浮动画。
- **失败行为**：`prefers-reduced-motion: reduce` 时无入场动画，元素直接可见；入场结束后无元素残留 `opacity: 0`。
- **不变式**：入场动画不改变行高与列宽（不触发布局抖动）。
- **修订台账**：rev1（原始）：行入场 + 胶囊 hover，移除漂浮 —— 签约时确立，authority: user。

### C9 产物同步（revision: 1）

- **验收方式**：ai
- **前置条件**：本地完成明文修改。
- **后置条件**：`public/app.js.gz` 解压内容与 `public/app.js` 一致；`public/style.css.gz` 解压内容与 `public/style.css` 一致；CI `gunzip -kf` 后页面渲染与本地一致。
- **失败行为**：gz 与明文不一致时测试失败，不进入验收。
- **不变式**：`.gz` 是部署真源，明文是本地运行时解包产物。
- **修订台账**：rev1（原始）：gz 与明文一致 —— 签约时确立，authority: user。

### C10 页面无未捕获异常（revision: 1）

- **验收方式**：ai
- **前置条件**：页面加载完成。
- **后置条件**：`/ai` `/fullstack` `/erp` `/pm` 四个页面加载与滚动到技能区全程 `pageerror` 为 0。
- **失败行为**：出现未捕获异常即判失败。
- **不变式**：`skills()` 对缺字段（`base.skills` 缺失、分组值为 null）不抛异常。
- **修订台账**：rev1（原始）：四方向页面零未捕获异常 —— 签约时确立，authority: user。

### C11 核心功能回归（revision: 1）

- **验收方式**：ai
- **前置条件**：`python test/test.py` 与 `node test/cdp-print.mjs` 可执行。
- **后置条件**：`test.py` 全量通过（含改写后的技能断言）；`cdp-print.mjs` 全量通过；四方向页面 200、数据 API、鉴权、保存、头像上传、静态资源、404 断言保持通过；`/admin` 技能编辑保存后前台刷新可见。
- **失败行为**：任一断言失败即判失败，不进入验收。
- **不变式**：零依赖约束保持（`package.json` dependencies 为空）。
- **修订台账**：rev1（原始）：全量回归 + 后台编辑可用 —— 签约时确立，authority: user。

### C12 版本与变更记录（revision: 1）

- **验收方式**：ai
- **前置条件**：`package.json` 当前 `1.9.3`。
- **后置条件**：版本号按 SemVer 递增为 `1.10.0`（feature → minor）；`CHANGELOG.md` 顶部新增 `[1.10.0]` 条目，含变更摘要、测试结论、影响面、回滚方式。
- **失败行为**：版本号与 CHANGELOG 不一致即判失败。
- **不变式**：版本号只在 `package.json` 与 `CHANGELOG.md` 两处声明且取值一致。
- **修订台账**：rev1（原始）：1.9.3 → 1.10.0 —— 签约时确立，authority: user。

## 6. 验收标准（用户逐条打勾）

- [x] A1 打开 `/ai`，03/SKILLS 是一张白色卡片、共 9 行；每行左侧是「方形图标 + 分组名」，右侧是该组技能的胶囊标签。
- [x] A2 区块说明显示「9 个方向 · 54 项技能，分组呈现。」（不再是 7 个方向 · 28 项）。
- [x] A3 9 个分组的图标各不相同，页面里不再出现同一气泡图标重复多次的现象。
- [x] A4 数据区显示短名：`PostgreSQL`、`通义千问`、`BGE`、`LB + Nginx + WAS`；鼠标悬浮胶囊显示该技能的 `title`（与文本同为数据名），原始长描述仍可在经历/项目段落读到。
- [x] A5 浏览器窗口缩到 390px 宽：分组名在胶囊上方，页面没有横向滚动条。
- [x] A6 应用内打印预览与浏览器打印对话框（竖版/横版各一次）：技能行不被分页截断，不出现两列/三列卡片。
- [x] A7 滚动到技能区，9 行依次入场；鼠标悬浮胶囊底色变深。
- [x] A8 `/admin` 改一个技能名并保存，前台刷新后技能区显示新名字。

## 7. 边界与异常

| 场景 | 期望表现 |
|---|---|
| `base.skills` 为空对象 | 整个技能区块不渲染，页面无空卡片 |
| 某分组值为空数组 | 跳过该行，不渲染空行 |
| 分组名为映射表外的名字（后台新增） | 回落通用图标，正常渲染 |
| 技能名超过 40 个字符 | 胶囊折行到 2 行，不撑破卡片、不产生横向滚动 |
| 同一分组出现重复技能 | 原样渲染，不去重、不报错 |
| 打印时行恰好落在分页边界 | `break-inside: avoid` 生效，整行移到下一页 |
| 系统开启减少动效偏好 | 无入场动画，元素直接可见 |
| 旧浏览器不支持 `gap`（grid/flex） | 退化为无间距排列，内容仍完整可读 |

## 8. 三问完整性检查 + DoR（不过不得开工）

- [x] ① **取值范围**：分组名为非空字符串（任意长度）；技能名为非空字符串；N、M 为非负整数；图标 key 取自枚举 10 个（9 个分组 + `chat` 兜底）；断点为固定三档 1024/560。
- [x] ② **状态流转**：本区块无业务状态机；仅有渲染态（有数据/无数据）与语言态（zh/en）两种正交状态，均由 `skills(D)` 一次计算得出。
- [x] ③ **生成逻辑**：`skills(D)` 返回「区块头（含实时计数文案）+ 单卡行表」，行表由 `Object.keys(base.skills)` 过滤空分组后逐组拼装。

**DoR 自检**：需求无歧义 ☑、技术可行 ☑、影响面已盘 ☑。

---

## 9. 核销记录（Step 5 填写，PR 里引用）

| 条款 | 用例名 | 用例文件 | 结果 | 路径真实性 |
|---|---|---|---|---|
| C1 | `test_c1_skills_table_rows` | `test/test.py` | ✅ | `python -X utf8 test/test.py` EXIT=0（289/289） |
| C2 | `test_c2_skill_row_group_icon` | `test/test.py` | ✅ | `python -X utf8 test/test.py` EXIT=0（289/289） |
| C3 | `test_c3_skill_chips_count_and_title` | `test/test.py` | ✅ | `python -X utf8 test/test.py` EXIT=0（289/289） |
| C4 | `test_c4_skills_note_dynamic` | `test/test.py` | ✅ | `python -X utf8 test/test.py` EXIT=0（289/289） |
| C5 | `test_c5_skill_labels_short` | `test/test.py` | ✅ | `python -X utf8 test/test.py` EXIT=0（289/289） |
| C6 | `test_c6_skills_responsive` | `test/cdp-skills.mjs` | ✅ | `node test/cdp-skills.mjs` EXIT=0（11/11） |
| C7 | `test_c7_skills_print_rows` | `test/cdp-print.mjs` | ✅ | `node test/cdp-print.mjs` EXIT=0（64/64） |
| C8 | `test_c8_skills_motion` | `test/cdp-skills.mjs` | ✅ | `node test/cdp-skills.mjs` EXIT=0（11/11） |
| C9 | `test_c9_assets_gz_sync` | `test/test.py` | ✅ | `python -X utf8 test/test.py` EXIT=0（289/289） |
| C10 | `test_c10_no_page_errors` | `test/cdp-skills.mjs` | ✅ | `node test/cdp-skills.mjs` EXIT=0（11/11） |
| C11 | `test_c11_core_regression` | `test/test.py` | ✅ | `python -X utf8 test/test.py` EXIT=0（核心段 48 项全绿，289/289）；打印侧同用例另见 `test/cdp-print.mjs` EXIT=0（64/64） |
| C12 | `test_c12_version_changelog` | `test/test.py` | ✅ | `python -X utf8 test/test.py` EXIT=0（289/289） |
- 测试报告：`docs/reviews/2026-12-01-test-report.md`
- 测试证据：每个测试文件记 `path/pre_sha256/post_sha256/run_started_at/run_finished_at`；运行窗口内测试文件不得变更。
- 审查报告：`check_roles.py --stage start|sign|verify|accept` 退出码 0；报告含 `spec_revision`/`spec_hash`/`汇总来源`。
- 核销率：12/12（Step 5 回填，依据 `docs/reviews/2026-12-01-test-report.md`）
- 分级回归：核心功能回归（触及 `.skills` 共用区块与共用样式）——支柱 1 共 48 项全绿（四方向页面 21 / 数据 API 4 / 静态资源 9 / 鉴权保存上传 14），报告见 `docs/reviews/2026-12-01-test-report.md`。

> 每行必须有用例名、用例文件、结果 ✅、路径真实性；用例名必须在用例文件中出现，报告里同名 ±2 行内必须有 PASS/通过/✅。
> SKIP 必须退出码 2；退出码 0 + SKIP = 假绿，FAIL。