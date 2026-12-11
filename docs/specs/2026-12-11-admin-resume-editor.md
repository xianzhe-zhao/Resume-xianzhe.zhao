---
spec_version: 3
hash_scope: sections_1_8_a_normalized
spec_revision: 1
status: accepted
sign_prompt: "刚才的说明可能造成误解：是否要签约？如果需要签约，请发送“签约”两个字才可以；不发送“签约”两个字，我不会开始编码。只发送这两个字，不要加标点、引号或其他内容。"
sign_requested_at: "2026-12-11T12:41:00+08:00"
signed_by: "xianzhe-zhao（用户）"
signed_at: "2026-12-11T12:42:53+08:00"
sign_quote: "签约"
sign_hash: "9af2ecd4838be00d08974e1413a7c0e7b6a14f5abe69b871322ce12cb44e6a37"
confirmed_clauses: "C1,C2,C3,C4,C5,C6,C7,C8,C9,C10,C11,C12,C13,C14"
decisions: "执行模式=团队；轨道=feature；形态=2 中改；issue=记录并跟进；长文本=纯文本；预览模板=A4 白纸；布局=左右分栏实时预览；预览版本=四版本可切换；字段范围=resume.json 现有字段"
accept_prompt: "刚才的说明可能造成误解：是否需要验收？如果需要验收，请发送“验收”两个字才可以；不发送“验收”两个字，我不会进入 PR。只发送这两个字，不要加标点、引号或其他内容。"
accept_requested_at: "2026-12-11T14:40:00+08:00"
accepted_by: "xianzhe-zhao（用户）"
accepted_at: "2026-12-11T16:22:06+08:00"
accept_quote: "验收"
accept_commit: "68241593cffe29015c42cc74105983c7bc13318e"
accepted_items: "A1,A2,A3,A4,A5,A6,A7,A8,A9,A10,A11,A12"
---

# 2026-12-11 admin 重设计：可视化简历编辑器（issue #36）— spec 契约

> 本文件是需求的唯一事实来源。`status` ∈ {draft, signed, paused, accepted}；改契约先置 `paused` 并落 pause 记录，重新签约后恢复。
> 签约唯一判定：用户消息 `strip()` 后**严格等于“签约”**；验收唯一判定：**严格等于“验收”**。
> 编码、测试、验收与 PR 均以本文件为源；需求变化先更新本文件。

---

## 1. 背景与目标（what & why）

admin 当前是单栏表单编辑，改完要另开主站页面核对效果；issue #36 要求以 `resume.json` 为唯一数据源重新设计 admin。本 spec 把 admin 重做为可视化简历编辑器：左栏表单分区编辑 + 右栏 A4 白纸简历实时预览，四版本切换，保存前自动备份、支持回滚与草稿保留。数据仍只有一份 `data/resume.json`，保存后主站四版本页同步生效。

### 需求分析记录（Step 1 产出，签约时展示给用户确认）

- **原始需求**：「主要是我想针对 admin 页面重新设计。因为我已经有 resume.json，我只是更改这个部分我就可以更改其他对应的页面中的数据。所以现在就是想做一个页面入口是更改这个数据源 resume.json 的。」（issue #36 原话）追加：「我是想要能有一个显示总结的页面，根据这个 JSON 实时渲染出我的简历。比如 md 也可以或者是固定的模版，然后我可以进入预览模式或者是编辑模式，更改之后进行保存，像我给你的截图一样的方式。」
- **优化后需求**：把 `/admin` 重做为可视化简历编辑器：左栏按区块表单编辑（个人信息 / 当前版本专属 / 工作经历 / 教育 / 技能 / 项目 / 荣誉证书），右栏按 A4 白纸模板从同一份 `data/resume.json` 实时渲染简历；顶部切换 AI 产品 / 全栈 / ERP / PM 四版本；底部统一保存（校验通过才写入），保存前自动备份最近 10 版并支持界面回滚；编辑过程草稿自动保留，刷新不丢。
- **优化说明**：把口语化需求拆成可验证的界面行为与接口契约；明确「共享字段一份 + 版本专属字段各自独立」的数据模型（用户第 5 轮确认）；长文本定为纯文本；字段范围以 `resume.json` 现有字段为准；保留面试题库 / 访问统计 / 头像上传 / 分享导出。
- **决策包**：轨道 `feature` ｜ 形态 `2 中改` ｜ issue `记录并跟进`（关联 issue #36，PR 合并后关闭）。
- **用户问答（分轮决策清单）**：
  - **R1（需求形态）**：查验——`public/admin.js` 693 行表单编辑、`POST /api/save` + `validateResumeData`、无备份回滚；`data/resume.json` 34583 字节（base + 4 版本 + en）；据此提问——数据源编辑入口做成什么形态；用户答——要一个前端入口直接改 JSON 内容并同步到 resume.json 与简历页面（未选预设项），并确认备份回滚要、暖色 8 区令牌整体重排、替换现有表单。
  - **R2（决策包）**：查验——项目为测试 + 正式双环境、CI/CD 自动发布（test→3002 / main→3000）；据此提问——本次执行形态、轨道、改动规模、issue 口径、保留哪些现有功能；用户答——团队模式、feature、2 中改、记录并跟进；保留访问统计 tab、面试题库 tab、头像上传。
  - **R3（交互细节）**：查验——`server.js` 的 `/api/save` 与 1MB 请求体限制、`data/` 目录写权限；据此提问——分享导出是否保留、数据源信息区展示什么、保存与草稿流程；用户答——分享导出保留；数据源信息区五项全要；底部统一保存、刷新不丢草稿、保存确认后才写 JSON。
  - **R4（需求转向）**：查验——用户提供截图（左表单编辑 + 右 A4 简历预览），确认要「显示总结的页面 + 实时渲染」；据此提问——编辑模式形式、预览模板、布局、预览版本；用户答——表单分区编辑、A4 白纸简历模板、左右分栏实时预览、四版本可切换；长文本纯文本即可；字段以 resume.json 现有字段为准。
  - **R5（数据一致性）**：查验——`resume.json` 结构为 `base`（共享）+ `versions`（四版本独立）；据此提问——四个版本入口会不会导致共享字段各存一份、数据不一致；用户答——确认 JSON 是唯一数据源，前端改数据源后逐一反映到各版本页面；本 spec 把「共享字段一份 + 版本专属独立」写成不变式。
- **用户约束**：零依赖（`package.json` 依赖保持空）；主站 `public/app.js`、`public/style.css` 不改；数据格式与 `validateResumeData` 规则不改；不做富文本工具栏；不新增生日 / 期望薪资等截图字段；测试只打测试环境（3002），不碰生产（3000）；改动遵循暖色 8 区设计令牌。
- **决策展示记录**：R1–R5 的选项与推荐均通过选择器完整列出，用户逐轮选择或自由回答；需求转向（R4）后重新确认了编辑模式 / 预览模板 / 布局 / 版本 / 长文本 / 字段范围六项；数据一致性（R5）单独澄清并写进不变式。
- **四零件清晰度自评**：角色 高（唯一 admin 使用者本人）；任务 高（重做 admin 为可视化编辑器）；背景 高（现状代码与数据结构已核实）；要求 高（验收标准可逐条点验）。
- **立项记录**：用户 2026-12-11 发送「立项」（消息 strip 后严格等于「立项」），范围即 issue #36；立项后先出方案分析页再落本 spec。
- **范围清单**：issue #36 全部需求条目（admin 重新设计 + 数据源编辑入口 + 数据源信息区 + 备份回滚 + 草稿保留 + 底部统一保存），不含范围外事项。
- **方案分析产出物**：[2026-12-11-admin-resume-editor-analysis.html](docs/reviews/2026-12-11-admin-resume-editor-analysis.html)（可交互演示：左编辑 + 右 A4 实时预览、四版本切换、数据模型卡、决策树）。

## 2. 方案自审（怎么做）

- **复用盘点**：前端 `public/admin.js` 的表单收集逻辑（`collectCurrent` / `fillForm` 等价物）与 `public/admin.css` 暖色 8 区令牌；后端 `GET /api/data/full`（读取完整数据）、`POST /api/save`（`validateResumeData` + tmp/rename 原子写）、`GET /api/check`（登录态）；`public/admin.html` 单页 `#root` 结构；`test/test.py` 既有 admin 鉴权与保存用例。
- **决策**：B 扩展——现有表单编辑与保存链路约 80% 可复用，本次扩展为左右分栏 + A4 实时预览 + 备份回滚接口。放弃的方案：C 新建独立编辑器（需重写登录/鉴权/保存，成本高且与现有 admin 割裂）；A 纯复用（无法满足实时预览与备份回滚）。
- **影响面**：页面 `/admin`（重写布局）；接口新增 `GET /api/source-info`、`GET /api/backups`、`POST /api/restore`，`POST /api/save` 增加保存前备份；数据文件 `data/resume.json` 不变、新增 `data/backups/` 目录；配置 `.gitignore` 增加 `data/backups/`、`scripts/ci-deploy.sh` 排除备份目录；主站四版本页与 `/api/data` 不变。
- **入口清单**：`/admin`（登录页 → 编辑器）；编辑器顶部 tab：简历数据源 / 面试题库 / 访问统计；编辑器内四版本 tab（AI 产品 / 全栈开发 / ERP 产品 / 项目管理）；保存按钮、备份与回滚按钮、数据源信息区；分享与导出区块（四版本链接 + 导出独立 HTML）。
- **兼容性**：`/api/save` 请求与响应形状不变（向后兼容）；`/api/data`、`/api/data/full`、`/api/interview`、`/api/stats` 不变；主站页面零改动。
- **成本预算**：无（不涉及 LLM / 付费 API）。
- **安全增量**：自上次周期审查（2026-12-01）无新增 npm 依赖；新增外部输入面为三个需登录的 admin 接口（source-info / backups / restore），回滚参数限定 `data/backups/` 白名单文件名，保存复用 `validateResumeData`。
- **测试策略**：核心功能回归（admin 鉴权、保存、主站四版本页、打印）+ 新增用例覆盖每条 C 条款；浏览器路径用 Playwright/headless Chrome 做左右分栏坐标与实时预览断言；异常路径只测 §7 声明的项。
- **前端演示**（C3）：[2026-12-11-admin-resume-editor-preview.html](2026-12-11-admin-resume-editor-preview.html)（spec 同目录，静态可交互 mockup，不进 `src/`、不参与构建、不进线上产物；改动演示页 = spec 改动 = 重新签约）。
- **变更涉及的文件清单**（C12）：`server.js`、`public/admin.html`、`public/admin.js`、`public/admin.css`、`test/test.py`、`test/test.py.gz`、`.gitignore`、`scripts/ci-deploy.sh`、`docs/deploy-runbook.md`、`CHANGELOG.md`、`package.json`（仅版本号）、`docs/specs/2026-12-11-admin-resume-editor.md`、`docs/reviews/2026-12-11-*.md`、`docs/board/*`。
- **降级声明**（C13）：Playwright 缺失时降级为 headless Chrome + CDP 脚本（本项目已有 `test/cdp-*.mjs` 模式），坐标断言精度不受影响；ast-grep/LSP 缺失时降级为 grep 影响面扫描，精度有限。
- **执行形态/角色矩阵**：形态 2 中改；本次执行模式：团队；必派角色清单：代码安全员、监察员、裁判员、测试员；实现由前端开发 / 后端开发 subagent 编写，主脑只写文档与契约。

### 流程规则（P1..Pn）

- **P1** 保存必须先备份再写入：备份失败时中止保存。
- **P2** 主站 `public/app.js`、`public/style.css` 零改动，改动即测试失败。
- **P3** 零依赖：`package.json` 依赖保持空，引入任何前端库即测试失败。
- **P4** 数据格式与 `validateResumeData` 规则不改；保存必须复用该校验。

## 3. 技术蓝图（按涉及领域填，不涉及写“无变更”）

- **前端**：`public/admin.html` 保持 `#root` 单页结构，版本号 bump；`public/admin.js` 重写为「左表单 + 右预览」：表单分区渲染、输入事件实时更新内存数据并重渲染预览、四版本切换、草稿 localStorage（500ms 防抖）、保存与备份回滚面板、数据源信息区；`public/admin.css` 新增分栏 / A4 白纸 / 备份面板 / 数据源信息样式，全部走现有暖色令牌，不新增未定义变量。UI 坐标断言点：分栏左右边界、A4 白纸宽高比 210:297（±2px）、保存条位置。
- **后端**：`server.js` 新增 `GET /api/source-info`（登录；返回 `{path,size,mtime,stats:{versions,skillGroups,projects},backups:{count,latest}}`）、`GET /api/backups`（登录；返回 `[{name,size,mtime}]` 按时间倒序，最多 10 条）、`POST /api/restore`（登录；body `{name}`，先备份当前版再覆盖，返回 `{ok:true}`）；`POST /api/save` 增加保存前备份步骤（复制旧版到 `data/backups/resume-YYYYMMDD-HHmmss.json`，保留 10 版）。错误码：未登录 401、非法文件名 400、校验失败 400、备份失败 500 且不泄露绝对路径。
- **数据库**：无变更（JSON 文件存储）；新增 `data/backups/` 目录，由服务端按需创建。
- **环境依赖**：无新增依赖 / 端口 / 环境变量；`.gitignore` 增加 `data/backups/`；`scripts/ci-deploy.sh` 的 rsync 增加 `--exclude='data/backups'` 防止部署清空备份。

## 4. 非目标（out of scope）

- 不做：富文本 / 加粗 / 斜体工具栏（长文本纯文本）。
- 不做：新增截图里的字段（生日 / 期望薪资 / 籍贯 / 政治面貌等），字段以 `resume.json` 现有为准。
- 不做：改主站 `public/app.js` / `public/style.css` 与四版本页结构。
- 不做：改面试题库 `interview.json` 与 `/api/interview*`。
- 不做：引入 npm 依赖或前端库。
- 不做：改 `resume.json` 数据格式与 `validateResumeData` 规则。
- 不做：多用户 / 权限体系 / 版本历史对比 diff。

## 变更类型

- **轨道**：feature（新增可视化编辑器能力与备份回滚能力）。
- **步骤序列**：1 澄清 → 2 spec + 前端演示 → 3 编码 → 4 测试 → 5 核销 → 6 验收 → 7 PR → 8 发布 → 9 清理。
- **轨道差异点**：Step 2 已出前端演示页；Step 4 每条 C 至少一个用例；Step 3 产出必含 diff + 自检 + 条款追溯。

## 5. 契约条款（C1 / C2 / …）

### C1 左右分栏布局（revision: 1）

- **验收方式**：ai（坐标断言）
- **前置条件**：已登录 `/admin`；浏览器视口宽度 ≥ 900px
- **后置条件**：左编辑区与右预览区并排显示；左栏渲染表单分组，右栏渲染 A4 白纸预览；两区同时存在于 DOM
- **失败行为**：视口 < 900px 时改为上下堆叠；任一区域渲染异常时显示错误占位，不白屏
- **不变式**：编辑区与预览区始终同时存在
- **修订台账**：
  - rev1（原始）：左右分栏布局 —— 签约时确立，authority: user

### C2 表单分区编辑（revision: 1）

- **验收方式**：ai（DOM 断言）
- **前置条件**：`GET /api/data/full` 返回合法数据
- **后置条件**：编辑区按固定顺序渲染 7 个分组：个人信息 / 当前版本专属 / 工作经历 / 教育 / 技能 / 项目 / 荣誉证书；共享分组标题含「所有版本共享」，版本分组标题含「当前版本专属」
- **失败行为**：数据字段缺失时对应输入框为空字符串，不抛异常
- **不变式**：分组顺序固定，不因版本切换改变
- **修订台账**：
  - rev1（原始）：表单分区编辑 —— 签约时确立，authority: user

### C3 实时预览（revision: 1）

- **验收方式**：ai（Playwright 输入断言）
- **前置条件**：编辑区输入框触发 input 事件
- **后置条件**：预览区在 300ms 内渲染新值（姓名 / 简介 / 优势 / 经历 / 技能 / 项目 / 荣誉证书）
- **失败行为**：渲染异常时保留上一版预览并提示，不白屏
- **不变式**：预览只读取内存数据，不写文件
- **修订台账**：
  - rev1（原始）：实时预览 —— 签约时确立，authority: user

### C4 四版本切换（revision: 1）

- **验收方式**：ai（切换断言）
- **前置条件**：顶部版本 tab 含 ai / fullstack / erp / pm 四项
- **后置条件**：切换后编辑区版本专属字段（title / summary / advantages / featuredProject）与预览的求职意向 / 简介 / 优势同步变化；共享字段（姓名 / 手机 / 经历等）值不变
- **失败行为**：目标版本数据缺失时对应字段显示空字符串
- **不变式**：任一时刻只有一个版本处于编辑态；共享字段全局只有一份
- **修订台账**：
  - rev1（原始）：四版本切换 —— 签约时确立，authority: user

### C5 A4 白纸简历模板（revision: 1）

- **验收方式**：ai（DOM + 坐标断言）
- **前置条件**：内存数据含 `base` 与当前版本 `versions[ver]`
- **后置条件**：预览渲染 9 个区块：头像 / 姓名 / 基本信息 / 个人优势 / 工作经历 / 教育 / 技能 / 项目 / 荣誉证书；白纸宽高比固定 210:297（±2px）
- **失败行为**：某区块数据为空时该区块隐藏或显示占位，不抛异常
- **不变式**：预览内容只来自当前内存数据
- **修订台账**：
  - rev1（原始）：A4 白纸模板 —— 签约时确立，authority: user

### C6 数据唯一性（revision: 1）🔒

- **验收方式**：ai（接口 + 文件断言）
- **前置条件**：任意编辑与保存操作
- **后置条件**：只有一份 `data/resume.json`；共享字段（base）四版本共用一份；版本专属字段（versions.*.title/summary/advantages/featuredProject）各自独立；保存整份原子写入
- **失败行为**：保存失败时文件保持原内容不变
- **不变式**：任何时刻不存在「分版本各存一份」的数据副本
- **修订台账**：
  - rev1（原始）：数据唯一性 —— 签约时确立，authority: user

### C7 保存（revision: 1）

- **验收方式**：ai（接口断言）
- **前置条件**：点击保存按钮；编辑数据通过 `validateResumeData`
- **后置条件**：先备份旧版再写入新数据；返回 `{ok:true}`；数据源信息区刷新大小与更新时间
- **失败行为**：校验失败返回 400 + 具体错误且不写入；网络失败提示重试；备份失败中止保存
- **不变式**：写入采用 tmp + rename 原子写
- **修订台账**：
  - rev1（原始）：保存 —— 签约时确立，authority: user

### C8 自动备份（revision: 1）

- **验收方式**：ai（文件断言）
- **前置条件**：每次保存前
- **后置条件**：把当前 `data/resume.json` 复制到 `data/backups/resume-YYYYMMDD-HHmmss.json`；保留最近 10 版，超出删除最旧
- **失败行为**：备份失败时中止保存并返回错误提示
- **不变式**：任何一次成功保存前都存在一份可回滚备份
- **修订台账**：
  - rev1（原始）：自动备份 —— 签约时确立，authority: user

### C9 备份回滚（revision: 1）

- **验收方式**：ai（接口断言）
- **前置条件**：备份列表非空；用户点击回滚并二次确认
- **后置条件**：回滚前先备份当前版，再用选中备份覆盖 `data/resume.json`；返回 `{ok:true}`
- **失败行为**：文件名不在白名单返回 400；备份不存在返回 404；回滚失败保留原数据
- **不变式**：回滚只能操作 `data/backups/` 下匹配 `resume-*.json` 的文件
- **修订台账**：
  - rev1（原始）：备份回滚 —— 签约时确立，authority: user

### C10 草稿自动保留（revision: 1）

- **验收方式**：ai（localStorage 断言）
- **前置条件**：编辑区发生输入
- **后置条件**：500ms 内把当前编辑数据写入 localStorage；刷新页面检测到草稿时提示恢复；保存成功后清除草稿
- **失败行为**：localStorage 不可用时降级为不保留草稿并提示
- **不变式**：草稿不写服务器文件
- **修订台账**：
  - rev1（原始）：草稿自动保留 —— 签约时确立，authority: user

### C11 数据源信息区（revision: 1）

- **验收方式**：ai（DOM + 接口断言）
- **前置条件**：进入简历数据源 tab
- **后置条件**：显示 `data/resume.json` 路径、字节大小、最后更新时间、结构统计（版本数 / 技能组数 / 项目数）、备份数量与最近备份时间
- **失败行为**：读取失败显示「读取失败」占位，不阻塞编辑器
- **不变式**：信息与实际文件状态一致（保存后刷新）
- **修订台账**：
  - rev1（原始）：数据源信息区 —— 签约时确立，authority: user

### C12 保留现有功能（revision: 1）

- **验收方式**：ai（功能断言）
- **前置条件**：admin 登录成功
- **后置条件**：面试题库 tab、访问统计 tab、头像上传、分享与导出（四版本链接复制 + 导出独立 HTML）均可用
- **失败行为**：任一功能异常不影响编辑器主流程
- **不变式**：重做简历编辑不删除上述功能
- **修订台账**：
  - rev1（原始）：保留现有功能 —— 签约时确立，authority: user

### C13 零依赖与主站不变（revision: 1）

- **验收方式**：ai（文件 + 命令断言）
- **前置条件**：本次变更
- **后置条件**：`package.json` dependencies 为空；`public/app.js`、`public/style.css` 零改动
- **失败行为**：引入依赖或改动主站文件即测试失败
- **不变式**：主站四版本页渲染逻辑不变
- **修订台账**：
  - rev1（原始）：零依赖与主站不变 —— 签约时确立，authority: user

### C14 安全（revision: 1）

- **验收方式**：ai（接口断言）
- **前置条件**：保存 / 回滚请求
- **后置条件**：保存复用 `validateResumeData`（结构 + 危险内容校验）；回滚接口只接受 `data/backups/` 下匹配 `resume-*.json` 的文件名；三个新接口均需登录会话
- **失败行为**：未登录 401；非法文件名 400；校验失败 400；错误响应不泄露服务器绝对路径
- **不变式**：任何响应不含服务器绝对路径
- **修订台账**：
  - rev1（原始）：安全 —— 签约时确立，authority: user

## 6. 验收标准（用户逐条打勾）

- [x] A1 登录 `/admin` 后看到左右分栏：左栏表单、右栏 A4 白纸简历预览（视口 ≥ 900px）
- [x] A2 左栏改姓名，右栏预览姓名在 300ms 内变化
- [x] A3 顶部切换 AI 产品 / 全栈开发 / ERP 产品 / 项目管理，预览求职意向与个人优势随之变化，姓名等共享字段不变
- [x] A4 A4 预览包含头像 / 姓名 / 基本信息 / 个人优势 / 工作经历 / 教育 / 技能 / 项目 / 荣誉证书 9 个区块
- [x] A5 点保存后 `data/resume.json` 内容更新，主站 `/ai` 页面同步显示新内容
- [x] A6 保存前自动生成备份，备份面板显示最近 10 版（时间 / 大小）
- [x] A7 点某条备份的回滚，数据恢复到该版本内容
- [x] A8 编辑中刷新页面，提示检测到未保存草稿并可恢复
- [x] A9 非法数据（如缺少 `base`）保存被拒并提示错误，原文件不变
- [x] A10 数据源信息区显示路径、大小、最后更新时间、结构统计、备份状态五项
- [x] A11 面试题库 tab、访问统计 tab、头像上传、分享与导出均可用
- [x] A12 `package.json` 依赖为空；主站 `public/app.js`、`public/style.css` 未改动

## 7. 边界与异常

| 场景 | 期望表现 |
|---|---|
| 空输入 / 空列表 | 预览对应区块隐藏或显示占位；保存按 `validateResumeData` 规则判定 |
| 超长 / 超大输入 | 请求体超过 1MB 返回 413；单个字段超长按 `validateResumeData` 处理 |
| 上游超时 / 断连 | 保存失败提示「网络错误，请重试」，不丢内存编辑内容 |
| 并发 / 重复提交 | 保存按钮在请求中禁用，重复点击不重复写入 |
| 权限不足 | 三个新接口未登录返回 401；会话过期回到登录页 |
| 数据不存在 | `data/resume.json` 读取失败时编辑区显示错误占位，不白屏 |
| 备份目录不存在 | 保存时自动创建 `data/backups/` |
| 草稿数据损坏 | localStorage 草稿解析失败时忽略草稿并提示「草稿已损坏」 |

## 8. 三问完整性检查 + DoR（不过不得开工）

- [x] ① **取值范围**：备份文件名固定 `resume-YYYYMMDD-HHmmss.json`；版本键枚举 ai/fullstack/erp/pm；请求体 ≤ 1MB；分组顺序固定 7 项。
- [x] ② **状态流转**：编辑器状态机 = 登录 → 编辑（tab: 简历数据源 / 面试题库 / 访问统计）→ 保存（校验 → 备份 → 写入）→ 回滚（备份当前版 → 覆盖）；草稿状态 = 输入 → localStorage → 刷新恢复 → 保存后清除。
- [x] ③ **生成逻辑**：预览 = `renderPaper(base, versions[curVer])`；备份列表 = 按 mtime 倒序取前 10；数据源信息 = 读文件 stat + 结构统计。

**DoR 自检**：需求无歧义 ☑、技术可行 ☑、影响面已盘 ☑

---

## 9. 核销记录（Step 5 填写，PR 里引用）

| 条款 | 用例名 | 用例文件 | 结果 | 路径真实性 |
|---|---|---|---|---|
| C1 | `test_c1_admin_layout_split` | `test/test_admin_editor.py` | ✅ | 机器：python -X utf8 test/test_admin_editor.py 退出码 0；报告 §4 C1 PASS |
| C2 | `test_c2_form_groups` | `test/test_admin_editor.py` | ✅ | 机器：python -X utf8 test/test_admin_editor.py 退出码 0；报告 §4 C2 PASS |
| C3 | `test_c3_live_preview` | `test/test_admin_editor.py` | ✅ | 机器：python -X utf8 test/test_admin_editor.py 退出码 0；报告 §4 C3 PASS |
| C4 | `test_c4_version_switch` | `test/test_admin_editor.py` | ✅ | 机器：python -X utf8 test/test_admin_editor.py 退出码 0；报告 §4 C4 PASS |
| C5 | `test_c5_a4_paper_sections` | `test/test_admin_editor.py` | ✅ | 机器：python -X utf8 test/test_admin_editor.py 退出码 0；报告 §4 C5 PASS |
| C6 | `test_c6_single_source_of_truth` | `test/test.py` | ✅ | 机器：python -X utf8 test/test.py 退出码 0；报告 §4 C6 PASS |
| C7 | `test_c7_save_validation` | `test/test.py` | ✅ | 机器：python -X utf8 test/test.py 退出码 0；报告 §4 C7 PASS |
| C8 | `test_c8_backup_before_save` | `test/test.py` | ✅ | 机器：python -X utf8 test/test.py 退出码 0；报告 §4 C8 PASS |
| C9 | `test_c9_restore_backup` | `test/test.py` | ✅ | 机器：python -X utf8 test/test.py 退出码 0；报告 §4 C9 PASS |
| C10 | `test_c10_draft_restore` | `test/test_admin_editor.py` | ✅ | 机器：python -X utf8 test/test_admin_editor.py 退出码 0；报告 §4 C10 PASS |
| C11 | `test_c11_source_info` | `test/test.py` | ✅ | 机器：python -X utf8 test/test.py 退出码 0；报告 §4 C11 PASS |
| C12 | `test_c12_keep_features` | `test/test.py` | ✅ | 机器：python -X utf8 test/test.py 退出码 0；报告 §4 C12 PASS |
| C13 | `test_c13_zero_dependency` | `test/test.py` | ✅ | 机器：python -X utf8 test/test.py 退出码 0；报告 §4 C13 PASS |
| C14 | `test_c14_security` | `test/test.py` | ✅ | 机器：python -X utf8 test/test.py 退出码 0；报告 §4 C14 PASS |

- 测试报告：`docs/reviews/2026-12-11-test-report.md`
- 测试证据：每个测试文件记 `path/pre_sha256/post_sha256/run_started_at/run_finished_at`；运行窗口内测试文件不得变更。
- 审查报告：`check_roles.py --stage start|pause|sign|verify|accept` 退出码 0；报告含 `spec_revision`/`spec_hash`/`汇总来源`。
- 核销率：14/14（Step 5 回填，全部 ✅）
- 分级回归：核心功能回归通过（既有 314 用例全通过 + 打印回归 64/64）；报告 docs/reviews/2026-12-11-test-report.md §5
