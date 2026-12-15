# 2026-12-14 测试报告（Step 4 · 两支柱）— 工作经历封面修正 + issue #38 P2 加固

> 角色：ship-it 团队模式「测试员」（只读测试；唯一写操作为本报告 + `tmp/` 下一次性脚本，Step 9 清理）
> 项目根：`D:\project\Resume\.agents\worktrees\dsh-ff720e92-7906`
> spec：`docs/specs/2026-12-14-experience-cover-p2-hardening.md`（signed，spec_revision 2；条款 C1–C12、验收 A1–A8）
> run_started：**2026-12-14T17:27:11.089+08:00**　run_finished：**2026-12-14T17:36:23.169+08:00**
> 结论：**PASS**（本轮要求用例 FAIL=0、SKIP=0；见 §9 结论口径与 §8 补充观察）

- run_started_at：2026-12-14T17:27:11+08:00
- run_finished_at：2026-12-14T17:36:23+08:00

---

## 1. 环境

| 项 | 值 |
|---|---|
| 操作系统 | Windows 10.0.26200（`platform.platform()` = `Windows-10-10.0.26200-SP0`） |
| Python | 3.11.9 |
| Playwright（Python 包） | **1.64.1**，位于 `C:\Users\xianzhe.zhao\AppData\Local\Programs\Python\Python311\Lib\site-packages` |
| `PLAYWRIGHT_BROWSERS_PATH` | `D:\project\ms-playwright` |
| Playwright Chromium 版本 | **156.0.8078.4**，可执行文件 `D:\project\ms-playwright\chromium-1248\chrome-win64\chrome.exe` |
| 本机 Chrome（CDP 脚本用） | 155.0.8059.80（`C:\Program Files\Google\Chrome\Application\chrome.exe`；另有 Edge 159.0.4402.55） |
| Node.js | v26.13.1 |
| 是否降级 | **否**（Playwright 真实启动 Chromium 成功，非 CDP 降级、非跳过） |

**环境验证证据**（一次性脚本 `tmp/tester-step4-env-check.py`，exit 0）：真实启动 headless Chromium 并在页面上下文测量 `getBoundingClientRect`：

```json
{
  "playwright_version": "1.64.1",
  "PLAYWRIGHT_BROWSERS_PATH": "D:\\project\\ms-playwright",
  "launch_ok": true,
  "degraded": false,
  "browser_version": "156.0.8078.4",
  "executable_path": "D:\\project\\ms-playwright\\chromium-1248\\chrome-win64\\chrome.exe",
  "rect": {"x": 18, "y": 10, "width": 300, "height": 120}
}
```

（300×120 的 div，`margin:10px` + body 默认 8px → x=18、y=10、w=300、h=120，坐标测量链路真实可用。）

`test/test_admin_editor.py` 自身打印的环境也一致：`browser_version: 156.0.8078.4 / browser_executable: D:\project\ms-playwright\chromium-1248\chrome-win64\chrome.exe / headless: True`。

**端口与生产隔离**：开测前与全部测试结束后均确认 3000 / 3002 / 3999 / 3997 / 3998 / 4015 / 4016 **无监听**；全程未启动、未访问 3000 / 3002。浏览器实测用独立 4015（PID 17508，`PORT=4015`、`ADMIN_PASSWORD=review123` 仅测试用），测完已关闭。

---

## 2. 用例总表（命令 + 退出码 + 通过/失败/跳过）

| # | 用例名 | 命令 | 退出码 | 通过 | 失败 | 跳过 | 时段（+08:00） |
|---|---|---|---|---|---|---|---|
| 1 | 全量自动化 `test/test.py` | `$env:TEST_PORT='4016'; python -X utf8 test/test.py` | **0** | **339** | **0** | **0** | 17:27:11.089 → 17:27:25.580 |
| 2 | admin 编辑器浏览器验收 `test/test_admin_editor.py` | `$env:PLAYWRIGHT_BROWSERS_PATH='D:\project\ms-playwright'; python -X utf8 test/test_admin_editor.py` | **0** | **23** | **0** | **0** | 17:27:37.971 → 17:27:47.338 |
| 3 | 打印/PDF CDP 实测 `test/cdp-print.mjs` | `node test/cdp-print.mjs` | **0** | **64** | **0** | **0** | 17:27:58.629 → 17:28:55.351 |
| 4 | 浏览器实测 C1–C5 + 入口清单（一次性 Playwright 脚本） | `$env:PLAYWRIGHT_BROWSERS_PATH='D:\project\ms-playwright'; python -X utf8 tmp/tester-step4-browser.py` | **0** | **25** | **0** | **0** | 17:30:44.426 → 17:30:54.852 |
| 5 | 核心功能回归（支柱 1，runbook §3 只读核对） | `$env:PLAYWRIGHT_BROWSERS_PATH='D:\project\ms-playwright'; python -X utf8 tmp/tester-step4-core.py` | **0** | **16** | **0** | **0** | 17:32:03.697 → 17:32:10.020 |

说明：
- 套件 1 的 `339 = 通过 + 失败`（`test.py` 无独立 SKIP 计数，跳过数恒为 0）；输出末行 `通过: 339   失败: 0   总计: 339`。
- 套件 2 输出末行 `通过: 23   失败: 0   SKIP: 0   总计: 23`（SKIP 有独立计数，实测 0）。
- 套件 3 输出末行 `CDP 打印实测（修订 4）：通过 64   失败 0   总计 64`。
- `test.py` 启动横幅硬编码「端口 3999」为文案（`test/test.py:245`），实际端口由 `TEST_PORT=4016` 注入（`PORT = int(os.environ.get("TEST_PORT", "3999"))`，`BASE=http://127.0.0.1:4016`）；339 条断言全部通过即证明测试服务器真实跑在 4016。
- 套件 1–3 与套件 4–5 的日志留证：`tmp/tester-step4-suite1.log`、`suite2.log`、`suite3.log`、`browser.log`、`core.log`。

---

## 3. 条款覆盖映射（C1–C12）

| 条款 | 用例名（文件） | 类型 | 结果 | 关键实测证据 |
|---|---|---|---|---|
| C1 | `test_c1_no_metric_overlay`（test/test.py）+ 浏览器实测 C1（tmp/tester-step4-browser.py） | 静态源码 + 运行时 DOM | **PASS** | 源码无 `expMetrics` / `expMetricLabels` / `.exp-metric`；运行时 `#experience .exp-metric`=0、`.exp-metric-label`=0，`.exp-cover`=4 |
| C2 | `test_c2_exp_cover_mapping`（test.py）+ 浏览器实测 C2（含英文版） | 静态 + 运行时 | **PASS** | 4 张 `.exp-cover img` 的 src 依次 `/img/exp-rms.jpg`、`/img/exp-ai.jpg`、`/img/exp-rpa.jpg`、`/img/exp-erp.jpg`，无重复且全部加载成功；英文版 3 张依次 rms/rpa/erp |
| C3 | `test_c3_ai_cover_asset`（test.py，JPEG SOF 解析）+ 浏览器实测 C3 | 静态 + 运行时尺寸/像素 | **PASS** | 浏览器 `naturalWidth/Height=1024×1024`；文件 28,892 B（28.2KB，20–40KB 内）；边缘 5% 环带逐通道中位数 AI=[255,252,247] vs RMS=[255,252,247] 差 `[0,0,0]`，vs RPA=[254,252,248] 差 `[1,0,1]`（≤2） |
| C4 | `test_c4_mirror_structure`（test.py，CSS/JS 静态）+ 浏览器实测 C4（坐标级） | 静态 + 运行时坐标 | **PASS** | 镜像顺序：01/03 封面在左（cover.x=120 < info.x=734），02/04 封面在右（734 > 120）；同行两列宽差 `[0,0,0,0]px`、高差 `[0,0,0,0]px`；`grid-template-columns: 586px 586px` |
| C5 | `test_c5_rms_positioning_sentence`（test.py，canon + resume.json）+ 浏览器实测 C5 | 静态 + 运行时文本 | **PASS** | canon 含 FSC 描述句且同句含 ERP/系统定位；resume.json RMS 首条含 FSC+ERP；页面 RMS 卡片文本实测含「FSC」「ERP」 |
| C6 | `test_c6_restore_invalid_structure`（test.py） | 接口 | **PASS** | 实测 `HTTP 400 / error='备份数据结构非法' / data/resume.json sha256 前后一致=True / 备份目录无新增=True` |
| C7 | `test_c7_413_connection_closed`（test.py，原始 socket） | 接口 | **PASS** | 实测 `HTTP/1.1 413 Payload Too Large / Connection: close=True / 请求体发送完毕→连接关闭 16ms（<1000ms）/ 413 后 GET /api/data 仍 200` |
| C8 | 既有功能回归：test.py `[1]`–`[4]` 段 + `test_c11_core_regression` + `test_c12_keep_features` + `test_c13_zero_dependency`；`test_admin_editor.py` 23/23；`cdp-print.mjs` 64/64；本报告 §7 核心功能回归 16/16 | 回归 | **PASS** | 见 §2、§7；无回归 |
| C9 | 数据格式与校验规则不变（静态/接口断言）：`test_s7_empty_input`（空输入/空列表按 `validateResumeData` 规则判定）、`test_s7_duplicate_submit_backend`、`test_c7_save_validation`、`test_c6_restore_invalid_structure`（回滚复用同一校验） | 静态/接口 | **PASS** | 全部通过；`validateResumeData` 判定规则与数据格式零改动（P3 不变式） |
| C10 | `test_c10_no_dependencies` + `test_c13_zero_dependency`（test.py） | 静态 | **PASS** | `package.json` 无 `dependencies` / `devDependencies` / `optionalDependencies` / `peerDependencies`；admin 无外部 CDN/import |
| C11 | `test_c13_zero_dependency` 中「主站 public/style.css 相对 HEAD 无改动」「style.css.gz 相对 HEAD 无改动」+ `test_c12_gz_consistency` 中「style.css.gz 解压与明文逐字节一致」 | 静态 git/hash | **PASS** | 三项断言通过；主站样式真源零改动 |
| C12 | `test_c12_gz_consistency` + `test_c9_assets_gz_sync`（test.py） | 静态 | **PASS** | `test.py.gz`、`public/app.js.gz`、`public/style.css.gz` 解压后与明文逐字节一致 |

## 4. 验收标准覆盖映射（A1–A8）

| 验收项 | 覆盖用例 | 结果 | 证据 |
|---|---|---|---|
| A1 四张封面均无白色数字 | C1 用例 + 浏览器实测 C1 + 截图目视 | **PASS** | 压图元素 0 个；`tmp/tester-step4-exp-section.png` 目视无「近7年/1400h/9年」白字 |
| A2 AI 卡片为 AI 主题图；RPA/ERP 正确且无重复 | C2 + C3 | **PASS** | src 顺序/无重复；AI 图 1024×1024、28.2KB、背景色差 ≤1 |
| A3 镜像顺序正确、两列等宽（≤1px）、同行等高（≤1px） | C4（浏览器坐标） | **PASS** | 顺序正确；宽差/高差均 0px |
| A4 RMS 卡片出现「系统定位」句（FSC/ERP） | C5 | **PASS** | 页面文本含 FSC、ERP；canon 与 resume.json 双处一致 |
| A5 结构非法备份回滚被拒、`data/resume.json` 不变 | C6 | **PASS** | 400 + 固定文案；sha256 前后一致 |
| A6 >1MB 请求 413 且连接 1 秒内关闭 | C7 | **PASS** | 413 + Connection: close + 16ms 关闭 |
| A7 全量测试通过（0 FAIL / 0 SKIP） | 套件 1–3 + 浏览器实测 + 核心回归 | **PASS** | 339/339、23/23、64/64、25/25、16/16，全部 exit 0，SKIP 0 |
| A8 版本号与 CHANGELOG 更新为 v1.15.0 | `test_c12_version_changelog`（test.py）+ 人工核对 | **PASS** | `package.json version=1.15.0`；CHANGELOG 顶部 `## [1.15.0] - 2026-12-14` 含变更摘要/测试/影响面/回滚（注：CHANGELOG 写「test.py 334 条」与实际 339 条不一致，见 §8 观察项 O2） |

---

## 5. 测试文件快照

| path | pre_sha256 | post_sha256 | run_started_at | run_finished_at | 文件最后修改时间（mtime） |
|---|---|---|---|---|---|
| `test/test.py` | `d85b8b82b53c9dc8d2c8347d4c5381e2ad8825900f6b2dfc9268cd275f290490` | `d85b8b82b53c9dc8d2c8347d4c5381e2ad8825900f6b2dfc9268cd275f290490` | 2026-12-14T17:27:11.089+08:00 | 2026-12-14T17:36:23.169+08:00 | 2026-12-14T17:06:03.364+08:00 |
| `test/test.py.gz` | `aafee6e80f1c4c87562386aebd7f2eb4ce906def595ca810a052b79eca4b7ec4` | `aafee6e80f1c4c87562386aebd7f2eb4ce906def595ca810a052b79eca4b7ec4` | 2026-12-14T17:27:11.089+08:00 | 2026-12-14T17:36:23.169+08:00 | 2026-12-14T17:06:07.509+08:00 |
| `test/test_admin_editor.py` | `1a9114859d5d632f3d2cbd879541e0330859dfb54ccd44a1ef3b6ce3d849df1f` | `1a9114859d5d632f3d2cbd879541e0330859dfb54ccd44a1ef3b6ce3d849df1f` | 2026-12-14T17:27:11.089+08:00 | 2026-12-14T17:36:23.169+08:00 | 2026-12-14T10:53:36.254+08:00 |
| `test/cdp-print.mjs` | `a5161cc537c539a94559b6cafaa895e476813456e6bdda50f3cb76eb7d834427` | `a5161cc537c539a94559b6cafaa895e476813456e6bdda50f3cb76eb7d834427` | 2026-12-14T17:27:11.089+08:00 | 2026-12-14T17:36:23.169+08:00 | 2026-12-14T10:53:36.243+08:00 |

- `pre_sha256 == post_sha256`（4/4 未变更）；`run_started_at`（17:27:11）晚于全部文件最后修改时间（最晚 17:06:07），窗口内测试文件零变更。
- 仓库 `git status` 在测试前后一致（仅本 spec 既有改动），未新增/删除实现、测试、spec、看板文件；未执行 `git commit`。
- 全程只读副作用声明：未写 `data/resume.json`、未写 `data/backups/`、未生成 `data/stats.json`（headless UA 命中 `BOT_UA_KEYWORDS` 的 `headless`，页面访问不计数；实测文件始终不存在）。

---

## 6. 入口清单（逐条）

浏览器实测（viewport 1440×1000，`reduced_motion=reduce`；关键元素含 8 区结构 = 7 个 `<section>` + footer、4 张工作经历卡、封面顺序）：

| 入口 | HTTP | 未捕获 JS 异常 | 关键元素 | 结果 |
|---|---|---|---|---|
| `/ai` | 200 | 0（pageerror 0，console error 0） | 8 区齐全；`.exp-item`=4；封面 rms/ai/rpa/erp；标题「赵先哲 - 个人简历」；Hero 姓名「赵先哲」 | **PASS** |
| `/fullstack` | 200 | 0 | 8 区齐全；`.exp-item`=4；封面顺序同上 | **PASS** |
| `/erp` | 200 | 0 | 8 区齐全；`.exp-item`=4；封面顺序同上 | **PASS** |
| `/pm` | 200 | 0 | 8 区齐全；`.exp-item`=4；封面顺序同上 | **PASS** |
| `/admin` | 200 | 0 | `#root` 有内容；登录表单 `#pwd` + `#loginBtn` 渲染；title「简历管理后台」 | **PASS** |
| `/api/data` | 200 | 0 | 合法 JSON：`ok=true`，`versions` = ai/fullstack/erp/pm，`base.experience` 展开 4 个项目 | **PASS** |

补充（runbook §3 核心清单）：`/api/interview` 200 合法 JSON（`categories`，15,933 B）；`/style.css` 200 `text/css; charset=utf-8`（46,718 B）；`/app.js` 200 `application/javascript; charset=utf-8`（79,262 B）；`/fonts/jost-latin.woff2` 200 `font/woff2`（26,576 B）。

---

## 7. 核心功能回归（支柱 1，runbook §3 逐条只读核对）

| # | 核心功能 | 只读核对方式 | 结果 | 证据 |
|---|---|---|---|---|
| 1 | 四版本简历页可打开且内容完整（含 03/SKILLS 行表 9 行、54 胶囊、计数文案实时） | `test.py [1]` 段 + 浏览器只读核对（4015）+ `test/cdp-skills.mjs`（补充） | **PASS**（内容完整性维度） | 四路由 200；每页 `#skills .skill-row`=9、`.skill-chip`=54、文案「9 个方向 · 54 项技能，分组呈现。」；`pageerror`=0。`cdp-skills.mjs` 见 §8 观察项 O1（既存失败，非本轮回归） |
| 2 | 数据 API 可用 | `test.py [2]` 段 + 4015 实测 | **PASS** | `/api/data` 合法 JSON、四版本、4 个经历项目；`/api/interview` 合法 JSON。注：当前 `/api/data` 按用户决策公开完整数据（不脱敏），与 runbook「隐私字段脱敏」的旧口径不一致，以代码注释与 test.py 断言为准 |
| 3 | 静态资源可用 | `test.py [3]` 段 + 4015 实测 | **PASS** | `/style.css`、`/app.js`、`/fonts/jost-latin.woff2` 均 200 且 Content-Type 正确 |
| 4 | 管理后台鉴权与保存 | `test.py [4]` 段（临时副本，覆盖保存/上传/备份）+ 4015 非破坏性实测 | **PASS** | 错误密码 401；正确密码 200 + `Set-Cookie: resume_session=…`；未登录 `/api/data/full` 401、已登录 200；退出登录 200。保存/头像上传的写入类断言由 test.py 临时副本隔离覆盖（23/23 admin 浏览器用例亦通过） |
| 5 | 打印/PDF 版式 | `node test/cdp-print.mjs` | **PASS** | 64/64，exit 0；含横竖版对话框、预览条、导出 1 页、无未捕获 JS 异常 |
| 6 | 访问统计 | `test.py [PV]` 段 + 4015 实测 | **PASS** | 未登录 `/api/stats` 401；登录后 200，`data.pages` 四版本 × 六字段（key/label/total/today/last7/last30）；headless UA 页面访问不写 `data/stats.json`（实测不存在） |

---

## 8. 失败项

**本轮要求用例：无 FAIL（0 失败 / 0 跳过）。** 套件 1–3、浏览器实测、核心回归全部 exit 0。

### 补充观察（非本轮要求用例，不计入失败项）

- **O1（既存失败，非本轮回归）**：补充执行 `node test/cdp-skills.mjs`（runbook §3 核心清单第 1 项提到的辅助回归脚本）→ **10 通过 / 1 失败 / 0 跳过，exit 1**。失败用例 `test_c8_skills_motion`，未通过子断言：
  - 「入场前无内联 opacity:0（immediateRender:false）」→ 实测 `入场前内联0=9`
  - 「入场结束后无残留 opacity:0（全部可见）」→ 实测 `落定可见=false`
  - 其余子断言通过：`采样帧数=121、opacity 极差=1.000、hoverBg=rgb(247,231,205)=--accent-soft、reduced-motion 直接可见`。
  - **基线复现证据**：把 `git show HEAD:public/app.js.gz` 解压替换到系统临时副本（`%TEMP%\tester-baseline-fa73e83b`，不写仓库），运行同一命令 → 同样 10/11，同一用例失败，关键实测值**逐项一致**（`采样帧数=121 opacity极差=1.000 落定可见=false 入场前内联0=9`）。日志：`tmp/tester-step4-cdpskills-baseline.log`。
  - **非本轮改动证据**：HEAD 的 `public/app.js.gz` 解压 vs 当前 `public/app.js` 的 diff 仅 5 处与工作经历/封面相关（`+32/−15` 行：删除 `expMetrics`、新增 `ai` 主题与 `expTheme()`、experience() 映射改造），**未触及 scrub/技能行动画代码**。
  - 判定：既存失败（测试预期「入场前无内联 opacity:0」与现行技能区「scrub 逐行点亮」设计不一致），与本轮 C1–C12 改动无关；建议另开 issue/spec 跟进，不构成本轮 FAIL。
- **O2（文档一致性）**：`CHANGELOG.md` [1.15.0] 的「测试」条写「`test.py` 334 条」，实测全量 339 条（差 5）。A8 只要求版本号与 CHANGELOG 更新为 v1.15.0（已满足），故不计 FAIL；建议 Step 6/7 前顺手校正。
- **O3（测试脚本自身修正记录，不计产品失败）**：
  - 浏览器实测脚本首版把「8 区 id」误写成 `education/honors`（实际为 `edu-honors` / `contact`），首轮 21/25；修正脚本后复跑 **25/25**。产品断言在两轮中均通过，失败仅为脚本断言写错。
  - 核心回归脚本首版把 `/api/stats` 响应结构误判为顶层 `pages`（实际为 `data.pages`），首轮 15/16；修正后复跑 **16/16**。均为脚本自身缺陷，已在最终轮修正并留日志。
- **O4（runbook 口径漂移）**：runbook §3 第 2 项「隐私字段脱敏」与当前 `/api/data` 公开完整数据（用户决策，不脱敏）不一致；本轮以现行实现与 test.py 断言为准，建议 runbook 后续校正（非本轮范围）。

---

## 9. 结论

**PASS**（本轮 spec 契约与主脑要求范围）：FAIL=0、SKIP=0。

- 套件 1 `test/test.py`：**339/339，FAIL 0，SKIP 0，exit 0**（期望 339 ✓）
- 套件 2 `test/test_admin_editor.py`：**23/23，FAIL 0，SKIP 0，exit 0**（期望 23 ✓）
- 套件 3 `node test/cdp-print.mjs`：**64/64，FAIL 0，SKIP 0，exit 0**（期望 64 ✓）
- 浏览器实测：**25/25，exit 0**（C1–C5 + 入口清单全部通过，真实 Chromium 156.0.8078.4 非降级）
- 核心功能回归：**16/16，exit 0**
- 条款覆盖：C1–C12 全覆盖（C8/C9/C11 为回归/静态断言，用例名见 §3）；A1–A8 全覆盖（§4）
- 测试文件窗口内零变更（pre/post sha256 一致，run_started 晚于 mtime）；未改实现/测试/spec/看板，未 `git commit`

**口径声明**：§8 的 O1 是补充执行 `cdp-skills.mjs` 暴露的**既存**失败（HEAD 基线逐值复现、本轮 diff 未触及相关代码），按「本轮要求用例」口径不计入 FAIL，故结论写 PASS。若团队口径要求把 `cdp-skills.mjs` 纳入 A7「全量测试」，则该项为既存红色、结论口径需由主脑/裁判另行裁定；本报告不隐瞒该结果。

---

## 10. 一次性产物清单（`tmp/`，供 Step 9 清理，未入库）

| 文件 | 用途 |
|---|---|
| `tmp/tester-step4-env-check.py` | 环境验证（真实启动 Chromium + getBoundingClientRect） |
| `tmp/tester-step4-browser.py` | 浏览器实测 C1–C5 + 入口清单脚本 |
| `tmp/tester-step4-browser.log` / `-browser-result.json` | 浏览器实测日志 / 结构化结果 |
| `tmp/tester-step4-exp-section.png` | 工作经历区截图（C1/C2/C4 目视证据） |
| `tmp/tester-step4-core.py` | 核心功能回归只读脚本 |
| `tmp/tester-step4-core.log` / `-core-result.json` | 核心回归日志 / 结构化结果 |
| `tmp/tester-step4-suite1.log` / `suite2.log` / `suite3.log` | 三套件原始输出 |
| `tmp/tester-step4-cdpskills.log` / `-cdpskills-baseline.log` | 补充观察 O1 的当前/基线日志 |
| `tmp/tester-step4-baseline-dir.txt` | 基线复现临时目录路径记录 |
| `tmp/tester-step4-server.log` / `.err.log` / `.pid` | 4015 测试服务器日志与 PID 记录（服务已关闭） |

> 基线复现使用的 `%TEMP%\tester-baseline-fa73e83b` 为仓库外临时目录，未改动仓库任何文件。

### 测试文件证据

- path：test/test.py
- pre_sha256：d85b8b82b53c9dc8d2c8347d4c5381e2ad8825900f6b2dfc9268cd275f290490
- post_sha256：d85b8b82b53c9dc8d2c8347d4c5381e2ad8825900f6b2dfc9268cd275f290490
- run_started_at：2026-12-14T17:27:11+08:00
- run_finished_at：2026-12-14T17:36:23+08:00

- path：test/test.py.gz
- pre_sha256：aafee6e80f1c4c87562386aebd7f2eb4ce906def595ca810a052b79eca4b7ec4
- post_sha256：aafee6e80f1c4c87562386aebd7f2eb4ce906def595ca810a052b79eca4b7ec4
- run_started_at：2026-12-14T17:27:11+08:00
- run_finished_at：2026-12-14T17:36:23+08:00

- path：test/test_admin_editor.py
- pre_sha256：1a9114859d5d632f3d2cbd879541e0330859dfb54ccd44a1ef3b6ce3d849df1f
- post_sha256：1a9114859d5d632f3d2cbd879541e0330859dfb54ccd44a1ef3b6ce3d849df1f
- run_started_at：2026-12-14T17:27:11+08:00
- run_finished_at：2026-12-14T17:36:23+08:00

- path：test/cdp-print.mjs
- pre_sha256：a5161cc537c539a94559b6cafaa895e476813456e6bdda50f3cb76eb7d834427
- post_sha256：a5161cc537c539a94559b6cafaa895e476813456e6bdda50f3cb76eb7d834427
- run_started_at：2026-12-14T17:27:11+08:00
- run_finished_at：2026-12-14T17:36:23+08:00
