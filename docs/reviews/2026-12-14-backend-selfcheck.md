# 2026-12-14 后端自检报告 — 工作经历封面修正 + issue #38 P2 加固（spec C1–C12）

- 角色：后端开发（backend-dev）
- 关联 spec：`docs/specs/2026-12-14-experience-cover-p2-hardening.md`（spec_revision 2，status: signed，sign_hash `82762749e7a6901dee760a3ba5a24d9b4f5b7888455dab15160a16420f59b6a2`）
- 本轮范围：C6（`/api/restore` 回滚前结构校验）、C7（413 后连接 1 秒内回收）、C1–C5 与 C10 / C12 的 `test/test.py` 用例、`package.json` 版本号 1.15.0、`test/test.py.gz` 重打包
- 工作区：`D:\project\Resume\.agents\worktrees\dsh-ff720e92-7906`（分支 `dsh-ff720e92-7906`，HEAD `a88b830`，**未执行 git commit**）
- 报告生成时间：2026-12-14T17:02:00+08:00；**更新 17:22（补 C1–C5 正式用例，复跑全量 339/339 PASS）**
- 自测结论：**`test/test.py` 全量 339 通过 / 0 失败 / 339，退出码 0；`node --check server.js` 与 `python -m py_compile test/test.py` 退出码均为 0；`test/test.py.gz` 已重打包且解压与明文逐字节一致；未触碰前端/后端实现（本轮只加测试）、spec、看板与数据文件，未重启任何服务。**

> 说明：本报告是 Step 3 编码后的开发自测证据，不是 Step 4 的正式测试报告。坐标级等宽/等高与真实 DOM 渲染由测试员用 Playwright 实测（本报告 §4 只做静态断言）。

---

## 1. 自测环境

| 项 | 值 |
|---|---|
| OS | Windows 11 |
| Node | v26.13.1（`node --version`） |
| Python | 3.11.9（`python --version`） |
| 测试端口 | 4013（`$env:TEST_PORT='4013'`，不碰生产 3000 / 测试 3002 / 默认 3999） |
| 测试隔离 | `test/test.py` 自带临时目录隔离（复制 `server.js` + `data/` + `public/`），真实 `data/` 全程未触碰 |
| 服务操作 | **未启动、未重启、未停止任何既有服务**；测试进程由 `test/test.py` 自行起停 |

## 2. 改动文件清单

| 文件 | 类型 | 改动摘要 | 字节数 / sha256（前 16 位） |
|---|---|---|---|
| `server.js` | 入库实现 | ① 新增 `sendBodyTooLarge()` 统一 413 出口；② 5 处 413 分支改调用该 helper；③ `/api/restore` 在 `JSON.parse` 成功后、`backupCurrentData()` / 写文件前调用 `validateResumeData()`，失败 400 + 固定文案 | 45615 / `2d1222ab782ca462` |
| `package.json` | 入库实现 | 仅 `version` 字段 `1.14.0` → `1.15.0`（其余零改动） | 359 / `7e7c940f6a3f1c59` |
| `test/test.py` | 运行时明文（`.gitignore` 登记） | 新增 `[P2]` 段落 **9 条用例**（C1–C7 + C10 / C12）；调整 4 处与本轮新契约冲突的旧断言（见 §6） | 153324 / `d85b8b82b53c9dc8` |
| `test/test.py.gz` | 入库部署真源 | 由改后明文重打包（Python gzip、`compresslevel=9`、`mtime=0`、无 FNAME，头 `1f8b0800000000000203`） | 44806 / `aafee6e80f1c4c87` |
| `docs/reviews/2026-12-14-backend-selfcheck.md` | 报告 | 本文件 | — |

未触碰（按派单约束）：`public/app.js`、`public/app.js.gz`、`public/style.css`、`public/style.css.gz`、`data/resume.json`、`docs/canon/profile.md`、spec 文件、`docs/board/*`、`CHANGELOG.md`、其他角色报告。

### 2.1 关键代码位置

| 位置 | 内容 |
|---|---|
| `server.js:388-414` | `sendBodyTooLarge(req, res, msg)`：`Connection: close`（`:405`）+ `res.end(..., settle)`（`:407`）+ `settle()` 内 `req.destroy()`/`res.destroy()`（`:400-401`）+ `settled` 防重复结算（`:397`）+ 1 秒兜底定时器（`:408-409`）+ `res 'close'` 清定时器（`:410`）+ `res 'error'` 吞掉客户端提前断开（`:413`） |
| `server.js:655` | `/api/login` 413 分支 → `sendBodyTooLarge` |
| `server.js:691` | `/api/save` 413 分支 → `sendBodyTooLarge` |
| `server.js:720` | `/api/upload` 413 分支 → `sendBodyTooLarge` |
| `server.js:780` | `/api/interview/save` 413 分支 → `sendBodyTooLarge` |
| `server.js:890` | `/api/restore` 413 分支 → `sendBodyTooLarge` |
| `server.js:902-913` | C6：`JSON.parse`（`:904`，损坏仍抛 → 外层 catch → 500）→ `validateResumeData(backupData)`（`:908`）→ 失败 `400 + '备份数据结构非法'`（`:911`，位于 `backupCurrentData()` `:913` 之前） |
| `package.json:3` | `"version": "1.15.0"` |
| `test/test.py:2014-2252` | 新增 `[P2]` 段落（`print` 见 `:2018`；`_p2_read` 辅助见 `:2020`） |
| `test/test.py:2027` | `test_c1_no_metric_overlay` |
| `test/test.py:2047` | `test_c2_exp_cover_mapping` |
| `test/test.py:2089` | `test_c3_ai_cover_asset`（含标准库 JPEG SOF 解析 `_p2_jpeg_size`） |
| `test/test.py:2111` | `test_c4_mirror_structure` |
| `test/test.py:2137` | `test_c5_rms_positioning_sentence` |
| `test/test.py:2165` | `test_c6_restore_invalid_structure`（实测日志 `:2161`） |
| `test/test.py:2210` | `test_c7_413_connection_closed`（实测日志 `:2208`） |
| `test/test.py:2222` | `test_c10_no_dependencies` |
| `test/test.py:2243` | `test_c12_gz_consistency` |
| `test/test.py:716-723` | 旧 C20 压图断言按新 C1 改写（见 §6） |
| `test/test.py:1587-1604` | 旧 PV C10「主站两文件未改」口径收窄为 `style.css` / `style.css.gz`（见 §6） |
| `test/test.py:1852-1875` | 旧 ADMIN C13「相对 HEAD 无改动」口径收窄为 `style.css.gz`（见 §6） |

## 3. 命令与退出码

| # | 命令 | 退出码 | 结果 |
|---|---|---|---|
| 1 | `node --check server.js` | **0** | 语法通过 |
| 2 | `python -m py_compile test/test.py` | **0** | 语法通过 |
| 3 | 重打包 `test/test.py.gz`（命令见附录 A） | **0** | 153324 B → 44806 B；头 `1f8b0800000000000203`（mtime=0 / 无 FNAME / OS=3，与仓库既有三个 `.gz` 同口径） |
| 4 | `.gz` 一致性校验（命令见附录 B） | **0** | `test/test.py.gz` 解压 == `test/test.py`（sha256 `d85b8b82b53c…`）；`public/app.js.gz` 解压 == `public/app.js`；`public/style.css.gz` 解压 == `public/style.css`，三对全部 `True` |
| 5 | `$env:TEST_PORT='4013'; python -X utf8 test/test.py` | **0** | **通过 339 / 失败 0 / 总计 339**；完整日志 `tmp/test-py-backend-p2.log`（19823 B） |
| 6 | `python -X utf8 -c "...decode('utf-8')..."`（`test/test.py` 全文解码） | **0** | UTF-8 合法、无 U+FFFD 替换字符（中文行完好） |
| 7 | `git diff --no-index <HEAD 基线> test/test.py`（基线 = `git show HEAD:test/test.py.gz` 解压产物） | 1（有差异，预期） | 263 增 / 11 删，全部为 §2 声明的改动，无夹带（见 §6.3） |

## 4. 新增用例运行结果（test/test.py `[P2]` 段落，9 条全部 PASS）

| 条款 | 用例名 | 位置 | 结果 | 断言要点（实测值） |
|---|---|---|---|---|
| C1 | `test_c1_no_metric_overlay` | `test/test.py:2027` | **PASS** | `public/app.js` 不含 `expMetrics`、`expMetricLabels`、`.exp-metric`；`experience()` 仍渲染 `.exp-cover`（不变式） |
| C2 | `test_c2_exp_cover_mapping` | `test/test.py:2047` | **PASS** | `EXP_IMGS` 四主题映射 = rms/ai/rpa/erp → `exp-rms/exp-ai/exp-rpa/exp-erp.jpg`（值无重复）；`/AI/i`、`/RPA/i`、`/ERP/i` 分支齐全；`experience()` 以 `expTheme(item.proj.title)` 按标题取主题；四张封面文件均存在且非空 |
| C3 | `test_c3_ai_cover_asset` | `test/test.py:2089` | **PASS** | `public/img/exp-ai.jpg` 存在；体积 **28.2 KB**（20–40KB 区间）；JPEG SOF 实测 **1024×1024**（标准库解析，不依赖 PIL） |
| C4 | `test_c4_mirror_structure` | `test/test.py:2111` | **PASS** | `.exp-item` = `grid-template-columns: 1fr 1fr`；`.exp-item.mirror .exp-cover` = `order: 2`；镜像表达式 `i % 2 === 0 ? '' : ' mirror'`（0 基偶数不镜像）；镜像类名拼接进 `.exp-item` |
| C5 | `test_c5_rms_positioning_sentence` | `test/test.py:2137` | **PASS** | `docs/canon/profile.md` 存在含 FSC 且同句含 ERP / 系统定位的描述句；`data/resume.json` 含 FSC + ERP；RMS 项目 `items[0]` 即系统定位句（label「系统定位（FSC / ERP 对接）」） |
| C6 | `test_c6_restore_invalid_structure` | `test/test.py:2165` | **PASS** | HTTP **400** / `error='备份数据结构非法'` / `data/resume.json` sha256 前后一致 **True** / 备份目录无新增 **True** |
| C7 | `test_c7_413_connection_closed` | `test/test.py:2210` | **PASS** | `HTTP/1.1 413 Payload Too Large` / 响应头 `Connection: close` **True** / 请求体发送完毕→连接关闭 **11 ms**（< 1000 ms）/ 413 后服务器存活 |
| C10 | `test_c10_no_dependencies` | `test/test.py:2222` | **PASS** | `dependencies` 为空 `{}`；无 `devDependencies` / `optionalDependencies` / `peerDependencies` |
| C12 | `test_c12_gz_consistency` | `test/test.py:2243` | **PASS** | `test/test.py.gz` ↔ `test/test.py` 逐字节一致；`public/app.js.gz` ↔ `public/app.js` 逐字节一致（且读取期间文件稳定）；`public/style.css.gz` ↔ `public/style.css` 逐字节一致 |

用例设计要点（从契约派生，非从实现反推）：

- **C1**：契约 C1 后置「四张封面均无 `.exp-metric` / `.exp-metric-label` 元素」+ §3 前端蓝图「删除 `expMetrics`/`expMetricLabels` 数据与 `.exp-metric` 渲染」。静态断言源码层数据表与渲染串均不存在，并保留「`.exp-cover` 仍渲染」的不变式断言，避免把「删干净」误判为「删坏结构」。
- **C2**：契约 C2 后置「封面依次为 `exp-rms.jpg`、`exp-ai.jpg`、`exp-rpa.jpg`、`exp-erp.jpg`，无重复」+「按标题关键词映射」。断言 `EXP_IMGS` 四主题映射、映射值无重复、三组关键词分支存在、`experience()` 以项目标题取主题、四张图片文件真实存在——覆盖「映射正确」与「资源存在」两侧，而非只查字符串。
- **C3**：契约 C3 后置「文件存在，1024×1024，体积 20–40KB」。用标准库手写 JPEG SOF 段解析（支持 C0–CF 全部 SOF 标记）取尺寸，不依赖 PIL；体积断言 20–40KB。**背景色差 ≤2（C3 后半）为像素级断言，由前端自检报告覆盖**（`test/test.py` 不引入图像解码依赖，见 §8 第 3 条）。
- **C4**：契约 C4 前置「`.exp-item` 为 `1fr 1fr` 网格；`app.js` 以 0 基索引判断，索引 1/3（即 02/04）带 `.mirror`，`.mirror .exp-cover{order:2}` 把封面换到右列」。静态断言 CSS 两列网格 + `order: 2` + 镜像表达式与类名拼接；**坐标级「两列宽度差 ≤1px、同行高度差 ≤1px」由测试员 Playwright 实测**，不在本段重复。
- **C5**：契约 C5 后置「canon §3.1 与 `resume.json` 的 RMS 首条均包含「FSC」「ERP」描述」。canon 侧断言「存在含 FSC 的句子且同句含 ERP 与系统定位」（避免把 canon 里其他 ERP 段落误判为满足）；resume 侧定位 RMS 项目并断言 `items[0]` 同时含 FSC 与 ERP。
- **C6**：契约 §7「备份内容合法 JSON 但结构非法 → 400（新增）固定文案」+ C6 后置「sha256 前后一致」。构造 `{"foo":1}`（合法 JSON、缺 `base`/`versions`），断言 400、固定文案、sha256 不变；并额外断言「未先备份当前版」，直接覆盖 C6 的「不写入」语义而非只断言状态码。
- **C7**：契约 C7 后置「响应 413 送达，连接在 1 秒内关闭」+ 不变式「413 仍正常送达」。用**原始 socket**（urllib 看不到连接关闭时刻）发送 1MB+200 B 请求体，记录「请求体发送完毕 → 读到 EOF」的毫秒数并断言 < 1000；同时断言 `Connection: close` 与 413 精确文案。
- **C10**：契约 C10「依赖列表仍为空」，读 `package.json` 断言四类依赖字段均为空。
- **C12**：契约 C12「明文修改后 `.gz` 重新打包，解压与明文逐字节一致」，对 `test.py` 与 `app.js` 两对逐字节比对；因前端可能并行修改 `app.js`，先读两次确认文件稳定（0.2 s 间隔），不稳定时如实报「并行修改中」而不是误判 `.gz` 不一致。

## 5. C6 / C7 实现要点与设计取舍

### 5.1 C6 回滚前结构校验

- **顺序**（契约要求）：`fs.readFileSync` → `JSON.parse`（`server.js:904`，损坏仍走原 500 路径）→ `validateResumeData(backupData)`（`:908`）→ 失败 **400 + 「备份数据结构非法」**（`:911`）→ 成功才 `backupCurrentData()`（`:913`）→ `tmp + rename` 原子写。
- **为什么先解析再校验**：保持既有「非 JSON → 500」行为不变（`JSON.parse` 抛出仍由外层 `catch` 返回 500 `回滚失败`），不新增 500/400 的语义漂移。
- **为什么固定文案**：spec §7 要求「固定文案」，且不复用 `validateResumeData` 的细节文案——细节含字段路径，可能泄露结构信息（延续 C14「错误响应不泄露」口径，细节只进服务端日志 `[SECURITY] 备份结构非法，拒绝回滚`）。
- **复用既有校验器**：与 `/api/save` 同一套 `validateResumeData`（含 XSS 黑名单），满足 spec P3「`validateResumeData` 规则不变」——探针实测：结构缺 `base` 的备份、含 `<script>` 的合法结构备份同样被 400 拒绝且数据不变。
- **既有行为保持**（探针 + 全量测试双重验证）：非法文件名 400（`非法备份文件名`）、不存在 404（`备份不存在`）、损坏 JSON 500（`回滚失败`）全部不变；合法备份回滚 200 且「回滚前先备份当前版」仍成立（探针实测回滚后备份目录 +1）。

### 5.2 C7 413 后 1 秒内回收连接

- **送达优先**：`res.end(body, settle)` 的回调在响应 flush 后才触发 `req.destroy()`，避免「先掐连接、客户端收不到 413」的旧问题（该问题 2026-12-11 已由 `readBody` 修复一次，本轮不得回退）。
- **不重复结算**：`settled` 标记（`server.js:397`）保证 `res.end` 回调、1 秒兜底定时器、`res 'close'` 三条路径只结算一次；`res 'error'`（客户端提前断开）显式吞掉，避免未处理 error 终止进程（spec §7「413 后客户端提前断开：无副作用」）。
- **1 秒硬上限**：`setTimeout(settle, 1000)` 且 `unref()`，即使客户端不读完响应 / 网络慢，连接也会在 1 秒内被回收（C7 后置）。正常情况实测 **5–20 ms** 关闭（最近一次全量 11 ms）。
- **正常路径零影响**：仅替换 5 处 413 分支，未改 `readBody`、未改 `sendJSON`；全量测试中所有正常请求（页面、`/api/data`、保存、回滚、上传、统计等）均通过。
- **边界探针**（临时目录独立端口，未入用例）：5MB 请求体 → 413 + 5 ms 关闭；客户端发 1.2MB 后直接断开 → 服务存活、数据不变；3 个并发超限请求 → 均 413、服务存活。

## 6. 与本轮新契约冲突的旧断言调整（只改冲突项，未弱化其他断言）

`test/test.py` 为 `.gitignore` 登记的运行时产物，无法用 `git diff` 看明文改动；本报告用 `git show HEAD:test/test.py.gz` 解压得到的 HEAD 基线做 `git diff --no-index`（§3 第 7 行），下表 4 处即全部旧断言改动。

### 6.1 C20 数据压图两条静态断言（`test/test.py:716-723`）

- **冲突事实**：旧断言 `"exp-metric" in app_src and "expMetrics" in app_src`、`近7年/1400h/9年 in app_src` 要求 `app.js` **保留**封面数据压图；本轮 C1 要求**删除** `.exp-metric` 渲染与 `expMetrics`/`expMetricLabels` 数据（spec §3 前端蓝图明确「删除」）。二者直接矛盾，前端改完后旧断言必红。
- **调整**：改为按契约断言 `experience()` **渲染器函数体**内不再出现 `exp-metric` 与 `近7年/1400h/9年`（用既有 `_extract_fn_body` 精确取函数体，避免误伤 `style.css` 规则与 hero `stats` 里合法的 `1400h`/`9 yrs` 文案）。
- **非弱化说明**：旧断言只覆盖「字符串存在于 app.js」；新断言覆盖「渲染器不再输出」，与 C1 后置（不渲染白色压图）语义一致；样式规则仍保留在 `style.css`（spec §4 非目标：不删既有 `.exp-metric` 规则），C25 的 CSS 断言（`test/test.py:781-782`）未动。
- **`test/test.py:726` 的 C20 英文 metric 断言未改**：`~7 yrs / 1,400h / 9 yrs` 仍合法存在于 `app.js` 的 hero `stats` 数据（`public/app.js:145-147`），断言当前为绿，无冲突，按最小改动原则保留。

### 6.2 PV C10 / ADMIN C13「主站两文件未改」（`test/test.py:1587-1604`、`1852-1875`）

- **冲突事实**：两条旧用例断言 `git status` / `git diff HEAD` 中 `public/app.js.gz` **零改动**；本轮 C1/C2 要求改 `app.js` 并重打包 `app.js.gz`（`app.js.gz` 是入库跟踪文件，必出现在 `git status`）。前端交付后必红。
- **调整**：把「未改动」口径**收窄为样式真源** `public/style.css` / `public/style.css.gz`（本轮 C11 明确要求「`style.css` 与 `style.css.gz` 哈希零改动」）；`app.js` ↔ `app.js.gz` 的一致性仍由 C12 新用例与 ADMIN C13 既有 `_c13_sha_ok` 覆盖，未出现覆盖盲区。
- **非弱化说明**：新契约把「app.js 零改动」替换为「app.js 按 C1/C2 变更 + 样式零改动」，调整后的断言正是 C11 的机器化表达；`test/test.py:1587` 的 `public/app.js`/`public/style.css` 明文 status 命令保留（明文被 `.gitignore` 忽略，git 侧恒空），仅新增注释说明口径，未删除断言。

### 6.3 基线 diff 复核

`git diff --no-index`（HEAD 基线 vs 当前）结果：**263 增 / 11 删**，逐块核对 = §6.1（+6/−2）、§6.2 PV（+5/−3）、§6.2 ADMIN（+6/−4）、§2 新增 `[P2]` 段落（C1–C5 + C6/C7/C10/C12 共 9 条用例与辅助函数，+246/−2）；无其他改动。UTF-8 严格解码通过，无 U+FFFD，中文行抽查完好（「备份数据结构非法」「连接在 1 秒内关闭」「逐字节一致」「未先备份当前版」「系统定位」「镜像」等）。

## 7. 既有 C9 用例保持不变（损坏 JSON 备份 → 500）

- `test_c9_restore_backup`（`test/test.py:1775`）**未改一行**，本轮全量测试中 **PASS**：合法备份 200 且逐字节回滚、回滚前备份当前版、非法名 400、不存在 404、**损坏 JSON 备份 500 且原数据不变**。
- 新行为（结构非法 400）与旧行为（非 JSON 500）在实现上是两条路径（`JSON.parse` 抛出 → 外层 catch 500；解析成功但结构非法 → 400），互不干扰；§5.1 的探针已分别实测。

## 8. 遗留问题与说明

| # | 项 | 现状 | 责任 / 说明 |
|---|---|---|---|
| 1 | ~~全量测试 4 条红（版本一致性级联）~~ | **已解决**：主脑补 `CHANGELOG.md` `## [1.15.0]` 后，`test_c14_audit_fix` 与三条级联全部转绿；本轮全量 **339/339 PASS** | 已闭环 |
| 2 | `public/app.js` / `app.js.gz` 一致性依赖前端收尾 | 本报告生成时两文件已一致（C12 PASS）；若前端后续再改 `app.js` 未重打包，`test_c12_gz_consistency` 会红（用例含「两次读取一致」稳定性检查，会明确报「并行修改中」而非误判 `.gz`） | 前端开发 / 测试员：交付前确认 `.gz` 已重打包 |
| 3 | C3 后半「背景色与 `exp-rms.jpg` 边缘中位数逐通道差 ≤2」未在 `test/test.py` 断言 | 该断言为像素级，需图像解码库；项目测试约束「仅标准库」。前端自检报告已用标准库解码实测差值为 0 并留证 | 如需机器化，另开 spec 引入图像处理依赖或 CDP 侧断言；当前由前端自检证据覆盖 |
| 4 | C4 坐标级「两列宽度差 ≤1px、同行高度差 ≤1px」未在 `test/test.py` 断言 | 静态断言只覆盖结构（网格/order/镜像表达式）；坐标级需真实渲染 | 测试员 Step 4 用 Playwright 实测（spec §2 测试策略已声明） |
| 5 | 旧 `test_c10_zero_deps_no_regression` 中 `public/app.js`/`public/style.css` 的 git status 断言为空转 | 明文被 `.gitignore` 忽略（P2 设计），`git status` 恒为空，断言恒真 | 保留（兼容既有基线）；如需强化，可另开 spec 改为哈希基线 |
| 6 | `sendBodyTooLarge` 对超大请求体（如 5MB+）的送达边界 | 响应先送达再 destroy；1MB+ 量级实测均正常送达 413；极端超大/慢速上传时客户端可能在写完前收到连接关闭（属 spec §7「客户端提前断开」场景，服务端无副作用、不重复结算） | 已按契约实现，无待办 |

## 9. 未执行的操作（合规声明）

- 未执行 `git commit` / `git add` / 任何分支或 PR 操作。
- 未修改 spec、看板、`CHANGELOG.md`、`data/resume.json`、`docs/canon/profile.md`、`public/*` 任何文件（本轮只加测试）。
- 未启动/重启/停止任何既有服务；测试只打 4013（`TEST_PORT` 覆盖），临时目录由 `test/test.py` 自建自清。
- 未写入任何密钥；探针脚本仅存在于 `%TEMP%\probe413\`（工作区外），未入库。

## 附录 A：`test/test.py.gz` 重打包命令（Python gzip，mtime=0）

```powershell
cd "D:\project\Resume\.agents\worktrees\dsh-ff720e92-7906"
python -X utf8 -c "
import gzip, io, hashlib
raw = open('test/test.py', 'rb').read()
buf = io.BytesIO()
with gzip.GzipFile(filename='', mode='wb', compresslevel=9, fileobj=buf, mtime=0) as f:
    f.write(raw)
data = buf.getvalue()
data = data[:9] + b'\x03' + data[10:]   # 与仓库既有三个 .gz 同口径：OS 字节 = 3（Unix）
open('test/test.py.gz','wb').write(data)
back = gzip.decompress(open('test/test.py.gz','rb').read())
print('gz_size', len(data), 'decompress_equal', back == raw)
"
# 退出码 0；输出 gz_size 44806 decompress_equal True
```

## 附录 B：`.gz` 一致性校验命令

```powershell
cd "D:\project\Resume\.agents\worktrees\dsh-ff720e92-7906"
python -X utf8 -c "
import gzip, hashlib, sys
ok = True
for plain, gz in [('test/test.py','test/test.py.gz'), ('public/app.js','public/app.js.gz'), ('public/style.css','public/style.css.gz')]:
    p = open(plain,'rb').read(); d = gzip.decompress(open(gz,'rb').read())
    same = (p == d); ok = ok and same
    print(gz, 'decompress==plain ->', same, 'sha256', hashlib.sha256(d).hexdigest()[:12])
sys.exit(0 if ok else 1)
"
# 退出码 0
```

## 附录 C：证据文件

- 全量测试原始输出：`tmp/test-py-backend-p2.log`（19823 B，UTF-8，`tmp/` 为 `.gitignore` 登记，Step 9 清理）
- C6/C7 实测行（日志 `:98-99`）：

```text
· C6 实测：HTTP 400 / error='备份数据结构非法' / sha256 前后一致=True / 备份目录无新增=True
· C7 实测：HTTP/1.1 413 Payload Too Large / 响应头 Connection: close=True / 请求体发送完毕→连接关闭 11 ms
```

- `[P2]` 段落 9 条用例结果行（日志 `:431-439`）：

```text
✓ test_c1_no_metric_overlay
✓ test_c2_exp_cover_mapping
✓ test_c3_ai_cover_asset
✓ test_c4_mirror_structure
✓ test_c5_rms_positioning_sentence
✓ test_c6_restore_invalid_structure
✓ test_c7_413_connection_closed
✓ test_c10_no_dependencies
✓ test_c12_gz_consistency
```

- 汇总行（日志 `:442`）：`通过: 339   失败: 0   总计: 339`
