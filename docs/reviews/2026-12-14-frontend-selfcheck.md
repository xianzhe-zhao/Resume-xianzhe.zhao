# 前端自测报告：工作经历封面修正 + ai 兜底插画（spec C1–C5）

- 角色：前端开发（frontend-dev）
- 关联 spec：`docs/specs/2026-12-14-experience-cover-p2-hardening.md`（spec_revision 2，status: signed）
- 本轮范围：C1（删除封面白色数据压图）、C2（四图与项目一一对应）、C3（ai 内联 SVG 兜底）、C4（镜像结构不变）、C5（RMS 系统定位句：canon → resume.json）
- 工作区：`D:\project\Resume\.agents\worktrees\dsh-ff720e92-7906`（分支 `dsh-ff720e92-7906`，HEAD `a88b830`，未执行 git commit）
- 报告生成时间：2026-12-14T16:57:00+08:00
- 自测结论：**C1–C5 静态证据与运行期证据全部通过；`node --check` 退出码 0；`.gz` 解压与明文逐字节一致（SHA-256 相同）；页面渲染无未捕获 JS 异常；未启动/未重启任何服务**

> 说明：本报告是 Step 3 编码后的开发自测证据，不是 Step 4 的正式测试套件（正式用例由测试员在 `test/test.py` 中实现；C6–C12 属后端/测试角色范围）。

---

## 1. 自测环境

| 项 | 值 |
|---|---|
| 操作系统 | Windows |
| Node.js | v26.13.1 |
| Python | 3.11.9 |
| 浏览器 | Google Chrome `--headless=new`（`C:\Program Files\Google\Chrome\Application\chrome.exe`） |
| 运行期验证方式 | 临时目录自建探针页（`%TEMP%\dsh-fe\probe.html`）：内联服务端同款 `window.RESUME` 载荷（`{base, version: versions.ai, versionKey: 'ai', allVersions, en}`）+ 仓库 `public/app.js`，Chrome `--dump-dom` 抓取 `#experience` 真实渲染 DOM 做断言 |
| 服务 | **未启动/未重启任何服务**（探针走 `file://`，不占 3999 / 3002 / 3000） |
| 临时产物 | 全部位于 `%TEMP%\dsh-fe\`（基线副本、探针页、截图），未在仓库留下任何新增/垃圾文件 |

---

## 2. 改动文件清单

| 文件 | 类型 | 改动摘要 |
|---|---|---|
| `public/app.js` | 运行时明文（`.gitignore` 登记；部署真源为 `.gz`） | C1 删除 zh/en 的 `expMetrics`/`expMetricLabels` 与 `experience()` 内 `.exp-metric`/`.exp-metric-label` 渲染；C2 新增 `EXP_IMGS.ai` 与 `expTheme()` 标题关键词映射；C3 新增 `COVER_ARTS.ai` 内联 SVG（400×300） |
| `public/app.js.gz` | 入库部署真源 | 由改后明文重打包：Python gzip、`compresslevel=9`、`mtime=0`、无 FNAME，头部字节归一到 `1f8b0800000000000203`（等价 `gzip -9 -n`） |
| `data/resume.json` | 入库数据 | `base.experience[0].projects[0].items` 数组最前新增「系统定位（FSC / ERP 对接）」对象（JSON 合法、UTF-8 无 BOM、原有 2 空格缩进风格不变） |
| `docs/canon/profile.md` | 入库唯一事实源 | §3.1 RMS 要点列表最前新增同一条（遵守 P1：先改 canon，再改 `resume.json`） |
| `docs/reviews/2026-12-14-frontend-selfcheck.md` | 报告 | 本文件 |

`git status --short`（本角色相关行）：

```text
 M data/resume.json
 M docs/canon/profile.md
 M public/app.js.gz
?? docs/reviews/2026-12-14-frontend-selfcheck.md
```

`public/app.js`、`public/style.css`、`test/test.py` 为 `.gitignore` 登记的运行时解包产物，不出现于 `git status`；`public/app.js` 的改动证据见 §3 第 8 行与 §4。

### 2.1 关键代码位置

| 位置 | 内容 |
|---|---|
| `public/app.js:294` | `EXP_IMGS` 增加 `'ai': '/img/exp-ai.jpg'`（四主题：rms/ai/rpa/erp） |
| `public/app.js:338-355` | `COVER_ARTS.ai` 内联 SVG（`400 0 0 300`，SOFT 底 + INK 描边 + ACC 点缀；神经网络 3-2-1 节点 + 对话气泡 + 文档卡） |
| `public/app.js:435-444` | `expTheme(title)`：`/AI/i` → ai、`/RPA/i` → rpa、`/ERP/i` → erp、否则 rms |
| `public/app.js:550` | `experience()`：删除 `themes` 数组、`metrics`/`metricLabels` 变量 |
| `public/app.js:568` | `var theme = expTheme(item.proj.title);`（标题驱动，取代 `themes[i]`） |
| `public/app.js:571-573` | `.exp-cover` 内仅渲染 `svgArt(theme)`，无 `.exp-metric` / `.exp-metric-label` |
| `data/resume.json:102-105` | RMS `items` 首条「系统定位（FSC / ERP 对接）」对象 |
| `docs/canon/profile.md:69` | §3.1 首条「系统定位（FSC / ERP 对接）」 |

---

## 3. 命令与结果

| # | 命令 | 退出码 | 结果 |
|---|---|---|---|
| 1 | `node --check public/app.js` | **0** | 语法通过 |
| 2 | `python -X utf8 -c "...json.loads(open('data/resume.json','rb').read().decode('utf-8'))..."` | 0 | JSON 合法；无 BOM；RMS `items` 共 7 条，首条 label/text 与 spec 逐字一致 |
| 3 | `python -X utf8 %TEMP%\dsh-fe\repack.py <worktree>`（重打包 `.gz`） | **0** | 明文 79262 B → gz 23112 B；头 `1f8b0800000000000203`；mtime 字段 0；`decompress equal: True` |
| 4 | `python -X utf8 -c "import gzip,sys; a=open('public/app.js','rb').read(); b=gzip.decompress(open('public/app.js.gz','rb').read()); print(a==b); sys.exit(0 if a==b else 1)"` | **0** | `byte_equal: True`；明文与解压 SHA-256 同为 `6cdb2b690279b504f7a3814a1852ec2e73c299421251d5e7850178c9ebcf40a9` |
| 5 | `gzip -dc public/app.js.gz > %TEMP%\dsh-fe\chk.js`（Git 自带 GNU gzip 独立校验） | 0 | `gzip -dc EXIT=0`；与明文逐字节比较 `compare EXIT=0` |
| 6 | `node -e "zlib.gunzipSync(fs.readFileSync('public/app.js.gz'))"`（与 `server.js` `unpackVendored()` 同款解压） | 0 | `gz gunzip == plaintext: true` |
| 7 | Chrome headless 探针 `--dump-dom`（zh + en 两次快照） | 0 | `errors: []`；zh 4 张封面顺序 rms/ai/rpa/erp；en 3 张 rms/rpa/erp；`.exp-metric`/`.exp-metric-label` 节点数 0 |
| 8 | 基线对比：`difflib.unified_diff(%TEMP%\dsh-fe\app.js.baseline, public/app.js)` | 0 | 9 处非空 hunk，+32 / −15 行（1359 → 1376 行）；仅契约内改动，中文行完好 |
| 9 | UTF-8 完整性：`python -X utf8` 严格解码三文件 | 0 | `app.js` UTF-8 OK / BOM=False / U+FFFD=0 / 汉字 3228；`resume.json` OK / BOM=False / U+FFFD=0 / 汉字 3206；`profile.md` OK / BOM=False / U+FFFD=0 / 汉字 2368 |

### 3.1 行尾一致性（重要）

`public/app.js` 为 CRLF 文件：改前 1359 行全部 CRLF；改后 1376 行**全部 CRLF**（`LF-only = 0`），无混合行尾。
`data/resume.json`（CRLF 662 行）与 `docs/canon/profile.md`（CRLF 192 行）改后行尾与 HEAD 版本一致。

### 3.2 产物校验值

| 文件 | 字节 | SHA-256 |
|---|---|---|
| `public/app.js`（改后明文） | 79262 | `6cdb2b690279b504f7a3814a1852ec2e73c299421251d5e7850178c9ebcf40a9` |
| `public/app.js.gz` | 23112 | `1142c9a4f2dc9b448918a896c310ba3f592d15882aa92751145124d64b3f7e78` |
| `data/resume.json` | 34866 | `8d8778df2502b003e9fb46d23f9e96f4f63f5c9cc260e26b6465be7e82a8fb08` |
| `public/img/exp-ai.jpg`（**未修改**，用户提供） | 28892 | `47c39217f31dd4cc0c076a317a3ee383834440873c18ed6a0d51e4c11f00c59a` |

`public/app.js.gz` 23112 B < 36KB 防火墙阈值；`.gz` mtime 晚于明文，服务器下次启动 `unpackVendored()` 会以同一字节覆盖明文（无副作用）。

---

## 4. 契约逐条证据

### C1 工作经历区不渲染白色数据压图 ✅

删除内容：
- `UI.zh.expMetrics` / `UI.zh.expMetricLabels`（原 `app.js:81-83`）
- `UI.en.expMetrics` / `UI.en.expMetricLabels`（原 `app.js:153-154`）
- `experience()` 内 `metrics`/`metricLabels` 取数、`metric`/`metricLabel` 变量与 `.exp-metric`/`.exp-metric-label` 渲染（原 `app.js:539-540/549-550/555`）
- 章节注释同步去掉「+ 数据压图」

证据命令与退出码：

```powershell
cd D:\project\Resume\.agents\worktrees\dsh-ff720e92-7906
grep -n -E "expMetrics|expMetricLabels|exp-metric" public/app.js
# 无输出，EXIT=1（无匹配 = 通过）
```

运行期证据（§5）：`#experience` 内 `.exp-metric` + `.exp-metric-label` 节点数 = **0**；每个 `.exp-cover` 子元素数 = **1**（只有图片）。

不变式：`.exp-item` / `.exp-cover` / `.exp-info` 结构与顺序未变；`style.css` 未改（见 §6）。

### C2 四张封面与项目一一对应 ✅

实现：`EXP_IMGS` 增 `ai`；`experience()` 由「数组下标取主题」改为「项目标题关键词取主题」。

```powershell
grep -n -F "'ai': '/img/exp-ai.jpg'" public/app.js
# 294:  var EXP_IMGS = { 'rms': '/img/exp-rms.jpg', 'ai': '/img/exp-ai.jpg', 'rpa': '/img/exp-rpa.jpg', 'erp': '/img/exp-erp.jpg' };
# EXIT=0

grep -n -E "function expTheme|/AI/i\.test|/RPA/i\.test|/ERP/i\.test|expTheme\(item\.proj\.title\)" public/app.js
# 438:  function expTheme(title) {
# 440:    if (/AI/i.test(t)) return 'ai';
# 441:    if (/RPA/i.test(t)) return 'rpa';
# 442:    if (/ERP/i.test(t)) return 'erp';
# 568:      var theme = expTheme(item.proj.title);
# EXIT=0
```

数据级映射（用同一函数逻辑跑真实 `resume.json` 标题）：

| 版本 | 项目标题 | → 主题 / 图片 |
|---|---|---|
| zh | RMS 系统开发与运维 | rms → `/img/exp-rms.jpg` |
| zh | AI 应用与研发效能 | ai → `/img/exp-ai.jpg` |
| zh | RPA 自动化开发 | rpa → `/img/exp-rpa.jpg` |
| zh | ERP 项目 · 项目经理 / SD·MM 模块负责人 | erp → `/img/exp-erp.jpg` |
| en | RMS Full-Stack Development & Operations | rms → `/img/exp-rms.jpg` |
| en | Enterprise Automation & Digital Transformation (RPA) | rpa → `/img/exp-rpa.jpg` |
| en | ERP Project Delivery & Management | erp → `/img/exp-erp.jpg` |

运行期证据（§5）：zh 四张封面 `src` 依次 `/img/exp-rms.jpg`、`/img/exp-ai.jpg`、`/img/exp-rpa.jpg`、`/img/exp-erp.jpg`（无重复）；en 三张依次 rms/rpa/erp（英文版无 AI 项目，符合数据）。

边界：标题未命中任一关键词 → 回退 `rms`（spec §7「工作经历项目数 ≠4 → 未命中回退 RMS 主题」）。

### C3 ai 兜底：`COVER_ARTS.ai` 内联 SVG，不跨项目回退 ✅

```powershell
grep -n -F "ai: '<svg" public/app.js
# 339:      ai: '<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="AI 神经网络与对话气泡插画占位">'
# EXIT=0
```

- 风格与既有 rms/rpa/erp 一致：`SOFT`（`#f7e7cd`）底、`INK`（`#9a5518`）描边/线条、`CREAM`（`#fffdf8`）填充、`ACC`（`#e08a3c`）点缀；元素 = 神经网络（3 输入 → 2 隐藏 → 1 输出，输出节点 ACC）+ 对话气泡（ACC 文字线）+ 文档卡（ACC 角点）。
- 运行期：`window.__coverSvg('ai')` 返回 `<svg viewBox="0 0 400 300" …>`（长度 1085），且 `__coverSvg('ai') !== __coverSvg('rms')` → **不跨项目回退到 rms**。
- 视觉自检：4 张兜底 SVG 并排 headless 渲染截图 `%TEMP%\dsh-fe\arts.png`（836×660）确认 ai 图形元素完整、无越界/重叠、与其余三张风格统一（临时证据，未入库）。
- `public/img/exp-ai.jpg` 未修改（字节数与 SHA-256 见 §3.2；`git status` 仍为 `??`，属用户提供的新增文件）。

### C4 镜像结构与顺序不变 ✅

- 渲染逻辑仍为 `i % 2 === 0 ? '' : ' mirror'`（`app.js:567`），`.exp-item` + `.mirror` 结构未改；未改 CSS。
- 运行期证据（§5）：zh `class` 依次 `exp-item`、`exp-item mirror`、`exp-item`、`exp-item mirror` → 01/03 图左文右、02/04 文左图右；en 3 项为 `exp-item`、`exp-item mirror`、`exp-item`。
- 删除的只是 `.exp-cover` 内的 metric `<span>`（绝对定位覆盖层），不影响网格/两列宽度；等宽等高（≤1px）为坐标断言，由测试员在真实页面实测（见 §7）。

### C5 RMS 系统定位句（canon 先改，resume.json 后改）✅

```powershell
grep -n -F "FSC" data/resume.json docs/canon/profile.md
# docs/canon/profile.md:69:- **系统定位（FSC / ERP 对接）**：RMS 是与 ERP 系统对接、供 FSC（全国各大维修站）人员使用的系统，负责把返品流程中的登记判定结果发送给 ERP 系统。
# data/resume.json:103:                "label": "系统定位（FSC / ERP 对接）",
# data/resume.json:104:                "text": "RMS 是与 ERP 系统对接、供 FSC（全国各大维修站）人员使用的系统，负责把返品流程中的登记判定结果发送给 ERP 系统。"
# EXIT=0
```

- 文案与 spec C5 逐字一致；位置均为 RMS 要点/`items` **最前面**（canon `§3.1` 首条、`resume.json` `items[0]`）。
- 运行期证据（§5）：RMS 卡片 `.exp-desc` 文本 = 该句（`experience()` 把 `items[0].text` 渲染为描述段），中文完整。
- 数据格式未变：`items` 仍是 `{label, text}` 对象数组，`validateResumeData` 规则不受影响（C9 由后端角色核销）。

---

## 5. 运行期证据（Chrome headless 探针）

命令（临时目录内自建探针，不启动服务）：

```powershell
cd D:\project\Resume\.agents\worktrees\dsh-ff720e92-7906
# 探针页 %TEMP%\dsh-fe\probe.html：内联 window.RESUME（服务端同款载荷）+ public/app.js
# 页面脚本：快照 zh DOM → 置空 document.startViewTransition 后点击 #langBtn → 快照 en DOM → 输出 <pre id="probe">
& 'C:\Program Files\Google\Chrome\Application\chrome.exe' --headless=new --disable-gpu --no-first-run `
  --user-data-dir="$env:TEMP\dsh-fe\chrome-profile3" --virtual-time-budget=4000 --dump-dom `
  "file:///$($env:TEMP -replace '\\','/')/dsh-fe/probe.html"
# EXIT=0
```

输出（节选，完整 JSON 与 DOM 落盘 `%TEMP%\dsh-fe\probe-dom2.html`）：

```json
{
 "zh": {
  "count": 4,
  "imgs": ["/img/exp-rms.jpg", "/img/exp-ai.jpg", "/img/exp-rpa.jpg", "/img/exp-erp.jpg"],
  "cls": ["exp-item", "exp-item mirror", "exp-item", "exp-item mirror"],
  "coverChildNodes": [1, 1, 1, 1],
  "metricNodes": 0,
  "firstDesc": "RMS 是与 ERP 系统对接、供 FSC（全国各大维修站）人员使用的系统，负责把返品流程中的登记判定结果发送给 ERP 系统。"
 },
 "en": {
  "count": 3,
  "imgs": ["/img/exp-rms.jpg", "/img/exp-rpa.jpg", "/img/exp-erp.jpg"],
  "cls": ["exp-item", "exp-item mirror", "exp-item"],
  "coverChildNodes": [1, 1, 1],
  "metricNodes": 0,
  "firstDesc": "Led the full lifecycle development of the company's core RMS (Resource Management System), covering backend (Java/ASP.Net) to frontend (Vue.js) full-stack implementation, ensuring stable operation under high concurrency"
 },
 "errors": [],
 "coverSvgAiHead": "<svg viewBox=\"0 0 400 300\" preserveAspectRatio=\"xMidYMid sli",
 "coverSvgAiLen": 1085,
 "coverSvgAiIsRms": false
}
```

解读：
- `errors: []` → 页面加载与渲染无未捕获 JS 异常（探针在 app.js 执行后同步运行）。
- `metricNodes: 0` + `coverChildNodes: 1` → 封面内只剩图片，C1 达成。
- zh 4 张 / en 3 张 `src` 顺序 → C2 达成（en 无 AI 项目，属数据事实）。
- `cls` 交替 mirror → C4 达成。
- `coverSvgAiIsRms: false` → C3 兜底不跨项目回退。

---

## 6. 非目标与未触碰清单

| 项 | 状态 |
|---|---|
| `public/style.css` / `public/style.css.gz` | **未改**（`git status --short public/style.css.gz` 无输出；`.exp-metric` 样式规则按 spec §4 保留） |
| `server.js` / `test/test.py` / `test/test.py.gz` / `package.json` | **未改**（`git status` 中的 `M server.js`、`M package.json`、`M test/test.py.gz` 为其他角色并行改动，非本角色所为） |
| `docs/specs/*`、`docs/board/*`、其他角色报告 | **未改** |
| `public/img/exp-ai.jpg` | **未改**（仅读取校验值） |
| `docs/canon/profile.md` 除 §3.1 首条外 | 未改（`git diff` 仅 +1 行） |
| `data/resume.json` 除 RMS `items[0]` 外 | 未改（`git diff` 仅 +4 行） |
| 依赖 / 端口 / 环境变量 | 无新增 |
| git commit / 服务重启 / 生产环境 | 未执行（HEAD 仍 `a88b830`） |

`git diff` 中文抽查（tracked 文件）：

```diff
diff --git a/data/resume.json b/data/resume.json
@@ -99,6 +99,10 @@
             "items": [
+              {
+                "label": "系统定位（FSC / ERP 对接）",
+                "text": "RMS 是与 ERP 系统对接、供 FSC（全国各大维修站）人员使用的系统，负责把返品流程中的登记判定结果发送给 ERP 系统。"
+              },
               {
                 "label": "主导 .NET → Java 全量重构（项目负责人）",
diff --git a/docs/canon/profile.md b/docs/canon/profile.md
@@ -66,6 +66,7 @@
+- **系统定位（FSC / ERP 对接）**：RMS 是与 ERP 系统对接、供 FSC（全国各大维修站）人员使用的系统，负责把返品流程中的登记判定结果发送给 ERP 系统。
```

`public/app.js` 因被 `.gitignore` 忽略，`git diff` 不显示；替代证据：改前基线副本（`%TEMP%\dsh-fe\app.js.baseline`，78036 B，SHA-256 `9dbd5511…43000af`，与改前 `.gz` 解压一致）与改后文件的 9 处 hunk 对比 + UTF-8 严格解码（U+FFFD=0）+ 行尾一致性检查（§3.1）。

---

## 7. 遗留问题与交接

1. **C2/C3/C4/C5 正式用例待测试员落地**：截至本报告生成时 `test/test.py` 仅有 C1 两条新断言（`test/test.py:719-723`；该文件由测试员并行修改，行号可能随其增补变化）。建议断言锚点：
   - `EXP_IMGS` 含 `'ai': '/img/exp-ai.jpg'`；`app.js` 含 `/AI/i`、`/RPA/i`、`/ERP/i` 与 `expTheme(item.proj.title)`；
   - `COVER_ARTS` 含 `ai:` 且 `window.__coverSvg('ai') !== window.__coverSvg('rms')`；
   - 真实页面 `/ai`（及 `?lang=en` / 切换语言后）`.exp-cover img` 的 `src` 顺序 = rms/ai/rpa/erp（en = rms/rpa/erp）、无重复；
   - `data/resume.json` 与 `docs/canon/profile.md` 含 FSC 句。
2. **C4 坐标断言（两列宽度差 ≤1px、同行高度差 ≤1px）** 需测试员用 Playwright/CDP 在真实页面实测；本角色只保证结构与 CSS 零改动、mirror 交替与封面子元素数正确。
3. **运行期探针为 `file://` + 内联载荷**，未经过真实 HTTP 服务与 `server.js` 注入路径；真实 E2E 由测试员在 3999（测试环境 3002）执行。本角色按约束未启动/未重启任何服务。
4. **`test/test.py` 兼容性人工核对（未执行测试套件，避免与测试员抢端口）**：
   - `test/test.py:719-723`（C1：`experience()` 无 `exp-metric`、无 近7年/1400h/9年）→ 实现满足；
   - `test/test.py:398`（`1400h` in app_src）→ 仍由 zh `stats` 提供，未回归；
   - `test/test.py:726`（en `~7 yrs` / `1,400h` / `9 yrs`）→ 仍由 en `stats` 提供，未回归；
   - `test/test.py:781-782`（CSS 含 `exp-metric`）→ `style.css` 未改，未回归。
5. **`public/app.js` 为运行时产物**：部署仍以 `public/app.js.gz` 为真源；下次服务启动 `unpackVendored()` 会用新 `.gz` 覆盖明文（字节相同）。
6. **视觉留证未入库**：4 张兜底 SVG 并排截图在 `%TEMP%\dsh-fe\arts.png`（836×660），按“只写负责文件”约束未放入 `docs/reviews/`；如需入库请由 lead/裁判决定。
