---
spec_version: 2
hash_scope: sections_1_8_a_normalized
spec_revision: 1
status: signed
sign_prompt: "Admin 视觉向主站暖色 8 区统一 + DESIGN.md 纳入 living-styleguide hub（跨两仓）：C1-C9 admin.css/admin.js 视觉统一 + 缺陷治理（暖色令牌对齐主站 + 复用 hub 通用骨架 + 修 var(--border) + 清硬编码 + 替换 alert）；C10-C12 hub 新建 projects/resume/DESIGN.md + 索引 + sync-targets + Resume CLAUDE.md 指向 hub（hub 唯一真相源，Resume 不建副本）。跨两仓严格分开提交（hub 先合并再提 Resume PR）。刚才的说明可能造成误解：是否要签约？如果需要签约，请发送“签约”两个字才可以；不发送“签约”两个字，我不会开始编码。只发送这两个字，不要加标点、引号或其他内容。"
sign_requested_at: "2026-11-30T11:54:44+08:00"
signed_by: "用户 xianzhe-zhao"
signed_at: "2026-11-30T11:55:07+08:00"
sign_quote: "签约"
sign_hash: "437b51c36c42d09bb662069cdee2ac4ee59cd8a421e93216fde669bc6a34974e"
confirmed_clauses: "C1,C2,C3,C4,C5,C6,C7,C8,C9,C10,C11,C12"
decisions: "R1=admin 向主站暖色 8 区看齐（只改 admin 主站不动）；R2=一并治理（var(--border)+硬编码+alert+spring/光环）；R3=挂靠 hub projects/resume/（跨两仓已授权）；跨仓库主体=规范基准 living-styleguide + 改动对象 living-styleguide+Resume；hub 唯一真相源=projects/resume/DESIGN.md，Resume 不建副本（baobaozhushou 模式）；风格不冲突=通用骨架复用+配色项目专属+材质差异如实记录；提交顺序=hub 先合并再提 Resume PR；目标管理=不启用；执行形态=团队模式（必派代码安全员/监察员/裁判员/测试员）；变更类型=feature；版本=1.9.1→1.9.2"
accept_prompt: ""
accept_requested_at: ""
accepted_by: ""
accepted_at: ""
accept_quote: ""
accept_commit: ""
accepted_items: ""
---

# 2026-11-30 Admin 视觉向主站暖色 8 区统一 + 缺陷一并治理 — spec 契约

> 本文件是需求的唯一事实来源。`status` ∈ {draft, signed, paused, accepted}；签约唯一判定：用户消息 `strip()` 后严格等于"签约"；验收唯一判定：严格等于"验收"。
> 方案分析产出物：`docs/reviews/2026-11-30-admin-unify-analysis.html`（C9 硬约束，含选项/推荐/决策树/理由标记）。

---

## 1. 背景与目标（what & why）

用户反馈 /admin 页面"跟整体性不友好，需要适配统一性的 admin 页面中的所有页面"。扫描发现 admin.css 走的是"app-screens 规则 / 平面卡片 / 1px 线 / 无阴影 / teal 点缀"，与主站 style.css 的"暖色 8 区 / 暖奶油底 / 琥珀橙 / 大圆角 + 轻阴影"是两套完全不同的设计语言——这是"不友好"的根因。此外 admin.css 藏有 `var(--border)` 未定义等暗病，admin.js 有 6 处内联硬编码 + 6 处原生 alert。目标是让 admin 全部页面（登录 + 简历编辑器 + 面试题库 3 视图 11 卡片块）向主站暖色 8 区看齐，并一并治理上述缺陷，主站不动。

### 需求澄清记录（Step 1 产出，签约时展示给用户确认）

- **原始需求**（用户原话，2026-11-30）："/admin 页面跟整体性不友好。需要适配统一性的 admin 页面中的所有页面"
- **优化后需求**：前端开发（角色）把 /admin 后台的 3 个视图（登录页 / 简历编辑器 / 面试题库）共 11 个卡片块的视觉语言，从当前的"冷灰扁平 app-screens"统一对齐到主站「暖色 8 区」设计系统（暖奶油底 / 琥珀橙强调 / 大圆角 + 轻阴影 / 胶囊形导航），并一并治理 admin.css 的 `var(--border)` 未定义等 CSS 暗病、admin.js 的 6 处内联硬编码、6 处原生 alert（任务），因为 admin 当前与主站视觉割裂且自身有暗病，用户要求"适配统一性"（背景），改完后 admin 全页面视觉与主站一致、无原生 alert、无硬编码颜色、无未定义 CSS 变量、主站零影响（要求）。
- **优化说明**：补全了四零件（角色=前端开发、任务=3 视图 11 卡片块视觉对齐 + 暗病治理、背景=admin 与主站割裂 + 自身暗病、要求=视觉一致 + 无 alert + 无硬编码 + 主站零影响）；把"所有页面"明确为 admin 的 3 视图 11 卡片块（登录页 / 基础信息 / 核心技能 / 工作经历 / 教育 / 个人项目 / 当前版本 / 分享导出 / 操作行 / 面试题库筛选 / 面试题库编辑）。

- **用户问答（分轮决策清单）**：

  - **R1**：查验 admin.css/admin.js/admin.html + 对照主站 style.css → 发现三套设计语言打架（admin 冷灰扁平 #eef0f2+#256f82 vs 主站暖色 8 区 #faf5ec+#e08a3c vs 内存静海银），admin.css 还有 `var(--border)` 未定义（4 处）、杂色 `#fcfaf6`/`#fff`、孤立 9px 圆角等暗病。据此提问：admin 应向哪一套视觉语言看齐？用户答：admin 向主站「暖色 8 区」看齐（只改 admin，主站不动）。

  - **R2**：查验 主站 :root 有 9 个令牌（--bg/--bg-soft/--surface/--ink/--muted/--accent/--accent-deep/--accent-ink/--accent-soft）可复用；admin.html 独立加载 admin.css 不引 style.css（test.py C8/C26/C28 断言印证）；admin.js 有 6 处内联硬编码 `style="color:#5a6068"` 等 + 6 处原生 alert。据此提问：除视觉统一外，要不要把这轮发现的缺陷一并治理？用户答：一并治理（视觉统一 + 修 var(--border) + 清内联硬编码 + 替换 alert + 补按压 spring/焦点光环）。

  - **R3**：查验 Resume 无 DESIGN.md（仅 CHANGELOG.md/README.md）+ living-styleguide 是设计中枢（DESIGN.md 526 行静海银体系 + projects/baobaozhushou/DESIGN.md 先例 + sync-targets.json 仅挂豹豹 + docs/design-sync-guide.md 规定"项目直读 hub 不落地副本"）+ Resume 暖色 8 区与 hub 静海银是两套对立美学（暖琥珀橙 vs 冷银灰、实色 vs 玻璃拟态）。据此提问：Resume 设计文档要不要纳入 living-styleguide 中枢？用户答：选项乙——挂靠 hub 的 projects/resume/（在 living-styleguide 仓内新建 projects/resume/DESIGN.md + 更新索引 + sync-targets + Resume 新建 CLAUDE.md 指向 hub），授权跨仓改动。

- **跨仓库主体确认**（ship-it 反越权红线，R3 确定）：本需求涉及 2 个仓库——① **规范基准** = living-styleguide（hub 架构与分类原则的权威）；② **改动对象** = living-styleguide（新建 projects/resume/DESIGN.md + 更新 projects/README.md 索引 + sync-targets.json 加项）+ Resume（新建 CLAUDE.md 指向 hub + admin 视觉统一 admin.css/admin.js + test.py 更新）。两个仓库都改，用户已授权。

- **用户约束（裁判员规则源）**：全局 AGENTS.md——简体中文回复；单轮读图 ≤4 张；停进程先告知；ship-it 9 步不跳步；AI 禁止合并 PR；模糊授权按最窄解释；测试从契约派生；核销机器校验；执行者≠裁定者。项目约束：零依赖（不引入任何前端库）；大文件提交模式（仅提交 .gz，显式 git add，防火墙 >36KB 上传拦截）；admin.html 独立加载 admin.css 不引 style.css（保持后台加载独立）。
- **决策展示记录**：① 统一基准=admin 向主站暖色 8 区看齐（用户 R1 选定，方案 A）；② 治理深度=一并治理（用户 R2 选定）；③ 执行形态=团队模式（主脑判定，多文件 + 测试扩展，用户签约时可否决）；④ 目标管理=签约时问用户。所有需用户拍板的选项已在正文完整列出。
- **四零件清晰度自评**（C10）：角色 高（前端开发）、任务 高（3 视图 11 卡片块视觉对齐 + 暗病治理，已列清单）、背景 高（admin 与主站割裂 + 自身暗病，已附扫描证据）、要求 高（视觉一致 + 无 alert + 无硬编码 + 无未定义变量 + 主站零影响，均可验证）。四零件均为高，进 Step 2。

## 2. 方案自审（怎么做）

- **复用盘点**（实际查过，worktree 现状）：
  - `public/style.css`（368 行）：`:root` 9 个暖色令牌 + 字号 16px/line-height 1.65 + 圆角 22~30px/pill 999 + 轻阴影体系 → **令牌值复制到 admin.css :root**（不 @import，保持 admin 加载独立）
  - `public/admin.css`（313 行）：当前冷灰扁平体系，`:root` 6 个令牌（--bg/--card/--line/--ink/--muted/--accent/--err）→ **重写 :root 为暖色令牌 + 全组件样式对齐主站**；`var(--border)` 未定义（L295/306/310/312）→ **修为 var(--line)**；杂色 `#fcfaf6`/`#fff`/孤立 9px → **清理**
  - `public/admin.js`（620 行）：6 处内联硬编码 `style="color:#5a6068"`（L149/151/163/241/276）+ `'#256f82'`（L301）+ `'#a8631a'`（L563）→ **改为 CSS 类**；6 处原生 alert（L290/302/304/569/582/609）→ **替换为 toast 提示条**
  - `test/test.py`（765 行）：4 条 admin 断言锚定现状——C8 `admin.css 含 login-box + form-grid`（L310）、C26 `admin 不受影响（admin.css 独立）`（L527）、C28 `admin.css 不引用 style.css`（L570）、C12 `无语言切换`（L352）→ **按契约派生更新**（admin 仍独立加载，但视觉向主站看齐，断言语义从"独立"改为"自带暖色令牌 + 不引 style.css"）
  - `server.js`：/admin 路由（L549）吐 admin.html → **不动**
- **决策：B 扩展**——不改系统形态（纯 Node + vanilla JS + JSON + 零依赖），把 admin.css 的令牌体系扩展为复用主站暖色值，admin.js 清理内联硬编码与 alert；同时在 living-styleguide hub 建立 Resume 项目专属设计文档（projects/resume/DESIGN.md），把暖色 8 区沉淀为项目专属规格。理由：admin 与主站视觉割裂的根因是 admin.css 用了一套独立的冷灰令牌；把令牌值对齐主站即可统一，无需新建设计系统。放弃了 A（纯复用，只改配置）的极简性——因为还要治理 var(--border)/alert/硬编码等暗病 + 建立 DESIGN.md 沉淀，不只是换令牌值。
- **影响面**（影响面分析用 grep，精度有限）：
  - 页面：/admin（登录页 + 简历编辑器 + 面试题库 3 视图 11 卡片块）；主站 /ai 等版本页零影响（admin.css 独立加载，不引 style.css）
  - 接口/调用方：无变化（6 个 API 端点 /api/data /api/login /api/logout /api/check /api/save /api/upload /api/data/full /api/interview /api/interview/save 全部不动）
  - 表/字段：resume.json / interview.json 不动
  - 配置/缓存/端口：无新端口、无新依赖、无新环境变量
  - 回归范围：触及 /admin（admin 有自己的核心功能：登录/编辑/保存/tab 切换/头像上传/面试题库）→ admin 核心功能回归；主站不触及 → 轻量冒烟（路由可打开 + 无 5xx + 无未捕获 JS 异常）
- **入口清单**：
  - 直接访问 `/admin`（GET）→ 返回 admin.html（登录页或编辑器，取决于鉴权状态）
  - admin 内部 tab 切换：简历编辑器 ↔ 面试题库（ver-tab 点击）
  - admin 内部版本切换：ai/fullstack/erp/pm（ver-tab 点击）
  - admin 内部操作：保存全部 / 退出登录 / 复制链接 / 导出 HTML / 预览
  - admin 内部编辑器增删：技能分组 / 经历段 / 教育条目 / 面试题目 / 面试分类
- **兼容性**：admin 视觉变化（用户可感知）；API 契约/数据模型/路由/鉴权零变化；导出 HTML 功能保持（导出的 HTML 引用的是主站 style.css，不受 admin.css 改动影响）
- **成本预算**：无（无 LLM/付费 API/新依赖）
- **安全增量**：自上次审查（docs/security-review-log.md）无新增依赖、无新外部输入面。本次只改 admin.css/admin.js/test.py，不涉及后端/接口/数据。
- **测试策略**：
  - `test/test.py` 静态断言：C1 令牌对齐（admin.css :root 含暖色令牌值）、C2-C4 组件视觉对齐（圆角/阴影/胶囊形类名存在）、C5 var(--border) 已修 + 无杂色、C6 admin.js 无内联 `style="color:` 硬编码、C7 admin.js 无原生 alert + 有 toast、C8 登录页暖色、C9 核心回归（admin 登录/编辑/保存/tab + 主站冒烟）
  - 触及 /admin 核心功能 → admin 核心功能回归（test.py admin 段全量）+ 主站轻量冒烟（test.py 主站段）
  - 视觉终审：用户按 A1-An 在浏览器检查 /admin 各页面视觉与主站一致
- **前端演示**（C3，feature 轨道且有 UI 变更）：方案分析产出物 `docs/reviews/2026-11-30-admin-unify-analysis.html` 兼作演示页（含现状 vs 目标对照表 + 决策树），签约时展示给用户。
- **变更涉及的文件清单**（C12）：
  - **Resume 仓**（`D:\project\Resume\.agents\worktrees\dsh-64c49e9e-4937`）：
    - `public/admin.css`（重写 :root 令牌 + 全组件样式对齐主站 + 修 var(--border) + 清杂色）
    - `public/admin.js`（清 6 处内联硬编码 + 替换 6 处 alert 为 toast）
    - `test/test.py`（更新 4 条 admin 断言 + 新增 C1-C12 用例）
    - `test/test.py.gz`（gzipSync 重新生成，随 test.py 提交）
    - `CLAUDE.md`（新建，指向 hub 路径：通用 ../living-styleguide/DESIGN.md + 专属 ../living-styleguide/projects/resume/DESIGN.md）
    - `docs/specs/2026-11-30-admin-unify-style.md`（本 spec）
    - `docs/reviews/2026-11-30-admin-unify-analysis.html`（方案分析产出物）
    - `docs/reviews/2026-11-30-*.md`（审查/测试报告）
    - `CHANGELOG.md`（v1.9.2 条目）
    - `package.json`（1.9.1 → 1.9.2）
  - **living-styleguide 仓**（`D:\project\living-styleguide`）：
    - `projects/resume/DESIGN.md`（新建，Resume 专属设计规格：暖色 8 区令牌 + admin 实现指针 + Known Gaps + 交叉引用，仿 projects/baobaozhushou/DESIGN.md 格式）
    - `projects/README.md`（索引加 Resume 一行）
    - `sync-targets.json`（projects 数组加 resume 项：name/claude_md/hub_docs）
- **降级声明**（C13）：无 Playwright → UI 视觉自测降级为 DevTools 手量坐标 + test.py 静态断言（类名/令牌值/无 alert/无硬编码），精度影响：无法自动量像素级坐标，靠用户视觉终审补足。无 ast-grep/LSP → 影响面分析用 grep，精度有限（已注明）。
- **执行形态/角色矩阵**：形态 2（中改：admin.css 重写 + admin.js 局部 edit + 测试扩展 + 部署测试系统）；必派：代码安全员、监察员、裁判员、测试员；按需：无；未启用：需求分析师（Step 1 澄清已由主脑完成并经用户 R1/R2 确认，契约互审由主脑+监察员+裁判员 ≥1 轮补足）。
- **闸门**：开工前 `check_roles.py --stage start` 退出码 0；改契约先 `status: paused` + pause 记录 + `--stage pause`；签约 `--stage sign`；核销 `--stage verify`；验收 `--stage accept`。

**流程规则（P1..Pn，一行一条；不得占用 C 编号）**：

- **P1** 变更类型 = feature → Step 2 前端演示页已出（docs/reviews/2026-11-30-admin-unify-analysis.html 兼作）；Step 4 每条 C 至少一个用例。
- **P2** 大文件提交模式：`test/test.py.gz` 用 gzipSync 重新生成后提交；raw `test.py` 在 git 中为陈旧跟踪文件，本次仅提交 .gz；提交时显式 `git add` 白名单文件，禁止 `git add -A`（防火墙 >36KB 上传拦截）。admin.css/admin.js 非 .gz 跟踪，正常提交。
- **P3** admin.css 令牌复用方式：复制主站 :root 令牌值到 admin.css :root，不 @import style.css（保持 admin 加载独立，test.py C8/C26/C28 断言语义更新为"自带暖色令牌 + 不引 style.css"）。

## 3. 技术蓝图（按涉及领域填，不涉及写"无变更"）

- **前端**：
  - `public/admin.css`——① `:root` 重写，两类令牌分离声明（**令牌值的唯一真相源 = hub `projects/resume/DESIGN.md`，spec 不重复罗列 hex，编码时从该文件读值**）：
    - **暖色令牌**（项目专属）：`--bg`/`--bg-soft`/`--surface`/`--ink`/`--muted`/`--accent`/`--accent-deep`/`--accent-ink`/`--accent-soft`/`--line`/`--err` 共 11 个，值与主站 `public/style.css` :root 严格一致（复制不漂移；`--line` 为新增，替代未定义的 `--border`）。具体 hex 值以 `D:\project\living-styleguide\projects\resume\DESIGN.md`「Resume 业务配色」节为唯一真相源。
    - **通用骨架令牌**（复用 hub DESIGN.md 通用模板，与配色无关）：`--radius-xs`/`--radius-sm`/`--radius`/`--radius-pill`/`--shadow`/`--shadow-lg`/`--ease`/`--ease-spring`/`--dur-fast`/`--dur`/`--dur-slow` 共 11 个，值与 hub `DESIGN.md` 通用模板一致（复用不另造）。唯一例外：`--shadow`/`--shadow-lg` 的 rgba 基色用暖色 ink（61,53,41）而非 hub 的静海银 ink（31,45,61），保持暖色基调；其余骨架值与 hub 逐字一致。具体值以 hub `DESIGN.md` 为准。
    - ② body 字号 14px→15px、line-height 1.5→1.6（对齐 hub typography）；③ `.login-box` 圆角→`var(--radius)` + `var(--shadow)` + 暖色底；④ `.btn`/`.mini-btn` 圆角→`var(--radius-sm)` + 按压 `transform:scale(0.97)` + `transition: transform var(--dur-fast) var(--ease-spring)`（对齐 hub .bb-btn 规格）；⑤ `.form-row input/textarea` 聚焦 `outline: 3px solid var(--accent-soft)` + `outline-offset: 1px`（对齐 hub .bb-input 3px 光环）；⑥ `.ver-tabs`/`.ver-tab` 胶囊形（`var(--radius-pill)` + active 暖色底）；⑦ `.admin-card` 圆角→`var(--radius)` + `var(--shadow)` + 暖色底；⑧ `.share-item`/`.skill-group-edit`/`.exp-project-edit`/`.edu-edit`/`.iv-category`/`.iv-item-edit` 圆角对齐 + 暖色底 + 修 `var(--border)`→`var(--line)` + 清杂色 `#fcfaf6`/`#fff`；⑨ `.iv-chip` 胶囊形 + `.on` 暖色底（去掉纯黑填充）；⑩ `select#ver_featuredProject` 圆角→`var(--radius-sm)`；⑪ 新增 `.toast` 提示条样式（fixed 底部居中 + 暖色底 + `var(--radius-sm)` + `var(--shadow-lg)` + 自动消失动画）。
  - `public/admin.js`——① 6 处内联 `style="color:#5a6068"` 等 → 移除内联 style，改用 CSS 类（如 `.form-hint`/`.save-status`）；② `'#256f82'`（L301）→ `var(--accent)` 或移除（改走 CSS 类）；③ `'#a8631a'`（L563）→ 移除（改走 CSS 类）；④ 6 处原生 `alert()` → `showToast(msg, type)` 函数（创建 `.toast` 元素 + 自动 2s 消失）；⑤ 新增 `showToast` 工具函数。UI 断言点：admin.css `:root` 含暖色令牌名 + 通用骨架令牌名、admin.js 不含 `alert(`、不含 `style="color:#`。
- **后端**：无变更
- **数据库**：无变更
- **环境依赖**：无变更

## 4. 非目标（out of scope）

- 不做：改主站 style.css（主站零影响，只改 admin）
- 不做：引入任何前端依赖（零依赖约束不变）
- 不做：改 API 契约/数据模型/路由/鉴权/server.js
- 不做：admin.html 引入 style.css（保持 admin 加载独立，令牌复制不 @import）
- 不做：改 admin 的功能逻辑（只改视觉 + 清理硬编码/alert，编辑/保存/导出逻辑不变）
- 不做：admin 升级到静海银玻璃拟态（用户选定向主站暖色 8 区看齐，非性能/动效升级）
- 不做：改导出 HTML 功能（导出产物引用主站 style.css，不受 admin.css 影响）

## 变更类型（5 轨道 + spike 特殊态，决定 Step 3/4 检查项与步骤序列）

- **feature**：admin 视觉统一 + 缺陷治理（新增视觉对齐 + 暗病修复）。Step 2 前端演示页已出；Step 4 每条 C 至少一个用例。

## 5. 契约条款（C1 / C2 / …）

### C1 admin.css 令牌体系对齐主站暖色 8 区 + 复用 hub 通用骨架（revision: 1）

- **验收方式**：ai（test.py 断言 admin.css :root 含暖色令牌名 + 通用骨架令牌名；令牌值与 hub projects/resume/DESIGN.md 一致）
- **前置条件**：admin.css 文件存在且被 admin.html 引用
- **后置条件**：admin.css `:root` 含两类令牌（令牌名清单见 §3 技术蓝图）——① 暖色令牌（项目专属，值的唯一真相源 = hub projects/resume/DESIGN.md，与主站 style.css :root 一致）；② 通用骨架令牌（复用 hub DESIGN.md 通用模板，值以 hub 为准，shadow rgba 基色用暖色 ink）；不含旧冷灰值 `#eef0f2`/`#256f82`；新增 `--line` 令牌（替代未定义的 `--border`）
- **失败行为**：纯 CSS，无运行时失败路径
- **不变式**：admin.css 不 @import style.css；暖色令牌值与主站一致（复制不引用）；通用骨架令牌值与 hub 通用模板一致（复用不冲突）；两类令牌分离声明不混用；**令牌值唯一真相源 = hub projects/resume/DESIGN.md，spec/admin.css 都是消费者不另立真相源**
- **修订台账**：
  - rev1（原始）：本条原始内容 —— 签约时确立，authority: user

### C2 admin 卡片 + 表单视觉对齐主站（revision: 1）

- **验收方式**：ai（test.py 断言类名 + 圆角值）+ human（用户视觉终审）
- **前置条件**：C1 令牌已对齐
- **后置条件**：`.admin-card` 圆角 ≥18px + 轻阴影 `box-shadow` + 暖色底 `var(--surface)`；`.login-box` 圆角 ≥18px + 轻阴影；`.form-row input/textarea` 圆角 ≥8px + 暖色边框 `var(--line)`；`.share-item`/`.skill-group-edit`/`.exp-project-edit`/`.edu-edit`/`.iv-category`/`.iv-item-edit` 圆角 ≥8px + 暖色底（无 `#fcfaf6`/`#fff` 杂色）
- **失败行为**：纯 CSS，无运行时失败路径
- **不变式**：所有卡片/表单组件圆角 ≥8px（无 6px 小圆角）；底色取自暖色令牌（无纯白 `#fff`/冷灰 `#fcfaf6`）
- **修订台账**：
  - rev1（原始）：本条原始内容 —— 签约时确立，authority: user

### C3 admin 按钮 + 输入交互对齐主站（revision: 1）

- **验收方式**：ai（test.py 断言按压 spring + 焦点光环）+ human（用户手感终审）
- **前置条件**：C1 令牌已对齐
- **后置条件**：`.btn`/`.mini-btn` 圆角 ≥8px + `transition: transform var(--dur-fast) var(--ease-spring)`（按压 spring，曲线值见 §3 通用骨架令牌）；`.btn.accent`/`.mini-btn.accent` 用 `var(--accent)` 琥珀橙（非 teal `#256f82`）；`.form-row input/textarea:focus` 有 `outline: 3px solid var(--accent-soft)` + `outline-offset: 1px`（3px 光环，非 2px）
- **失败行为**：纯 CSS，无运行时失败路径
- **不变式**：按钮 active 态有 scale 反馈；输入聚焦有 3px 光环
- **修订台账**：
  - rev1（原始）：本条原始内容 —— 签约时确立，authority: user

### C4 admin 导航 + 版本 tab 胶囊形对齐主站（revision: 1）

- **验收方式**：ai（test.py 断言胶囊形圆角）+ human（用户视觉终审）
- **前置条件**：C1 令牌已对齐
- **后置条件**：`.ver-tabs` 圆角 ≥18px + 暖色底 `var(--bg-soft)`；`.ver-tab` 圆角 999px（胶囊形）；`.ver-tab.active` 暖色底 `var(--surface)`（非冷灰）；`.iv-chip` 圆角 999px + `.iv-chip.on` 暖色底 `var(--accent)` + 文字 `var(--surface)`（非纯黑）
- **失败行为**：纯 CSS，无运行时失败路径
- **不变式**：导航/tab 元素均为胶囊形（圆角 999px）；active 态用暖色令牌
- **修订台账**：
  - rev1（原始）：本条原始内容 —— 签约时确立，authority: user

### C5 修 CSS 暗病：var(--border) 未定义 + 杂色 + 孤立圆角（revision: 1）

- **验收方式**：ai（test.py 断言无 var(--border) + 无杂色 + 无 9px 圆角）
- **前置条件**：admin.css 存在
- **后置条件**：admin.css 不含 `var(--border)`（全部改为 `var(--line)`）；不含 `#fcfaf6`（米黄杂色）；`.iv-item-edit`/`select#ver_featuredProject` 不含 `border-radius:9px`（对齐为 10px）；`:root` 定义了 `--line` 令牌
- **失败行为**：纯 CSS，无运行时失败路径
- **不变式**：admin.css 所有 `var(--xxx)` 引用在 `:root` 都有定义；无孤立圆角值
- **修订台账**：
  - rev1（原始）：本条原始内容 —— 签约时确立，authority: user

### C6 admin.js 内联硬编码清理（revision: 1）

- **验收方式**：ai（test.py 断言 admin.js 无内联 style 硬编码颜色）
- **前置条件**：admin.js 存在
- **后置条件**：admin.js 不含 `style="color:#`（6 处内联硬编码已移除，改用 CSS 类）；不含 `'#256f82'`/`'#a8631a'` 硬编码颜色字面量（改走 CSS 变量或 CSS 类）；对应的提示文案样式由 admin.css 的 CSS 类承载（如 `.form-hint`/`.save-status`/`.save-status.warn`）
- **失败行为**：纯 JS 字符串替换，无运行时失败路径
- **不变式**：admin.js 不含硬编码颜色字面量（`#xxxxxx`）；所有颜色样式走 CSS 类/变量
- **修订台账**：
  - rev1（原始）：本条原始内容 —— 签约时确立，authority: user

### C7 原生 alert 替换为 toast 提示条（revision: 1）

- **验收方式**：ai（test.py 断言 admin.js 无 alert( + 有 showToast）+ human（用户操作终审）
- **前置条件**：admin.js 存在
- **后置条件**：admin.js 不含 `alert(`（6 处原生 alert 已替换）；含 `showToast` 函数（创建 `.toast` 元素 + 自动消失）；admin.css 含 `.toast` 样式（fixed 底部居中 + 暖色底 + 圆角 + 轻阴影 + 进入/消失动画）；toast 显示后 2s 自动消失（不阻塞、不需用户点确认）
- **失败行为**：toast 创建失败 → 降级为 console.warn（不阻塞用户操作）
- **不变式**：admin 全程无原生 alert/prompt/confirm；提示统一走 toast
- **修订台账**：
  - rev1（原始）：本条原始内容 —— 签约时确立，authority: user

### C8 admin 登录页 + 面试题库视觉对齐暖色（revision: 1）

- **验收方式**：human（用户视觉终审登录页 + 面试题库页）
- **前置条件**：C1-C5 已对齐
- **后置条件**：登录页 `.login-box` 暖色底 + 大圆角 + 轻阴影 + 琥珀橙按钮（视觉与主站卡片一致）；面试题库 `.iv-chip` 胶囊形暖色 + `.iv-category`/`.iv-item-edit` 暖色卡片底（无冷灰/纯白）
- **失败行为**：纯 CSS，无运行时失败路径
- **不变式**：登录页与面试题库页视觉与其他 admin 页面一致（同一套暖色令牌）
- **修订台账**：
  - rev1（原始）：本条原始内容 —— 签约时确立，authority: user

### C9 核心功能回归 + test.py 断言更新（revision: 1）

- **验收方式**：ai（test.py 全量 PASS）
- **前置条件**：C1-C8 已实现
- **后置条件**：test.py admin 段全量 PASS（登录/鉴权/保存/头像上传/tab 切换/面试题库/导出 HTML/XSS 校验）；test.py 主站段全量 PASS（主站零影响）；4 条 admin 现状断言已更新——C8 改为"admin.css :root 含暖色令牌 + 含 login-box + form-grid"、C26/C28 改为"admin.css 不引 style.css + :root 含暖色令牌"、C12 保持"无语言切换"；新增 C1-C8 用例 PASS
- **失败行为**：任一断言 FAIL = 本条不通过，修复后重跑
- **不变式**：API 契约（端点/参数/返回/错误码）与 v1.9.1 完全一致；admin 功能逻辑零变化（只改视觉 + 清理）；主站零影响
- **修订台账**：
  - rev1（原始）：本条原始内容 —— 签约时确立，authority: user

### C10 living-styleguide hub 新建 Resume 项目专属设计文档（revision: 1）

- **验收方式**：ai（test.py 断言文件存在 + 结构完整）+ human（用户核对内容）
- **前置条件**：living-styleguide 仓可写（用户已授权跨仓改动，R3 确定）
- **后置条件**：`projects/resume/DESIGN.md` 新建成功，仿 projects/baobaozhushou/DESIGN.md 格式，含 5 节：① 标题+引言（Resume 专属，通用骨架直读 ../../DESIGN.md）；② 实现指针（admin 视觉统一→暖色令牌落地 + 通用骨架复用：typography/spacing/radius/shadow/动画/按钮输入规格对齐 hub 通用模板）；③ Resume 业务配色（暖色 8 区 9 令牌表，值与 public/style.css :root 一致）；④ Known Gaps（无暗色/无玻璃拟态/无漂浮光斑/innerHTML 拼接）；⑤ 交叉引用
- **失败行为**：文件不存在或 5 节不全 = 本条不通过，补全后重检
- **不变式**：只含 Resume 专属（实现指针+业务配色+Known Gaps），不重复 hub 通用核心；暖色令牌值与 public/style.css :root 严格一致；通用骨架复用 hub 通用模板不另造；暖色（项目专属）与静海银（hub 通用）两类配色并存不混用——风格不冲突
- **修订台账**：
  - rev1（原始）：本条原始内容 —— 签约时确立，authority: user

### C11 hub 索引与同步配置更新（revision: 1）

- **验收方式**：ai（test.py 断言索引含 Resume + sync-targets 含 resume 项）
- **前置条件**：C10 文件已建
- **后置条件**：`projects/README.md` 项目索引表新增 Resume 一行（项目=Resume / 专属=resume/DESIGN.md / 特色=暖色 8 区）；`sync-targets.json` projects 数组新增 `{"name":"resume","claude_md":"../Resume/CLAUDE.md","hub_docs":["DESIGN.md","projects/resume/DESIGN.md"]}`
- **失败行为**：索引或 sync-targets 缺 Resume 项 = 本条不通过，补全后重检
- **不变式**：claude_md 指 ../Resume/CLAUDE.md（sibling 路径）；hub_docs 含通用+专属两路径
- **修订台账**：
  - rev1（原始）：本条原始内容 —— 签约时确立，authority: user

### C12 Resume 新建 CLAUDE.md 指向 hub（revision: 1）

- **验收方式**：ai（test.py 断言 Resume/CLAUDE.md 存在 + 含 hub 路径）
- **前置条件**：C10-C11 已完成
- **后置条件**：`CLAUDE.md` 新建，含：① 声明 Resume 直读 hub 不落地副本；② 通用路径 `../living-styleguide/DESIGN.md`；③ 专属路径 `../living-styleguide/projects/resume/DESIGN.md`；④ 同步命令 `python ../living-styleguide/scripts/sync-design.py --check`
- **失败行为**：文件不存在或缺 hub 路径 = 本条不通过，补全后重检
- **不变式**：Resume 仓内不建 DESIGN.md 副本（守 hub 所有权纪律）；CLAUDE.md 路径与 sync-targets 的 claude_md 一致
- **修订台账**：
  - rev1（原始）：本条原始内容 —— 签约时确立，authority: user

## 6. 验收标准（用户逐条打勾）

> 验收唯一判定：用户消息只含"验收"两个字。测试环境：http://localhost:3002（test 分支 CI 部署后）或本地 3999（test.py 自启）。

- [ ] A1 打开 /admin 登录页，视觉与主站暖色 8 区一致（暖奶油底 + 大圆角卡片 + 轻阴影 + 琥珀橙登录按钮），不再是冷灰扁平
- [ ] A2 登录后进入简历编辑器，11 个卡片块（基础信息/核心技能/工作经历/教育/个人项目/当前版本/分享导出/操作行）视觉与主站一致（暖色卡片 + 大圆角 + 胶囊形版本 tab）
- [ ] A3 切换到面试题库 tab，筛选 chip 胶囊形暖色 + 分类/题目卡片暖色底，无冷灰/纯白
- [ ] A4 按压任意按钮有 spring 回弹反馈；输入框聚焦有 3px 琥珀色光环
- [ ] A5 触发提示场景（如上传超 2MB 图片、保存失败、导出失败），弹出 toast 提示条（底部居中 + 暖色 + 2s 自动消失），无原生 alert 弹窗
- [ ] A6 全程无 `var(--border)` 未定义导致的边框塌陷；无杂色/孤立圆角
- [ ] A7 主站 /ai 等版本页视觉零变化（admin 改动不影响主站）
- [ ] A8 test.py 全量 PASS（admin 段 + 主站段），4 条 admin 断言已更新，新增 C1-C8 用例 PASS
- [ ] A9 living-styleguide/projects/resume/DESIGN.md 已建，含实现指针 + 暖色 8 区令牌表 + Known Gaps + 交叉引用，暖色令牌值与 public/style.css :root 一致
- [ ] A10 living-styleguide/projects/README.md 索引含 Resume 一行；sync-targets.json 含 resume 项（claude_md 指向 ../Resume/CLAUDE.md）
- [ ] A11 Resume/CLAUDE.md 已建，指向 hub 路径（../living-styleguide/DESIGN.md + ../living-styleguide/projects/resume/DESIGN.md），Resume 仓内无 DESIGN.md 副本

## 7. 边界与异常

| 场景 | 期望表现 |
|---|---|
| admin.css 令牌缺失（极端） | 纯 CSS 降级：未定义变量回退为浏览器默认色，不崩溃 |
| toast 创建失败（极端） | 降级为 console.warn，不阻塞用户操作 |
| admin.js innerHTML 拼接遗漏硬编码 | 六项复查"全局引用扫描"必抓；test.py 断言 `style="color:#` 不存在 |
| 导出 HTML 功能 | 不受影响（导出产物引用主站 style.css，不引 admin.css） |
| 主站页面 | 零影响（admin.css 独立加载，主站不引 admin.css） |
| 旧浏览器不支持 CSS 变量 | 降级为默认色，admin 仍可用（不崩溃） |

## 8. 三问完整性检查 + DoR（不过不得开工）

- [x] ① **取值范围**：每个令牌值为固定 hex（如 `--bg:<hex>`，具体值见 hub projects/resume/DESIGN.md），可用正则 `#[0-9a-f]{6}` 精确描述；圆角值为固定 px/百分比（如 `22px`/`999px`）；admin.js 硬编码颜色为 `#[0-9a-f]{6}` 字面量，可用正则扫描。
- [x] ② **状态流转**：admin 视觉无状态流转（纯 CSS 静态对齐）；toast 有简单状态机：隐藏 → 显示（showToast 调用）→ 2s 后自动隐藏（setTimeout），触发条件=showToast 调用，guard=无并发 toast（新 toast 替换旧）。
- [x] ③ **生成逻辑**：admin.css 令牌值 = 复制主站 style.css :root 对应值；admin.js showToast(msg) = 创建 .toast div + setText + append body + setTimeout 2s 移除；test.py 断言 = 字符串包含检查（admin.css/admin.js 源码含/不含特定子串）。

**DoR 自检**：需求无歧义 ☑、技术可行 ☑、影响面已盘 ☑

---

## 9. 核销记录（Step 5 填写，PR 里引用）

| 条款 | 用例名 | 用例文件 | 结果 | 路径真实性 |
|---|---|---|---|---|
| C1 | `test_c1_admin_tokens_warm` | `test/test.py` | 待测 | 机器：`python test/test.py` 退出码 0 |
| C2 | `test_c2_admin_cards_warm` | `test/test.py` | 待测 | 机器 |
| C3 | `test_c3_btn_spring_focus_ring` | `test/test.py` | 待测 | 机器 |
| C4 | `test_c4_ver_tab_pill` | `test/test.py` | 待测 | 机器 |
| C5 | `test_c5_no_var_border_no_stray_color` | `test/test.py` | 待测 | 机器 |
| C6 | `test_c6_no_inline_hardcoded_color` | `test/test.py` | 待测 | 机器 |
| C7 | `test_c7_no_alert_has_toast` | `test/test.py` | 待测 | 机器 |
| C8 | `test_c8_login_interview_warm` | `test/test.py` | 待测 | 机器 + 人工视觉 |
| C9 | `test_c9_core_regression` | `test/test.py` | 待测 | 机器 |
| C10 | `test_c10_hub_resume_design_md` | `test/test.py` | 待测 | 机器：断言 living-styleguide/projects/resume/DESIGN.md 存在 + 结构 |
| C11 | `test_c11_hub_index_sync_targets` | `test/test.py` | 待测 | 机器：断言 projects/README.md 含 Resume + sync-targets.json 含 resume 项 |
| C12 | `test_c12_resume_claude_md` | `test/test.py` | 待测 | 机器：断言 Resume/CLAUDE.md 存在 + 含 hub 路径 |

- 测试报告：`docs/reviews/2026-11-30-test-report.md`
- 测试证据：每个测试文件记 `path/pre_sha256/post_sha256/run_started_at/run_finished_at`；运行窗口内测试文件不得变更。
- 审查报告：`check_roles.py --stage start|pause|sign|verify|accept` 退出码 0；报告含 `spec_revision`/`spec_hash`/`汇总来源`。
- 核销率：0/12（Step 5 回填；未回填不得填 ✅）
- 分级回归：admin 核心功能回归（test.py admin 段）+ 主站轻量冒烟（test.py 主站段）+ hub 文件结构断言（C10-C12）

> 每行必须有用例名、用例文件、结果 ✅、路径真实性；用例名必须在用例文件中出现，报告里同名 ±2 行内必须有 PASS/通过/✅。
> **SKIP 必须退出码 2**；退出码 0 + SKIP = 假绿，FAIL。
> 裁判员 J3/J4 结论不占本表行，由 `check_roles.py` 校验报告文件；裁判员 PASS 不替代用户验收与机器校验。
