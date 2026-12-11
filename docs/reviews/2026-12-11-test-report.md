# 2026-12-11 测试报告 — admin 可视化简历编辑器（issue #36）

> 角色：测试员（Step 4 验收测试；只写测试，未修改 `server.js` / `public/*` / `data/`）
> 关联 spec：[docs/specs/2026-12-11-admin-resume-editor.md](../specs/2026-12-11-admin-resume-editor.md)（status: signed / spec_revision 1，C1–C14 / A1–A12 / §7）
> 被测实现（sha256）：`server.js`=`9eab11a8ef029aeab3ee36fe134310209a903988f0a30e69ae983ac8dda75a7c`（2026-12-11 修复 §7 1MB 超限返回 413 后的版本）；`public/admin.js`=`79d40e3597390cf2bde3d1cf4d0fb49f978316842f50b9962c81533fbe76c0f7`（69579 字节，2026-12-11 用户验收调整：编辑区移除「并行说明」+ 预览不渲染 parallel，数据字段保留）；`public/admin.css`=`e54cd8bf7627f20cefdcbf30745f6cd3fe2f0b1964da3a60fb8e664f6051bb55`；`public/admin.html`=`cfc22079d8a1ceec6148afd14bfb06c661fe137a163e6f15f8f8de54712e1d02`
> 版本：`package.json` = **1.14.0**（Step 7 发布版本）；`CHANGELOG.md` 顶部 = `[1.14.0]`（版本断言已数据驱动，见 §11）
> 工作目录：`D:\project\Resume\.agents\worktrees\dsh-ff720e92-7906`（git HEAD `3d56faa`，分支 `dsh-ff720e92-7906`）
> 报告时间：2026-12-11T17:02+08:00

## 0. 结论摘要

| 项 | 结果 |
|---|---|
| `python -X utf8 test/test.py`（本次 `TEST_PORT=4010`，见 §2 端口覆盖说明） | **退出码 0**，通过 330 / 失败 0 / 总计 330（既有 314 + 新增 admin 后端 16） |
| `python -X utf8 test/test_admin_editor.py` | **退出码 0**，通过 23 / 失败 0 / SKIP 0 / 总计 23 |
| `node test/cdp-print.mjs`（支柱 1 打印回归） | **退出码 0**，通过 64 / 失败 0 |
| C1–C14 条款覆盖 | 14/14 全覆盖（每条至少 1 个带条款号的用例） |
| SKIP | **0**（两个文件退出码均 0，无假绿） |
| 失败项 | **无**（基线发现的 2 类问题已定位并处理，见 §5.3；§7 1MB 超限偏差已由后端修复并复测通过） |
| §7 1MB 超限 | 已由后端修复：`readBody` 超限不再断连，`/api/save`、`/api/restore` 均返回 **HTTP 413** + `{"ok":false,"error":"请求体过大（限 1MB）"}`，不写入、服务器存活 |
| 环境降级 | **否**（Playwright 真实启动 Chromium 并量到 `getBoundingClientRect`） |
| 验收调整（2026-12-11 用户验收） | 编辑区移除「并行说明」输入框 + 预览不再渲染 `parallel` 行（数据字段保留）；复跑三命令全绿（330/0/0、23/0/0、64/0），测试断言无需适配（用例不引用 `parallel`） |
| CI 修复（版本号断言数据驱动化） | 主脑 Step 7 把 `package.json` 升到 1.14.0 后，CI 因 `test.py` 硬编码 `1.13.0` 失败（`test_c14_audit_fix`、`test_c12_version_changelog` 及 3 条级联）；已改为从 `package.json` / `CHANGELOG` 顶部动态解析版本比对，重跑 330/0/0 全绿（见 §11） |

## 1. 环境

| 项 | 值 |
|---|---|
| OS | Microsoft Windows 11 企业版 |
| Python | 3.11.9（`python --version`） |
| Node.js | v26.13.1（`node -v`） |
| Playwright 版本 | **1.64.1**（Python 包，`importlib.metadata.version('playwright')`） |
| `PLAYWRIGHT_BROWSERS_PATH` | **`D:\project\ms-playwright`** |
| 实际启动的 Chromium（浏览器版本） | **156.0.8078.4**，executable `D:\project\ms-playwright\chromium-1248\chrome-win64\chrome.exe`（headless=True） |
| 浏览器目录内容（预检） | `chromium-1228/1234/1248/1255`、`chromium_headless_shell-1228/1234/1248/1255`、`ffmpeg-*`、`winldd-1007` |
| 是否降级 | **否**。未使用 CDP 降级路径，Playwright 直接驱动 Chromium |
| 环境验证证据 | `tmp/pw-probe.log`：`launch_ok: true`、`chromium_version: 156.0.8078.4`、`rect_measurement` 实测 300×200 / 900×200 且 `rect_ok: true` |
| 浏览器用例内坐标实测 | 1440×900 视口：`#editPane`={x:20,y:134.39,w:430,h:663.61}、`#previewPane`={x:470,y:134.39,w:950,h:663.61}；A4 `#paper`=900×1272.84，`|h−w×297/210|=0.013px` |

> 环境前置（runbook §2）：本工作区 `public/app.js`、`public/style.css` 为 `.gitignore` 登记的运行时解包产物（不入库），按 `docs/deploy-runbook.md` §2 用 `gzip -d` 从入库 `.gz` 解包后运行；解包后 sha256 与 `.gz` 解压内容逐字节一致（C13 断言）。`test/test.py.gz` 由明文 `test/test.py` 重新打包（`gzip -9 -n`，header `1f8b0800 00000000 0203`），解压比对逐字节一致。

## 2. 命令与结果

| # | 命令 | 退出码 | 通过 | 失败 | SKIP | 日志 |
|---|---|---|---|---|---|---|
| 1 | `python -X utf8 test/test.py`（`TEST_PORT=4010`） | **0** | 330 | 0 | 0 | `tmp/test-py-final.log` |
| 2 | `python -X utf8 test/test_admin_editor.py` | **0** | 23 | 0 | 0 | `tmp/test-admin-editor-final.log` |
| 3 | `node test/cdp-print.mjs`（打印/PDF 回归，支柱 1） | **0** | 64 | 0 | 0 | `tmp/cdp-print-final.log` |

隔离与端口：`test/test.py` 默认 3999 端口（复制 `server.js`+`data/`+`public/` 到系统临时目录）；**本次 3999 被主脑为用户验收启动的服务器占用，测试不触碰该进程，改用 `TEST_PORT=4010` 覆盖端口运行**（`PORT` 已支持环境变量覆盖，默认仍 3999）。`test/test_admin_editor.py` 自动选空闲端口（本轮 3212，历次 6621/10142/6820/1469/2023/5459）启动独立服务器。**全程未触碰生产 3000 / 测试环境 3002 / 验收服务器 3999**，未写仓库 `data/`。（注：`test/test.py` 控制台标题仍打印历史字面「端口 3999」，仅为显示文案；实际绑定端口以 `PORT`/`TEST_PORT` 为准，本次实际为 4010。）

## 3. 测试文件证据（Step 4 要求：path / pre_sha256 / post_sha256 / run_started_at / run_finished_at）

| 测试文件 | pre_sha256 | post_sha256 | 文件 mtime | run_started_at | run_finished_at | 结论 |
|---|---|---|---|---|---|---|
| `test/test.py` | `248ea6ce3f9046372996d7fbc6e1db94ac938feb6b210c2901bdc86b21e79fe7` | `248ea6ce3f9046372996d7fbc6e1db94ac938feb6b210c2901bdc86b21e79fe7` | 2026-12-11T16:58:27+08:00 | **2026-12-11T16:59:53+08:00** | **2026-12-11T17:00:24+08:00** | 运行窗口内文件未变更；started 晚于 mtime（版本断言数据驱动化后重跑；`TEST_PORT=4010`） |
| `test/test_admin_editor.py` | `1a9114859d5d632f3d2cbd879541e0330859dfb54ccd44a1ef3b6ce3d849df1f` | `1a9114859d5d632f3d2cbd879541e0330859dfb54ccd44a1ef3b6ce3d849df1f` | 2026-12-11T13:32:20+08:00 | **2026-12-11T17:00:24+08:00** | **2026-12-11T17:00:42+08:00** | 运行窗口内文件未变更；started 晚于 mtime |

- 证据原始 JSON：`tmp/evidence.json`（由 `tmp/run_evidence.py` 采集，逐文件记录 pre/post sha256、mtime、时间窗、退出码、汇总行）。
- `test/test.py.gz`（入库部署真源）：sha256 `8c015749518f96ba17345c09260ca836d611412a3af67c7ce010ec3ce16c89c9`（40295 字节），解压 sha256 = `test/test.py` sha256 = `248ea6ce…9fe7`，**逐字节一致**；`gzip -9 -n` 打包（header `1f8b0800 00000000 0203`）。
- 被测实现文件 sha256 见报告头；`test/test.py.gz` 相对当前 HEAD 的改动仅版本断言数据驱动化（见 §5.3，diff 统计：新增 26 行 / 删除 15 行 / 既有 314 用例无删除）。

### 3.1 证据块（机器可解析：`check_spec --stage verify`）

以下字段行由 `check_spec.py` 解析（`- 字段: 值` 格式），pre/post 为运行窗口前后文件 SHA-256（运行窗口内文件未变更，故两者相同）：

- path: test/test.py
- pre_sha256: 248ea6ce3f9046372996d7fbc6e1db94ac938feb6b210c2901bdc86b21e79fe7
- post_sha256: 248ea6ce3f9046372996d7fbc6e1db94ac938feb6b210c2901bdc86b21e79fe7
- run_started_at: 2026-12-11T16:59:53+08:00
- run_finished_at: 2026-12-11T17:00:24+08:00

- path: test/test_admin_editor.py
- pre_sha256: 1a9114859d5d632f3d2cbd879541e0330859dfb54ccd44a1ef3b6ce3d849df1f
- post_sha256: 1a9114859d5d632f3d2cbd879541e0330859dfb54ccd44a1ef3b6ce3d849df1f
- run_started_at: 2026-12-11T17:00:24+08:00
- run_finished_at: 2026-12-11T17:00:42+08:00

## 4. 用例清单（C1–C14 全覆盖）

> 用例命名与 spec §9 核销表一致；C1–C5 / C10 为浏览器用例（`test/test_admin_editor.py`），C6–C9 / C11–C14 为接口/文件用例（`test/test.py`）。命令列中 `T1` = `python -X utf8 test/test.py`，`T2` = `python -X utf8 test/test_admin_editor.py`（文件级退出码均为 0）。

| 条款 | 用例名 | 文件 | 命令 | 结果 | 关键断言摘要 |
|---|---|---|---|---|---|
| C1 | `test_c1_admin_layout_split` | `test/test_admin_editor.py` | T2 | ✅ PASS | 两区同时在 DOM；宽高 > 0；`editPane.x < previewPane.x`；两区 Δy=0px；预览区宽 > 编辑区×1.5；右栏 A4 白纸存在 |
| C1（失败行为） | `test_c1_layout_stacked_under_900` | 同上 | T2 | ✅ PASS | 800px 视口预览区在编辑区下方（y 10552.67 > 134.39+100）；两区 x 对齐；仍同时存在 DOM；恢复 1440px 回到分栏 |
| C2 | `test_c2_form_groups` | 同上 | T2 | ✅ PASS | `.edit-group`=7；data-group 顺序 personal/version/experience/education/skills/projects/honors；标题顺序固定；6 个「所有版本共享」+1 个 own 徽标；版本分组标题含「当前版本专属」；切版本后顺序不变 |
| C3 | `test_c3_live_preview` | 同上 | T2 | ✅ PASS | 姓名/简介/优势/经历/技能/项目/荣誉证书 7 项输入→预览实测 47–59ms（均 ≤300ms）；预览不写 `data/resume.json`（sha256 不变） |
| C4 | `test_c4_version_switch` | 同上 | T2 | ✅ PASS | 4 个版本 tab（ai/fullstack/erp/pm）且文案=versions[k].label；切 fullstack 后 `#ver_title`=versions.fullstack.title；共享 `#base_name` 不变；预览求职意向随版本变化；仅 1 个 tab 激活；版本分组徽标跟随；切回 ai 恢复 |
| C5 | `test_c5_a4_paper_sections` | 同上 | T2 | ✅ PASS | 白纸 900×1272.84，`|h−w×297/210|=0.013px ≤ 2px`；9 个 `[data-sec]` = avatar/name/basic/advantages/experience/education/skills/projects/honors；姓名非空；切版本后仍 9 区块 |
| C6 | `test_c6_single_source_of_truth` | `test/test.py` | T1 | ✅ PASS | 保存前后 data/ 顶层只有 1 份 `resume.json`；base.name 一次修改四版本共用；`versions.ai.title` 独立更新且其他版本 title 不受影响；保存后无 `.tmp` 残留（tmp+rename 原子写）；保存失败文件字节不变 |
| C7 | `test_c7_save_validation` | `test/test.py` | T1 | ✅ PASS | 合法保存 200 `{ok:true}`；文件内容/字节更新；数据源信息 size/mtime 刷新；缺 base 400 且不写入；`<script>` 危险内容 400 且不写入；无 `.tmp` 残留 |
| C8 | `test_c8_backup_before_save` | `test/test.py` | T1 | ✅ PASS | 保存前自动生成备份；文件名匹配 `resume-YYYYMMDD-HHmmss.json`；备份内容=保存前旧版（逐字节）；连续 12 次保存后恰好 10 版；`/api/backups` 最多 10 条且 mtime 倒序 |
| C9 | `test_c9_restore_backup` | `test/test.py` | T1 | ✅ PASS | 回滚 200 且文件内容=选中备份（逐字节）；回滚前先备份当前版（备份目录存在与回滚前内容一致的备份）；4 种非法文件名 400；不存在 404；损坏备份 500 且原数据不变 |
| C10 | `test_c10_draft_restore` | `test/test_admin_editor.py` | T2 | ✅ PASS | 输入后 502ms 写入 localStorage（500ms 防抖 + 调度误差 ≤50ms）；结构含 base/versions/en/savedAt；刷新提示「检测到未保存草稿」；恢复回表单；保存成功清除草稿；草稿损坏提示「草稿已损坏」且不白屏 |
| C11 | `test_c11_source_info` | `test/test.py` | T1 | ✅ PASS | 200 `{ok:true}`；① 路径 `data/resume.json`（相对）② size=实际 stat ③ mtime 与实际差 ≤2s ④ 结构统计（版本/技能组/项目）与实际数据一致 ⑤ 备份数量与最近时间=备份列表首条；响应无绝对路径 |
| C12 | `test_c12_keep_features` | `test/test.py` | T1 | ✅ PASS | `/api/interview` 200 含 categories；未登录 save 401、登录 save 200；`/api/stats` 未登录 401、登录 200 且 4 版本六字段；`/admin` 200；`admin.js` 含面试题库/访问统计/分享导出实现；四版本页 200 |
| C12（运行时） | `test_c12_admin_tabs_runtime` | `test/test_admin_editor.py` | T2 | ✅ PASS | 顶部 tab=简历数据源/面试题库/访问统计；面试题库渲染 7 分类；访问统计 4 KPI；切回复编辑器；分享区 4 复制 + 4 导出按钮；头像上传控件存在 |
| C13 | `test_c13_zero_dependency` | `test/test.py` | T1 | ✅ PASS | `package.json` dependencies 空、无 devDependencies；主站 `app.js`/`style.css` 相对 HEAD 无改动；部署真源 `app.js.gz`/`style.css.gz` 相对 HEAD 无改动；实际服务文件与 `.gz` 解压一致；`admin.js` 无 import/require；`admin.html` 无 CDN；版本集 4 |
| C14 | `test_c14_security` | `test/test.py` | T1 | ✅ PASS | 三新接口未登录均 401；4 种非法备份名 400；不存在 404；保存复用 `validateResumeData`（`<iframe>` 400）；401/400/404 响应体无绝对路径/server.js/堆栈；source-info 只回相对路径 |

> §7 边界补充用例（不在 C1–C14 内）：`test_s7_oversize_1mb`（`test/test.py`，T1）已按修复后行为断言 **HTTP 413 + `{"ok":false,"error":"请求体过大（限 1MB）"}`**（`/api/save`、`/api/restore` 双接口），结果 ✅ PASS；其余 §7 项见 §7。

> 验收调整说明（2026-12-11 用户验收）：编辑区移除「并行说明」输入、预览不再渲染 `parallel` 行（数据字段保留）。**测试断言无需适配**：C2 只校验 7 个分组/顺序（不校验字段数），C5 只校验 9 个区块，C3 只校验「经历」区块随 `#exp_company` 实时更新，均不引用 `parallel`；编辑区经历字段现为 5 个（公司 / 职位 / 时间段 / 地点 / 服务范围）。

## 5. 支柱 1：核心功能回归（既有 314 用例）

### 5.1 结果

`python -X utf8 test/test.py`：**通过 330 / 失败 0 / 总计 330**。其中**既有用例 314 条全部通过**（330 − 新增 16 = 314），新增 16 条为 §4 的 ADMIN/§7 用例。分段结果：

| 既有分段 | 覆盖内容 | 结果 |
|---|---|---|
| `[1] 核心 · 多版本页面` | `/ai` `/fullstack` `/erp` `/pm` 200、数据注入、versionKey、职位、不泄露后台入口、`/` 302 | ✅ 全通过 |
| `[2] 核心 · 数据 API` | `/api/data` 形状/版本集/en 双语 | ✅ 全通过 |
| `[3] 核心 · 静态资源` | style.css/app.js/admin.css/admin.js/gsap/ScrollTrigger/fonts/portrait/404 | ✅ 全通过 |
| `[4] 核心 · 鉴权/保存/头像上传` | `/api/check`、未登录 401、登录 cookie、保存往返、上传魔数/非图片 400、登出失效 | ✅ 全通过 |
| 既有 C1–C30 / AuditFix / PV C1–C10 等 | 主站四版本页/8 区/打印静态断言/安全加固/代码体检/PV 统计 | ✅ 全通过 |
| `node test/cdp-print.mjs` | 打印/PDF CDP 实测（P1/C13/C17*–C24*/C14/C15 共 64 断言） | ✅ 通过 64 / 失败 0 |

### 5.2 基线（改动前）状态与处理（透明记录）

改动前先在原测试上跑基线，发现 2 类问题，均**非本次实现缺陷**，处理如下：

1. **环境缺失（已按 runbook 处理）**：工作区 `public/app.js`、`public/style.css` 为 `.gitignore` 运行时产物，未解包时基线 309/5（`test_c9_assets_gz_sync` 报缺失，另 4 条为级联）。按 `docs/deploy-runbook.md` §2 从入库 `.gz` 解包后 → 312/2，`test_c9_assets_gz_sync` 通过。
2. **既有 PV C6 静态断言过期（已做语义等价替换）**：基线剩余 2 条失败为 `test_c6_admin_tab`（子断言「`data-tab="stats"` 字面量存在」）及其级联 `test_c10_zero_deps_no_regression`。原因：admin 重设计后顶部 tab 改为 `tabs` 数组动态渲染（`data-tab="' + t[0] + '"`），字面量不再存在，但**功能契约（admin 访问统计 tab 入口）仍满足**。测试员将该子断言改为语义等价：「`tabs` 定义含 resume/interview/stats + `data-tab` 仍动态渲染」，并在浏览器用例 `test_c12_admin_tabs_runtime` 增加运行时核验（实际 DOM 存在 `data-tab="stats"` 且可切换渲染 4 KPI）。未删除/弱化任何其他既有断言。

### 5.3 既有测试文件改动范围（diff 证据）

`test/test.py` 改动范围（两个比较基准）：

- **相对原始基线 `7a69829`（本次测试新增前）**：新增 441 行 / 删除 17 行 —— ① 文件头 docstring +2 行（[ADMIN] 段说明）；② PV C6 静态断言 +5 行注释、1 行替换为 2 行（语义等价）；③ 新增 [ADMIN] 段 +405 行（16 条用例，含 §7 1MB 超限 413 断言）；④ `PORT` 定义 1 行改为支持 `TEST_PORT` 环境变量覆盖；⑤ 版本号断言数据驱动化（见下）。
- **相对当前 HEAD `3d56faa`（已含 ADMIN 段 / `TEST_PORT` / v1.14.0 提交）**：新增 26 行 / 删除 15 行 —— 仅 `test_c14_audit_fix` 与 `test_c12_version_changelog` 两个用例的版本号断言由硬编码 `1.13.0` 改为数据驱动（从 `package.json` 读当前版本、从 `CHANGELOG` 顶部解析 `[x.y.z]` 比对），未删除任何用例、未放宽其他断言。

完整 diff：`tmp/test-py-diff.txt`。

## 6. 支柱 2：新功能结果

### 6.1 后端接口/文件用例（`test/test.py` [ADMIN] 段，16 条全通过）

`test_c6_single_source_of_truth`、`test_c7_save_validation`、`test_c8_backup_before_save`、`test_c9_restore_backup`、`test_c11_source_info`、`test_c12_keep_features`、`test_c13_zero_dependency`、`test_c14_security`、`test_s7_empty_input`、`test_s7_oversize_1mb`、`test_s7_disconnect`、`test_s7_duplicate_submit_backend`、`test_s7_permission`、`test_s7_backup_dir_missing`、`ADMIN 前置`、`ADMIN 用例收尾` 全部 ✓（日志：`tmp/test-py-final.log`）。

隔离说明：所有保存/回滚/删除备份目录操作均发生在系统临时目录副本 `data/` 内；用例收尾把临时副本恢复为原始数据；仓库 `data/` 全程零改动（`git status --porcelain -- data/` 为空）。

### 6.2 浏览器用例（`test/test_admin_editor.py`，23 条断言全通过）

| 用例 | 实测关键数值 | 结果 |
|---|---|---|
| `test_c1_admin_layout_split` | editPane 430×663.61 @x20；previewPane 950×663.61 @x470；Δy=0 | ✅ PASS |
| `test_c1_layout_stacked_under_900` | 800px：edit y=134.39，preview y=10538.67（上下堆叠），x 均为 20 | ✅ PASS |
| `test_c5_a4_paper_sections` | paper 900×1272.84；`|h−w×297/210|`=0.013px；9 区块 | ✅ PASS |
| `test_c3_live_preview` | 姓名 48ms / 简介 58ms / 优势 59ms / 经历 47ms / 技能 52ms / 项目 54ms / 荣誉证书 56ms（阈值 300ms） | ✅ PASS |
| `test_c10_draft_restore` | 输入→localStorage 502ms（500ms 防抖）；刷新提示/恢复/保存清除/损坏提示全部通过 | ✅ PASS |
| `test_c4_version_switch` / `test_c2_form_groups` / `test_c12_admin_tabs_runtime` / §7 用例 | 见 §4 与日志 | ✅ PASS |

## 7. 异常路径结果（只测 spec §7 声明项）

| §7 场景 | spec 期望 | 覆盖用例（文件） | 实测结果 | 结论 |
|---|---|---|---|---|
| 空输入 / 空列表 | 保存按 `validateResumeData` 规则判定 | `test_s7_empty_input`（`test/test.py`） | `{}`→400「缺少 base 字段」；缺 base→400；`name=""`→400「缺少姓名」；空 `versions` 按现有规则放行（HTTP 200，P4 规则未改，随后恢复） | ✅ 按规则 |
| 超长 / 超大输入 | 请求体 >1MB 返回 413 | `test_s7_oversize_1mb`（`test/test.py`） | **实测 HTTP 413 + `{"ok":false,"error":"请求体过大（限 1MB）"}`**；`/api/save` 与 `/api/restore` 双接口均 413；文件字节不变；服务器存活 | ✅ 通过（后端已修复断连旧行为） |
| 上游超时 / 断连 | 保存失败提示网络错误，不丢内存内容 | `test_s7_disconnect`（`test/test.py`）+ `test_s7_network_disconnect`（`test/test_admin_editor.py`） | 客户端半包断开后服务器不崩溃、数据不变；浏览器 `route.abort()` 后显示「网络错误，请重试」且输入值保留、按钮恢复 | ✅ |
| 并发 / 重复提交 | 保存按钮请求中禁用，重复点击不重复写入 | `test_s7_duplicate_submit`（浏览器）+ `test_s7_duplicate_submit_backend`（`test/test.py`） | 请求中按钮 `disabled=true`、文案「保存中…」；同步双击只发出 1 个 `/api/save`；后端连续两次保存均 200 且仍只有一份 `resume.json` | ✅ |
| 权限不足 | 三新接口未登录 401；会话过期回登录页 | `test_c14_security` + `test_s7_permission`（`test/test.py`）+ `test_s7_session_expired`（浏览器） | 401×3；登出后旧会话保存/source-info 均 401；浏览器清 Cookie 后保存 401 → 登录页提示「登录已过期」 | ✅ |
| 数据不存在 | 读取失败显示错误占位，不白屏 | `test_s7_data_missing`（浏览器） | 拦截 `/api/data/full` 返回 500 → `.fatal-box`「数据加载失败（HTTP 500）」+「重新加载」按钮，`#editPane` 不存在（不白屏） | ✅ |
| 备份目录不存在 | 保存时自动创建 `data/backups/` | `test_s7_backup_dir_missing`（`test/test.py`） | 删除备份目录后保存 200；目录自动重建并生成保存前备份 | ✅ |
| 草稿数据损坏 | 忽略草稿并提示「草稿已损坏」 | `test_c10_draft_restore`（浏览器，损坏分支） | 写入非法 JSON 后刷新 → toast「草稿已损坏，已忽略」，编辑器可用不白屏 | ✅ |

## 8. SKIP 说明

**SKIP = 0**，两个测试文件退出码均为 0。`test/test_admin_editor.py` 内置降级通道：Playwright import 失败或 Chromium 启动失败时输出 `SKIP` 并以**退出码 2** 结束（按假绿 FAIL 处理）；本次环境实测 Chromium 正常启动，未触发该通道。

## 9. 失败项

**最终无失败项。** 基线（改动前）曾出现 5 条失败，均已在 §5.2 定位处理，均非本次实现缺陷；另首轮 §7 1MB 超限为连接中断（与 spec 413 不符），后端已修复并复测通过（见 §7/§11）：

1. 环境类 4 条：`test_c9_assets_gz_sync`（运行时明文产物未解包）及其 3 条级联（`test_c11_core_regression`、`C4*`、`test_c10_zero_deps_no_regression`）——按 runbook 解包后通过。
2. 断言过期类 1 条：`test_c6_admin_tab` 静态字面量断言（admin tab 改为动态渲染）——语义等价替换 + 浏览器运行时核验后通过。

测试员未修改任何实现文件；未放宽其他既有断言。

### 9.1 验收调整记录（2026-12-11 用户验收提出，前端开发完成）

| 项 | 内容 |
|---|---|
| 调整内容 | 编辑区移除「并行说明」（`parallel`）输入框；预览不再渲染 `parallel` 行；**`resume.json` 数据字段保留**（向后兼容，主站与预览均不渲染） |
| 实现变更 | 仅 `public/admin.js`：新 sha256 `79d40e3597390cf2bde3d1cf4d0fb49f978316842f50b9962c81533fbe76c0f7`（69579 字节，1441 行内容；`node --check` 通过）；`server.js`（`9eab11a8…`）、`admin.html`、`admin.css`、`data/` 均未变 |
| 测试适配 | **无需改测试文件**：grep 确认两个测试文件均不引用 `parallel`；C2（7 分组/顺序）、C5（9 区块）、C3（经历区块实时预览）语义不变，浏览器用例复跑 23/0/0 通过 |
| 复跑结果 | `test/test.py` 330/0/0（exit 0）、`test/test_admin_editor.py` 23/0/0（SKIP 0，exit 0）、`node test/cdp-print.mjs` 64/0（exit 0） |

## 10. 约束遵守与测试残留

- **只读测试**：测试员未修改 `server.js` / `public/*` / `data/`（`server.js` 的 §7 413 修复由后端完成，测试侧只改 `test/` 与报告）；未发真实消息；未写真实业务数据。仓库 `git status --porcelain -- data/` 为空，`data/` 无 `backups` 残留（`cdp-print.mjs` 以真实目录只读启动时服务端会创建空 `data/backups/`，本次已再次删除）。
- **端口**：`test.py` 默认 3999，支持 `TEST_PORT` 覆盖；**本次 3999 被主脑为用户验收启动的服务器（密码 review123）占用，测试不触碰该进程，改用 `TEST_PORT=4010` 运行**；浏览器测试自动选空闲端口（本轮 6621，历次 10142/6820/1469/2023）；全程未监听/触碰 3000（生产）、3002（测试环境）与验收服务器 3999。
- **临时副本**：两个测试均复制 `server.js`+`data/`+`public/` 到系统临时目录运行，结束自动删除。
- **测试残留（`tmp/`，Step 9 清理）**：`tmp/test-py-final.log`、`tmp/test-admin-editor-final.log`、`tmp/cdp-print-final.log`、`tmp/evidence.json`、`tmp/run_evidence.py`、`tmp/pw-probe.log`、`tmp/pw_probe.py`、`tmp/pw_admin_probe.py`、`tmp/probe_edge.py`、`tmp/dbg_fatal.py`、`tmp/baseline-test.log`、`tmp/baseline-test2.log`、`tmp/test-py-diff.txt`、`tmp/admin-editor-run1.log`、`tmp/test-run2.log`、`tmp/test-run3.log`、`tmp/test-run4-413.log`、`tmp/admin-editor-run2.log`、`tmp/cdp-print-final2.log`、`tmp/test-run5-accept.log`、`tmp/test-run6-testport.log`、`tmp/admin-editor-run3.log`、`tmp/cdp-print-final3.log`、`tmp/test-run7-versionfix.log`、`tmp/head-test.py.gz`。
- **入库产物**：`test/test.py.gz` 已用 `gzip -9 -n` 重新打包并与明文逐字节校验；`test/test_admin_editor.py` 为新增测试文件（未加入 `package.json`，Playwright 仅为测试环境依赖，不进入线上产物）。

## 11. 给主脑的待办 / 观察项

1. **spec §9 核销表「用例文件」列（已由主脑回填，无需再改）**：C1–C5 / C10 = `test/test_admin_editor.py`，C6–C9 / C11–C14 = `test/test.py`，与报告 §4 一致；`check_spec --stage verify` 已 PASS。
2. **§7 1MB 超限（已解决，无需再裁定）**：后端已修复 `readBody`（超限不再 `req.destroy()`，改为正常返回 413），`server.js` 新 sha256 `9eab11a8ef029aeab3ee36fe134310209a903988f0a30e69ae983ac8dda75a7c`；测试断言已同步为「HTTP 413 + 精确文案 `请求体过大（限 1MB）`」，`/api/save`、`/api/restore` 双接口验证，重跑 330/0 全绿。
3. **既有 PV C6 静态断言已做语义等价替换**（见 §5.2/§5.3），非降低契约强度：运行时 tab 入口由 `test_c12_admin_tabs_runtime` 覆盖；核销与 diff 审查时请知悉。
4. **打印回归**：`node test/cdp-print.mjs` 64/64 通过；该脚本以真实 `data/` 只读启动服务器，会在仓库创建空 `data/backups/`（本次已清理），后续复跑需复查残留。
5. **验收调整（已复跑通过，无需再处理）**：编辑区移除「并行说明」+ 预览不渲染 `parallel`（数据字段保留），`public/admin.js` 新 sha256 `79d40e35…c0f7`；测试断言无需适配，三命令全绿（详见 §9.1）。
6. **端口覆盖说明（本次环境约束）**：用户验收服务器占用 3999（不可停），`test/test.py` 的 `PORT` 已改为支持 `TEST_PORT` 覆盖（默认仍 3999），本次以 `TEST_PORT=4010` 运行；未触碰验收服务器进程。
7. **版本号断言数据驱动化（CI 修复，已解决）**：根因 = Step 7 主脑把 `package.json` 升到 1.14.0，而 `test.py` 的 `test_c14_audit_fix` / `test_c12_version_changelog` 仍硬编码断言 `1.13.0`，CI 因此失败并级联 `test_c11_core_regression`、`C4*`、`test_c10_zero_deps_no_regression`。修复 = 从 `package.json` 读当前版本、从 `CHANGELOG.md` 顶部解析首个 `[x.y.z]` 动态比对（保留「pkg 版本 == CHANGELOG 顶部版本」与「形如 x.y.z」语义），以后升级版本无需再改测试；`test/test.py.gz` 已重打包并解压逐字节一致，重跑 330/0/0。
