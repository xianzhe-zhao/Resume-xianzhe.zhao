# 前端自测报告：admin 可视化简历编辑器（issue #36）

- 角色：前端开发（frontend-dev）
- 关联 spec：`docs/specs/2026-12-11-admin-resume-editor.md`（spec_revision 1，status: signed）
- 关联 issue：#36（admin 重新设计：左表单编辑 + 右 A4 白纸实时预览）
- 报告生成时间：2026-12-11T14:50:00+08:00
- 报告修订：rev3（2026-12-11 14:50）——用户验收收尾「编辑区与预览均不再渲染并行说明（parallel）」后回归重跑，更新运行时间窗 / 断言证据 / 行号
- 自测结论：**76 / 76 断言通过，退出码 0，全程无未捕获 JS 异常**；验收调整专项校验 **15 / 15 通过**

> 说明：本报告是 Step 3 编码后的**开发自测证据**，不是 Step 4 的正式测试套件（正式用例由测试员在 `test/test.py` 中实现）。自测脚本、完整日志、截图均落盘可复核。

---

## 1. 自测环境

| 项 | 值 |
|---|---|
| 操作系统 | Windows（DSH 会话工作区：`D:\project\Resume\.agents\worktrees\dsh-ff720e92-7906`） |
| Node.js | **v26.13.1** |
| 浏览器 | Google Chrome（`--headless=new`），路径：`C:\Program Files\Google\Chrome\Application\chrome.exe` |
| 自动化方式 | **原生 CDP**：脚本用 Node 内置 `WebSocket` 直连 Chrome 的 `--remote-debugging-port=0` 输出地址，`Target.createTarget` + `Target.attachToTarget` 后通过 `Runtime.evaluate` / `Page.*` / `Emulation.*` / `Fetch.*` 驱动；**零依赖，不使用 puppeteer / playwright** |
| 测试服务器 | 仓库当前 `server.js`（真实后端，已含 `GET /api/source-info`、`GET /api/backups`、`POST /api/restore`、保存前自动备份），主 E2E 端口 **3997**，专项校验端口 **3996**，`ADMIN_PASSWORD=testpass123` |
| 数据隔离 | 脚本先把 `server.js` + `public/` + `data/` 复制到系统临时目录再启动，**绝不写仓库 `data/resume.json`**（运行前后仓库数据文件 mtime 不变） |
| 视口 | 1440×900（响应式断言切换到 800×900 后恢复） |
| 断言方式 | 坐标断言（`getBoundingClientRect`）+ DOM 断言 + localStorage 断言 + 文件断言（临时副本）+ 接口断言（拦截 `Fetch.requestPaused` 检查请求中禁用 / 读取保存 payload / 注入 400 响应验证失败路径） |

---

## 2. 命令与结果

```powershell
cd D:\project\Resume\.agents\worktrees\dsh-ff720e92-7906
node tmp/frontend-e2e.mjs
```

- **退出码：0**
- **断言统计：通过 76 / 失败 0 / 总计 76**
- 完整输出（UTF-8 无 BOM）：`tmp/frontend-e2e.log`（129 行，5537 字节）
- 本次重跑原因：用户验收收尾（编辑区与预览均不再渲染「并行说明」`parallel`）后的回归验证
- 运行后端口释放：3997 / 3996 / 3995 均无监听；测试服务器与 Chrome 进程由脚本 `process.on('exit')` 兜底清理；临时目录自动删除

验收调整专项校验（独立脚本，不并入上面的 76 断言）：

```powershell
node tmp/frontend-experience-check.mjs
```

- **退出码：0**
- **断言统计：通过 15 / 失败 0 / 总计 15**（详见 §9）
- 完整输出（UTF-8 无 BOM）：`tmp/frontend-experience-check.log`（30 行，1924 字节）

---

## 3. 运行时间窗（本次实际重跑）

| 脚本 | started_at（+08:00） | finished_at（+08:00） | 耗时 | exit_code |
|---|---|---|---|---|
| `tmp/frontend-e2e.mjs`（76 断言） | **2026-12-11T14:47:47+08:00** | **2026-12-11T14:48:09+08:00** | 约 22 秒 | 0 |
| `tmp/frontend-experience-check.mjs`（15 断言） | **2026-12-11T14:48:55+08:00** | **2026-12-11T14:49:10+08:00** | 约 15 秒 | 0 |

> 时间窗在两个日志的首尾均有记录（`# started_at:` / `# finished_at:` / `# exit_code:`）。

---

## 4. 断言摘要（按 C 条款分组）

总计 76 项：C1×7、C2×4、C3×3、C4×7、C5×7、C7×10、C8×2、C9×5、C10×7、C11×6、C12×9、C14×2、§7 边界×2、其他×5。
本次验收调整**没有任何断言依赖「并行说明」字段**，因此 76 项断言无需做语义等价调整，重跑全部通过。

### C1 左右分栏布局（7 项，坐标断言）
- 编辑区（`#editPane`）与预览区（`#previewPane`）同时存在且宽高 > 0
- 左右并排：`editPane.x < previewPane.x` 且两者 `y` 偏差 < 2px（同一水平线）
- 左栏实测宽 **430.0px**（±6px 内）
- 预览区宽度 > 编辑区宽度 × 1.5
- 视口 800×900（<900px）时预览区在编辑区下方（`preview.y ≥ edit.y + 100`，两者 x 相同）
- 恢复 1440×900 后回到左右分栏
- 登录成功后渲染编辑器 + 预览（9 区块）

### C2 表单分区编辑（4 项，DOM 断言）
- `.edit-group` 恰好 **7** 个
- 分组顺序固定：个人信息 / 当前版本专属 / 工作经历 / 教育 / 技能 / 项目 / 荣誉证书
- 6 个共享分组标题含「所有版本共享」
- 版本分组标题含「当前版本专属」
- 注：本次验收调整后「工作经历」分组的公共字段输入为 5 个（公司/职位/时间段/地点/服务范围），7 组数量与顺序不变（专项校验 §9 覆盖）

### C3 实时预览（3 项，输入断言）
- 改 `#base_name` → 预览 `.paper-name` 在 **≤300ms** 内同步（实测约 50ms，脚本内防抖 30ms）
- 改 `#ver_summary` → 预览 `.paper-summary` 在 ≤300ms 内同步
- 预览前后 `data/resume.json`（临时副本）mtime 不变 → 预览只读内存，不写文件

### C4 四版本切换（7 项，切换断言）
- 顶部 4 个 `.ver-tab[data-ver]`：ai / fullstack / erp / pm
- tab 文案严格等于 `versions[key].label`（AI 开发 / 全栈开发 / ERP 实施 / 项目管理）
- 切到 fullstack：`#ver_title` 变为 `versions.fullstack.title` 且不同于原值
- 共享字段 `#base_name` 切换后不变（仍为编辑中的值）
- 预览「基本信息」中的求职意向随版本变化
- 版本分组徽标跟随当前版本（`versions.fullstack.label`）
- 切回 ai 后专属字段恢复为 `versions.ai.title`

### C5 A4 白纸简历模板（7 项，DOM + 坐标断言）
- `.paper` 宽高比 **210:297（±2px）**：实测 `|h − w×297/210| ≤ 2`
- 预览渲染 **9 个区块**：avatar / name / basic / advantages / experience / education / skills / projects / honors（`[data-sec]`）
- 预览包含真实数据姓名（赵先哲）
- 6 个正文分节（`.paper-sec`）
- 可切「实际大小」长页阅读（不压缩内容，纸高 > A4 单页高 + 100px）
- 切回「适应 A4」后恢复 210:297 比例
- 800px 堆叠态下白纸仍保持 210:297 比例

### C7 保存（10 项，接口断言 + 失败路径）
- 请求中 `#saveBtn` 被禁用且文案为「保存中…」（用 CDP Fetch 拦截挂起请求后观测）
- 保存成功返回并显示「已保存」
- 保存后 `data/resume.json`（临时副本）内容更新（姓名改为测试值）
- 保存后文件大小变化
- 保存成功后 localStorage 草稿被清除
- 保存成功后数据源信息区大小刷新为新文件大小
- 失败路径（Fetch 注入 400 `{ok:false,error:'数据校验失败: 模拟错误'}`）：显示错误文案
- 失败路径：编辑内容不丢（输入框仍为编辑中的值）
- 失败路径：按钮恢复可点
- 失败路径：文件未被写入（大小不变）

### C8 自动备份（2 项，文件断言）
- 保存前自动生成 `data/backups/resume-YYYYMMDD-HHmmss.json`（文件名符合白名单）
- 备份内容为保存前的旧版数据（不是刚保存的新数据）

### C9 备份回滚（5 项，接口断言 + 文件断言）
- 备份面板列出备份（时间 `YYYY-MM-DD HH:mm` / 大小）
- 点「回滚」出现**内联二次确认**（`.backup-confirm` 非 hidden，文案含「确认回滚」；未使用原生 `confirm`）
- 确认后数据回滚到该备份内容（表单值 + 文件内容一致）
- 回滚前先备份当前版（`data/backups/` 备份数 +1）
- 非法备份文件名 `../server.js` → HTTP **400**（C9/C14）

### C10 草稿自动保留（7 项，localStorage 断言）
- 输入后 500ms 内写入 `localStorage.admin_draft_v1`，结构 `{base, versions, en, savedAt}`
- 草稿不写服务器文件（mtime 不变）
- 刷新页面后提示条含「检测到未保存草稿」（且草稿不自动覆盖服务端数据）
- 点「恢复」后草稿内容回到表单
- 恢复后提示条隐藏
- 草稿损坏（非法 JSON）→ 忽略草稿并提示「草稿已损坏」，不白屏
- `localStorage.setItem` 抛错时降级提示（含「本地存储」）且编辑器仍可用

### C11 数据源信息区（6 项，DOM + 接口断言）
- 五项信息（`.info-item` = 5）
- 显示文件路径 `data/resume.json`
- 显示字节大小（KB）
- 显示最后更新时间（`YYYY-MM-DD HH:mm`）
- 显示结构统计：`4 个版本 · 9 个技能组 · 4 个项目`
- 显示备份数量与最近备份时间

### C12 保留现有功能（9 项，功能断言）
- 登录页可用
- 面试题库 tab 可用（分类/题目渲染）
- 面试题库保存可用（`collectInterview` + `POST /api/interview/save` → 「已保存」）
- 访问统计 tab 可用（4 个 KPI）
- 分享与导出区块存在（4 个复制按钮 + 4 个导出按钮 + 分享卡片）
- 头像上传控件保留（`#avatarFile` / `#avatarRemoveBtn`）
- 复制版本链接可用（拦截 clipboard 捕获到 `http://127.0.0.1:3997/erp`）
- 导出独立 HTML 可用（Blob >10KB、`text/html`、含 `window.RESUME` 内联数据）
- 头像上传接口可用（`POST /api/upload` 返回 `{ok:true, path}`）

### C14 安全（2 项，转义断言）
- 姓名改为 `<img src=x onerror="window.__xss=1">` 后：预览 `.paper-name.textContent` 为字面量、无 `img[src=x]` 元素、`window.__xss` 未置位（`esc` 全量转义）
- 非法备份文件名返回 400（回滚接口白名单；与 C9 同用例）

### §7 边界与异常（2 项）
- 草稿损坏 → 忽略并提示，不白屏
- 会话过期（清 Cookie 后保存）→ 401 → 回到登录页

### 其他（5 项）
- `admin.html` 版本号已 bump 为 `?v=195`（css + js 两处）
- `admin.css` 所有 `var()` 令牌均在 `:root` 定义（0 缺失，含新增 `--paper`）
- `admin.js` 未使用原生 `confirm/alert/prompt`
- `admin.js` 未引入外部前端库（无 `import` / `require`）
- 全程无未捕获 JS 异常（`Runtime.exceptionThrown` 计数 0）

---

## 5. 截图

本次取证截图对应当前实现（`public/admin.js` mtime 2026-12-11 14:46:56，编辑区与预览均不含 parallel），**已于 2026-12-11 14:47 重新拍摄**。

- 留档目录：**`tmp/frontend-shots/`**
  - `01-login.png` 登录页
  - `02-editor-1440.png` 编辑器默认态（左表单 + 右 A4 白纸，适应 A4 · 58%）
  - `03-editor-scroll.png` 左栏滚动中（预览保持可见）
  - `04-editor-bottom.png` 左栏滚动到底（经历段编辑）
  - `05-actual-size.png` 「实际大小」长页阅读
  - `06-stacked-800.png` 800px 上下堆叠
  - `07-interview.png` 面试题库 tab（保留功能）
  - `08-stats.png` 访问统计 tab（保留功能）
- 系统临时目录原图：`C:\Users\xianzhe.zhao\AppData\Local\Temp\admin-shots3\`（旧版，仍在；当前版以 `tmp/frontend-shots/` 为准）

---

## 6. 条款追溯表（C1-C5、C7-C12、C14 → 实现位置）

> 行号基于 2026-12-11 14:46 验收收尾后的 `public/admin.js`（1441 行）与未改动的 `public/admin.css`（1045 行）。

| 条款 | 实现位置（`public/admin.js` / `public/admin.css` / `public/admin.html`） | 一句话实现说明 |
|---|---|---|
| C1 | `admin.js:243`（`editorHTML` 生成 `#editPane` / `#previewPane`）、`admin.css:725`（`.editor-wrap` 整屏 flex 列）、`admin.css:768`（`.editor-layout` grid `430px minmax(0,1fr)`）、`admin.css:1029`（`@media (max-width:899px)` 上下堆叠）、`admin.css:775/780`（`.edit-pane` / `.preview-pane` 各自滚动） | 左 430px 表单 + 右预览并排，<900px 改为堆叠；两区同时存在、各自独立滚动，保存条固定底部 |
| C2 | `admin.js:307`（`editGroupsHTML` 固定 7 组顺序）、`admin.js:288`（`groupHead` 标题 + 徽标）、`admin.js:292`（`groupOpen`）、`admin.css:802`（`.edit-group`）、`admin.css:821`（`.group-tag.shared/.own`） | 7 个分组按固定顺序渲染，共享组标注「所有版本共享」、版本组标注「当前版本专属」；工作经历公共字段为 5 项（并行说明输入框已按验收调整移除，见 §9） |
| C3 | `admin.js:782`（`onEditInput` 输入即写内存）、`admin.js:797`（`applyBind` 按 `data-kind` 转 lines/pairs/items）、`admin.js:663`（`schedulePreview` 30ms 防抖）、`admin.js:651`（`renderPreview`）、`admin.js:549`（`paperHTML`） | 输入事件即时同步内存数据并重渲染预览（30ms 防抖，远小于 300ms），预览只读内存不写文件 |
| C4 | `admin.js:243`（版本 tab，label 取 `versions[k].label`）、`admin.js:732`（`.ver-tab[data-ver]` 切换）、`admin.js:797`（`ver.*` 只写当前版本）、`admin.js:674`（切版本后 `fitPaper` 重算）、`admin.css:179/187`（复用 `.ver-tabs/.ver-tab`） | 四版本 tab 切换编辑视角：版本专属字段与预览同步变化，共享字段全局一份不变 |
| C5 | `admin.js:549`（`paperHTML` 9 区块 `data-sec`）、`admin.js:674`（`fitPaper` 内容等比缩放）、`admin.css:936`（`.paper` `aspect-ratio: 210/297` + 白底 `--paper`）、`admin.css:990`（`.paper-sec-title` 暖色标题/分隔线）、`admin.css:28`（`--paper` 令牌） | A4 白纸比例由 CSS 保证（210:297），9 区块全部渲染，内容按需缩放；暖色只用于标题与分隔线点缀 |
| C7 | `admin.js:1074`（`saveAll`：payload `{base,versions,en}`、请求中禁用按钮、失败保留内容、成功清草稿并刷新信息区）、`admin.js:927`（`setSaveStatus`）、`admin.css:914`（`.save-bar` 底部保存条） | 底部统一保存：POST 整份数据，请求中禁用防重复，失败提示且不破坏编辑内容，成功后清草稿 + 刷新数据源信息 |
| C8 | `admin.js:974`（`loadBackups` 调 `GET /api/backups`）、`admin.js:988`（`renderBackupList` 时间/大小、最多 10 条）、`admin.css:893-907`（备份列表样式）；备份文件由后端 `backupCurrentData` 在保存前生成 | 保存前由后端自动备份（前端展示最近 10 版），备份失败中止保存由后端保证 |
| C9 | `admin.js:1015`（`onBackupClick` 内联二次确认）、`admin.js:1036`（`doRestore` → `POST /api/restore {name}`）、`admin.js:1058`（`reloadData` 回滚后重拉数据）、`admin.css:909-911`（`.backup-confirm` 内联确认） | 备份面板一键回滚，二次确认用内联面板（禁止原生 confirm），成功后重载数据并刷新信息区 |
| C10 | `admin.js:1124`（`readDraft` 加载检测）、`admin.js:1140`（`scheduleDraft` 500ms 防抖）、`admin.js:1150`（`writeDraftNow` 写 `admin_draft_v1`）、`admin.js:1169`（`clearDraft` 保存成功后清除）、`admin.js:1178`（`restoreDraft`）、`admin.js:1189`（`discardDraft`）、`admin.js:261`（草稿提示条 HTML）、`admin.css:750`（`.draft-banner`） | 输入 500ms 防抖写 localStorage；刷新检测草稿并提示恢复/丢弃；保存成功清除；localStorage 不可用降级提示 |
| C11 | `admin.js:935`（`loadSourceInfo` 调 `GET /api/source-info`）、`admin.js:953`（`renderSourceInfo` 渲染 5 项）、`admin.css:865`（`.info-grid`）、`admin.css:866/872`（`.info-item` / `.info-label`） | 数据源信息区显示路径 / 字节大小 / 最后更新时间 / 结构统计（版本·技能组·项目）/ 备份数量与最近时间，读取失败显示占位 |
| C12 | `admin.js:1195`（`renderInterview`）、`admin.js:1243`（`bindInterviewEvents`）、`admin.js:1298`（`collectInterview`）、`admin.js:1361`（`saveInterview`）、`admin.js:1333`（`renderStats`）、`admin.js:1375`（`exportHTML`）、`admin.js:883`（`bindAvatar` 头像上传）、`admin.js:507`（`shareHTML` 四版本复制/导出）、`admin.js:219`（`bindChrome` 顶部 tab）、`admin.css:179/257/294`（复用旧样式） | 登录页、面试题库 tab（含保存）、访问统计 tab、头像上传、分享与导出（四版本链接复制 + 独立 HTML）全部保留可用 |
| C14 | `admin.js:29`（`esc` 统一转义）、`admin.js:549`（`paperHTML` 所有用户文本 esc）、`admin.js:953`（信息区值 esc）、`admin.js:988`（备份名 esc）；保存校验与回滚白名单由后端 `validateResumeData` / `BACKUP_NAME_RE` 保证 | 预览 / 信息区 / 备份名全部 `esc` 转义（XSS 实测无执行）；保存复用后端校验、回滚只接受白名单文件名 |

---

## 7. 证据路径

| 证据 | 路径 |
|---|---|
| 主自测脚本（76 断言，可复跑） | **`tmp/frontend-e2e.mjs`** |
| 主自测完整运行日志（UTF-8 无 BOM，含时间窗） | **`tmp/frontend-e2e.log`**（129 行 / 5537 字节） |
| 验收调整专项校验脚本（15 断言，可复跑） | **`tmp/frontend-experience-check.mjs`** |
| 专项校验完整运行日志（UTF-8 无 BOM，含时间窗） | **`tmp/frontend-experience-check.log`**（30 行 / 1924 字节） |
| 截图留档（8 张，2026-12-11 14:47 重拍） | **`tmp/frontend-shots/`** |

> `tmp/` 已被 `.gitignore` 忽略（`.gitignore:42`），不会进入 PR；按流程在 Step 9 清理。
> 本次取证期间未修改实现文件：`public/admin.js` mtime 2026-12-11 14:46:56（验收收尾），`public/admin.css` 13:01:40，`public/admin.html` 12:55:04；仓库 `data/` 零改动。

## 8. 自测覆盖边界（如实说明）

1. **未模拟真实文件选择**：头像上传只验证「控件存在 + `POST /api/upload` 接口可用」，未用 CDP 注入真实文件句柄走 `FileReader` 全链路（不影响 C12 判定：控件与接口均可用）。
2. **预览缩放设计**：真实简历约 3.5 页 A4，默认「适应 A4 · 58%」压缩到一页（满足 C5 比例约束）；提供「实际大小」切换用于可读阅读，切回即恢复比例。若验收要求默认即可读，需修订 spec 的 C5。
3. **C6 / C13 不在本报告主判**：C6（数据唯一性）与 C13（零依赖 / 主站不变）由接口 + 文件 + 命令断言核销；本自测只做间接覆盖（C3 只读断言、C7 整份 payload 与文件断言、无 import/require 断言）。
4. **正式测试套件**：本脚本为开发自测，Step 4 的正式用例与核销由测试员按 spec 在 `test/test.py` 中实现，二者相互独立。
5. **验收调整后的 parallel 行为**：编辑区已无该输入框，预览也不再渲染该行（与主站一致）；`resume.json` 中的 `base.experience[0].parallel` 字段保留不删（数据层向后兼容），保存时原值随整份数据回写、不被覆盖为 `undefined`。

## 9. 验收调整记录：移除「并行说明」（parallel，2026-12-11 14:46）

- **需求来源**：用户验收反馈（不涉及 spec 条款变更；C2 只约束 7 个分组顺序，未约束字段列表）。第一轮：移除编辑区输入框；收尾：预览渲染行也一并移除（理由：主站 `app.js` 不渲染 `parallel`，预览应与主站一致）。
- **代码改动**（仅 `public/admin.js`，1441 行）：
  - `admin.js:397-399`（`experienceHTML`）：新建经历段的默认对象不再写 `parallel` 字段；注释说明「主站与预览均不渲染，向后兼容」。
  - `admin.js:406-412`（原「并行说明」row 已删除）：工作经历公共字段只剩 公司 / 职位 / 时间段 / 地点 / 服务范围 5 项。
  - `admin.js:603-606`（`paperHTML` 工作经历区块）：原 `(e.parallel ? '<div class="paper-sub">' + esc(e.parallel) + '</div>' : '')` 展示行已删除；`paper-sub` 仍用于「职位 · 地点 · 服务范围」一行（未受影响）。
  - 收集逻辑：表单改为 `data-bind` 逐输入同步，**没有 collectCurrent 整体收集函数**；输入框移除后不存在任何 `base.experience.*.parallel` 的写入路径（无 `undefined` 回写风险）。
  - 引用清理：全仓 `grep parallel` 后 `public/` 内仅剩 `admin.js:397-398` 的注释（数据层说明）；**无输入、无渲染、无绑定**，无 `exp_parallel` 死代码。
  - `resume.json` 数据未删未改（`git status data/` 为空）。
- **自测结果**：
  - `node --check public/admin.js` → **退出码 0**
  - `node tmp/frontend-e2e.mjs` → **76 / 76 通过，0 失败，退出码 0**（无断言依赖该字段，未做语义调整）
  - `node tmp/frontend-experience-check.mjs` → **15 / 15 通过**（原「预览只读渲染保留」断言已按收尾要求改为「预览不再渲染 parallel」，仍为 15 项）：
    - 工作经历分组只剩 5 个文本输入，顺序 = 公司/职位/时间段/地点/服务范围
    - 无 `#exp_parallel`、无 `data-bind` 含 `parallel` 的控件
    - 个人信息分组仍为 6 个文本输入（其他字段不受影响）
    - 保存请求 payload 中 `base.experience[0].parallel` 仍为原值（字符串、非空），其他工作经历字段不变，无多余键
    - 保存后临时副本 `data/resume.json` 的 `parallel` 仍为原值
    - **预览不再渲染 parallel**（`#paperInner` 文本不含原值，与主站一致）
    - 全程无未捕获 JS 异常
- **未改动**：`server.js`、`test/`、`docs/specs/`、`data/`（均未触碰）。
