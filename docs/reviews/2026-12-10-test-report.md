# 2026-12-10 页面访问统计（#34）测试报告 — Step 4 两支柱

- 角色: 测试员
- 审查者: tester
- 会话标识: tester@2026-12-10T15:25:25+08:00
- 未参与编码声明: 是（未参与编码）
- 未参与 spec 编写声明: 是（未参与 spec 编写）
- 结论: PASS
- spec_revision: 1
- spec_hash: 99a75e0636ebe4d5640082ebbb0860288331a51d1a9e2e4a6f65706baae320a0
- 汇总来源: 无子代理报告（叶子会话）
- spec 状态: `docs/specs/2026-12-10-page-view-stats.md` frontmatter `status: signed` / `spec_revision: 1` / `sign_hash: 99a75e06…`（实读，L1–L21）
- 测试环境: Windows + PowerShell 7 · Node v26.13.1 · Python 3.11.9 · Chrome 155.0.8059.80（headless=new）
- 测试对象: worktree `D:\project\Resume\.agents\worktrees\dsh-581063a9-185f`
- 测试日期: 2026-12-10（Asia/Shanghai）

## 1. 结论与汇总

**结论：PASS。**

| 测试项 | 通过 | 失败 | 跳过 | 退出码 | 证据 |
|---|---|---|---|---|---|
| 全量 `python -X utf8 test/test.py`（3999 自启 + 临时目录隔离） | 314 | 0 | 0 | 0 | `tmp/test-run-full.log` |
| 支柱 1 核心回归 `[1]–[4]` 四段 | 49 | 0 | 0 | — | 同上（段内断言 49 条全绿） |
| 支柱 2 新增 `[PV]` 页面访问统计（C1–C10） | 10 用例 / 102 子断言 | 0 | 0 | — | `test/test.py:1294-1582` |
| 既有用例（304 条）不回归 | 304 | 0 | 0 | — | 314 − 10 新增用例 = 304，与 2026-12-02 基线一致 |
| 浏览器 UI 验证（headless Chrome CDP，3997 临时副本） | 53 | 0 | 0 | 0 | `tmp/pv-ui-verify.log` / `tmp/pv-ui-result.json` |
| 打印/PDF 核心回归（cdp-print.mjs，3998 临时副本） | 64 | 0 | 0 | 0 | `tmp/cdp-print-run.log` |
| 合计 | 431 | 0 | **0** | — | — |

**SKIP 声明**：三项运行均无 SKIP（`test.py` 无 skip 机制，运行日志 0 个 `✗`、0 个 SKIP 标记；cdp-print 64 项全部实际执行；UI 脚本 53 项全部实际执行）。按 P2「SKIP 必须退出码 2」要求，本轮无 SKIP，退出码 0 不是假绿。

**P2-1 修复后复跑**：代码安全员审查发现 P2「C1 前置条件要求请求方法为 GET，但实现 HEAD/POST 也计数」；后端修复 `server.js`（`servePublicPage` 增加 method 参数、计数条件收窄为 `method === 'GET' && !isBotUA(ua)`、页面路由传 `req.method`）后，本报告全部测试已在**新代码**上复跑：`test.py` 314/0/0 exit 0、UI 53/53 exit 0、cdp-print 64/64 exit 0、gz 重打包解压字节一致 True，详见 §11。

## 2. 证据

1. `test/test.py:1294` — 新增段标题 `[PV] 页面访问统计（spec 2026-12-10 #34，C1–C10）`，段范围 `test/test.py:1294-1582`；十条用例分别在 `test/test.py:1324`（C1）、`:1349`（C2）、`:1384`（C3）、`:1413`（C5）、`:1461`（C4）、`:1479`（C6）、`:1500`（C7）、`:1527`（C8）、`:1546`（C9）、`:1570`（C10）。测试辅助函数 `test/test.py:125-216`（`_pv_bj_date` / `_pv_read_stats` / `_pv_get_no_ua` / `_pv_start` / `_pv_stop` / `_pv_login` / `_pv_api_stats` 等）。
2. `python -X utf8 test/test.py` → **exit 0**，`通过: 314   失败: 0   总计: 314`（版本号 1.13.0 同步复跑：2026-12-10T15:57:33+08:00 → 15:57:44+08:00，日志 `tmp/test-run-full.log` 412 行，0 个 `✗`；P2-1 修复后复跑见 §11）。
3. `node tmp/pv-ui-verify.mjs` → **exit 0**，`通过: 53   失败: 0   总计: 53`（P2-1 修复后复跑：15:31:32 → 15:32:01，日志 `tmp/pv-ui-verify.log`，数值见 `tmp/pv-ui-result.json`）。
4. `node tmp/cdp-print-run/test/cdp-print.mjs` → **exit 0**，`通过 64   失败 0   总计 64`（P2-1 修复后复跑：15:32:13 → 15:33:02，日志 `tmp/cdp-print-run.log`；临时副本运行，避免写真实 `data/`）。
5. `test/test.py.gz` 重打包校验（Python 实测）：`gzip.open('test/test.py.gz','rb').read() == open('test/test.py','rb').read()` → **True**；压缩字节 24666 → **32615**（P2-1 复跑版 32614）；见 §8。
6. 实现证据（只读核对，非本角色改动）：`server.js:435` `function servePublicPage(res, version, ua, method)`；`server.js:452` `if (method === 'GET' && !isBotUA(ua)) bumpStats(realVer);`（P2-1 修复：方法必须 GET）；`server.js:702` 页面路由传 `req.method`；`server.js:654` `/api/stats` 路由；`server.js:691-692` 500 防御分支；`public/admin.js:120` 统计 tab、`public/admin.js:333` `renderStats`；`public/admin.css:581` `.stats-*` 段；`scripts/ci-deploy.sh:117` `--exclude='data/stats.json'`；`docs/deploy-runbook.md:37` 核心功能 6「访问统计」。P2-1 修复后 `server.js` 33632 B / 733 行 / sha256 `e3611fb9ff10a409f535874d309d54be714ea1c1f3003755edb8ee1bc5765141`；`node --check server.js` → **exit 0**。
7. `git status --porcelain`：测试员写入仅 `M test/test.py.gz`（`test/test.py` 被 `.gitignore` 忽略不入库）+ 未跟踪的 `docs/reviews/2026-12-10-test-report.md`；`server.js` / `public/*` / `scripts/*` / spec 的改动均为 Step 3 开发产出，测试员未触碰。
8. 真实 `data/` 未被写入：`Get-ChildItem data` 仅 `resume.json`（34583 B）、`interview.json`（24969 B），**无 `stats.json`**；测试后 `netstat` 无 3997/3998/3999/3000 监听。

## 3. 新增用例清单（支柱 2 · `[PV]` 段，C1–C10）

执行顺序为 C1→C2→C3→C5→C4→C6→C7→C8→C9→C10（C4 的损坏自愈会重置计数，故排在 C5 精确形状断言之后；编号与条款对应关系不变）。

| 用例名 | 条款 | 结果 | 子断言 | 说明 |
|---|---|---|---|---|
| `test_c1_page_open_increments` | C1 | PASS | 10 | 连续 GET `/ai` 3 次 → 当日计数 +3（前后差值断言）；三次响应体完全一致且含 `window.RESUME`；爬虫 UA 同页响应体一致（计数不影响页面内容）；**HEAD `/ai` 返回 200 但当日计数不增加（C1 前置条件：方法必须 GET，P2-1 修复回归）**；**POST `/ai` 返回 200 且不计数（页面仍正常返回，P2-1 修复回归）**；其他版本计数不受影响；`stats.json` 合法 JSON 且 `pages` 四项；计数为非负整数 |
| `test_c2_bot_ua_ignored` | C2 | PASS | 6 | Googlebot UA 不计数且页面仍 200；普通 Chrome UA +1；**无 UA 头**（http.client 精确构造）页面 200 且 +1；`spider` 关键字不计数；`preview`（BingPreview）不计数 |
| `test_c3_time_windows` | C3 | PASS | 12 | 停服写入构造历史（今日 2 / 3 天前 3 / 10 天前 5 / 40 天前 7）后重启 → `today=2`、`last7=5`、`last30=10`、`total=17` 精确命中；四版本不变式 `today≤last7≤last30≤total`；日期键为北京时间 `YYYY-MM-DD`；40 天前历史键保留不裁剪；页面打开后 total 17→18 |
| `test_c4_stats_persist` | C4 | PASS | 12 | 计数后文件为合法 JSON；原子写无 `data/stats.json.tmp` 残留；重启后数字保留（erp total 18）；文件损坏（非法 JSON）→ 服务正常启动、页面 200、文件被覆盖重建为合法结构、新计数生效；结构不符（`pages` 类型错误）→ 归一为空结构、页面 200、新计数生效；重建后 `/api/stats` 仍 200 |
| `test_c5_api_auth_shape` | C5 | PASS | 13 | 未登录 401 `{ok:false,error:"未登录"}`；伪造会话 401；登录后 200 且 `ok=true`；`pages` 恰四项；每项六字段；`generatedAt` ISO8601；按 total 降序；**total 相等时 ai→fullstack→erp→pm 固定顺序**（构造 ai=4/fullstack=4 验证 tie-break）；label 非空；从未访问版本（pm）四维全 0；**读取异常 500 分支契约静态核验**（响应体 `{ok:false,error:"读取统计失败"}`、不含文件路径/堆栈、服务端日志 `[STATS] 读取统计失败`） |
| `test_c6_admin_tab` | C6 | PASS | 11 | `/admin.js` 含 `data-tab="stats"`、`访问统计`、`renderStats`、`loadStats`、`暂无访问数据`、`统计加载失败`、`.ver-tab active` 激活态、stats 切换分支、两张卡片；**无原生 `alert(`/`confirm(`/`prompt(`** |
| `test_c7_stats_display` | C7 | PASS | 11 | `toLocaleString` 千分位；占比条宽度算法 `(t/(max||1)*100).toFixed(1)`；百分比算法 `(t/(sum||1)*100).toFixed(1)`；4 KPI 文案；六列表头；`.stats-bar` 高 6px；`repeat(4, 1fr)`；`1.3fr 1fr 1fr 1fr 1fr 1.5fr`；`.stats-num` 右对齐；空状态不显示 NaN |
| `test_c8_visual_spec` | C8 | PASS | 12 | `min-height: 76px`、`font-size: 30px`、`font-weight: 700`、`tabular-nums`、`min-height: 44px`、`height: 6px`；`@media (max-width: 760px)`；窄屏 KPI `1fr 1fr`（2×2）；窄屏明细 `grid-column: 1 / -1` + 表头隐藏；`.stats-*` 未新增 CSS 变量；引用的 `var(--x)` 全部在 `:root` 有定义；无硬编码 hex 色；无图表库 |
| `test_c9_deploy_exclude` | C9 | PASS | 5 | `scripts/ci-deploy.sh` 含 `--exclude='data/stats.json'` 且位于 rsync `--delete` 同一命令块；其余排除项保持；健康检查等部署行为不变 |
| `test_c10_zero_deps_no_regression` | C10 | PASS | 10 | `package.json` dependencies/devDependencies 为空；`git status`/`git diff` 无 `public/app.js`、`public/style.css` 及其 `.gz` 改动；`git diff --stat` 不含主站两文件；四版本页均 200 且含 `window.RESUME`；支柱 1 核心回归 0 失败；截至本节全量断言 0 失败 |

> 合计 10 用例 / 102 条子断言（P2-1 修复后 C1 由 8 增至 10 条），全部 PASS。既有旧 spec 的 `test_c1_audit_fix` 等标签与本段 `test_cN_<英文短名>` 无重名冲突；未改动任何既有用例。

## 4. 测试证据块

### test/test.py（明文，`.gitignore` 忽略，不入库）

- path: test/test.py
- pre_sha256: 4316e23ef08e16de8aad457b09d788d65b2cece6d407448efbe18e1209459023
- post_sha256: 4316e23ef08e16de8aad457b09d788d65b2cece6d407448efbe18e1209459023
- run_started_at: 2026-12-10T15:57:33+08:00
- run_finished_at: 2026-12-10T15:57:44+08:00
- 文件说明: 107329 B；本次版本号 1.13.0 同步复跑实际版本（含 P2-1 HEAD/POST 断言）；运行期间文件未改动，故 pre_sha256 = post_sha256（均为当前文件 SHA-256）。
- 历史 sha256（非证据字段，仅供追溯）: P2-1 复跑版 261fd1b9b8922b0a7d499e1d06558076b38bb983820280e6884fc1d74c877f56（107329 B）；P2-1 复跑前 419c80824ad55828b535bc1928fab8e1f139939908b1a5630f31fcff95c75e81（106203 B）；Step 4 首次修改前基线 22273caf8b65905e7aaffcfcaf93ee9fd433875c6d01954800c97c313adb3c61（80597 B，已用 `git show HEAD:test/test.py.gz` 解压复核一致）。

### test/test.py.gz（入库部署真源）

- path: test/test.py.gz
- pre_sha256: 371cac40eb945e38cb20cdf65844b7f7e11b1655f6ef7d1495531c8ae914c42c
- post_sha256: 371cac40eb945e38cb20cdf65844b7f7e11b1655f6ef7d1495531c8ae914c42c
- run_started_at: 2026-12-10T15:57:33+08:00
- run_finished_at: 2026-12-10T15:57:44+08:00
- 文件说明: 32615 B；重打包完成于 2026-12-10T15:57:27+08:00（见 §12），全量测试运行 15:57:33→15:57:44 期间未改动，故 pre_sha256 = post_sha256；解压字节一致性 `gzip.open('test/test.py.gz','rb').read() == open('test/test.py','rb').read()` → True，自反用例 test_c9_assets_gz_sync 于该次运行中通过。
- 历史 sha256（非证据字段，仅供追溯）: P2-1 复跑版 a7c6ee03faccce6697e4694a9e7a593d7e3ef14be6c16060d244be53351953c5（32614 B）；P2-1 复跑前 973d7227cd1f53fa1c9cfd77145e42442d3cc0658cb150dbc70d2dfab430e837（32348 B）；Step 4 首次入库前基线 570230262f025bf6bc6ce81c355b32caf7b28fad5eae809e89db95febc7aadbb（24666 B，来自 `git show HEAD:test/test.py.gz`）。

### tmp/pv-ui-verify.mjs（浏览器 UI 验证脚本，`tmp/` 下临时文件，Step 9 清理）

- path: `tmp/pv-ui-verify.mjs`
- pre_sha256: 不存在（本轮新建）
- post_sha256: `be1cd407263da58fdbfa9aa0a2f551908da65d3aef69125f9ffb896c231fcb61`
- run_started_at: `2026-12-10T15:31:32+08:00`
- run_finished_at: `2026-12-10T15:32:01+08:00`

### test/cdp-print.mjs（未修改，仅在临时副本运行）

- path: `test/cdp-print.mjs`
- pre_sha256 = post_sha256: `a5161cc537c539a94559b6cafaa895e476813456e6bdda50f3cb76eb7d834427`（35161 B，未修改）
- run_started_at: `2026-12-10T15:32:13+08:00`
- run_finished_at: `2026-12-10T15:33:02+08:00`

## 5. 核心回归结果（支柱 1 · runbook 核心功能清单）

| # | 核心功能 | 回归方式 | 结果 |
|---|---|---|---|
| 1 | 四个方向简历页可打开且内容完整 | `test.py [1]` 段（动态读 `/api/data` 版本集：`/ai` `/fullstack` `/erp` `/pm` 均 200、含 `window.RESUME`、`versionKey`、正确职位、不泄露后台入口）+ C10 用例 + UI 脚本 | PASS（`[1]` 段全绿；四页 200 且 `window.RESUME`） |
| 2 | 数据 API 可用 | `test.py [2]` 段（`/api/data` 200、含 base/versions/en、版本集自洽） | PASS |
| 3 | 静态资源可用 | `test.py [3]` 段（`/style.css` `/app.js` `/admin.css` `/admin.js` `/gsap.min.js` `/ScrollTrigger.min.js` 字体/图片 200；未知路径 404） | PASS |
| 4 | 管理后台鉴权与保存 | `test.py [4]` 段（登录 200/401、会话 Cookie、保存往返、恢复、头像上传魔数校验、登出失效） | PASS |
| 5 | 打印/PDF 版式 | `node test/cdp-print.mjs`（临时副本，端口 3998；P2-1 修复后 15:32 复跑） | PASS（64/64，exit 0；含竖版/横版 PDF 恰好 1 页、WYSIWYG 预览、Ctrl+P 一致性、全程无未捕获 JS 异常） |
| 6 | 访问统计（v1.13.0 新增） | `test.py [PV]` 段 10 用例 + 浏览器 UI 53 项断言 | PASS |

`[1]–[4]` 四段实测断言数：**49 条，0 失败**（从日志结果列表按段首 `/api/data 至少 1 个版本` 至段尾 `登出后会话失效` 统计）。既有用例 304 条全部通过（314 − 10 新增用例），与 2026-12-02 基线「现有 304 用例全绿」一致。

## 6. 异常路径结果（仅测 spec §7 声明场景）

| spec §7 场景 | 用例 / 方式 | 结果 |
|---|---|---|
| `data/stats.json` 不存在 | 测试服务器临时 `data/` 初始无该文件，C1 首次计数后生成；C3/C4 重启后正常读取 | PASS |
| 文件内容损坏（非法 JSON） | `test_c4_stats_persist`：写 `{ broken json` → 重启服务正常、页面 200、文件被覆盖重建为合法 JSON、新计数生效 | PASS |
| 合法 JSON 但结构不符（`pages` 类型错误） | `test_c4_stats_persist`：写 `{"pages":"oops"}` → 归一为空结构、页面 200、新计数生效 | PASS |
| 计数写入失败（磁盘满/只读） | 未构造（本机无只读盘环境）；实现为 try/catch 仅记 `[STATS] 写入失败` 不影响页面（`server.js:268-270`），由 C1「页面仍 200」间接覆盖；**声明为未实测项** | 未实测（声明） |
| 未登录访问 `/api/stats` | `test_c5_api_auth_shape`：401 + `{ok:false,error:"未登录"}`；伪造会话 401 | PASS |
| 爬虫 UA 访问四页面 | `test_c2_bot_ua_ignored`（Googlebot / spider / preview 关键字）+ 浏览器实测（headless Chrome UA 含 `headless` → 真实打开 `/ai` 3 次仍「暂无访问数据」） | PASS |
| UA 请求头缺失或为空 | `test_c2_bot_ua_ignored`：`http.client` 不发送 UA → 页面 200 且计数 +1 | PASS |
| 同一秒并发多次打开 | 未单独构造并发压测（Node 单线程串行 + 原子写为既有保证）；C1 连续 3 次串行 +3 已覆盖基础正确性 | 未实测（声明） |
| 服务器时区为 UTC | 未实际切换服务器 TZ；C3 直接断言日期键 = 北京时间 `_pv_bj_date()`（UTC+8 计算），实现 `server.js:187-193` 用 `Date.now()+8h` 不依赖本地时区 | 部分覆盖（声明） |
| 某版本从未被访问 | `test_c5_api_auth_shape`：`pm` total/today/last7/last30 全 0 | PASS |
| `/api/stats` 读取异常 500 | 防御分支，公共输入不可达（`statsCache` 已归一、label 读取有内层兜底）→ `test_c5_api_auth_shape` 静态核验：响应 `{ok:false,error:"读取统计失败"}`、不含文件路径/堆栈、日志 `[STATS] 读取统计失败` | PASS（静态核验，声明见 §10） |
| 部署执行 `rsync --delete` | `test_c9_deploy_exclude` 静态断言 `--exclude='data/stats.json'` 位于 rsync 命令块内且 `--delete` 同命令；真实部署触发属 Step 7/8 | PASS（静态；真实部署未在本轮触发，声明见 §10） |

## 7. 浏览器验证结果（UI 视觉 · 坐标断言）

- 方式：headless Chrome（`--headless=new`，Chrome 155.0.8059.80）+ CDP，脚本 `tmp/pv-ui-verify.mjs`；**临时副本** `tmp/pv-ui-runtime`（复制 `server.js + data/ + public/`）起独立服务器 **端口 3997**，不碰生产 3000、不写真实 `data/`；真实导航 + 真实点击（登录 → 访问统计 tab），全部断言用 `getBoundingClientRect()` / `getComputedStyle()` 数值。
- 结果：**53 项断言全部 PASS，exit 0**（P2-1 修复后 15:31:32 复跑，与首次结果一致；`tmp/pv-ui-verify.log`、`tmp/pv-ui-result.json`）。

关键数值（实测）：

| 断言 | 实测值 |
|---|---|
| 登录表单 → 登录成功进入后台 | PASS（`#pwd`/`#loginBtn` → `.admin-wrap`） |
| tab 存在 / 激活态 / 文案 | PASS（`.ver-tab[data-tab="stats"]`、`active`、`访问统计`） |
| 两张卡片 | `访问总览` + `各版本页面` |
| KPI 4 列同排 | 4 个 `.stats-kpi`，top 差 0.0px |
| KPI 列间距 | computed `gap=12px`；`rect` 实测 **12.00px** |
| KPI 卡高 | **83.7px**（≥76） |
| KPI 数值字体 | `30px` / `700` / `tabular-nums` |
| 明细行 | 4 行、每行 6 单元格；表头 `版本/累计/今日/近 7 天/近 30 天/占比`；grid 解析 6 轨；行高 **48.2px**（≥44） |
| 占比条高 | **6px**（4 条全部 6） |
| 数字对齐 | computed `text-align: right`（20 个 `.stats-num` 全部）；同列右边缘差 ≤1.5px |
| 占比算法 | 百分比 = 累计÷四版本合计（1 位小数）一致；条宽 = 累计÷四版本最大值一致；KPI 四项 = 四行合计 |
| 无数据空状态 | 「暂无访问数据」、无 `NaN`、KPI 全 0（headless UA 打开 `/ai` 3 次不计数 → 顺带实测 C2） |
| 计数联动 | 普通 UA 打开 `/ai` 3 次 → AI 行累计 3→6、今日 3→6，其他版本不变；页脚「刷新数据」再 +1 |
| tab 互切 | 统计 ↔ 面试题库 ↔ 简历：统计数据不丢失；编辑区表单内容不丢失 |
| 失败提示 | 阻断 `/api/stats` → 显示「统计加载失败」；`alert/confirm/prompt` 调用数 = 0；解除阻断后恢复 |
| 桌面无横向溢出 | scrollWidth 1440 = innerWidth 1440 |
| 窄屏 375px | KPI **2×2**（top 291.8/291.8/387.5/387.5）、grid 2 列、表头 `display:none`、版本名 `grid-column: 1 / -1`、无横向溢出（375=375）、占比条仍 6px |
| 未捕获 JS 异常 | 0 |

截图（Step 9 随 `tmp/` 清理）：

- `tmp/screenshots/pv-stats-desktop-1440.png`（1440×900，46621 B，sha256 `27ce13eee8a1dc76a651e46b7e03edc4d57276534c0488ae52347d7104b3d890`；P2-1 修复后复跑版本）
- `tmp/screenshots/pv-stats-narrow-375.png`（750×2566，DPR=2 对应 375 CSS px，107959 B，sha256 `8507d05cf33bdd4d2e7e036570bd017778afdb5c3685c2bd5786884d73413839`；P2-1 修复后复跑版本）

**截图核对声明**：本测试员具备图像读取能力，已人工查看上述 2 张截图（P2-1 修复后复跑版本）：桌面截图中「访问统计」tab 处于激活态、两张卡片、4 KPI（累计打开/今日/近 7 天/近 30 天均 7）、四版本明细（AI 开发 7 / 全栈开发 0 / ERP 实施 0 / 项目管理 0）、占比条与 100.0%/0.0%、页脚「最近更新：2026/12/10 15:31 + 刷新数据」均与数值断言一致；窄屏截图 KPI 呈 2×2、明细转卡片式、无横向滚动条。视觉断言以 `getComputedStyle`/`getBoundingClientRect` 数值为准。

## 8. `.gz` 重打包校验

- 命令（Python 3.11，`GzipFile` + `mtime=0` + `compresslevel=9`）：
  `python -X utf8 -c "import gzip; src=open('test/test.py','rb').read(); f=gzip.GzipFile('test/test.py.gz','wb',compresslevel=9,mtime=0); f.write(src); f.close()"`
- 解压字节一致：`gzip.open('test/test.py.gz','rb').read() == open('test/test.py','rb').read()` → **True**
- 大小：24666 B → **32615 B**（P2-1 复跑版 32614 B）；明文 80597 B → **107329 B**（P2-1 复跑版 106203 B；新增约 26.7 KB：`[PV]` 段 10 用例 + 辅助函数 + P2-1 HEAD/POST 断言 + 版本号同步 1.13.0 + 说明）
- sha256：gz `57023026…` → `371cac40…`（P2-1 复跑版 `a7c6ee03…`）；明文 `22273caf…` → `4316e23e…`（P2-1 复跑版 `261fd1b9…`）
- 自反校验：既有用例 `test_c9_assets_gz_sync`（`test/test.py:1265`）实测 `test.py.gz` 解压内容 = 明文 → **PASS**（全量运行日志中 `✓ test_c9_assets_gz_sync`）

## 9. 只读边界遵守声明

- 写入范围仅：`test/test.py`（`.gitignore` 忽略）、`test/test.py.gz`、`docs/reviews/2026-12-10-test-report.md`、`tmp/` 下临时脚本/日志/截图。未改 `server.js` / `public/*` / `scripts/*` / spec / 其他角色报告（`git status` 复核：测试员新增修改仅 `test/test.py.gz` 与未跟踪报告）。
- 只打测试端口：`test.py` 自启 **3999**；浏览器 UI 用 **3997**；打印回归用 **3998**。未触碰生产 **3000**（运行后 `netstat` 无 3000/3997/3998/3999 监听）。
- 未写真实 `data/`：`test.py` 复制 `data/` 到临时目录后写入；UI 与 cdp-print 均在临时副本运行；真实 `data/` 仅 `resume.json`、`interview.json`，无 `stats.json`。
- 未伪造结果：本报告所有数字均来自上述实际运行日志（`tmp/test-run-full.log`、`tmp/pv-ui-verify.log`、`tmp/cdp-print-run.log`、`tmp/pv-ui-result.json`）。

## 10. 未完成 / 降级项

1. **`/api/stats` 读取异常 500 未真实触发**：该分支为防御性代码（`statsCache` 启动已归一、`loadData` 失败有内层兜底），公共输入无法构造异常；以 `test_c5_api_auth_shape` 静态核验响应契约（错误文案、不含文件路径/堆栈、服务端日志）→ 该用例 **PASS**（静态核验）。如需真实触发需改产品代码注入故障，超出测试边界。
2. **A8「部署后统计不清零」未在真实 CI/测试环境触发**：本轮只验证 `ci-deploy.sh` 的 rsync 排除静态断言（C9）与部署流程其余行为不变；真实部署验证属 Step 7/Step 8（lead 执行），本报告不代填 A8。
3. **cdp-print.mjs 在临时副本运行**（端口 3998，ROOT 指向 `tmp/cdp-print-run`）：为避免在项目根运行服务器时写真实 `data/stats.json`；仅 cwd 不同，断言与基线一致（64/64，退出码 0）。
4. **并发/时区两项未独立构造**：§7 的「同一秒并发多次打开」「服务器时区为 UTC」未单独压测/切 TZ；时区口径由 C3 北京时间日期键断言覆盖，并发由 Node 单线程串行 + 原子写实现保证，均未在本轮做独立故障注入（如实声明）。
5. **写入失败（磁盘满/只读）场景未实测**：本机无只读盘环境，无法在不改产品代码前提下构造；已由 C1「页面仍 200」与实现 `server.js:268-270` 的 try/catch 兜底间接覆盖（如实声明）。
6. 浏览器验证使用 headless Chrome，字体渲染与用户桌面浏览器可能略有差异；所有视觉断言以 `getComputedStyle`/`getBoundingClientRect` 数值为准，截图已人工核对（见 §7）。

## 11. P2-1 修复后复跑（2026-12-10T15:31:10+08:00）

**问题与修复摘要**（修复由后端开发完成，测试员只读核对 + 回归）：

- 代码安全员审查发现 **P2-1**：spec C1 前置条件要求「请求方法为 GET」，但实现中 HEAD / POST 打开页面也会计数。
- 修复后 `server.js`：**33632 B / 733 行** / sha256 `e3611fb9ff10a409f535874d309d54be714ea1c1f3003755edb8ee1bc5765141`（修复前 33520 B / 732 行 / `52fe4306…`）。
  - `server.js:435` `function servePublicPage(res, version, ua, method)` —— 增加 `method` 参数；
  - `server.js:452` 计数条件收窄为 `if (method === 'GET' && !isBotUA(ua)) bumpStats(realVer);`；
  - `server.js:702` 页面路由传入 `req.method`。
- `node --check server.js` → **exit 0**（语法通过）。

**复跑结果（全部在新代码上执行）**：

| 项目 | 结果 | 退出码 | 时间（ISO8601） |
|---|---|---|---|
| `node --check server.js` | 语法通过 | 0 | 与重打包同批执行（2026-12-10T15:30:55 → 15:31:02） |
| `python -X utf8 test/test.py` 全量 | **314 通过 / 0 失败 / 0 跳过** | **0** | `2026-12-10T15:31:10+08:00` → `2026-12-10T15:31:24+08:00` |
| 浏览器 UI 验证（3997 临时副本） | **53 通过 / 0 失败** | **0** | `2026-12-10T15:31:32+08:00` → `2026-12-10T15:32:01+08:00` |
| 打印/PDF 核心回归（3998 临时副本） | **64 通过 / 0 失败** | **0** | `2026-12-10T15:32:13+08:00` → `2026-12-10T15:33:02+08:00` |
| `test/test.py.gz` 重打包校验 | 解压字节一致 **True** | — | `2026-12-10T15:30:55+08:00` → `2026-12-10T15:31:02+08:00` |

**C1 新增断言结果（`test_c1_page_open_increments` 子断言 8 → 10 条，全部 PASS）**：

- `HEAD /ai` 返回 200 但当日计数不增加（C1 前置条件：方法必须 GET）→ **PASS**
- `POST /ai` 返回 200 且不计数（页面仍正常返回，响应含 `window.RESUME`）→ **PASS**

**gz 重打包校验（复跑版本）**：明文 `test/test.py` 107329 B / sha256 `261fd1b9…`；`test/test.py.gz` 32614 B / sha256 `a7c6ee03…`；`gzip.open('test/test.py.gz','rb').read() == open('test/test.py','rb').read()` → **True**；自反用例 `test_c9_assets_gz_sync` 在复跑日志中为 `✓`。

**结论**：P2-1 修复有效（HEAD/POST 不再计数、GET 仍正常计数），且未引入回归（既有 304 用例 + `[PV]` 10 用例 / 102 子断言 + UI 53 项 + 打印 64 项全部通过，无 SKIP）。本报告结论维持 **PASS**。

## 12. 版本号 1.13.0 同步复跑（2026-12-10T15:57:33+08:00）

**CI 失败与根因**：`test` 分支 CI run 48499847381 出现 5 项失败（`test_c14_audit_fix`、`test_c12_version_changelog`、`test_c11_core_regression`、`C4* 全量回归 PASS（test.py + cdp-print 既有断言）`、`test_c10_zero_deps_no_regression`，309 通过 / 5 失败）。根因：主脑将版本升级到 **1.13.0**（`package.json` version = 1.13.0、`CHANGELOG.md` 顶部 = `## [1.13.0] - 2026-12-10`）后，`test/test.py` 两处旧用例仍硬编码 `1.12.0`。

**修改（只改版本号字符串，断言逻辑不动）**：

- `test/test.py:1237-1243` —— `test_c14_audit_fix`：`package.json version`、`CHANGELOG 顶部含 [x]`、`[x] 含变更摘要/测试结论/影响面/回滚方式`、`版本号两处一致` 共 7 处 `1.12.0` → `1.13.0`
- `test/test.py:1274-1279` —— `test_c12_version_changelog`：同 6 处 `1.12.0` → `1.13.0`
- `test/test.py:1234` / `:1271` —— CHANGELOG 节标题正则 `r"##\s*\[1\.12\.0\]"` → `r"##\s*\[1\.13\.0\]"`
- 全文件 grep 复核：字面 `1.12.0` = **0**、正则转义 `1\.12\.0` = **0**（共 15 处已同步为 1.13.0）

**复跑结果（2026-12-10T15:57:33+08:00 → 15:57:44+08:00）**：

| 项目 | 结果 | 退出码 |
|---|---|---|
| `python -X utf8 test/test.py` 全量 | **314 通过 / 0 失败 / 0 跳过**（日志 412 行，0 个 `✗`） | **0** |
| 此前 CI 失败的 5 项 | `test_c14_audit_fix`、`test_c12_version_changelog`、`test_c11_core_regression`、`C4* 全量回归 PASS`、`test_c10_zero_deps_no_regression` **全部 ✓** | — |
| 支柱 1 `[1]–[4]` | 49 条断言 0 失败 | — |
| `test/test.py.gz` 重打包 | 32615 B / sha256 `371cac40…`；解压字节一致 **True** | — |

**gz 重打包校验（复跑版本）**：明文 `test/test.py` 107329 B / sha256 `4316e23e…`；`test/test.py.gz` 32615 B / sha256 `371cac40…`；`gzip.open('test/test.py.gz','rb').read() == open('test/test.py','rb').read()` → **True**；自反用例 `test_c9_assets_gz_sync` 在复跑日志中为 `✓`。

**结论**：版本号断言已同步到 1.13.0，CI 5 项失败全部转绿，无回归、无 SKIP；本报告结论维持 **PASS**。

## 13. 测试环境（C12）

> 本节为 `check_roles --stage accept` C12 要求的环境声明；以下每条均为本机**实测**（2026-12-10，Windows 10.0.26200 / PowerShell 7.7.0），命令与输出如实记录。

### 13.1 Playwright 路径与版本（实测）

| 检查命令 | 实测输出 | 结论 |
|---|---|---|
| `Get-Command playwright` | `playwright.exe` → `C:\Users\xianzhe.zhao\AppData\Local\Programs\Python\Python311\Scripts\playwright.exe` | 本机存在 Python Playwright CLI |
| `playwright --version` / `python -m playwright --version` | `Version 1.64.1` / `Version 1.64.1` | Playwright 版本 1.64.1（`pip show playwright` → Version: 1.64.1，Location `C:\Users\xianzhe.zhao\AppData\Local\Programs\Python\Python311\Lib\site-packages`） |
| `Test-Path "$env:LOCALAPPDATA\ms-playwright"` | `True`；目录含 `chromium-1248`、`chromium_headless_shell-1248`、`ffmpeg-1013`、`winldd-1007` | Playwright 浏览器缓存路径存在（Chromium build 1248） |
| `npm ls -g playwright` / `npm ls playwright`（项目内） | `(empty)` / `(empty)` | npm 侧无 Playwright 依赖 |
| `Test-Path node_modules\playwright` / `Test-Path node_modules` | `False` / `False` | 项目未安装 node_modules（零依赖） |
| `package.json` 的 `dependencies` / `devDependencies` | `null` / `null` | 项目零 npm 依赖（P4 约束） |
| `npx --no-install playwright --version` | `Version 1.65.2` | 命中 npm npx 缓存 `D:\project\npm-cache\_npx\e41f203b7505f1fb\node_modules\playwright`（1.65.2），非项目依赖 |

**Playwright 结论**：本机 Python Playwright 1.64.1 已安装、Chromium 缓存存在；但**本项目未把 Playwright 接入本 spec 的测试链路**——CI 门禁 `test/test.py` 全文 `playwright` 引用数 = **0**（实测 `Select-String` 计数），`package.json` 零依赖、无 `node_modules`、无 Playwright 配置文件；历史 `test/test_animation_polish.py`（2026-12-02 spec）虽用 Python Playwright，但不属于本 spec 的验收路径，本次未运行。

### 13.2 版本号（实测）

- Node：`node -v` → **v26.13.1**；npm：`npm -v` → **11.20.0**
- Python：`python --version` → **Python 3.11.9**；Python Playwright：**1.64.1**
- PowerShell：`$PSVersionTable.PSVersion` → **7.7.0**；OS：`Microsoft Windows NT 10.0.26200.0`
- 测试脚本：`test/test.py`（纯 Python 标准库，本 spec 全量门禁）、`test/cdp-print.mjs`（Node 内置 WebSocket，零 npm 依赖）、`tmp/pv-ui-verify.mjs`（Node + CDP）

### 13.3 浏览器版本与启动方式（实测）

- Chrome：`C:\Program Files\Google\Chrome\Application\chrome.exe`，`VersionInfo.ProductVersion` → **155.0.8059.80**（UI 验证实际使用）
- Edge（备用）：`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`，`VersionInfo.ProductVersion` → **158.0.4370.61**
- 实际启动方式（`tmp/pv-ui-verify.mjs:59-62`）：`chrome.exe --headless=new --remote-debugging-port=0 --user-data-dir=<临时目录> --no-first-run --no-default-browser-check --mute-audio --hide-scrollbars --force-color-profile=srgb --window-size=1440,1000 about:blank`，经 CDP WebSocket（`Target.createTarget` / `Target.attachToTarget`）驱动；`test/cdp-print.mjs` 使用同一 Chrome headless 方式（端口 3998）。
- 断言方式：`Runtime.evaluate` + `getComputedStyle()` / `getBoundingClientRect()` 数值断言；截图用 `Page.captureScreenshot`（`tmp/screenshots/pv-stats-desktop-1440.png`、`tmp/screenshots/pv-stats-narrow-375.png`）。

### 13.4 是否降级

**降级：是**（本 spec 的 UI 验证）。

- 降级依据：spec 降级声明 `docs/specs/2026-12-10-page-view-stats.md:140`「Playwright 未接入本项目 → UI 验证降级为…」。
- 实测证据（命令）：`npm ls playwright`（项目）→ `(empty)`；`Test-Path node_modules\playwright` → `False`；`package.json` dependencies/devDependencies 均为 `null`（零依赖 P4）；`test/test.py` 中 `playwright` 引用数 = 0。
- 实际替代方案：headless Chrome **CDP**（Chrome 155.0.8059.80）+ `getComputedStyle` / `getBoundingClientRect` 数值断言 + `Page.captureScreenshot` 截图；执行日志 `tmp/pv-ui-verify.log` **53/53 PASS（exit 0）**，截图路径见 §7。
- 降级影响：无 Playwright 内置断言/追踪能力；已用 CDP 数值断言补足（KPI gap 12px、卡高 83.7px、行高 48.2px、占比条 6px、窄屏 2×2、无横向溢出等），精度以实测数值为准；截图已人工核对（§7）。
