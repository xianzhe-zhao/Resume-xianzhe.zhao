---
spec_version: 3
hash_scope: sections_1_8_a_normalized
spec_revision: 2
status: accepted
sign_prompt: "刚才的说明可能造成误解：是否要签约？如果需要签约，请发送“签约”两个字才可以；不发送“签约”两个字，我不会开始编码。只发送这两个字，不要加标点、引号或其他内容。"
sign_requested_at: "2026-12-14T16:05:00+08:00"
signed_by: "xianzhe-zhao（用户）"
signed_at: "2026-12-14T16:40:00+08:00"
sign_quote: "签约"
sign_hash: "82762749e7a6901dee760a3ba5a24d9b4f5b7888455dab15160a16420f59b6a2"
confirmed_clauses: "C1,C2,C3,C4,C5,C6,C7,C8,C9,C10,C11,C12"
decisions: "轨道=bug；形态=2 中改；issue=记录并跟进；执行模式=团队；版本=v1.15.0"
accept_prompt: "刚才的说明可能造成误解：是否需要验收？如果需要验收，请发送“验收”两个字才可以；不发送“验收”两个字，我不会进入 PR。只发送这两个字，不要加标点、引号或其他内容。"
accept_requested_at: "2026-12-14T18:02:00+08:00"
accepted_by: "xianzhe-zhao（用户）"
accepted_at: "2026-12-15T08:45:00+08:00"
accept_quote: "验收"
accept_commit: "af6d7d9"
accepted_items: "A1,A2,A3,A4,A5,A6,A7,A8"
---

# 2026-12-14 工作经历封面修正 + issue #38 P2 加固 — spec 契约

> 本文件是需求的唯一事实来源。`status` ∈ {draft, signed, paused, accepted}；改契约先置 `paused` 并落 pause 记录，重新签约后恢复。
> 签约唯一判定：用户消息 `strip()` 后**严格等于“签约”**；验收唯一判定：**严格等于“验收”**。
> revision 2：按 J1 裁判单修订（三问勾选、C4 镜像口径、ai 兜底、C9–C12 测试策略等）。

---

## 1. 背景与目标（what & why）

工作经历区当前存在两类问题：一是封面图与项目内容错配（`public/app.js` 用 3 个主题/指标索引 4 个项目），封面白色数据压图「近7年 / 1400h / 9年」与正文「近 8 年」口径冲突；二是 v1.14.0 遗留的两个 P2 加固项（回滚未复跑结构校验、413 后连接不回收）。本轮一次性修正，版本 v1.15.0。

### 需求分析记录（Step 1 产出）

- **原始需求**：
  - 「近7年的白色文字跟时间不符合，前面写了近8年，这里就不要显示白色文字了。」
  - 「第二张截图也有问题，跟 AI 没有关系，那个图片是 RPA 的。」
  - 「工作经历部分的图片和文字内容要求重新审查并严格符合左右对称。」
  - 「RMS 系统介绍可以补充一句：RMS 系统是跟 ERP 系统对接 FSC（全国各大维修站）人员使用的系统，把返品过程中的登记判定的流程发送给 ERP 系统。」
  - 「修复 GitHub issue #38（v1.14.0 遗留 P2 加固）」。
- **R1（交付范围）**：查验——4 项内容修正与 issue #38 可合并交付；据此提问——合并一轮还是分开两轮？用户答——合并一轮（一个 spec、一个版本、一个 PR）。
- **R2（白色压图）**：查验——封面压图「近7年」与正文「近 8 年」冲突；据此提问——全部移除还是只删 RMS？用户答——全部移除。
- **R3（AI 封面图）**：查验——本环境无图像生成能力；据此提问——复用现有图、你生成提供、还是内联 SVG？用户答——按提示词生成提供，已落盘 `public/img/exp-ai.jpg`。
- **R4（对称标准）**：查验——镜像骨架与两列等宽已满足；据此提问——结构对称即可，还是要求全卡片等高？用户答——结构对称 + 修图文错配。
- **R5（RMS 补充句）**：查验——canon 与 resume.json 均无 FSC/ERP 描述；据此提问——润色为系统定位首条，还是原文照录？用户答——润色为系统定位首条。
- **R6（执行模式）**：查验——本轮跨前后端多文件；据此提问——团队模式还是单干？用户答——团队模式。
- **决策包**：轨道 `bug` ｜ 形态 `2 中改` ｜ issue `记录并跟进`。
- **范围清单**：issue #38（P2-1 / P2-6）+ 工作经历封面 4 项修正；不含 SVG 插画方案、版式/配色调整、数据格式变更。
- **需求确认单**：`docs/reviews/2026-12-14-discovery.md`。
- **框架图**：`docs/reviews/2026-12-14-requirement-framework.png`。
- **方案分析产出物**：`docs/reviews/2026-12-14-design-proposal.html`（含选项对比、推荐理由、决策树、修改前后效果图）。
- **立项记录**：用户 2026-12-14 15:30（Asia/Shanghai）发送「立项」（消息 strip 后严格等于「立项」）；范围 = 工作经历封面修正（需求 1–4）+ issue #38 P2 加固（需求 5–6），版本 v1.15.0。立项前已交付需求确认单、框架图、设计文档与效果图。
- **版本口径**：v1.15.0 = 内容修正 + 安全加固，按 SemVer minor 递增；若只升 patch（v1.14.1）需用户另行确认。
- **需求条目（优化后）**：需求 1 删除封面白色压图；需求 2 四张封面与项目一一对应；需求 3 保持左右镜像与两列等宽等高；需求 4 RMS 增加系统定位句；需求 5 回滚前跑结构校验；需求 6 413 后连接 1 秒内关闭。
- **四零件清晰度自评**：角色 高（访客 + 本人）；任务 高（两类修正明确）；背景 高（代码与实测已核实）；要求 高（完成口径可观测）。

## 2. 方案自审（怎么做）

- **现有能力盘点**：`public/app.js` 已有 `svgArt()`、`EXP_IMGS`、`COVER_ARTS` 与 `experience()` 渲染；`server.js` 已有 `validateResumeData()`、`backupCurrentData()`、`readBody()` 与 5 个 413 分支；`test/test.py` 已有 C9 回滚与 413 用例基线。
- **决策**：B 扩展——在现有渲染与回滚逻辑上修正，不新建模块。放弃方案：C 新建独立渲染层（成本高、无收益）；A 纯复用（无法解决索引错配与校验缺失）。
- **影响面**：`public/app.js`（主题/指标映射、压图渲染、ai 兜底）、`public/app.js.gz`、`public/img/exp-ai.jpg`（新增封面）、`server.js`（restore、readBody/413）、`data/resume.json`、`docs/canon/profile.md`、`test/test.py`、`test/test.py.gz`、`package.json`、`CHANGELOG.md`。grep 扫描精度有限，已用实测页面与行号核对。
- **入口清单**：主站 `/ai` `/fullstack` `/erp` `/pm`（工作经历区）；`/admin`（保存与回滚面板）；接口 `POST /api/restore`、`POST /api/save`。
- **成本预算**：无（不涉及 LLM / 付费 API）。
- **测试策略**：C1–C7 各至少一条用例；C8 回归；C9–C12 用静态断言——C9 比对 `validateResumeData` 对合法/非法样本的判定不变，C10 读 `package.json` 断言依赖为空，C11 比对 `style.css` 与 `style.css.gz` 哈希未变，C12 解压 `.gz` 与明文逐字节比对。浏览器路径用 Playwright 断言镜像顺序与两列宽度/高度；异常路径只测 §7 声明的项。
- **测试服务器配置**：runbook 已有 test 分支 → 3002；Step 7 先提 PR 到 test，通过后 test→main。
- **降级声明**：Playwright 缺失时降级为 CDP 脚本（项目已有 `test/cdp-*.mjs`）；grep 影响面扫描精度有限。
- **变更涉及的文件清单**：`server.js`、`public/app.js`、`public/app.js.gz`、`data/resume.json`、`docs/canon/profile.md`、`public/img/exp-ai.jpg`、`test/test.py`、`test/test.py.gz`、`package.json`（仅版本号）、`CHANGELOG.md`、`docs/specs/2026-12-14-experience-cover-p2-hardening.md`、`docs/reviews/2026-12-14-*.md`、`docs/board/*`。

### 流程规则（P1..Pn）

- **P1** 内容变更先改 `docs/canon/profile.md`，再改 `data/resume.json`。
- **P2** 大文件以 `.gz` 为部署真源：改完明文必须重打包并校验解压一致。
- **P3** 数据格式与 `validateResumeData` 规则不变。
- **P4** 测试只打 3999（本地）/ 3002（测试环境），不碰生产 3000。

## 3. 技术蓝图（按涉及领域填，不涉及写“无变更”）

- **前端**：`public/app.js` 的 `experience()` 改为按项目标题关键词映射主题（RMS/AI/RPA/ERP）与图片；删除 `.exp-metric` 渲染与 `expMetrics`/`expMetricLabels` 数据；保留 `.exp-item`/`.mirror` 结构；新增 `COVER_ARTS.ai` 内联 SVG 兜底。`public/style.css` 无变更。
- **后端**：`server.js` 的 `/api/restore` 在 `JSON.parse` 后增加 `validateResumeData(content)`，失败返回 400 + 固定文案且不写入；`readBody` 超限后由 413 分支在 `res.end` 回调中 `req.destroy()` 并加 `Connection: close`。
- **数据库**：无变更（JSON 文件存储）。
- **环境依赖**：无新增依赖 / 端口 / 环境变量。

## 4. 非目标（out of scope）

- 不做 SVG 插画方案替换。
- 不改主站版式、配色与 `style.css`（含不删除既有 `.exp-metric` 样式规则，保持样式零改动）。
- 不改 `resume.json` 数据格式与 `validateResumeData` 规则。
- 不新增依赖、不改 admin 功能。

## 5. 契约条款（🔒 受保护）

### C1 工作经历区不渲染白色数据压图
- 前置：工作经历区由 `public/app.js` 的 `experience()` 渲染，`expMetrics` 为既有数据。
- 后置：四张封面均无 `.exp-metric` / `.exp-metric-label` 元素。
- 失败：若仍出现白色压图，C1 判失败，测试退出码非零。
- 不变式：卡片布局、图片与文字结构不变。
- 验收：A1。

### C2 四张封面与项目一一对应
- 前置：`resume.json` 工作经历含 RMS / AI / RPA / ERP 四个项目。
- 后置：封面依次为 `exp-rms.jpg`、`exp-ai.jpg`、`exp-rpa.jpg`、`exp-erp.jpg`，无重复；英文版 3 个项目（RMS / RPA / ERP）同样按标题映射。
- 失败：任一项目使用错误图片或回退到其他项目图片，C2 判失败。
- 不变式：图片仍走 `.exp-cover` 容器与既有 `cover-img` 样式。
- 验收：A2。

### C3 AI 封面文件存在且规格一致
- 前置：`public/img/exp-ai.jpg` 已由用户生成并提供。
- 后置：文件存在，1024×1024，体积 20–40KB，背景色与 `exp-rms.jpg` 边缘中位数逐通道差 ≤2。
- 失败：文件缺失或尺寸/体积/色差超出范围，C3 判失败。
- 不变式：其他三张图片不被修改。
- 验收：A2。

### C4 左右镜像顺序与等宽等高
- 前置：`.exp-item` 为 `1fr 1fr` 网格；`app.js` 以 0 基索引判断，索引 1/3（即 02/04）带 `.mirror`，`.mirror .exp-cover{order:2}` 把封面换到右列。
- 后置：01/03 图左文右、02/04 文左图右；同一行两列宽度差 ≤1px、高度差 ≤1px。
- 失败：顺序颠倒或宽度/高度差 >1px，C4 判失败。
- 不变式：移动端单列与打印版式不变。
- 验收：A3。

### C5 RMS 系统定位句
- 前置：`docs/canon/profile.md` 为唯一事实源。
- 后置：canon §3.1 与 `resume.json` 的 RMS 首条均包含「FSC」「ERP」描述。
- 失败：任一文件缺失该句，C5 判失败。
- 不变式：canon 先于 `resume.json` 修改。
- 验收：A4。

### C6 回滚前结构校验
- 前置：`/api/restore` 已登录且文件名通过白名单。
- 后置：结构非法时返回 400 + 固定文案，`data/resume.json` 的 sha256 前后一致。
- 失败：结构非法内容被写入，C6 判失败。
- 不变式：合法备份回滚路径与保存路径行为不变。
- 验收：A5。

### C7 413 后连接 1 秒内关闭
- 前置：请求体超过 1MB。
- 后置：响应 413 送达，连接在 1 秒内关闭。
- 失败：连接超过 1 秒仍打开，C7 判失败。
- 不变式：413 仍正常送达，不重复结算，正常请求路径不变。
- 验收：A6。

### C8 既有功能回归
- 前置：本轮改动涉及 `server.js` 与 `public/app.js`。
- 后置：四版本页、`/api/data`、保存、合法回滚、打印脚本全部通过。
- 失败：任一既有用例失败，C8 判失败。
- 不变式：测试只打 3999 / 3002。
- 验收：A7。

### C9 数据格式与校验规则不变
- 前置：`validateResumeData` 为既有校验函数。
- 后置：`resume.json` 结构与校验规则零改动；对合法/非法样本的判定结果与基线一致。
- 失败：出现格式或规则变更，C9 判失败。
- 不变式：admin 保存链路不受影响。
- 验收：A7。

### C10 零依赖不变
- 前置：`package.json` 依赖为空。
- 后置：本轮结束后依赖列表仍为空。
- 失败：新增任何依赖，C10 判失败。
- 不变式：不引入前端库。
- 验收：A7。

### C11 主站样式零改动
- 前置：`public/style.css` 为线上样式真源。
- 后置：`style.css` 与 `style.css.gz` 哈希零改动。
- 失败：出现样式改动，C11 判失败。
- 不变式：暖色 8 区令牌不变。
- 验收：A7。

### C12 测试与部署真源一致
- 前置：`test/test.py` 与 `test/test.py.gz`、`public/app.js` 与 `public/app.js.gz` 成对存在。
- 后置：明文修改后 `.gz` 重新打包，解压与明文逐字节一致。
- 失败：`.gz` 与明文不一致，C12 判失败。
- 不变式：部署仍以 `.gz` 为真源。
- 验收：A7。

## 6. 验收标准（A1–A8，用户逐条打勾）

- [x] A1 工作经历四张封面均无白色数字。
- [x] A2 AI 卡片为 AI 主题图；RPA/ERP 卡片图片正确且无重复。
- [x] A3 四张卡片镜像顺序正确，两列等宽（差 ≤1px）、同行等高（差 ≤1px）。
- [x] A4 RMS 卡片出现「系统定位」句（FSC / ERP）。
- [x] A5 结构非法的备份回滚被拒，`data/resume.json` 不变。
- [x] A6 >1MB 请求返回 413 且连接 1 秒内关闭。
- [x] A7 全量测试通过（0 FAIL / 0 SKIP）。
- [x] A8 版本号与 CHANGELOG 更新为 v1.15.0。

## 7. 边界与异常

| 场景 | 行为 | 状态码 |
|---|---|---|
| 备份文件名非法 | 拒绝，不读取文件 | 400（既有） |
| 备份不存在 | 拒绝 | 404（既有） |
| 备份内容非 JSON | 拒绝，不写入 | 500（既有） |
| 备份内容合法 JSON 但结构非法 | 拒绝，固定文案，不写入 | 400（新增） |
| 请求体 >1MB | 返回 413 并回收连接 | 413（既有） |
| 413 后客户端提前断开 | 无副作用，不重复结算 | — |
| 工作经历项目数 ≠4 | 按标题关键词映射，未命中回退 RMS 主题 | — |
| `exp-ai.jpg` 缺失 | 回退新增的 `COVER_ARTS.ai` 内联 SVG，不跨项目回退 | — |

## 8. 三问 + DoR

- [x] ① 取值范围可枚举：主题 {rms,ai,rpa,erp}；状态码 {400,404,413,500}；连接关闭时间 ≤1s。
- [x] ② 状态机可画：回滚请求（登录/白名单/校验 guard）与 413 请求（超限 guard）均有明确触发与结果。
- [x] ③ 生成逻辑一句话：项目标题关键词 → 主题 → 对应封面图。
- **DoR**：需求无歧义；技术可行；影响面已盘；测试策略已定。

## 9. 契约核销表（Step 5）

| 条款 | 用例名 | 用例文件 | 结果 | 路径真实性 |
|---|---|---|---|---|
| C1 | test_c1_no_metric_overlay | test/test.py | ✅ | test/test.py:2027；test-report.md:72 PASS |
| C2 | test_c2_exp_cover_mapping | test/test.py | ✅ | test/test.py:2047；test-report.md:73 PASS |
| C3 | test_c3_ai_cover_asset | test/test.py | ✅ | test/test.py:2089；test-report.md:74 PASS |
| C4 | test_c4_mirror_structure | test/test.py | ✅ | test/test.py:2111；test-report.md:75 PASS |
| C5 | test_c5_rms_positioning_sentence | test/test.py | ✅ | test/test.py:2137；test-report.md:76 PASS |
| C6 | test_c6_restore_invalid_structure | test/test.py | ✅ | test/test.py:2165；test-report.md:77 PASS |
| C7 | test_c7_413_connection_closed | test/test.py | ✅ | test/test.py:2210；test-report.md:78 PASS |
| C8 | test_c11_core_regression | test/test.py | ✅ | test/test.py:1300；test-report.md:79 PASS |
| C9 | test_s7_empty_input | test/test.py | ✅ | test/test.py:1930；test-report.md:80 PASS |
| C10 | test_c10_no_dependencies | test/test.py | ✅ | test/test.py:2222；test-report.md:81 PASS |
| C11 | test_c13_zero_dependency | test/test.py | ✅ | test/test.py:1868；test-report.md:82 PASS |
| C12 | test_c12_gz_consistency | test/test.py | ✅ | test/test.py:2243；test-report.md:83 PASS |

- 测试报告：docs/reviews/2026-12-14-test-report.md
- 核销率：12/12（100%）
- 分级回归：核心功能回归 16/16 PASS；Playwright 23/23；打印 64/64；`test.py` 339/339；SKIP 0
