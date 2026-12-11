---
spec_version: 3
hash_scope: sections_1_8_a_normalized
spec_revision: 1
status: accepted
sign_prompt: "刚才的说明可能造成误解：是否要签约？如果需要签约，请发送“签约”两个字才可以；不发送“签约”两个字，我不会开始编码。只发送这两个字，不要加标点、引号或其他内容。"
sign_requested_at: "2026-12-10T14:35:17+08:00"
signed_by: "用户（会话内发送「签约」）"
signed_at: "2026-12-10T14:35:17+08:00"
sign_quote: "签约"
sign_hash: "99a75e0636ebe4d5640082ebbb0860288331a51d1a9e2e4a6f65706baae320a0"
confirmed_clauses: "C1-C10"
decisions: "PV 打开次数（每次页面响应 +1）；data/stats.json（项目无数据库，JSON 文件）；admin 顶部新增「访问统计」tab；过滤常见爬虫与预取 UA；日明细全部保留；维度 累计/今日/近7天/近30天；团队模式形态 2；不启用目标管理；版本 1.12.0→1.13.0"
accept_prompt: "刚才的说明可能造成误解：是否需要验收？如果需要验收，请发送“验收”两个字才可以；不发送“验收”两个字，我不会进入 PR。只发送这两个字，不要加标点、引号或其他内容。"
accept_requested_at: "2026-12-11T08:43:26+08:00"
accepted_by: "用户（会话内发送「验收」）"
accepted_at: "2026-12-11T08:43:26+08:00"
accept_quote: "验收"
accept_commit: "338a924adcf1d44c0455705bb5e2d3132d14a33b"
accepted_items: "A1-A12"
---

# 2026-12-10 简历页面访问统计 #34 — spec 契约

> 本文件是本次需求的唯一事实来源。
> 签约唯一判定：用户消息 strip() 后严格等于「签约」；验收唯一判定：严格等于「验收」。
> 方案分析产出物：`docs/reviews/2026-12-10-stats-analysis.html`；前端样式演示页：`docs/specs/2026-12-10-page-view-stats-preview.html`。

---

## 1. 背景与目标（what & why）

**背景**：四个版本页 `/ai` `/fullstack` `/erp` `/pm` 靠分享链接分发，目前没有任何访问数据，无法知道哪个版本被看得多。
**目标**：server.js 记录各页面打开次数，admin 新增「访问统计」tab，按 累计 / 今日 / 近 7 天 / 近 30 天 展示，过滤爬虫。
**来源**：#34

### 需求澄清记录

- **原始需求**：「帮我在admin页面中统计一下各个简历页面的点击数量。」（追加要求：设计方案中给一个前端的样式设计）

- **优化后需求**：在简历系统 admin 后台新增「访问统计」tab，展示 `/ai` `/fullstack` `/erp` `/pm` 四个版本页面的打开次数（PV），维度为累计 / 今日 / 近 7 天 / 近 30 天；计数由 server.js 在页面响应时完成，写入 `data/stats.json`，过滤常见爬虫与预取 UA（限 UA 可识别的预览抓取）；部署时统计文件不被清空；同时交付前端样式演示页供签约前视觉确认。

- **优化说明**：把口语化「点击数量」明确为页面打开次数（PV）；补上存储介质（项目无数据库，用 JSON 文件）、时间口径（北京时间）、部署保留（ci-deploy.sh 加排除）、爬虫过滤、展示位置五项决策；补前端样式演示页作为 Step 2 附件。

- **决策包（三项，用户已确认）**：
  - 轨道：**feature**（新功能）
  - 形态：**2 中改**（团队模式；跨模块 / 前后端联动 / 有外部输入面）
  - issue 口径：**记录并跟进**（GitHub issue #34，收尾按编号回填证据并关闭）

- **用户问答（分轮决策清单）**：
  - **R1（口径与形态轮）**
    - 查验：读 `server.js` 579 行确认无统计逻辑；读 `public/admin.js` 692 行确认 tab 只有简历 / 面试题库；查 `data/` 只有两个 JSON（无数据库）；读 `scripts/ci-deploy.sh` 确认 `rsync --delete` 未排除 `data/`；量 `public/admin.js` 33801 字节。
    - 据此提问：本次走哪条轨道、什么执行形态、issue 怎么记，以及「点击数量」按页面打开次数（PV）还是独立访客（UV）统计？
    - 用户答：feature；形态 2 团队模式；记录并跟进；按打开次数算（PV），日明细全部保留，按累计 / 今日 / 近 7 天 / 近 30 天 整理并显示；另问「可以存到数据库吧」——已答复项目无数据库、纯 JSON 文件。
  - **R2（实现细节轮）**
    - 查验：确认项目无数据库（纯 Node.js + JSON 文件、零依赖）；Node v26 内置 node:sqlite 可用但对 4 个计数器属过度设计；读 `public/admin.css` 15-42 行确认暖色 8 区令牌可复用；读 `scripts/ci-deploy.sh` 113-116 行确认 `data/` 会被 `rsync --delete` 清除。
    - 据此提问：统计数据存 `data/stats.json`、admin 顶部新增「访问统计」tab、过滤常见爬虫与预取 UA，三项是否确认？
    - 用户答：三项全部确认；追加要求「设计方案中给一个前端的样式设计」（已出演示页 `docs/specs/2026-12-10-page-view-stats-preview.html`）。

- **用户约束（裁判员规则源）**：全局 `~/.dsh/AGENTS.md`（中文回复、ship-it 9 步不跳步、禁止 AI 合并 PR、模糊授权按最窄解释）；项目 `CLAUDE.md`（零依赖、admin 令牌两类分离、禁用原生 prompt/confirm/alert、禁内联硬编码颜色、admin.css 的 var 必须有定义）；`docs/deploy-runbook.md`（测试 + 正式双环境、CI/CD 自动发布、核心功能清单 5 条）。

- **决策展示记录**：R1 五个选项（轨道 3 选 1 / 形态 3 选 1 / issue 3 选 1 / 统计口径 4 选 1 / 时间维度 3 选 1）与 R2 三个选项（存储 3 选 1 / 展示位置 3 选 1 / 流量过滤 3 选 1）均在提问正文完整列出，用户在会话内逐项选择；R1 统计口径与时间维度用户用自由输入补充口径。

- **四零件清晰度自评**：角色 **高**（前端开发给 admin 加统计视图 + 后端开发给 server.js 加计数与 API）；任务 **高**（四个页面计数 + admin 展示）；背景 **高**（无任何访问数据）；要求 **高**（数值口径、存储、过滤、展示位置全部锁定）。

- **范围清单**：#34（GitHub issue，记录并跟进）

## 2. 方案自审 + 入口清单 + 流程规则

### 方案自审

**现有能力盘点**（实际查代码，非凭印象）：
- `server.js:329-350` `servePublicPage(res, version)`：四个版本页共用，页面路由在 `server.js:548` 判定；此处是唯一计数注入点。
- `server.js:171-176`：`loadData` / `saveData` 已有原子写模式（tmp + rename），统计文件复用同一模式。
- `server.js:177-181` `getSession(req)`：会话鉴权可复用于统计 API。
- `server.js:182-186` `sendJSON`：统一 JSON 响应与安全响应头。
- `public/admin.js:114-129`：`renderEditor` 渲染 header 与 `.ver-tabs`（版本 tab + 面试题库 tab），统计 tab 在此并列新增。
- `public/admin.js:391-400` / `472-478`：tab 切换事件绑定处，需加统计分支。
- `public/admin.js:102-111` `loadData`：数据加载入口，统计视图按需请求 `/api/stats`。
- `public/admin.css:15-42`：暖色 8 区令牌齐全；`:177-198` `.ver-tabs/.ver-tab`、`:200-213` `.admin-card` 可复用。
- `scripts/ci-deploy.sh:113-116`：`rsync -a --delete` 未排除 `data/`，是统计文件被清空的根因。
- `test/test.py`：Python 标准库、3999 端口自启、复制 `server.js + data/ + public/` 到临时目录，测试隔离已具备。

**三选一决策**：**B 扩展**。在既有 `server.js` 路由层与 admin tab 体系上扩展（加计数分支、加一个只读 API、加一个 tab），复用鉴权、JSON 响应、原子写、暖色 8 区样式与测试框架。放弃 A（现有能力无任何统计，纯复用不成立）；放弃 C（独立统计服务或第三方接入要引入外部依赖与服务，违背零依赖与自托管原则，复用成本反而更高）。注：方案分析产出物 `docs/reviews/2026-12-10-stats-analysis.html` 里的「选项 A 服务端计数」是技术路线编号，与本节的「A 复用」不同维度，本 spec 采纳的服务端计数即产出物的选项 A、本节决策 B。

**影响面**（grep 精度有限，无 ast-grep/LSP）：
- 受影响：`server.js`（路由层 + 新增 API + 计数函数）、`public/admin.js`（tab + 统计视图）、`public/admin.css`（新增 .stats-* 类）、`scripts/ci-deploy.sh`（rsync 排除）、`test/test.py`（新增用例）、`docs/deploy-runbook.md`（核心功能清单补统计入口）、`CHANGELOG.md`、`package.json`（版本号）。
- 不受影响：`public/app.js`、`public/style.css`、`data/resume.json`、`data/interview.json`、主站四个页面渲染逻辑。
- 回归范围：触及核心功能 1（四个简历页可打开）与核心功能 4（admin 鉴权与保存）→ 按 runbook 核心功能清单做核心回归。

**入口清单**（来自实际架构扫描）：
1. `/admin` 登录后顶部 tab 栏 → 点击「访问统计」→ 统计视图（新增入口）。
2. `/admin` → 「简历」tab 与其他版本 tab → 切换后切回「访问统计」，数据保留（tab 互切入口）。
3. `/ai` `/fullstack` `/erp` `/pm` 四个页面 → 打开即计数（被统计入口，非 UI 入口）。
4. `GET /api/stats` → 已登录返回 JSON，未登录 401（API 入口）。
5. README 分享链接（`https://resume.zxz0608.com/ai` 等）→ 打开即计数。

**兼容性**：新增 API 与新增 tab 均为增量，不改现有接口形状；`data/stats.json` 不存在时按空结构处理，不影响任何现有页面。

**成本预算**：无（无 LLM / 付费 API）。

**安全增量**：自上次周期审查（`docs/security-review-log.md`，2026-12-01）无新增 npm 依赖；新增外部输入面为 `User-Agent` 请求头（只读、截断 512 字符、只做关键字匹配，不落盘原文），无新增攻击面；`/api/stats` 需登录，不暴露文件路径。

**测试策略**（DoD → 升格为 C 条款）：
1. 四个页面每次打开计数 +1，且页面响应不变（C1 / C10）。
2. 爬虫 UA 不计入，普通 UA 计入（C2）。
3. 时间维度按北京时间计算，last7 ≤ last30 ≤ total（C3）。
4. 统计文件原子写、重启保留、损坏自愈（C4）。
5. API 鉴权与返回形状固定（C5）。
6. admin tab 与展示字段、占比算法正确（C6 / C7）。
7. 视觉规格数值达标（C8）。
8. 部署不清零（C9）。
9. 现有 304 个用例全绿 + 核心回归（C10）。
测试隔离：新增用例只打 3999 测试端口，不碰真实 `data/` 与生产 3000。

**前端演示**：`docs/specs/2026-12-10-page-view-stats-preview.html`（静态 mockup：tab、访问总览 4 KPI、各版本明细表、占比条、空状态、窄屏布局与坐标断言点）。演示页是 spec 附件，不进 `src/`、不被构建、不进产物。

**变更涉及的文件清单**：
- `server.js`
- `public/admin.js`
- `public/admin.css`
- `.gitignore`（忽略 `data/stats.json`）
- `scripts/ci-deploy.sh`
- `test/test.py` + `test/test.py.gz`（改明文后重打包）
- `docs/specs/2026-12-10-page-view-stats.md` + `docs/specs/2026-12-10-page-view-stats-preview.html`
- `docs/reviews/2026-12-10-stats-analysis.html` + 各角色审查报告
- `docs/deploy-runbook.md`（核心功能清单补一行）
- `docs/board/`（看板）
- `CHANGELOG.md`、`package.json`（版本号 1.12.0 → 1.13.0）

### 文件边界

- Step 2：docs/specs/、docs/reviews/、docs/board/
- Step 3：server.js、public/admin.js、public/admin.css、.gitignore、scripts/ci-deploy.sh
- Step 4：test/test.py、test/test.py.gz
- Step 5：docs/specs/、docs/reviews/
- Step 6：docs/specs/
- Step 7：CHANGELOG.md、package.json、docs/specs/、docs/reviews/、docs/board/、docs/deploy-runbook.md

**降级声明**：Playwright 未接入本项目 → UI 验证降级为「Python requests 断言 API + 静态断言 admin.js/admin.css + 浏览器手工截图核对坐标」，精度影响：无法自动断言像素级坐标，坐标数值由人工核对截图；ast-grep / LSP 不可用 → 影响面分析用 grep，精度有限；无 CI 之外的外部工具依赖。

**执行形态 / 角色矩阵**：形态 **2 中改**（团队模式）；必派 后端开发 / 前端开发 / 代码安全员 / 监察员 / 测试员 / 裁判员（J1–J4）；需求分析师未启用（需求在 R1/R2 已收敛，由主脑兼任）；性能工程师未启用（无性能敏感面）；未启用深度安全审计（无新增依赖与外部服务）。

### 执行模式

本次执行模式：**团队**
必派角色清单：监察员（常驻巡视）、后端开发、前端开发、代码安全员、测试员、裁判员（J1–J4）。主脑只写 spec / 文档 / 编排，不落笔实现文件。

### 流程规则

- **P1**：spec-first——编码后任何需求变更先改 spec 再改代码与测试。
- **P2**：测试从契约派生，不从代码派生；SKIP 必须退出码 2。
- **P3**：团队模式必派角色齐全，代码安全员 / 监察员 / 裁判员 / 测试员不得省略。
- **P4**：零依赖约束——`package.json` dependencies 保持为空，不引入任何前端或后端库。
- **P5**：部署通道为 CI/CD——Step 7 先 PR 到 `test` 分支，等 workflow 结论 success 再验收测试环境；合并 main 由用户本人点击。

## 3. 技术蓝图

**前端**：
- `public/admin.js`：`curTab` 取值扩为 `resume | interview | stats`；header 的 `.ver-tabs` 在「面试题库」右侧加「访问统计」；新增 `renderStats()` 渲染统计视图（访问总览 KPI + 各版本明细 + 页脚刷新）；新增 `loadStats()` 请求 `/api/stats` 并缓存结果；tab 切换事件加 stats 分支。
- `public/admin.css`：新增 `.stats-sub` / `.stats-kpi-grid` / `.stats-kpi` / `.stats-kpi-label` / `.stats-kpi-value` / `.stats-table` / `.stats-row` / `.stats-row-head` / `.stats-ver` / `.stats-num` / `.stats-bar-cell` / `.stats-bar` / `.stats-pct` / `.stats-foot` / `.stats-empty` 类；只引用既有令牌，不新增 CSS 变量。
- UI 坐标断言点：KPI 网格 `repeat(4, 1fr)` + `gap: 12px`；KPI 卡 `min-height: 76px`；KPI 数值 `30px / 700 / tabular-nums`；明细行 `min-height: 44px`、列比例 `1.3fr 1fr 1fr 1fr 1fr 1.5fr`；占比条轨道高 `6px`；窄屏 ≤760px KPI 2×2、明细转卡片式。
- 设计规范遵循：暖色 8 区令牌（hub `projects/resume/DESIGN.md`），不新造变量、不内联硬编码颜色、不用原生 prompt/confirm/alert。

**后端**：
- 计数：`servePublicPage(res, version)` 内、写响应前调用 `bumpStats(version)`；`statsCache` 启动时 `loadStats()` 载入内存，每次计数更新缓存并原子落盘（tmp + rename）。
- 数据结构 `data/stats.json`：`{"version":1,"pages":{"ai":{"days":{"2026-12-10":3}},...},"updatedAt":"2026-12-10T06:05:00.000Z"}`；`days` 保留全部历史日期，不裁剪。
- 时间口径：日期键按北京时间（UTC+8）计算，`dateKeyBeijing()` 用 `Date.now() + 8*3600*1000` 后取 UTC 年月日，避免服务器时区影响。
- 爬虫过滤：UA（截断 512 字符、转小写）匹配 `bot|spider|crawler|preview|headless|facebookexternalhit|slurp|bingpreview` 任一关键字即不计数；UA 缺失或为空按普通访客计数。
- API：`GET /api/stats`——未登录 401 `{ok:false,error:"未登录"}`；已登录 200 `{ok:true,data:{pages:[{key,label,total,today,last7,last30}...],generatedAt:"2026-12-10T06:05:00.000Z"}}`，`pages` 按 `total` 降序，固定四项（无数据为 0），`label` 取 `resume.json` 的 `versions[key].label`；读取异常 500 `{ok:false,error:"读取统计失败"}`。
- 失败隔离：统计读写异常只记服务端日志 `[STATS] ...`，页面照常返回 200。

**数据库**：无变更（项目无数据库；新增运行时 JSON 文件 `data/stats.json`，进 `.gitignore`）。

**环境依赖**：无新增依赖 / 服务 / 端口 / 环境变量；`scripts/ci-deploy.sh` 的 rsync 增加 `--exclude='data/stats.json'`。

## 4. 非目标

- 不做独立访客 UV 统计（不记录 IP，不做去重）。
- 不做来源 / referrer / 设备 / 地域维度统计。
- 不做图表库与趋势图（占比用纯 CSS 条形）。
- 不做统计清空、导出、按版本筛选时间范围。
- 不统计 `/admin` 页面与 API 请求。
- 不做访问来源区分：部署健康检查（`ci-deploy.sh` 的 curl 健康检查）与自动化测试访问会计入统计，不单独剔除。
- 不改主站 `public/app.js`、`public/style.css` 与四个页面渲染逻辑。
- 不引入任何 npm 依赖。
- 不做访问日志明细（只存按天的计数）。

## 变更类型

**feature**（新增需求）：Step 1 澄清 → Step 2 spec + 前端演示页 → Step 3 编码 → Step 4 测试 → Step 5 核销 → Step 6 验收 → Step 7 PR → Step 8 发布 → Step 9 清理。Step 4 每条 C 条款至少一个用例。

## 5. 契约条款

### C1 页面打开计数（revision: 1）

- **验收方式**：ai
- **前置条件**：请求方法为 GET，路径严格等于 `/ai` `/fullstack` `/erp` `/pm` 之一，且 UA 通过爬虫过滤（见 C2）。
- **后置条件**：该版本在 `data/stats.json` 的当日计数 +1；页面仍返回 200，响应体与计数前一致。
- **失败行为**：统计写入失败时页面仍返回 200，服务端日志记一行 `[STATS] 写入失败: <message>`，不向客户端暴露错误细节。
- **不变式**：计数只增不减（C4 的文件损坏自愈场景除外）；计数逻辑不影响页面响应内容。

### C2 爬虫与预取过滤（revision: 1）

- **验收方式**：ai
- **前置条件**：读取 `User-Agent` 请求头，截断 512 字符并转小写。
- **后置条件**：UA 含 `bot` / `spider` / `crawler` / `preview` / `headless` / `facebookexternalhit` / `slurp` / `bingpreview` 任一关键字时该请求不计数。
- **失败行为**：UA 头缺失或为空时按普通访客计数，不报错。
- **不变式**：过滤只作用于计数，页面响应与过滤规则无关。

### C3 时间维度口径（revision: 1）

- **验收方式**：ai
- **前置条件**：日期键按北京时间（UTC+8）计算，格式 `YYYY-MM-DD`。
- **后置条件**：`days` 保留全部历史日期不裁剪；API 返回 `today`（北京时间今日）、`last7`（含今日最近 7 天）、`last30`（含今日最近 30 天）、`total`（全部累计）。
- **失败行为**：服务器时区为 UTC 时日期键仍按北京时间计算，例如 UTC 16:30 计入北京时间次日 00:30 的日期键。
- **不变式**：`last7 <= last30 <= total` 恒成立；`today <= last7` 恒成立。

### C4 统计持久化（revision: 1）

- **验收方式**：ai
- **前置条件**：数据文件固定为 `data/stats.json`，写入采用 tmp + rename 原子替换。
- **后置条件**：每次计数后文件可被解析为合法 JSON；服务重启后统计数字保留。
- **失败行为**：文件不存在时从空结构开始；文件损坏（JSON 解析失败）时从空结构开始并覆盖写；两种情况都不影响页面返回。
- **不变式**：文件内容任何时刻都是合法 JSON 对象。

### C5 统计 API 鉴权与形状（revision: 1）

- **验收方式**：ai
- **前置条件**：`GET /api/stats` 需要有效登录会话。
- **后置条件**：已登录返回 200 `{ok:true,data:{pages:[...],generatedAt:"2026-12-10T06:05:00.000Z"}}`（`generatedAt` 为 ISO 8601 时间字符串）；`pages` 按 `total` 降序（`total` 相等时按 `ai` `fullstack` `erp` `pm` 固定顺序），每项含 `key` `label` `total` `today` `last7` `last30` 六个字段。
- **失败行为**：未登录返回 401 `{ok:false,error:"未登录"}`；读取异常返回 500 `{ok:false,error:"读取统计失败"}`，不返回文件路径。
- **不变式**：`pages` 始终包含 `ai` `fullstack` `erp` `pm` 四项，无数据时各项为 0。

### C6 admin 访问统计 tab（revision: 1）

- **验收方式**：ai
- **前置条件**：admin 已登录并完成数据加载。
- **后置条件**：顶部 tab 栏在「面试题库」右侧显示「访问统计」；点击后渲染统计视图（访问总览卡 + 各版本页面卡）；激活态与现有 `.ver-tab` 一致。
- **失败行为**：`/api/stats` 请求失败时视图显示「统计加载失败」文字提示，不弹原生 `alert` / `confirm` / `prompt`。
- **不变式**：在「访问统计」与「简历」「面试题库」间切换后，统计数据与编辑区表单内容均不丢失。

### C7 统计展示内容（revision: 1）

- **验收方式**：ai
- **前置条件**：统计视图已渲染且 `/api/stats` 返回成功。
- **后置条件**：访问总览显示 4 个 KPI（累计 / 今日 / 近 7 天 / 近 30 天，为四版本合计）；各版本页面显示 4 行，列为 版本 / 累计 / 今日 / 近 7 天 / 近 30 天 / 占比；占比条宽度 = 该版本累计 ÷ 四版本累计最大值，百分比文字 = 该版本累计 ÷ 四版本累计合计（四舍五入保留 1 位小数）；数字用千分位格式化。
- **失败行为**：无数据时显示「暂无访问数据」空状态，不显示 `NaN`。
- **不变式**：四个版本行始终全部显示（含计数为 0 的行）。

### C8 视觉规格（revision: 1）

- **验收方式**：ai
- **前置条件**：`public/admin.css` 新增 `.stats-*` 类，只引用既有暖色 8 区令牌。
- **后置条件**：KPI 网格 4 列、`gap: 12px`；KPI 卡 `min-height: 76px`；KPI 数值 `30px / 700 / tabular-nums`；明细行 `min-height: 44px`、列比例 `1.3fr 1fr 1fr 1fr 1fr 1.5fr`；占比条轨道高 `6px`；窄屏 `<=760px` KPI 2×2、明细转卡片式。
- **失败行为**：新增 CSS 变量、内联硬编码颜色、引入图表库任一出现即 FAIL。
- **不变式**：`admin.css` 内所有 `var(--xxx)` 引用在 `:root` 有定义。

### C9 部署保留统计（revision: 1）

- **验收方式**：ai
- **前置条件**：`scripts/ci-deploy.sh` 的 rsync 同步命令。
- **后置条件**：rsync 带 `--exclude='data/stats.json'`，部署后目标目录的统计文件保留原值。
- **失败行为**：目标端不存在 `stats.json` 时部署不报错。
- **不变式**：部署流程其余行为与排除前一致。

### C10 零依赖与不回归（revision: 1）

- **验收方式**：ai
- **前置条件**：本次变更完成后。
- **后置条件**：`package.json` 的 dependencies 保持为空；`public/app.js` 与 `public/style.css` 的 SHA-256 与开工前基线一致（两文件被 `.gitignore` 忽略、git 仅跟踪 `.gz`，基线取开工前实测值）；`public/admin.js` 与 `public/admin.css` 用 `git diff --stat` 核对；现有测试用例全部通过；四个简历页面响应内容与本需求前一致。
- **失败行为**：新增依赖、改动主站两个文件、现有用例失败任一出现即 FAIL。
- **不变式**：四个简历页面、数据 API、静态资源、admin 鉴权与保存五项核心功能不受影响。

## 6. 验收标准（用户逐条打勾）

- [x] A1 admin 顶部 tab 栏出现「访问统计」，点击后显示「访问总览」与「各版本页面」两张卡片
- [x] A2 连续打开 `/ai` 3 次后，回到「访问统计」tab（或点页脚「刷新数据」），AI 开发行的累计与今日各增加 3
- [x] A3 用爬虫 UA（如 `curl -A "Googlebot/2.1"`）打开 `/fullstack`，全栈开发计数不增加
- [x] A4 未登录直接访问 `/api/stats` 返回 401，`error` 为「未登录」
- [x] A5 登录后 `/api/stats` 返回 200，`pages` 含 ai / fullstack / erp / pm 四项且六个字段齐全
- [x] A6 四个版本行按累计降序显示，占比条长度与百分比和累计数一致
- [x] A7 重启服务后统计数字不变
- [x] A8 测试环境先产生计数，再次触发部署后统计数字不清零（`ci-deploy.sh` 排除生效）
- [x] A9 无数据时统计视图显示「暂无访问数据」，不出现 NaN
- [x] A10 窄屏（≤760px）下 KPI 显示为 2×2，明细不横向溢出
- [x] A11 在「访问统计」「简历」「面试题库」之间来回切换，统计数据与编辑区表单内容都不丢失
- [x] A12 统计接口请求失败时视图显示「统计加载失败」文字提示，不弹原生对话框

## 7. 边界与异常

| 场景 | 期望表现 |
|---|---|
| `data/stats.json` 不存在 | 从空结构开始，页面正常返回 200 |
| `data/stats.json` 内容损坏（非法 JSON） | 从空结构开始并覆盖写，页面正常返回 200 |
| `data/stats.json` 是合法 JSON 但结构不符（`pages` 缺失或类型错误） | 归一为从空结构开始，页面正常返回 200 |
| 计数写入失败（磁盘满 / 只读） | 页面仍返回 200，服务端日志记 `[STATS] 写入失败` |
| 未登录访问 `/api/stats` | 401 `{ok:false,error:"未登录"}` |
| 爬虫 UA 访问四个页面 | 不计数，页面正常返回 200 |
| UA 请求头缺失或为空 | 按普通访客计数 |
| 同一秒并发多次打开 | Node 单线程串行处理，计数不丢 |
| 服务器时区为 UTC | 日期键仍按北京时间计算 |
| 某版本从未被访问 | API 返回该版本 total/today/last7/last30 均为 0 |
| `/api/stats` 读取异常 | 500 `{ok:false,error:"读取统计失败"}`，不含文件路径 |
| 部署执行 rsync --delete | `data/stats.json` 保留，不被删除 |

## 8. 三问完整性检查 + DoR

- [x] ① **取值范围**：版本 key ∈ {`ai`, `fullstack`, `erp`, `pm`}；计数为非负整数；日期键匹配 `^\d{4}-\d{2}-\d{2}$`；UA 取前 512 字符。
- [x] ② **状态流转**：`data/stats.json` 三态（不存在 / 合法 / 损坏），不存在与损坏都归一为「从空结构开始」；计数单调递增，无回退状态。
- [x] ③ **生成逻辑**：`today` = Σ`days[北京时间今日]`；`last7` = Σ 含今日最近 7 天；`last30` = Σ 含今日最近 30 天；`total` = Σ`days` 全部值；占比条宽度 = 该版本累计 ÷ 四版本累计最大值；百分比文字 = 该版本累计 ÷ 四版本累计合计（四舍五入保留 1 位小数）。

**DoR 自检**：需求无歧义 ☑、技术可行 ☑、影响面已盘 ☑

---

## 9. 核销记录（Step 5 填写，PR 里引用）

| 条款 | 用例名 | 用例文件 | 结果 | 路径真实性 |
|---|---|---|---|---|
| C1 | `test_c1_page_open_increments` | `test/test.py` | ✅ PASS | 机器：`python -X utf8 test/test.py` exit 0（314 通过 / 0 失败）；报告 §3 第 52 行；含 GET +3、HEAD/POST 不计数 |
| C2 | `test_c2_bot_ua_ignored` | `test/test.py` | ✅ PASS | 机器：`python -X utf8 test/test.py` exit 0；报告 §3 第 53 行；Googlebot/spider/preview 不计数、无 UA 计数 |
| C3 | `test_c3_time_windows` | `test/test.py` | ✅ PASS | 机器：`python -X utf8 test/test.py` exit 0；报告 §3 第 54 行；构造历史后 today=2/last7=5/last30=10/total=17 精确命中 |
| C4 | `test_c4_stats_persist` | `test/test.py` | ✅ PASS | 机器：`python -X utf8 test/test.py` exit 0；报告 §3 第 55 行；重启保留、非法 JSON 与结构不符自愈 |
| C5 | `test_c5_api_auth_shape` | `test/test.py` | ✅ PASS | 机器：`python -X utf8 test/test.py` exit 0；报告 §3 第 56 行；未登录 401、登录后 200、六字段、降序 + tie-break、500 契约静态核验 |
| C6 | `test_c6_admin_tab` | `test/test.py` | ✅ PASS | 机器：`python -X utf8 test/test.py` exit 0 + `node tmp/pv-ui-verify.mjs` exit 0（53/53）；报告 §3 第 57 行 |
| C7 | `test_c7_stats_display` | `test/test.py` | ✅ PASS | 机器：`python -X utf8 test/test.py` exit 0 + headless Chrome 数值断言 53/53；报告 §3 第 58 行 |
| C8 | `test_c8_visual_spec` | `test/test.py` | ✅ PASS | 机器：`python -X utf8 test/test.py` exit 0 + `getComputedStyle` 实测（gap 12px、卡高 83.7px、行高 48.2px、条高 6px、375px 2×2）；报告 §3 第 59 行 |
| C9 | `test_c9_deploy_exclude` | `test/test.py` | ✅ PASS | 机器：`python -X utf8 test/test.py` exit 0（静态断言 `--exclude` 在 rsync 命令块内）；测试环境部署已由 CI run 48509382294 `Deploy to Test` success（headSha 438aa005，健康检查 `/ai` = 200）验证；A8 运行时数字受开发机网络边界限制未观测（见 §9 末行）；报告 §3 第 60 行 |
| C10 | `test_c10_zero_deps_no_regression` | `test/test.py` | ✅ PASS | 机器：`python -X utf8 test/test.py` exit 0（304 既有用例 + 10 新增全绿）；报告 §3 第 61 行 |

- 测试报告：`docs/reviews/2026-12-10-test-report.md`
- 测试证据：`test/test.py` path=test/test.py / pre_sha256=4316e23ef08e16de8aad457b09d788d65b2cece6d407448efbe18e1209459023 / post_sha256=4316e23ef08e16de8aad457b09d788d65b2cece6d407448efbe18e1209459023 / run_started_at=2026-12-10T15:57:33+08:00 / run_finished_at=2026-12-10T15:57:44+08:00；`test/test.py.gz` post_sha256=371cac40eb945e38cb20cdf65844b7f7e11b1655f6ef7d1495531c8ae914c42c（解压与明文一致 True）
- 审查报告：`docs/reviews/2026-12-10-security.md`（代码安全员 PASS，P0=0/P1=0）、`docs/reviews/2026-12-10-referee-J3.md`（裁判员 J3）、`docs/reviews/2026-12-10-auditor.md`（监察员汇总）
- 核销率：10/10（10 条款全部 ✅；SKIP=0，退出码 0 非假绿）
- 分级回归：核心功能清单 6 项全 PASS（四版本页 / 数据 API / 静态资源 / admin 鉴权保存 / 打印 PDF 64/64 / 访问统计 10 用例 + UI 53/53）；报告 `docs/reviews/2026-12-10-test-report.md` §1
- A8 边界：测试环境部署已由 CI run 48509382294 `Deploy to Test` success 验证（headSha 438aa005，健康检查 `/ai` = 200）；「部署后统计数字不清零」的运行时数字受开发机网络边界限制（内网 192.168.50.100:3002 不可达、SSH 超时）未观测，待用户验收时在内网抽查或 Step 8 生产部署后观察
