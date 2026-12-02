# 代码健康审查报告 · 2026-12-01

- **审查范围**：仓库根 `D:\project\Resume\.agents\worktrees\dsh-701d415d-f219`
- **基准**：HEAD = origin/main = `2c698e1`（v1.10.0 已上线）
- **性质**：只读审计，未改任何代码/spec/数据/测试，未 git commit/push
- **维度**：垃圾文件 + 死代码 + 注释质量 + 一致性 + 6 项 P2 复核
- **方法学说明（重要）**：`public/app.js` / `public/style.css` / `test/test.py` 三件明文虽被 git 跟踪，但其 `.gz` 才是线上真源（CI `gunzip -kf` 强制还原、`server.js` 启动解包）。经 SHA-256 比对，**三件明文与各自 `.gz` 内容已发散**（明文仍是 v1.10.0 前的旧 `.skill-card` 徽章墙实现，`.gz` 已是新 `.skill-table/.skill-row/.skill-chip` 行表实现）。因此本报告对 app.js / style.css / test.py 的死代码/注释/一致性结论**以 `.gz` 解压后的规范内容为准**（解压至 gitignored `tmp/canon/` 仅供审查，审查结束已清理），并把"明文与 .gz 发散"本身作为一项重大卫生问题列入。admin.js / admin.css / admin.html / server.js 无 `.gz`，明文即真源。

---

## 1. 垃圾文件清单

| # | 路径 | 现状 | 建议 |
|---|------|------|------|
| G1 | `public/app.js`（明文，被跟踪） | 与 `public/app.js.gz` 内容发散（SHA 不同；明文含旧 `.skill-card`，.gz 含新 `.skill-table`）。生产由 CI `gunzip -kf` 还原、不读明文，故明文纯属误导性死重 | **建议 `git rm --cached public/app.js`** 停止跟踪（`server.js` 启动自动从 .gz 解包生成），消除发散与误导（关联 P2-⑤） |
| G2 | `public/style.css`（明文，被跟踪） | 同 G1，与 `public/style.css.gz` 发散 | **建议 `git rm --cached public/style.css`**（同上） |
| G3 | `test/test.py`（明文，被跟踪） | 同 G1，与 `test/test.py.gz` 发散；明文断言仍为旧 `.skill-card`/组数=5/yoyo，对线上新标记会批量失败 | **建议 `git rm --cached test/test.py`**（CI 已 `gunzip -kf` 还原 .gz 为真测试） |
| G4 | `start.bat` | 工作区被改成全 CRLF，与已提交的 LF 版形成整文件 53 行伪 diff（`.gitattributes` 已声明 `*.bat text eol=crlf`，提交 blob 为 LF 规范态） | **建议 `git restore start.bat`** 丢弃工作区 CRLF 噪声；**切勿提交**（关联 P2-④） |
| G5 | `docs/reviews/` | 9 天累计 70+ 份过程产物（每日 auditor-start/-patrol、referee-start/-J1/-J3/-J4、security-start/-、test-report、failure-log、pause 等） | **保留**（审计轨迹，有意跟踪）；**建议定期归档**早期过程性 start/failure-log/pause 中间通知，减轻目录噪声 |
| G6 | （全仓扫描） | 未发现任何 `.bak` / `.tmp` / `.orig` / `~` / `.swp` / debug 残留；`tmp/` 与 `node_modules/` 已被 `.gitignore` 覆盖；`.dsh-project-memory/` 为运行时记忆（自动重建、已忽略） | **清洁**，无需处置 |

> 说明：G1–G3 不是传统意义的临时垃圾，而是"被跟踪的陈旧明文副本"——它们与真源 `.gz` 发散，是最值得处理的卫生问题（详见 P2-⑤）。

---

## 2. 死代码清单

| # | 位置 | 问题 | 建议 |
|---|------|------|------|
| D1 | `style.css`（规范）:64-66、:252 | `.nav-versions` / `.nav-ver` / `.nav-ver:hover` 三条规则 + 760px 媒体内 `.nav-versions{display:none}`：`navBar()` 自 C28 起不再输出这两个类（`test.py` C28 断言 `nav-versions not in app_src`），选择器在 DOM 中永不存在 | 删除这 4 条死 CSS（需 .gz 打包流程） |
| D2 | `style.css`（规范）:348 与 :454 | `.skill-row{grid-template-columns:148px 1fr}` 分别在 print-portrait(:348) 与 preview-portrait(:454) 单独声明，随即被 :362 / :465 同选择器的更完整声明（同列宽 + gap + padding + break-inside）整体覆盖，前两条冗余 | 删除 :348、:454 两条冗余声明（属 P2-② 子项；需 .gz 流程） |
| D3 | `admin.css`:267 | `.share-item + .share-item { }` 空规则体（什么都不声明），疑似遗留占位 | 删除该空规则（低风险，明文真源） |
| D4 | `admin.css`:40 | 令牌 `--dur-slow: 0.4s` 在 :root 定义，全文件无任何引用 | 删除或保留均可（低风险，明文真源） |
| √ | `app.js`（规范）:297 / :299 | 经核查 `FEATURE_ICONS` 在 :620 用于 baobao 项目项图标、`SOLID` 在 :912 用于图片 404 兜底——**均在用，非死代码** | 保留（记录此项排查） |
| √ | `app.js`（规范）:312 `COVER_ARTS` | 无 `about` 键，`svgArt('about')` 走图片分支、`__coverSvg('about')` 回落 `rms`——属有意回落，非遗漏 | 保留 |

---

## 3. 注释问题清单

| # | 位置 | 问题 | 建议 |
|---|------|------|------|
| C1 | `app.js`（规范）:1 | 头注"…（v1.3.0）"版本号过期，产品已是 v1.10.0 | 更新为 v1.10.0 或去掉版本号（需 .gz 流程） |
| C2 | `style.css`（规范）:1 | 同 C1，"（v1.3.0）"过期 | 同上（需 .gz 流程） |
| C3 | `app.js`（规范）:189-190 | 相邻两行重复注释"按当前语言取数据源"（:189 单行桩 + :190 带兜底说明），:189 冗余 | 删除 :189 桩注释（需 .gz 流程） |
| C4 | `admin.js`:154 / :160 / :174 | 三处"—— xxx 编辑（新增）——"中"（新增）"早已不是新增，措辞过期 | 去掉"（新增）"字样（低风险，明文真源） |
| C5 | `app.js`（规范）:869 | 注释"+20mm 缓冲（C21）"引用 C21（个人作品指标条款）形容打印缓冲，疑为 C23/C24 之误 | 核对修正条款引用（需 .gz 流程） |
| √ | 全仓 *.js / *.css | **未发现任何 TODO / FIXME / HACK / XXX 标记**；未发现被注释掉的代码块 | 清洁（记录此项排查） |
| ※ | `app.js`（规范）:822、:874 | 两处客户端 `console.log('[pv-long] …')` 进入线上产物（打印预览/beforeprint 时输出），属留在生产的调试输出（非注释，但属代码洁净度） | 评估移除或降级（需 .gz 流程）；当前对排障有用，低优先 |

---

## 4. 一致性问题清单

| # | 范畴 | 问题 | 建议 |
|---|------|------|------|
| K1 | CSS 令牌纪律（`style.css` 规范） | 约 12 处硬编码 `#fffdf8`（== `--surface`）出现在 :57/:68/:70/:79/:104/:133/:137/:138/:157/:158/:198/:215/:507 等，本可用 `var(--surface)`；页脚奶油色阶 :223 `#f6efe2` / :228 / :230 `#d9c9a8` / :234 `#cbb994` / :235 `#bfae8c` 无令牌定义；预览工具条 :430 `#e9e4da` / :501/:505/:507 亦硬编码 | 将 `#fffdf8`→`var(--surface)`；为页脚奶油色阶新增令牌；预览 chrome 视情令牌化。（注：:409-410 打印 `#fff !important` 与 rgba 阴影为有意/可接受）（需 .gz 流程） |
| K2 | 单一真相源（`app.js` 规范 :311） | `SOFT/INK/ACC/DEEP/CREAM` 五个 JS 色常量镜像 `style.css :root` 令牌值，二者无联动；令牌改色则 JS 漂移 | 内联 SVG 场景常见取舍；建议集中注释标注"须与 :root 同步"或抽公共（需 .gz 流程） |
| K3 | 缓存策略不一致 | `index.html` 加载 `/style.css`、`/app.js` **无 ?v=**（依赖 `server.js` 的 `Cache-Control: no-cache`）；`admin.html` 加载 `/admin.css?v=194`、`/admin.js?v=194` 手动版本号，且 `194` 与 `package.json` 1.10.0 解耦 | 统一策略；若保留 admin ?v=，将其与语义版本挂钩，避免升版忘改致旧后台缓存（低风险，明文 admin.html） |
| K4 | 注释风格混用 | `admin.js` 混用 `//`（变量行内说明）与 `/* */`（分节）；`app.js` 基本只用 `/* */` | 跨文件轻微不一，低优先 |
| K5 | 插画主题错配（`app.js` 规范 :406-423） | `COVER_ARTS.interest1` 标注"阅读思考"，却对应 `UI.interests[1]`="运动生活"；`COVER_ARTS.interest2`="运动健身" 对应 `UI.interests[2]`="摄影爱好"。JPG 在位时不显，一旦 `.interest-sport.jpg`/`.interest-photo.jpg` 404，回落 SVG 主题与标题相悖 | 对齐插画键与兴趣顺序（内容决策 + .gz 流程） |
| √ | 前后端命名对齐 | `server.js` 路由/API（`/api/data`、`/api/data/full`、`/api/login`、`/api/save`、`/api/upload`、`/api/interview`、`/api/interview/save`）与 `admin.js` fetch 调用逐一吻合 | 对齐良好（记录正面确认） |
| √ | 引号/缩进/分号 | `.js` 全用单引号、2 空格缩进、语句分号；`ICONS/GROUP_ICON/COVER_ARTS` 等常量为 UPPER_SNAKE、函数 camelCase，约定一致 | 一致（记录正面确认） |

---

## 5. 六项 P2 复核结论

### P2-① GROUP_ICON 原型链健壮性 —— **仍存在**
- 证据：`app.js`（规范）:275 `var GROUP_ICON = {…}` 为普通对象字面量；:644 `icon(GROUP_ICON[group] || 'chat')`，`group` 来自 `Object.keys(D.base.skills)`（数据键）。
- 风险：若某分组名为 `constructor`/`toString`/`hasOwnProperty`/`__proto__` 等原型链键，`GROUP_ICON[group]` 返回继承的方法（truthy）→ 跳过 `|| 'chat'` → 传入 `icon()` → `ICONS[fn]` 未命中 → 静默回落 `chat`，不崩溃但图标错。当前数据干净，故为潜在/低危。`ICONS`(:206,:294) 同理。
- 建议：改 `Object.create(null)` 或加 `hasOwnProperty` 守卫。**需 spec/流程（.gz 打包）**。

### P2-② style.css preview-mode 重复声明 —— **仍存在**
- 证据：`style.css`（规范）`@media screen` 预览块 :429-509（约 80 行）近乎逐条镜像 `@media print` 块 :313-403（约 90 行）；且媒体内 `.skill-row` 在 print-portrait 重复声明于 :348 与 :362、preview-portrait 重复于 :454 与 :465（前者被后者全覆盖）。
- 性质：WYSIWYG 预览需在屏幕端复刻打印版式，故镜像是有意为之，但任何打印版式改动须手工同步两处，维护负担高、易漂移。
- 建议：抽取共享规则组（零依赖无 PostCSS，需手工因子化）。**需 spec/流程（.gz 打包）**。

### P2-③ 4 个诊断脚本旧选择器 —— **仍存在**
- 证据：四个脚本仍以 `.skills .skill-card` 作**正向**选择器统计/检测元素：
  - `test/cdp-mobile-opacity.mjs:24,46`
  - `test/cdp-resize-blank.mjs:17,44`
  - `test/cdp-desktop-anim.mjs:25`
  - `test/cdp-tablet-opacity.mjs:20`
- 线上标记已无 `.skill-card`（`app.js` 规范 `skills()` 只输出 `.skill-table/.skill-row/.skill-chip`，`style.css` 规范无 `.skill-card` 规则）→ 这些脚本命中 0 元素 → **静默漏检**（脚本只数隐藏元素、不报错）。
- 对照：`test/cdp-skills.mjs` 与 `test/cdp-print.mjs` 已在 v1.10.0 同步更新（`.skill-row` 作正向、`.skill-card` 仅出现在 `oldEls===0` 否定断言），反证上述 4 个为漏网者。
- 建议：将 4 脚本中 `.skills .skill-card` 同步为 `.skills .skill-row`（及相关），改后 `node` 跑一遍确认阈值。**低风险-可直接修（明文 .mjs）+ 验证**。

### P2-④ start.bat CRLF 噪声 —— **仍存在**
- 证据：工作区 `.bat` 全 CRLF（53 处 CRLF、0 处单 LF），与已提交 LF blob 形成整文件 53 行伪 diff；`.gitattributes` 已有 `*.bat text eol=crlf`（提交侧规范化为 LF，检出转 CRLF）。噪声源于外部编辑器再次以 CRLF 存盘后被 git 直接比对。
- 建议：`git restore start.bat` 丢弃工作区噪声（**勿提交**）。**低风险-可直接修**。

### P2-⑤ 明文 app.js/style.css/test.py 仍被 git 跟踪 —— **仍存在，且升级为"内容发散"**
- 证据：`git ls-files` 确认三件明文仍被跟踪；`.gitignore` 虽列其为"运行时解包产物"，但因先于忽略前已入库，跟踪未解除。**SHA-256 比对证实三件明文与各自 `.gz` 内容已发散**：

  | 文件 | 明文(旧) | .gz(新/线上) | SHA 匹配 |
  |------|----------|---------------|----------|
  | app.js | skill-card×3 / skill-cards×1 / skill-badge×3 / skill-table×0 / skill-row×0 | skill-table×1 / skill-row×4 / skill-chip×2 / skill-card×0 | 否 |
  | style.css | skill-card×8 / skill-cards×6 / skill-table×0 / skill-row×0 | skill-table×6 / skill-row×34 / skill-chip×11 / skill-card×0 | 否 |
  | test.py | skill-card×8 / skill-table×0 / skill-row×0 | skill-table×6 / skill-row×19 / skill-chip×8 / skill-card×10(否定断言) | 否 |

- 生产安全性：CI（`deploy-prod.yml` / `deploy-test.yml` 的 `gunzip -kf` 步骤）强制还原明文为 .gz 内容；`ci-deploy.sh` 还有 20 秒重试健康检查（:138-153）。故**线上无误**。
- 危害面：① 仓库完整性——读者打开 `app.js` 看到的是 v1.10.0 前的旧实现，与线上不符，极易误导后续开发；② 本地开发——不经 CI `gunzip` 步骤直接 `node server.js` 时，`unpackVendored()`（`server.js:272-293）按"gz 比 js 新才覆盖"的 mtime 启发式判断，本工作区实测 `app.js.gz`(14:07) 早于 `app.js`(15:28) → **跳过解包 → 本地服务旧标记**；`admin.js exportHTML`(:663-678) 拉取 `/app.js` 内联导出，同样可能导出旧版。
- 建议：`git rm --cached public/app.js public/style.css test/test.py`（停止跟踪，`server.js` 启动自动解包生成），或重生明文对齐 .gz 后提交；二者皆改仓库结构，**需 spec/PR + 本地自验**。

### P2-⑥ CI Verify 出公网抖动 —— **仍存在**
- 证据：`deploy-prod.yml:25-34` "Verify deployment" 单发 `curl https://resume.zxz0608.com/ai`，`|| echo "000"` 后遇非 200 即 `exit 1`——公网瞬时抖动（DNS/连接超时/CDN 波动）即被判失败。对照 `deploy-test.yml:33-44` 验证用的是内网 `http://127.0.0.1:3002/ai`（稳）。
- 冗余性：`ci-deploy.sh:138-153` 已有 20 秒重试健康检查（命中 `127.0.0.1:$PORT/ai`），workflow 的公网 verify 既与之重叠又引入公网失败面。
- 建议：给公网 curl 加重试/退避；或删除该冗余公网步（部署脚本已内网验证）；或仿 test 改 `127.0.0.1:3000`（自托管 Runner 与生产同机时可直连本地）。属 CI 可靠性策略选择，**需 spec**。

---

## 6. 可就地修复项汇总

### 🟢 低风险-可直接修（明文真源文件 / 机械改动 / 无契约影响）
1. **`admin.css:267`** 删除空规则 `.share-item + .share-item { }`
2. **`admin.css:40`** 删除未引用令牌 `--dur-slow`（可选）
3. **`admin.js:154 / :160 / :174`** 去掉过时"（新增）"注释
4. **`start.bat`** `git restore start.bat` 丢弃 CRLF 工作区噪声（**勿提交**）—— 对应 P2-④
5. **P2-③** 4 个 `test/cdp-*.mjs` 将 `.skills .skill-card` 同步为 `.skills .skill-row`（及配套），改后 `node` 跑一遍确认阈值

### 🟡 需 spec（涉 .gz 打包流程 / 仓库结构 / CI 策略 / 内容决策）
- **P2-①** GROUP_ICON 原型链加固（.gz 流程）
- **P2-②** style.css preview/print 镜像块重构 + .skill-row 冗余声明清理（.gz 流程）
- **P2-⑤** 明文三件 `git rm --cached` 或重生对齐 .gz（仓库结构变更，需 spec/PR + 本地自验）
- **P2-⑥** deploy-prod.yml 公网 verify 加重试 / 改 localhost / 删冗余（CI 策略）
- **app.js/style.css 头注 v1.3.0→v1.10.0**、**app.js:189-190 重复注释**、**:869 C21 引用**（.gz 流程）
- **style.css 死 CSS** `.nav-versions/.nav-ver`（:64-66/:252）（.gz 流程）
- **style.css 硬编码色** `.skill-card` 区域 `.skill-row` 冗余外的 `#fffdf8→var(--surface)`、页脚奶油色阶令牌化（.gz 流程）
- **app.js:311** JS 色常量与 :root 单一真相源、**:406-423** 兴趣插画主题错配（.gz 流程 + 内容决策）
- **app.js:822/:874** 客户端 console.log 清理（.gz 流程）
- **admin.html** `?v=194` 与 package.json 版本解耦（缓存策略一致性）

---

## 附：问题计数

| 维度 | 计数 |
|------|------|
| 垃圾/卫生问题 | 5 项可操作（G1-G5）+ 1 项清洁确认（G6） |
| 死代码 | 4 项可操作（D1-D4）+ 2 项排除（√） |
| 注释问题 | 5 项（C1-C5）+ 2 项清洁确认（√）+ 1 项 console.log（※） |
| 一致性问题 | 5 项问题（K1-K5）+ 2 项正面确认（√） |
| P2 复核 | 6/6 仍存在；③④ 低风险可直修，①②⑤⑥ 需 spec |
| 可就地修-低风险 | 5 项 |
| 可就地修-需 spec | 约 10 项 |

**最高优先级建议**：P2-⑤（明文三件与 .gz 发散，仓库完整性与本地开发隐患）与 P2-③（4 诊断脚本静默漏检技能区）——前者需 spec/PR 治本，后者可即刻低风险同步选择器。
