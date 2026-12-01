---
spec_version: 2
hash_scope: sections_1_8_a_normalized
spec_revision: 2
status: accepted
sign_prompt: "刚才的说明可能造成误解：spec 已暂停并修订为 rev 2（C3 = 逐字恢复 v1.9.1 文件尾部 L319-511，含 C19 打印优化 + 打印宽度钉死 10mm/4mm + pv-long 块；C1/C2/A1-A6 不变）。是否要签约？如果需要签约，请发送“签约”两个字才可以；不发送“签约”两个字，我不会开始编码。只发送这两个字，不要加标点、引号或其他内容。"
sign_requested_at: "2026-11-30T17:16:00+08:00"
signed_by: "xianzhe-zhao"
signed_at: "2026-12-01T08:07:07+08:00"
sign_quote: "签约"
sign_hash: "c0bbe120388321fa5f4a73865b6d9cefd76d250d1382c703a41e8e65bc24f4b0"
confirmed_clauses: "C1,C2,C3,C4"
decisions: "R1=三个全修（含恢复 v1.9.1 预览/打印 CSS）；R2=「无反应」用户实际路径=只选过一次方向（双预览条场景作为同类潜伏缺陷一并修复）；R3=版本 1.9.3（package.json 1.9.2 递增）；变更类型=bug；执行形态=团队（必派代码安全员/监察员/裁判员/测试员）；目标管理=已启用（tree-d1399b0770a1fdf5）"
accept_prompt: "刚才的说明可能造成误解：是否需要验收？如果需要验收，请发送"验收"两个字才可以；不发送"验收"两个字，不会进入 PR。只发送这两个字，不要加标点、引号或其他内容。"
accept_requested_at: "2026-12-01T12:00:33+08:00"
accepted_by: "xianzhe-zhao"
accepted_at: "2026-12-01T12:19:08+08:00"
accept_quote: "验收"
accept_commit: "f482c49"
accepted_items: "A1,A2,A3,A4,A5,A6"
---

# 2026-11-30 首访冻结 + 导出 PDF 无响应 + 预览样式丢失修复 — spec 契约

> 本文件是需求的唯一事实来源。`status` ∈ {draft, signed, paused, accepted}；签约唯一判定：用户消息 `strip()` 后严格等于"签约"；验收唯一判定：严格等于"验收"。
> 方案分析产出物：`docs/reviews/2026-11-30-fix-hero-freeze-analysis.html`（C9 硬约束，含选项/推荐/决策树/理由标记）。

---

## 1. 背景与目标（what & why）

用户 2026-11-30 反馈两个生产缺陷（附截图）：① 页面打开后处于半加载状态（hero 区动画冻结、一闪一闪后停在中间态，刷新才好，首访用户看到的就是这个状态）；② 点「导出 PDF」按钮没有反应。

CDP 探针（本地 + 生产只读）实证三根因：① resize 400ms 防抖调 killAnims+initAnims（app.js L1128-1133），杀掉进行中的 hero 入场补间且重建后不重放（ScrollTrigger once:true）→ .hero-chips opacity 冻结 0.5865；② openPrintPreview（app.js L753-800）每次调用都追加新 #previewBar 且 getElementById 只绑第一个 → 不关预览重选方向出现第二个条，其「导出 PDF」无监听（生产实测打印调用增量 0）；用户实际路径（只选一次方向）的「无反应」体感来源是无样式预览条中描述文本与按钮混排（真实鼠标点描述文本无反应、点真按钮正常）；③ git 中 public/style.css 自 b748b6f 起即陈旧（v1.7.x 时代，368 行）；v2.0.0（57e9a0f）从该陈旧 raw 重新生成 style.css.gz，丢失 v1.9.1（a69a760）文件尾部 L319-511（C19 打印优化 + 打印宽度钉死 10mm/4mm + pv-long 预览块，约 14KB），且 v2.0.2（d6fc4c7）只恢复 app.js.gz/test.py.gz 未恢复 CSS → 预览无样式（工具条 position:static 落页底 17184px、导航栏未隐藏）、动画残留 opacity 泄漏、导出 PDF 变 3 页且末页泄漏工具条文本。

目标：三个全修（用户确认）——首访不再冻结；预览条幂等且导出必响应；恢复 v1.9.1 预览/打印 CSS（顶部工具条 + 210/297mm 纸张 + 打印宽度钉死 10mm/4mm + 打印隐藏工具条 + PDF 回到 1 页）；既有全量回归不修坏。版本 1.9.3（package.json 1.9.2 递增，用户确认）。

### 需求澄清记录（Step 1 产出，签约时展示给用户确认）

- **原始需求**（用户原话，2026-11-30，附截图）：「页面在打开了之后处于截图1的状态。感觉是没有加载完全的感觉。页面还会一闪一闪的然后停止在这个页面状态中。刷新之后是好的。但是如果是有人第一次访问这样的状态还是简历的页面肯定是不可以的。」「还有上次修复的点击了导出PDD的按钮之后 没有反应。修复他」
- **优化后需求**：修复生产环境 /ai 页三个缺陷——① 首访页面卡在半加载状态（hero 动画冻结）；② 点「导出 PDF」无反应；③ 打印预览无样式（v2.0.0 丢失的 CSS）导致预览体验差且导出 PDF 变 3 页——要求：首访完整加载、预览所见即所得、导出 PDF 恰好 1 页、既有功能不修坏。

- **用户问答（分轮决策清单）**：

  - **R1**：查验 生产只读探针 O/P/Q2 复现三根因（resize 重初始化冻结 hero-chips opacity 0.5865；双预览条第二按钮无监听 printCalls 增量 0；pv-long CSS 块被 v2.0.0 删除未恢复，预览条落页底 17184px 且 PDF 3 页）。据此提问：修复范围是否三个缺陷全修（含恢复 v1.9.1 预览/打印 CSS）？用户答：三个全修。

  - **R2**：查验 生产真实鼠标点击探针 Q2（只选一次方向的用户实际路径）：点真正的「导出 PDF」按钮打印调用 1 次（正常），点描述文本「所见即所得：导出 PDF = 一整张长页…」无反应——无样式预览条中描述文本与按钮混排是「无反应」的体感来源；双预览条场景（不关预览重选方向）同样复现无反应。据此提问：「无反应」是否指只选过一次方向的路径（而非重选方向出现双预览条）？用户答：只选过一次方向。

  - **R3**：查验 package.json 当前版本 1.9.2（commit 序列曾到 2.0.2，用户以 package.json 为基准）。据此提问：本次修复版本号定为 1.9.3（SemVer patch）是否可以？用户答：1.9.3。

- **用户约束（裁判员规则源）**：全局 AGENTS.md——简体中文回复；单轮读图 ≤4 张；停进程先告知；ship-it 9 步不跳步；AI 禁止合并 PR；模糊授权按最窄解释；测试从契约派生；核销机器校验；执行者≠裁定者。项目约束：零依赖（不引入任何前端库）；大文件提交模式（仅提交 .gz，显式 git add，防火墙 >36KB 上传拦截）。
- **决策展示记录**：① 修复范围=三个全修（用户确认）；② 「无反应」路径=只选一次方向（用户确认，双预览条作为同类潜伏缺陷一并修复）；③ 版本=1.9.3（用户确认）；④ 执行形态=团队模式（主脑判定，多文件 + 测试扩展，签约时可否决）；⑤ 目标管理=已启用（tree-d1399b0770a1fdf5）。
- **四零件清晰度自评**：角色 高（前端开发）、任务 高（三处定点修复，已列清单）、背景 高（三根因均有探针实证）、要求 高（首访完整/预览所见即所得/PDF 1 页/不修坏，均可验证）。四零件均为高，进 Step 2。

## 2. 方案自审（怎么做）

- **复用盘点**（实际查过，worktree 现状）：
  - `public/app.js`（1152 行）：resize 处理器 L1116-1134（killAnims+initAnims 400ms 防抖 L1128-1133 → **移除**，保留断点淡变 L1119-1127）；openPrintPreview L753-800（每次 appendChild 新 #previewBar L767-774 + getElementById 绑定 L775-776 → **幂等化**：建条前移除旧条 + 条内引用绑定）；closePrintPreview L802-809 / exportPdf L811-815 / beforeprint-afterprint L828-842 / killAnims L845-850 / initAnims L1033 → 保留
  - `public/style.css`（368 行，陈旧 v1.7.x 版）：L1-318 与 v1.9.1 逐字一致（实测）；L319-368（50 行）为旧版尾部 → **替换为 v1.9.1 L319-511（193 行）逐字**（含 C19 打印优化、打印宽度钉死 #app 10mm + 内容 4mm、pv-long 预览块；提取基准 git show a69a760:public/style.css.gz gunzip，存 tmp/css_v191_clean.bin，CRLF 保留）
  - `test/test.py`（全量静态断言框架）→ 增 C1-C4 静态用例
  - `test/cdp-print.mjs`（CDP 基础设施：Chrome 启动/attach/printToPDF/MediaBox 正则）→ 增 C1-C4 CDP 用例
  - 探针证据（tmp/，gitignore 不入库）：L/K/M（本地）+ O/P/Q2（生产只读），关键数值已转录进第 1 节
- **决策：A 复用**——不改系统形态（纯 Node + vanilla JS + JSON + 零依赖），三处定点修复。理由：v1.9.1 的 pv-long 块有生产验收先例（2026-11-27 验收 A1-A5），逐字恢复回归面最小；选项 B（重写预览 CSS）与选项 C（重新设计预览交互）否决，详见方案分析产出物 `docs/reviews/2026-11-30-fix-hero-freeze-analysis.html`（决策树：选项 A 推荐 / B 无收益回归风险 / C 超范围）。
- **影响面**（影响面分析用 grep，精度有限）：
  - 页面：单版本页 /ai（首访动画/预览/导出/Ctrl+P）；旧 URL /it /test /erp 302 重定向到 /ai，行为一致；/admin 不受影响（无打印入口）
  - 接口/调用方：无变化（6 个 API 端点全部不动）
  - 表/字段：resume.json / interview.json 不动
  - 配置/缓存/端口：无新端口、无新依赖
- **入口清单**：导航栏打印按钮（class="nav-print js-print" id="printBtn"）；hero 区打印按钮（class="btn ghost js-print"）；C13 版式选择对话框（竖版/横版）；#previewBar 工具条（导出 PDF/关闭预览）；直接 Ctrl+P
- **兼容性**：屏幕布局零影响（新规则全部在 preview-mode / @media print 内或打印流程内）；首访动画行为变化：resize 不再重初始化动画（本修复目标）；导出 HTML 产物随内联代码自动获得新行为
- **成本预算**：无（无 LLM/付费 API/新依赖）
- **安全增量**：无新增依赖、无新外部输入面（纯前端静态资源变更，增量检查通过）
- **测试策略**：
  - `test/test.py` 静态断言：C1 resize 处理器无 killAnims/initAnims、C2 openPrintPreview 含旧条移除 + 条内绑定、C3 style.css 尾部（L319-511）与 a69a760 逐字一致、C4 .gz 往返 + 既有全量回归
  - `test/cdp-print.mjs` CDP 真实 Chrome：C1 resize 后 .hero-chips opacity 到达 1、C2 预览条幂等 + 真实点击 printCalls+1、C3 预览态工具条 fixed/导航隐藏/body 794px±2 + printToPDF 1 页 + PDF 无工具条文本、C4 Ctrl+P 1 页长页
  - 触及核心页面（/ai 同页面）→ 核心功能回归：test/test.py 全量 + cdp-print.mjs 全量
  - 视觉终审：用户按 A1-A6 检查预览与导出 PDF
- **执行形态/角色矩阵**：形态 2（中改：双文件 + 测试扩展 + 部署测试系统）；必派：代码安全员、监察员、裁判员、测试员；按需：无；未启用：需求分析师（Step 1 澄清已由主脑完成并经用户确认，契约互审由主脑+监察员+裁判员 ≥1 轮补足）
- **闸门**：开工前 `check_roles.py --stage start` 退出码 0；改契约先 `status: paused` + pause 记录 + `--stage pause`；签约 `--stage sign`；核销 `--stage verify`；验收 `--stage accept`

### 文件边界

- Step 2: docs/specs/2026-11-30-fix-hero-freeze-print-export.md、docs/reviews/2026-11-30-fix-hero-freeze-analysis.html、docs/reviews/2026-11-30-pause.md、docs/reviews/2026-11-30-retrospective.md
- Step 3: public/app.js.gz、public/style.css、public/style.css.gz、test/test.py.gz、test/cdp-print.mjs
- Step 4: test/test.py.gz、test/cdp-print.mjs、docs/reviews/2026-11-30-test-report.md
- Step 5: docs/specs/2026-11-30-fix-hero-freeze-print-export.md
- Step 7: CHANGELOG.md、package.json

**流程规则（P1..Pn，一行一条；不得占用 C 编号）**：

- **P1** 变更类型 = bug → Step 3 先红后绿：先交失败测试（当前生产代码复现三缺陷：chips 冻结 0.5865 / 双预览条第二按钮 printCalls 增量 0 / 预览条 position:static + PDF 3 页）证明缺陷可复现，再编码转绿。
- **P2** 大文件提交模式：`public/app.js.gz` 与 `test/test.py.gz` 用 gzipSync 重新生成后提交；raw `app.js`/`test.py` 在 git 中为陈旧跟踪文件，本次仅提交 .gz；raw `style.css` 为规范文件，与 `style.css.gz` 一并提交；提交时显式 `git add` 白名单文件，禁止 `git add -A`（防火墙 >36KB 上传拦截）。
- **P3** CSS 恢复基准 = `git show a69a760:public/style.css.gz` gunzip 后内容（v1.9.1），恢复范围 = 文件尾部 L319-511，逐字恢复不改写；恢复后 printToPDF 仍 3 页时先定位根因再核销（C3 失败行为）。

## 3. 技术蓝图（按涉及领域填，不涉及写"无变更"）

- **前端**：
  - `public/app.js`——① resize 处理器（L1116-1134）：删除 `clearTimeout(resizeAnimTimer); resizeAnimTimer = setTimeout(function(){ killAnims(); initAnims(); }, 400);` 块（L1128-1133），保留断点跨越 #app opacity 淡变（L1119-1127）；理由：hero 入场一次性、section ScrollTrigger once:true + immediateRender:false（元素默认可见）、ScrollTrigger 自带 resize 刷新，重初始化只杀不补（冻结根因）。② openPrintPreview（L753-800）：建条前 `var old = document.getElementById('previewBar'); if (old) old.remove();`（幂等）；事件绑定改用条内引用 `bar.querySelector('#pvExport')` / `bar.querySelector('#pvClose')`（防同 id 多元素只绑第一个）。
  - `public/style.css`——当前 L319-368（50 行）替换为 v1.9.1（a69a760）L319-511（193 行）逐字（等效整文件与 a69a760 一致，CRLF 保留；基准 tmp/css_v191_clean.bin）：① C19 打印优化（竖版封面图定高 240px、about/skills 压缩、.footer break-inside avoid）；② 分页规则（section 标题块不拆分、小卡片不拦腰截断、item 允许跨页）；③ 竖版单列/横版双列布局（C15）；④ 打印宽度钉死（#app margin 0 10mm + 内容 4mm padding，即纸边到内容左右 30mm）；⑤ @media screen 预览镜像（html.preview-mode 背景 #e9e4da + 隐藏 .navbar/.nav-sensor/.nav-burger/.nav-panel/.nav-panel-overlay/.hero-actions/.hero-bg/.hero-veil；body.preview-on 纸张 210/297mm + 26/16mm 白边 + 阴影；html.preview-mode * 强制 opacity 1/visible/transform none；#previewBar fixed top 0 z-index 100 + .pv-btn 胶囊）；⑥ html.pv-long * transition none（测高读稳定终值）；⑦ @media print（pv-long body 210/297mm + 26/16mm + 打印隐藏 #previewBar）。UI 断言点：预览态 #previewBar computed position=fixed top=0、.navbar display=none、body 宽 210mm≈794px±2（竖版）、printToPDF 恰好 1 页。
  - 与旧 C15 规则（html.print-portrait body 178mm，L357）的冲突由选择器特异性解决：pv-long 规则类更多 + !important，实测覆盖（探针 P 已验证旧规则生效路径）。
- **后端**：无变更
- **数据库**：无变更
- **环境依赖**：无变更

## 4. 非目标（out of scope）

- 不做：重写预览/打印 CSS（选项 B 否决：v1.9.1 块已验收，重写=无收益回归风险）
- 不做：重新设计预览交互（选项 C 否决：用户已验收 v1.9.1 交互形态）
- 不做：改 C13 版式对话框、C17 双按钮绑定、C18 图片等待逻辑（承接不变）
- 不做：屏幕布局改动（新规则全部在 preview-mode / @media print 内或打印流程内）
- 不做：改 API 契约、数据模型、路由、鉴权、/admin
- 不做：移动端纸张溢出优化（210mm 宽于手机屏 = v1.9.1 既有行为，横向滚动）
- 不做：引入任何前端依赖（零依赖约束不变）

## 变更类型（5 轨道 + spike 特殊态，决定 Step 3/4 检查项与步骤序列）

- **bug**：修三个生产缺陷（首访冻结 / 导出无反应 / 预览样式丢失）。Step 3 先交失败测试（先红后绿）；Step 4 失败测试转绿才算修好。

## 5. 契约条款（C1 / C2 / C3 / C4）

### C1 resize 不再重初始化动画（修首访冻结）

- **前置条件**：/ai 页面加载完成，initAnims 已执行（hero 入场动画进行中或已完成）
- **后置条件**：resize 事件处理器（含 400ms 防抖窗口）不再调用 killAnims/initAnims（静态断言：app.js resize 处理器内无 killAnims/initAnims）；CDP 实测：加载后 5s 内触发 ≥3 次 resize，.hero-chips computed opacity 到达 1（不冻结在 0.5865）；initAnims 调用计数不随 resize 增长（仅 render 重渲染时调用）；断点跨越（1000/760/560）#app opacity 淡变（0.3s）保留
- **失败行为**：无 JS 运行时失败路径（纯代码删除）；若移除后出现跨断点 opacity:0 残留（原 C6 补充担心的场景）→ 探针复现后单独处理（设计保证：fromTo+immediateRender:false 元素默认可见，matchMedia 仅 prefers-reduced-motion 条件不随 resize 重执行）
- **不变式**：ScrollTrigger 自带 resize 刷新处理触发器位置更新；hero 入场一次性；不新增依赖

### C2 openPrintPreview 幂等（修导出无反应）

- **前置条件**：用户点任一 .js-print 按钮并在 C13 对话框选择方向（可能不关预览重选方向）
- **后置条件**：任意次选择方向后 DOM 中 #previewBar 恰好 1 个；全页 id="pvExport" 元素 ≤1 个；该条内 #pvExport 真实鼠标点击 → window.print 被调用（CDP monkeypatch 计数 +1）；重选方向 = 更新方向与动态 @page，不叠条
- **失败行为**：预览已打开时再选方向 → 移除旧条重建，不出现第二个条；exportPdf 图片等待（C18 承接）与 afterprint 清理（C24 承接）不变
- **不变式**：事件绑定用条内引用（bar.querySelector）而非全局 getElementById（防同 id 多元素只绑第一个）；工具条文案（pv-title/pv-sub/两按钮）不变

### C3 逐字恢复 v1.9.1 CSS 尾部 L319-511（修预览无样式 + PDF 3 页）

- **前置条件**：当前 style.css 为陈旧 v1.7.x 版（368 行）；v2.0.0（57e9a0f）从该陈旧 raw 重新生成 style.css.gz，丢失 v1.9.1（a69a760）L319-511（C19 打印优化 + 打印宽度钉死 10mm/4mm + pv-long 块）；v2.0.2（d6fc4c7）只恢复 app.js.gz/test.py.gz
- **后置条件**：style.css L319-511（文件尾部 193 行）逐字恢复 v1.9.1（a69a760）（静态断言：自 `/* 竖版封面图定高 240px` 至文件尾与 a69a760 gunzip 后逐字一致；等效整文件与 a69a760 一致，CRLF 保留；内容 = C19 打印优化 + 打印宽度钉死 10mm/4mm + pv-long 预览块，明细见 §3）。CDP 实测：预览态 #previewBar computed position=fixed top=0、.navbar display=none、body 宽 210mm≈794px±2（竖版）；printToPDF 恰好 1 页；PDF 文本不含「打印预览/关闭预览/所见即所得」
- **失败行为**：恢复后 printToPDF 仍 >1 页 → 先定位根因（动态 @page 注入时序/高度测量/旧 C15 178mm 规则覆盖）再核销，不得带病核销
- **不变式**：文件尾部与 a69a760 逐字一致（git show 对比）；与旧 C15 规则（html.print-portrait body 178mm）的冲突由选择器特异性解决（pv-long 规则类更多 + !important）

### C4 既有全量回归（不修坏）+ Ctrl+P 路径不受影响

- **前置条件**：C1-C3 已实现，.gz 已重新生成（gzipSync level 9，gunzip 往返一致）
- **后置条件**：test/test.py 全量 PASS（3999 端口自启服务器）；test/cdp-print.mjs 既有 C13/C14/C15/C17/C18/C19-C26 断言全量 PASS；直接 Ctrl+P（beforeprint 注入竖版长页）仍输出 1 页长页，与修复前一致；package.json 无新增第三方依赖
- **失败行为**：任一断言 FAIL = 本条不通过，修复后重跑
- **不变式**：API 契约（端点/参数/返回/错误码）与 1.9.2 完全一致；零依赖约束不变；raw app.js/test.py 为陈旧跟踪文件，仅提交 .gz（P2）

## 6. 验收标准（用户逐条打勾）

> 验收唯一判定：用户消息只含"验收"两个字。测试环境：http://localhost:3002（test 分支 CI 部署后）或本地 3999（test.py 自启）。

- [x] A1 首访 /ai 不再卡半加载：hero 区完整显示（chips 全透明度），无闪烁后冻结；窗口 resize 后页面仍完整
- [x] A2 选竖版 → 预览：顶部固定工具条（标题 + 导出 PDF + 关闭预览）、210mm 纸张 + 白边 + 阴影、导航栏隐藏、页面底部无裸文本
- [x] A3 点「导出 PDF」→ 打印对话框 → 另存为 PDF：恰好 1 页，内容自首屏到页脚完整，无工具条文本（无「打印预览/关闭预览/所见即所得」）
- [x] A4 不关预览重选方向：不出现重复工具条，「导出 PDF」仍可点且生效
- [x] A5 关闭预览后页面恢复正常：屏幕布局/动画不受影响
- [x] A6 直接 Ctrl+P（不走预览）仍输出 1 页长页（竖版）

## 7. 边界与异常

| 场景 | 期望表现 |
|---|---|
| 冻结态（修复前旧会话）打开预览 | html.preview-mode * opacity 1 !important 兜底，预览完整（防御性规则，修复后不再出现冻结态） |
| 封面图 404 / 加载失败 | C18 承接：onerror 注入内联 SVG 占位，PDF 无空白封面 |
| 移动端纸张溢出（210mm 宽于屏宽） | v1.9.1 既有行为（横向滚动），本次不扩大范围 |
| 浏览器差异（非 Chrome/Edge） | 基线 Chrome/Edge；其他浏览器不支持自定义 @page 尺寸时降级系统分页（不保证 1 页），预览与导出仍同源 |
| afterprint 未触发（极端浏览器） | 下次预览/打印覆盖为新状态，屏幕布局零影响（C24 承接） |
| 恢复 CSS 后 PDF 仍 3 页 | C3 失败行为：先定位根因再核销，不得带病核销 |
| 英文页面预览/导出 | 对话框与工具条文案 C13 既有，机制与语言无关 |

## 8. 三问完整性检查 + DoR（不过不得开工）

- [x] ① **取值范围**：方向枚举 {portrait, landscape}；#previewBar 数量 = 1；纸张宽 210mm（竖版）/297mm（横版）；白边 26mm 上下/16mm 左右；PDF 页数 = 1；hero-chips opacity 终值 = 1；版本 = 1.9.3
- [x] ② **状态流转**：加载 → hero 入场（一次性）→ resize（仅断点淡变，不重初始化）；对话框 关闭→打开（点 .js-print）→选方向→预览（幂等：重选=更新）→「导出 PDF」（图片等待→window.print→afterprint 清理）/「关闭预览」（清理）；Ctrl+P：beforeprint（注入+同步测高）→打印→afterprint（清理）
- [x] ③ **生成逻辑**：PDF 由浏览器打印引擎生成（动态 @page 210/297mm × 总高+20mm，margin 0）；预览与打印同源 CSS（仅媒体不同）；工具条屏幕 fixed 可见/打印隐藏；总高 = body.scrollHeight 稳定轮询（连续 3 次相同或 4s 超时）

**DoR 自检**：需求无歧义 ☑（用户确认三个全修 + 版本号）、技术可行 ☑（修复已探针验证：chips→1；v1.9.1 块有生产验收先例）、影响面已盘 ☑

---

## 9. 核销记录（Step 5 填写，PR 里引用）

| 条款 | 用例名 | 用例文件 | 结果 | 路径真实性 |
|---|---|---|---|---|
| C1 | C1* resize 不重初始化动画（hero-chips opacity 到达 1） | test/cdp-print.mjs | ✅ | 机器 |
| C2 | C2* 预览条幂等且导出可点（#previewBar 恰好 1 个，printCalls+1） | test/cdp-print.mjs | ✅ | 机器 |
| C3 | C3* v1.9.1 CSS 尾部恢复（打印宽度钉死 + pv-long，与 a69a760 逐字一致） | test/test.py | ✅ | 机器 |
| C3 | C3* printToPDF 恰好 1 页且无工具条文本 | test/cdp-print.mjs | ✅ | 机器 |
| C4 | C4* 全量回归 PASS（test.py + cdp-print 既有断言） | test/test.py | ✅ | 机器 |

- 测试报告：docs/reviews/2026-11-30-test-report.md
- 测试证据：每个测试文件记 `path/pre_sha256/post_sha256/run_started_at/run_finished_at`；运行窗口内测试文件不得变更。
- 审查报告：`check_roles.py --stage start|pause|sign|verify|accept` 退出码 0；报告含 `spec_revision`/`spec_hash`/`汇总来源`。
- 核销率：5/5（Step 5 回填完毕）
- 分级回归：核心功能回归（/ai 同页面）——test/test.py 全量 + test/cdp-print.mjs 全量实跑 EXIT=0

> 每行必须有用例名、用例文件、结果 ✅、路径真实性；用例名必须在用例文件中出现，报告里同名 ±2 行内必须有 PASS/通过/✅。
> **SKIP 必须退出码 2**；退出码 0 + SKIP = 假绿，FAIL。
> 裁判员 J3/J4 结论不占本表行，由 `check_roles.py` 校验报告文件；裁判员 PASS 不替代用户验收与机器校验。
