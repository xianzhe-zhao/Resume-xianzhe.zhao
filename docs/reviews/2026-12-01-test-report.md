# 2026-12-01 技能区改造（方案 02 · 整行分组表）— Step 4 测试报告

- **spec**：`docs/specs/2026-12-01-skills-table.md`（status: signed；C1–C12 / A1–A8 / §7 边界与异常 / §9 核销表）
- **变更类型**：feature（03/SKILLS 由「3 列等高徽章卡」改为「单卡整行分组表」）
- **测试日期**：2026-12-01（Asia/Shanghai）
- **执行者**：tester（ship-it 团队模式 · 测试员；只做验收测试，不审代码）
- **环境**：Windows / Python 3.11.9 / Node v26.13.1 / 本机 Chrome（headless=new）/ 前端零依赖
- **端口隔离**：test.py → 3999（临时目录副本，不碰真实 data/）；cdp-skills → 3997（只读真实数据）；cdp-print → 3998（只读真实数据）
- **结论**：**PASS** —— 三套命令退出码均为 0，364 项断言 0 失败，SKIP=0（不存在「退出码 0 + SKIP」假绿）

## 0. 结论摘要

| 套件 | 命令 | 退出码 | 通过 | 失败 | SKIP |
|---|---|---|---|---|---|
| 自动化断言（支柱 1 核心回归 + 支柱 2 条款） | `python -X utf8 test/test.py` | 0 | 289 | 0 | 0 |
| 技能区 CDP 实测（C6/C8/C10 + §7 边界） | `node test/cdp-skills.mjs` | 0 | 11 | 0 | 0 |
| 打印 / PDF CDP 实测（C7 + 打印回归） | `node test/cdp-print.mjs` | 0 | 64 | 0 | 0 |
| **合计** | | **0 / 0 / 0** | **364** | **0** | **0** |

> 合计 **364/364**（289/289 + 11/11 + 64/64）；三套命令退出码均为 0。
> 断言失败清单：**无**。无产品缺陷，无需回派开发。

## 1. 测试命令与输出尾部

### 1.1 `python -X utf8 test/test.py` → exit 0（289 通过 / 0 失败 / 0 SKIP）

```text
========================================================
简历系统 v1.3.0 自动化测试（临时目录隔离 · 端口 3999）
========================================================

[1] 核心 · 多版本页面
[2] 核心 · 数据 API
[3] 核心 · 静态资源
[4] 核心 · 鉴权 / 保存 / 头像上传
...（逐条款 C1..C29 / C30 / SF / C9·C12 段全绿）...
  ✓ test_c9_assets_gz_sync  PASS
  ✓ test_c12_version_changelog  PASS
  ✓ test_c11_core_regression  PASS
  ✓ 零依赖约束（package.json dependencies 为空）
  ✓ C4* 全量回归 PASS（test.py + cdp-print 既有断言）
========================================================
通过: 289   失败: 0   总计: 289
========================================================
```

### 1.2 `node test/cdp-skills.mjs` → exit 0（11 通过 / 0 失败）

```text
========================================================
技能区 CDP 实测（spec C6/C8/C10 + §7 边界 · 端口 3997 · headless Chrome）
========================================================
[C6 值] 1290: 标签列=172px 行高=[52,52,52,52,52,52,78,52,52] 区块高=876px scrollW=1290 胶囊=54 | 900: 标签列=148px tracks=2 scrollW=900 | 390: scrollW=390 堆叠=true 胶囊=54
[C8 值] 采样帧数=121 opacity极差=1.000 落定可见=true hoverBg=rgb(247, 231, 205) 入场前内联0=0
  ✓ test_c6_skills_responsive  PASS
  ✓ test_c8_skills_motion  PASS
  ✓ test_c10_no_page_errors  PASS
  ✓ 补充 DOM 复核：C1/C2/C3/C4 渲染真值
  ✓ §7 base.skills = {} → 技能区不渲染（无空卡片）
  ✓ §7 base.skills = null → 不抛异常且不渲染
  ✓ §7 空数组分组 → 跳过该行（不渲染空行）
  ✓ §7 分组值为 null → 跳过且不抛异常
  ✓ §7 同组重复技能 → 原样渲染不去重
  ✓ §7 映射表外组名 → 回落通用图标且不报错
  ✓ §7 超长技能名（>40 字符）→ 折行且无横向溢出
========================================================
技能区 CDP 实测：通过 11   失败 0   总计 11
========================================================
```

### 1.3 `node test/cdp-print.mjs` → exit 0（64 通过 / 0 失败）

```text
  ✓ C21* @page 稳定轮询定稿 210mm × H
  ✓ C21* 竖版总高 H ≈ 3314mm（±50mm）
  ✓ C20* 竖版 PDF 纸高 ≈3314mm（≈9394pt，±141.7pt）
  ✓ C21* @page 稳定轮询定稿 297mm × H
  ✓ C21* 横版总高 H ≈ 2603mm（±50mm）
  ✓ test_c7_skills_print_rows｜竖版+横版：.skill-table 1 个 / .skill-row 9 行（标签列+胶囊列 2 轨）/ break-inside avoid / 无旧卡片类  PASS
  ✓ C20* 横版 PDF 纸高 ≈2603mm（≈7379pt，±141.7pt）
  ✓ C23* 竖版长页纸张（≈595.28 × ≈9394pt，±容差）
  ✓ C23* afterprint 清理（类/工具条/@page 清除）
  ✓ test_c11_core_regression｜cdp-print 全量断言通过（本文件 0 失败）  PASS
========================================================
CDP 打印实测（修订 4）：通过 64   失败 0   总计 64
========================================================
```

## 2. §9 用例清单与结果（12/12 PASS）

| §9 用例名 | 所在文件 | 结果 | 关键断言值（本次实测） |
|---|---|---|---|
| `test_c1_skills_table_rows` | test/test.py | PASS | `.skill-table` 唯一、逐组 `.skill-row`、非空组=9、渲染器不输出旧类名、空 `skills` 返回空串、空组跳过；DOM 复核：`.skill-row`=9、旧类元素=0 |
| `test_c2_skill_row_group_icon` | test/test.py | PASS | GROUP_ICON 命中中 9 组 + 英 7 组；中文 9 组图标互不相同；技能区 `svg`=9（不随 54 项增长）；未映射回落 `chat` |
| `test_c3_skill_chips_count_and_title` | test/test.py | PASS | `.skill-chip`=54；54/54 个 `title` 存在且等于文本；`esc()` 转义 |
| `test_c4_skills_note_dynamic` | test/test.py | PASS | 渲染文案精确为「9 个方向 · 54 项技能，分组呈现。」（DOM 实测）；渲染器内无硬编码 7/28 |
| `test_c5_skill_labels_short` | test/test.py | PASS | 数据 9 组 / 54 项；短名 `PostgreSQL`、`通义千问`、`BGE`、`LB + Nginx + WAS`；旧长名 0 命中；pgvector/DashScope/ONNX 仍保留在 experience/projects |
| `test_c6_skills_responsive` | test/cdp-skills.mjs | PASS | 1290：标签列 172px、行高 [52,52,52,52,52,52,78,52,52]（40–80）、区块高 876px（≤1200）、scrollW=1290；900：标签列 148px、2 轨；390：单列堆叠、scrollW=390（≤391） |
| `test_c7_skills_print_rows` | test/cdp-print.mjs | PASS | 竖/横 print 媒体下 `.skill-table`=1、`.skill-row`=9、2 轨、`break-inside: avoid`、旧类元素=0 |
| `test_c8_skills_motion` | test/cdp-skills.mjs | PASS | 入场前内联 opacity:0=0；rAF 采样 121 帧、opacity 极差 1.000；落定后全部可见；hover 背景 rgb(247,231,205)=`--accent-soft`；reduced-motion 直接可见 |
| `test_c9_assets_gz_sync` | test/test.py | PASS | app.js.gz=明文 `b4e562df…`；style.css.gz=明文 `4d439b13…`；test.py.gz=明文 `b953727c…`（三对 SHA-256 全等） |
| `test_c10_no_page_errors` | test/cdp-skills.mjs | PASS | /ai、/fullstack、/erp、/pm 四页「加载 + 滚动到技能区」`pageerror`=0 |
| `test_c11_core_regression` | test/test.py + test/cdp-print.mjs | PASS | test.py：核心段 0 失败 + 本文件 289/0；cdp-print：本文件 64/0 |
| `test_c12_version_changelog` | test/test.py | PASS | `package.json` version=1.10.0；CHANGELOG 顶部含 `[1.10.0]`，条目含变更摘要 / 测试结论 / 影响面 / 回滚方式 |

## 3. 关键断言值（逐条款）

- **C1**：`.skills` 内 `.skill-table` 唯一；`.skill-row`=9；`.skill-cards/.skill-card/.skill-badge` 元素 0 个；空 `skills` / 全空分组 → 整区块不渲染（§7 合成数据实测）。
- **C2**：`GROUP_ICON` 覆盖中文 9 组 + 英文 7 组；中文 9 组图标两两不同；技能区 `svg` 数 = 9；映射表外组名回落 `chat` 且不抛异常。
- **C3**：`.skill-chip`=54；每胶囊 `title` 属性等于其文本（54/54）；胶囊由分组数组逐个渲染、文本经 `esc()`。
- **C4**：`.skills .sec-note` 文本 =「9 个方向 · 54 项技能，分组呈现。」；英文模板「N directions · M skills, grouped.」存在；渲染器内无硬编码 7/28。
- **C5**：`base.skills` 9 组 / 54 项；4 个短名落地；4 个旧长名 0 命中；组名未改；技术事实（pgvector / DashScope / ONNX）仍在 experience/projects。
- **C6**：1290 标签列 172px；900 标签列 148px；390 单列堆叠、`document.documentElement.scrollWidth`=390；胶囊无裁切；行高 52px（「AI 编程工具」行 78px，2 行胶囊，仍在 40–80 区间）；`.skills` 区块高 **876px**（≤1200 达标）。
- **C7**：打印态 `.skill-table`=1、`.skill-row`=9、标签列+胶囊列 2 轨、`break-inside: avoid`；打印样式中无 `.skill-cards` / `.skill-badge` 选择器。
- **C8**：入场前无内联 `opacity:0`；9 行 opacity 极差 1.000（stagger 生效）；落定无残留不可见；胶囊 hover 背景 = `rgb(247, 231, 205)`（`--accent-soft`）；`prefers-reduced-motion: reduce` 下无动画且全部可见。
- **C9**：`public/app.js.gz`、`public/style.css.gz`、`test/test.py.gz` 解压内容与明文 SHA-256 三对全等。
- **C10**：四方向页面加载 + 滚动到技能区全程 `Runtime.exceptionThrown` = 0。
- **C11**：test.py 289/0；cdp-print 64/0；零依赖（`package.json` dependencies 为空）保持。
- **C12**：版本 1.10.0；CHANGELOG `[1.10.0]` 含变更摘要、测试结论、影响面、回滚方式。

## 4. 证据窗口

- 窗口：`2026-12-01T13:37:49+08:00` → `2026-12-01T13:39:23+08:00`（Asia/Shanghai）
- 运行顺序：test.py（13:37:49–13:37:52）→ cdp-skills（13:37:52–13:38:39）→ cdp-print（13:38:39–13:39:23）
- 窗口内 4 个测试文件 SHA-256 前后完全一致（未在运行窗口内修改测试文件）；每个 run_started_at 均晚于该文件最后修改时间。

### 证据块 1 — test/test.py（65358 B）

- path: test/test.py
- pre_sha256: b953727cd0195a4bbf30d848171a975b3572512befa218aaa6ccf481c04ce1ef
- post_sha256: b953727cd0195a4bbf30d848171a975b3572512befa218aaa6ccf481c04ce1ef
- run_started_at: 2026-12-01T13:37:49+08:00
- run_finished_at: 2026-12-01T13:37:52+08:00

### 证据块 2 — test/test.py.gz（21049 B）

- path: test/test.py.gz
- pre_sha256: 9b9cf8965ff53229ad8ec28fd81f3721d6b1dd05646428b2d143cbc96b4f66bf
- post_sha256: 9b9cf8965ff53229ad8ec28fd81f3721d6b1dd05646428b2d143cbc96b4f66bf
- run_started_at: 2026-12-01T13:37:49+08:00
- run_finished_at: 2026-12-01T13:37:52+08:00

### 证据块 3 — test/cdp-skills.mjs（21406 B）

- path: test/cdp-skills.mjs
- pre_sha256: 4f3eb5db6f9fa2c1c4223e91d2879e39a8d9acd2c430b50f77aac1d44a4331af
- post_sha256: 4f3eb5db6f9fa2c1c4223e91d2879e39a8d9acd2c430b50f77aac1d44a4331af
- run_started_at: 2026-12-01T13:37:52+08:00
- run_finished_at: 2026-12-01T13:38:39+08:00

### 证据块 4 — test/cdp-print.mjs（35161 B）

- path: test/cdp-print.mjs
- pre_sha256: a5161cc537c539a94559b6cafaa895e476813456e6bdda50f3cb76eb7d834427
- post_sha256: a5161cc537c539a94559b6cafaa895e476813456e6bdda50f3cb76eb7d834427
- run_started_at: 2026-12-01T13:38:39+08:00
- run_finished_at: 2026-12-01T13:39:23+08:00

## 5. 分级回归（核心功能回归）

判定：本次改动触及 `.skills` 共用区块与 `style.css` 共用样式（四方向页面共用 `base.skills`）→ 按**核心功能回归**执行，不做轻量冒烟。

| 核心段 | 断言数 | 结果 | 关键项 |
|---|---|---|---|
| [1] 多版本页面 | 21 | 全绿 | /ai、/fullstack、/erp、/pm 均 200 + `window.RESUME` 注入 + `versionKey` 正确 + 职位正确 + 不泄露 `/admin`；`/` → 302 `/ai` |
| [2] 数据 API | 4 | 全绿 | `/api/data` 200、含 base、含 4 版本、含 en |
| [3] 静态资源 | 9 | 全绿 | style.css / app.js / admin.css / admin.js / gsap.min.js / ScrollTrigger.min.js / 字体 / 人像 均 200；未知路径 404 |
| [4] 鉴权 / 保存 / 头像上传 | 14 | 全绿 | 未登录 401、错误密码 401、正确登录 200 + cookie、保存往返与恢复、上传 401/400/200 + 可访问、登出后会话失效 |
| 合计（支柱 1） | **48** | **全绿** | 核心功能未被本次改造修坏 |

其余 241 项为支柱 2（C1–C29 / C30 / SF / C9·C12 等条款断言），全绿。

## 6. 本轮测试侧基线更新（非产品改动）

1. **`test/test.py` C3* CSS 尾部逐字基线**：旧 `f93afdf6…` → 新 `fc034cd0a3ae1f0ac29f6cfef57cb2a69172f3b1ef2e7af760c47276664f5045`（`tail_len=15084`）。
   - 原因：spec C7 合法替换了该段内的打印/预览技能规则（`.skill-cards` / `.skill-badge` → `.skill-table` / `.skill-row`），尾部哈希必然变化。
   - 取样口径不变：从含「竖版封面图定高 240px」的那一行行首到文件尾，CRLF→LF 归一后取 SHA-256。
2. **`test/cdp-print.mjs` 长页总高基线**（实测，非猜测）：竖版 3664mm → **3314mm**（10386pt → 9394pt）、横版 2839mm → **2603mm**（8048pt → 7379pt）。
   - 涉及 5 处绝对页高断言：C21* 竖版总高、C20* 竖版 PDF 纸高、C21* 横版总高、C20* 横版 PDF 纸高、C23* 竖版长页纸张（复用竖版 pt）。容差不变（±50mm / ±141.7pt）。
   - 实测来源：本窗口 `waitForPageSettle` 得 hMm=3314 / 2603；`Page.printToPDF` 得 hPt=9394.0801 / 7379.04。整页变短是本次改造的预期收益（打印态技能区由 2/3 列徽章网格改为 9 行紧凑行表）。
3. **`test/cdp-skills.mjs` 自测缺陷修复**：首轮窗口内暴露出诊断输出行在 `let hoverBg` 声明前引用（TDZ）导致运行异常，已修复并重跑；该首轮未作为证据，正式窗口为 13:37:49–13:39:23。

## 7. 未覆盖 / 风险与说明

- **C1/C3/C4 的 DOM 真值**：test.py（仅标准库、无浏览器）只能做源码/数据级断言；真实 DOM 值由 `test/cdp-skills.mjs` 的「补充 DOM 复核」交叉验证（行=9、胶囊=54、`title`=文本、文案精确匹配、svg=9、旧类元素=0）。该复核与「§7 边界」7 条**不在 §9 核销表内**，仅作证据；若 Step 5 要求一一对应，需在 §9 备注（改契约 = `paused` + 重签）。
- **C2 的「英文 7 组映射」是对 spec 的加严**：C2 正文只写「9 个已知分组名」，英文 7 组映射为本次按主脑要求补充的断言（实现已满足）。建议补入契约，避免后续被误删。
- **C8 的「依次入场」属时序证据**：以页内 rAF 采样 121 帧、opacity 极差 1.000 判定，存在理论上的采样偶然性（已加 3s 落定轮询兜底）；连续多次运行稳定。
- **C6 行高 78px**：「AI 编程工具」行胶囊折 2 行，仍在 40–80px 区间；若后续数据增加更多长技能名，需关注该行是否会超过 80px。
- **环境覆盖**：仅 Chromium 系（headless Chrome）+ print 媒体仿真 + `printToPDF`；未覆盖 Safari/Firefox、真机、真实打印机。
- **遗留（不影响断言，属 Step 9 清理）**：`public/app.js` 中 `UI.secSkillsNote` 仍保留旧硬编码「7 个方向 · 28 项技能」死文案（渲染已不引用）；仓库根 `tmp/` 评审预览目录仍在。

## 8. 复现方式

```bash
python -X utf8 test/test.py      # 289 断言，退出码 0
node test/cdp-skills.mjs         # 11 断言，退出码 0（需本机 Chrome/Edge）
node test/cdp-print.mjs          # 64 断言，退出码 0（需本机 Chrome/Edge）
```

> 本轮未修改 `public/`、`data/`、`docs/specs/`；未执行 git commit / push。
