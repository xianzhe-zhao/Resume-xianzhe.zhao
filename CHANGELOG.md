# 更新日志

## [1.16.4] - 2026-12-18

### 测试环境补产物 hash 校验（issue #45 收尾）

- **变更摘要**：测试环境部署后补上与生产同口径的产物 hash 比对，防止「部署了旧产物仍报绿」。
- **问题**：`deploy-test.yml` 的 Verify 步骤只断言 `curl /ai` 返回 200，不校验部署产物是否为新版本；而 `deploy-prod.yml` 早有 `Compute artifact hashes` + `Verify deployed artifact hashes` 两道比对。测试环境若因 rsync 异常部署了旧文件，CI 仍会显示绿色。
- **修复**：`deploy-test.yml` 补两步——部署前 `sha256sum public/app.js public/style.css` 存 `/tmp/artifact-hashes-pre.txt`，部署后比对 `/home/xianzhe/Project/resume-test/` 下的同名文件；不一致则 `exit 1`。
- **新增断言**：`test_c12b_ci_gate_completeness` 补 5 条——两个 workflow 都有 hash 校验、都用 venv 装 Playwright、都有版本比对跳过逻辑、都不使用 `--with-deps`。
- **孤儿测试脚本的处理决定**：4 个历史契约脚本（`test_animation_cleanup.py` / `test_animation_polish.py` / `test_interest_images.py` / `test_resume_content.py`）**保留不删**。它们被 `docs/specs/*.md` 的核销表引用为「条款 → 用例」的可追溯证据（如 `2026-11-23-resume-content-update.md` 的 C1–C8），删除会破坏契约链。已在 `runbook §4` 记录其状态与不再维护的原因。
- **修复**：版本号 `package.json` 1.16.3 → 1.16.4；`test/test.py.gz` 重打包并校验逐字节一致
- **测试**：全量回归（`test.py` 344 条），PASS
- **影响面**：`.github/workflows/deploy-test.yml`、`test/test.py`、`package.json`、`CHANGELOG.md`；`server.js` 与前端零改动
- **回滚**：`git revert <commit>` 推回 main 触发自动重部署
- **关联 issue**：#45（CI 门禁缺口）

## [1.16.3] - 2026-12-18

### CI 安装步骤去重 + 去掉无效 sudo（issue #45 跟进）

- **变更摘要**：把 CI 里的 Playwright 安装从「每次全量重装」改为「已装则跳过」，并去掉必然失败的 `--with-deps`。实测单次 job 从 37 秒降到约 1 秒。
- **问题 1：venv 放在工作区里，每次被 checkout 清掉**。`actions/checkout@v4` 默认 `clean: true` 会执行 `git clean -ffdx`，`.venv-ci` 是未跟踪目录 → 每次 job 开始就被删，于是每次重装。改为放 `$HOME/.cache/resume-ci-venv`（工作目录之外，跨运行保留），并加版本比对：`importlib.metadata.version('playwright') == '1.64.1'` 时直接跳过 pip。
- **问题 2：`--with-deps` 每次卡 36 秒后失败**。日志实测：
  ```
  08:30:38  开始
  08:31:14  Switching to root user to install dependencies...
  08:31:14  sudo: A terminal is required to authenticate
  08:31:14  Failed to install browsers
  08:31:15  步骤结束（回退命令 1 秒完成）
  ```
  runner 无免密 sudo，`--with-deps` 必然失败。而 Playwright 浏览器本就缓存在 `~/.cache/ms-playwright`，`playwright install chromium` 幂等秒过。已去掉 `--with-deps` 与 `||` 回退。
- **兜底**：若 `$HOME` 不可写，回退到 `$(dirname $GITHUB_WORKSPACE)/.ci-cache`（同样不在 `git clean` 范围）。
- **修复**：版本号 `package.json` 1.16.2 → 1.16.3
- **测试**：全量回归（`test.py` 344 条），PASS；CI 断言（`playwright install` 仍存在）保持通过
- **影响面**：`.github/workflows/deploy-test.yml`、`.github/workflows/deploy-prod.yml`、`package.json`、`CHANGELOG.md`；`server.js` 与前端零改动
- **回滚**：`git revert <commit>` 推回 main 触发自动重部署
- **关联 issue**：#45（CI 门禁）

## [1.16.2] - 2026-12-18

### CI 门禁补全 + 跨平台测试脚本 + 文档收尾（issue #44 / #45）

- **变更摘要**：把此前只在本地跑的浏览器与打印用例纳入 CI 门禁，移除 CI 中未使用的真实密码注入，为两个部署 workflow 补并发控制与最小权限，并收尾 backlog 与文档引用。
- **CI 门禁（issue #45，P2）**：`deploy-test.yml` / `deploy-prod.yml` 在 `Run tests` 之后新增三步——安装 `playwright==1.64.1` 与 Chromium、跑 `test/test_admin_editor.py`（23 条）、跑 `test/cdp-print.mjs`（64 条）。此前 CI 只跑 `test.py`，而 `CHANGELOG` 却声称「全量回归 PASS」，属虚假陈述。
- **跨平台（issue #45）**：`test/cdp-print.mjs` 原本硬编码 Windows 路径（`PROGRAMFILES` / `LOCALAPPDATA` / `taskkill`），在 Linux runner 上必然失败。改为按 `process.platform` 分支：Linux/macOS 用 `SIGKILL` 杀进程、追加 `/usr/bin/google-chrome` 等常见路径与 `which` 查找、补 `--no-sandbox --disable-dev-shm-usage`。
- **凭据（issue #45，P2）**：移除两个 workflow 中的 `ADMIN_PASSWORD: ${{ secrets.* }}` 注入。`test.py` 在临时目录启动服务器时无条件设置 `ADMIN_PASSWORD=testpass123`，注入值从未被使用，反而把真实密码暴露给仓库测试代码。
- **并发与权限（issue #45，P2）**：两个 workflow 补 `concurrency`（同分支串行，`cancel-in-progress: false`）、`timeout-minutes: 30`、`permissions: contents: read`。此前连续 push 会并发操作同一部署目录、PM2 进程与备份。
- **文档（issue #44，P3）**：`docs/backlog.md` 勾选 7 项已完成待办（均经实测核实）；`docs/ci-cd-guide.md` 开头加差异说明（本文是通用教程，文件名与本仓库不同）；`CHANGELOG` [1.10.0] C7 更正「删除 /it /test 死键」的错误陈述（该提交未改 server.js，重定向至今仍在）；`runbook` §4 新增测试脚本分类表。
- **新增测试**：`test/test.py` 新增 `test_c12b_ci_gate_completeness`（11 条断言）：两个 workflow 都跑浏览器与打印用例、都装 Playwright 依赖、都有 concurrency / timeout / permissions、`cdp-print.mjs` 跨平台。同时把「用 secrets.ADMIN_PASSWORD」断言改为「不注入真实密码」。
- **修复**：版本号 `package.json` 1.16.1 → 1.16.2；`test/test.py.gz` 重打包并校验逐字节一致
- **测试**：全量回归（`test.py` 344 条 + Playwright 23 条 + 打印 64 条），PASS；SKIP 0
- **影响面**：`.github/workflows/deploy-test.yml`、`.github/workflows/deploy-prod.yml`、`test/cdp-print.mjs`、`test/test.py`、`docs/backlog.md`、`docs/ci-cd-guide.md`、`docs/deploy-runbook.md`、`package.json`、`CHANGELOG.md`；`server.js` 与前端零改动；零依赖不变
- **回滚**：`git revert <commit>` 推回 main 触发自动重部署
- **关联 issue**：#44（文档漂移）、#45（CI 门禁缺口）

## [1.16.1] - 2026-12-18

### admin 可访问性修复 + 文档漂移修正 + 测试假绿修复（issue #43 / #44 / #45）

- **变更摘要**：修复 admin 后台 5 项 WCAG 可访问性缺陷（对比度 / 焦点环 / 键盘操作 / label 关联 / 移动端统计表标签），清理死代码与重复 CSS，修正 README 与 runbook 的过期陈述，并修掉两处恒真的测试断言。

- **可访问性（issue #43，P2）**：
  - **对比度**：主 CTA 与所有 accent 底按钮的文字色由 `--surface`（#fffdf8 on #e08a3c = **2.62:1**）改为 `--ink`（**4.52:1**，过 WCAG AA 4.5:1）；hover 底色改用 `--accent-ink`（surface on #9a5518 = **5.60:1**）。涉及 `.btn.accent`、`.btn:hover`、`.mini-btn.accent`、`.iv-chip.on`、`.group-tag.shared`、`::selection`、`::file-selector-button`。头像占位首字母由 `--accent`（2.17:1）改为 `--accent-ink`（4.64:1）。
  - **焦点环**：`outline` 由 `--accent-soft`（1.01–1.20:1）改为 `--accent-ink`（5.60:1），并移除会改变元素圆角的 `border-radius` 声明。
  - **键盘操作**：`.nav-tab`、`.ver-tab`、`.iv-chip` 由 `<span>` 改为 `<button type="button">`，补 `aria-selected` / `aria-pressed` 并随状态同步；CSS 重置 button 默认样式。
  - **表单 label**：`row()` / `rowTA()` 补 `for` 属性，覆盖全部约 40 个字段（WCAG 1.3.1 / 4.1.2）。
  - **移动端统计表**：`td()` 补 `data-label`，≤760px 由 CSS `::before` 显示，隐藏表头后不再是无标签裸数字。
  - **其他**：补 `prefers-reduced-motion`（与主站 style.css 对齐）；toast 与 `#saveStatus` 补 `role` / `aria-live`；resize 加 rAF 节流；补 `@media print` 解除 A4 预览被 100vh 裁切。
- **文档漂移（issue #44，P3）**：README 版本表由 `/it` `/test` 改为 `/fullstack` `/pm`（旧链接仍 302）；测试数 246→343、31→64；删除已取消的「隐私脱敏」陈述；部署命令改为推送分支触发 CI（`deploy.sh` / `deploy.bat` 已于 v1.7.0 删除）。runbook §2 删除「明文仍被 git 跟踪」（v1.11.0 C4 已完成 `git rm --cached`）；§3 补 admin 可视化编辑器与部署保留数据两项。
- **死代码清理**：`server.js` 删除零调用的 `escapeForScript()`；`admin.css` 删除 `select` 整套样式（元素恒 hidden）、`.textarea-tall`（零引用）、`pre::-webkit-scrollbar` 组（无 `<pre>`、容器无 overflow）、以及与 `.form-row` 规则逐条重复的 35 行输入框样式。
- **CSS 特异性修正**：`#educationEditor`(1,0,0) 改为 `.education-editor`(0,1,0)，教育卡片间距与技能/经历统一。
- **测试假绿（issue #45，P2）**：「主站零改动」断言原本检查未跟踪的 `public/app.js` / `public/style.css`（git 永远看不到改动 → 恒真），改为检查 `.gz` 真源；自反断言补上带空格的版本元组形式，并精确为「带空格元组只出现在 `PV_VERSIONS` 契约常量定义处」。
- **修复**：版本号 `package.json` 1.16.0 → 1.16.1；`test/test.py.gz` 重打包并校验逐字节一致
- **测试**：全量回归（`test.py` 343 条 + Playwright 23 条 + 打印 64 条），PASS；SKIP 0
- **影响面**：`public/admin.css`、`public/admin.js`、`server.js`、`README.md`、`docs/deploy-runbook.md`、`test/test.py`、`package.json`、`CHANGELOG.md`；主站 `public/app.js` / `public/style.css` 零改动；零依赖不变
- **回滚**：`git revert <commit>` 推回 main 触发自动重部署
- **关联 issue**：#43（可访问性）、#44（文档漂移）、#45（测试假绿）

## [1.16.0] - 2026-12-18

### 部署保留线上数据 + 错误响应脱敏 + 上传上限修正（issue #41 / #42）

- **变更摘要（issue #41，P1）**：`scripts/ci-deploy.sh` 的 `rsync -a --delete` 新增三项排除——`data/resume.json`、`data/interview.json`、`public/uploads`。此前未排除，`rsync -a` 按 size+mtime 比较，CI checkout 的文件 mtime 更新，会用仓库快照**静默覆盖**服务器上 admin「保存全部」写入的简历数据与面试题库，`--delete` 还会删除已上传头像（主站有 `/img/portrait-cartoon.jpg` 兜底，丢失无报错）。数据归属改为「服务器为准，仓库版本只作初始种子」，已写入 `docs/deploy-runbook.md`。
- **变更摘要（issue #42）**：四个接口不再把 `e.message` 原样回传客户端（`/api/data`、`/api/save`、`/api/upload`、`/api/interview/save`）。文件系统异常会带出服务器绝对路径（实测 `ENOENT` 返回 `D:\project\Resume\data\...`），与 spec C14「响应不含服务器绝对路径」矛盾。错误细节改为只进服务端日志，响应体用固定文案。
- **语义修正**：`/api/save`、`/api/upload`、`/api/interview/save` 的写盘失败从 400「数据格式错误」改为 500「保存失败，请稍后重试」——磁盘满/权限拒绝是服务端故障，不是客户端数据格式问题。
- **上传上限修正（issue #42）**：`readBody(req, maxSize)` 参数化；`/api/upload` 使用新增的 `MAX_UPLOAD_BODY_SIZE = 3MB`。原全局 1MB 请求体上限 + base64 膨胀 4/3，使实际可上传原图仅约 768KB，而界面提示与 `buf.length` 校验均写 2MB，768KB~2MB 的图片必然 413。现 3MB 请求体可容纳 2.25MB 原图，界面声明的「限 2MB」真正可达。
- **新增**：`test/test.py` 新增 3 组用例——`test_c9b_deploy_preserve_runtime_data`（6 条：三项 rsync 排除 + 同一命令块 + .gitignore）、`test_c14c_error_no_path_leak`（6 条：源码断言无 `e.message` 拼接 + 非法 JSON 返回固定文案 + 写盘失败 500）、`test_c14d_upload_limit_consistent`（4 条：3MB 上限定义与使用 + 容量换算 + 前端文案一致）
- **修复**：版本号 `package.json` 1.15.1 → 1.16.0；`test/test.py.gz` 重打包并校验逐字节一致
- **测试**：全量回归（`test.py` 343 条 + Playwright 23 条 + 打印 64 条），PASS；SKIP 0
- **实测**：2.00MB 原图（2.67MB 请求体）上传成功返回 `{"ok":true,"path":"/uploads/avatar.png"}`；5.33MB 请求体被拦截返回 413「请求体过大（限 3MB）」；非法 JSON 保存返回 400「数据格式错误」（不含路径）
- **影响面**：`scripts/ci-deploy.sh`、`server.js`、`.gitignore`、`docs/deploy-runbook.md`、`test/test.py`、`package.json`、`CHANGELOG.md`；主站与 admin 前端零改动；零依赖不变
- **回滚**：`git revert <commit>` 推回 main 触发自动重部署；本次不涉及数据文件
- **关联 issue**：#41（部署覆盖数据）、#42（错误泄露 + 上传上限）

## [1.15.1] - 2026-12-18

### 安全热修：会话原型链键鉴权绕过（P0）+ 限流记录超限崩溃

- **变更摘要**：`server.js` 的 `sessions` 与 `loginAttempts` 由普通对象 `{}` 改为 `Object.create(null)`。原实现用 `sessions[token]` 真值判断会话，而普通对象继承 `Object.prototype`，任何请求方只要带 `Cookie: resume_session=__proto__`（或 `constructor` / `toString` / `valueOf` / `hasOwnProperty`）即被误判为已登录，可直接读写全部后台接口。生产环境实测可复现（`/api/data/full`、`/api/source-info`、`/api/backups`、`/api/stats` 均返回 200，`/api/check` 返回 `authed:true`）。
- **附带修复**：`recordLoginFailure` 把「登录尝试记录超上限整体重置」提到取桶之前。原顺序为「先取桶 → 再重置 → 再读 `loginAttempts[ip].count`」，重置删掉当前 IP 的桶后必然抛 `TypeError`，导致 `/api/login` 返回 500；且 `ip=__proto__` 时会把 `count` / `lastFail` 写到 `Object.prototype`（原型污染）。
- **新增**：`test/test.py` 新增 `test_c14b_proto_key_auth_bypass`（9 条断言）：五个原型链键均 401、`/api/check` 返回 `authed:false`、伪造会话不能写数据、随机假 token 仍 401、真实会话仍 200。
- **修复**：版本号 `package.json` 1.15.0 → 1.15.1；`test/test.py.gz` 重打包并校验逐字节一致
- **测试**：全量回归（`test.py` 340 条 + Playwright 23 条 + 打印 64 条），PASS；SKIP 0
- **影响面**：`server.js`、`test/test.py`、`package.json`、`CHANGELOG.md`；主站 `public/app.js` / `public/style.css` 零改动；admin 前端零改动；零依赖不变
- **回滚**：`git revert <commit>` 推回 main 触发自动重部署；本次不涉及数据文件，无需数据回滚

## [1.15.0] - 2026-12-14

### 工作经历封面修正 + issue #38 P2 加固（spec：`docs/specs/2026-12-14-experience-cover-p2-hardening.md` rev 2，signed）

- **变更摘要**：工作经历区删除封面白色数据压图（近7年 / 1400h / 9年），四张封面改为按项目标题关键词映射（RMS→`exp-rms.jpg`、AI→`exp-ai.jpg`、RPA→`exp-rpa.jpg`、ERP→`exp-erp.jpg`），新增 AI 封面 `public/img/exp-ai.jpg`；RMS 项目要点新增「系统定位（FSC / ERP 对接）」；保持 01/03 图左文右、02/04 文左图右的镜像结构与两列等宽等高
- **安全加固（issue #38）**：`/api/restore` 回滚前复跑 `validateResumeData`，结构非法返回 400「备份数据结构非法」且不写入；413 超限统一由 `sendBodyTooLarge` 返回并回收连接（`Connection: close` + `req.destroy()`，实测 14ms）
- **新增**：`test/test.py` 新增 C6/C7/C10/C12 用例；`COVER_ARTS.ai` 内联 SVG 兜底，`svgArt('ai')` 不再跨项目回退
- **修复**：版本号 `package.json` 1.14.0 → 1.15.0；`test/test.py.gz`、`public/app.js.gz` 重打包并校验逐字节一致
- **测试**：全量回归（`test.py` 339 条 + Playwright 23 条 + 打印 64 条），PASS；SKIP 0
- **影响面**：`server.js`、`public/app.js`、`data/resume.json`、`docs/canon/profile.md`、`public/img/exp-ai.jpg`、`test/test.py`、`package.json`、`CHANGELOG.md`；主站 `public/style.css` 零改动；零依赖不变
- **部署**：test 环境 Deploy to Test success（run 49434901670，PM2 `resume-test` 1.15.0）；生产 Deploy to Production success（run 49436725472，headSha fac4251，PM2 `resume` 1.15.0，健康检查 200）；`/ai` `/fullstack` `/erp` `/pm` `/admin` `/api/data` `/img/exp-ai.jpg` 端到端全部 200，`/api/data` 已含 FSC 句
- **回滚**：`git revert <commit>` 推回 main 触发自动重部署；数据回滚用 `data/backups/` 最近备份

## [1.14.0] - 2026-12-11

### admin 可视化简历编辑器（spec：`docs/specs/2026-12-11-admin-resume-editor.md` rev 1，signed）

- **admin 重设计**：左栏表单分区编辑（个人信息 / 当前版本专属 / 工作经历 / 教育 / 技能 / 项目 / 荣誉证书）+ 右栏 A4 白纸简历实时预览（9 区块），四版本切换（AI 产品 / 全栈 / ERP / PM），共享字段与版本专属字段明确标注
- **后端**：`server.js` 新增 `GET /api/source-info`（数据源元信息：路径/大小/更新时间/结构统计/备份状态）、`GET /api/backups`（最近 10 版备份列表）、`POST /api/restore`（白名单回滚）；`POST /api/save` 保存前自动备份（保留最近 10 版）；`readBody` 超 1MB 正常返回 413（原为连接中断）
- **数据安全**：保存前备份到 `data/backups/`（`.gitignore` 排除、部署 `--exclude` 保留）；回滚前再备份当前版；草稿 localStorage 自动保留（刷新恢复、保存后清除）
- **保留能力**：面试题库 tab、访问统计 tab、头像上传、分享与导出（四版本链接复制 + 导出独立 HTML）全部保留
- **测试**：`test/test.py` 新增 16 条 admin 后端用例（C6-C9 / C11-C14 + §7 边界）；新增 `test/test_admin_editor.py`（Playwright 真实浏览器 23 条用例 C1-C5 / C10）；全量 330/330 + 23/23 + 打印 64/64，SKIP 0
- **影响面**：`server.js`、`public/admin.html|js|css`、`test/*`、`.gitignore`、`scripts/ci-deploy.sh`；主站 `public/app.js` / `public/style.css` 零改动；零依赖不变
- **回滚**：`git revert` 本次提交；数据可用 admin「备份与回滚」面板恢复
- **生产部署**：PR #37 合并（2026-12-14），Deploy to Production success（run 49193320625）；生产验证 `/` 302、`/ai` `/fullstack` `/erp` `/pm` 200、`/admin` 新版（`?v=195`）、`/admin.js` 69579 字节、`/api/source-info` 未登录 401、`/api/data` 200

## [1.13.0] - 2026-12-10

### admin 访问统计（spec：`docs/specs/2026-12-10-page-view-stats.md` rev 1，signed）

- **后端**：`server.js` 新增页面打开计数（`GET /ai` `/fullstack` `/erp` `/pm` 各 +1，HEAD/POST 不计数）、爬虫与预取 UA 过滤（8 关键字）、北京时间日期键（UTC+8，不依赖服务器时区）、`data/stats.json` 原子写（tmp + rename）与损坏自愈、`GET /api/stats`（需登录；返回四版本 累计/今日/近 7 天/近 30 天，按累计降序 + 固定 tie-break）
- **前端**：admin 顶部新增「访问统计」tab（与「面试题库」并列）——访问总览 4 KPI + 各版本明细表 + 6px 占比条 + 空状态 + 窄屏 2×2；暖色 8 区令牌，零依赖、无新 CSS 变量、无原生对话框
- **部署**：`scripts/ci-deploy.sh` 的 rsync 加 `--exclude='data/stats.json'`（部署不清零）；`.gitignore` 忽略统计文件
- **安全**：P2-1 修复（仅 GET 计数）；`/api/stats` 复用会话鉴权、500 不泄露路径、UA 不落盘不回显、`label` 经 esc 转义
- **测试**：`test/test.py` 新增 `[PV]` 段 10 用例 / 102 子断言（C1–C10）；全量 314/314 exit 0、浏览器 UI 53/53、打印 PDF 64/64

**测试**：`python -X utf8 test/test.py` 314 通过 / 0 失败 / 0 跳过（exit 0）；`test/test.py.gz` 重打包解压一致 True；`node test/cdp-print.mjs` 64/64；headless Chrome UI 53/53
**生产部署**：PR #35 合并（merge commit `7a69829`）→ Deploy to Production success（run 48684918584）；生产 `/ai` `/fullstack` `/admin` `/api/data` 200、`/api/stats` 未登录 401；`admin.js` 产物 SHA-256 与本地一致、`admin.css` 归一化后一致（仅 CRLF/LF 差异）
**影响面**：`server.js`（页面路由 + 新 API）、`public/admin.js` / `public/admin.css`（统计 tab）、`scripts/ci-deploy.sh`、`.gitignore`、`docs/deploy-runbook.md`（核心功能 6）；主站 `public/app.js` / `public/style.css` 零改动
**回滚**：`git revert` 本次提交

## [1.12.0] - 2026-12-02

### 页面加载与滚动动画优化（spec：`docs/specs/2026-12-02-page-animation-polish.md` rev 1，signed）

- 闪烁根治：进场初态改由 CSS 设定，删除 GSAP `immediateRender:false`，首屏无「可见→消失→淡入」
- 滚动进场：IntersectionObserver 露出 20% 触发，可选每次都播/只播一次；技能档案磁吸以区块中心为锚（展开完毕内容在眼前）
- 跳转优化：挂起沿途 IO（无闪现）+ 到达即成品（无涌出）；PDF 加 beforeprint 钩子 + @media print 双保险
- 移动端 ≤1024px 无入场动画；prefers-reduced-motion 全可见；零依赖不变；不碰 admin；导航栏自动隐藏不变
- 动画规范沉淀进 living-styleguide/DESIGN.md（C15）；P2 修复：跳转结束补放已可见区块 + scrub 异常兜底

**测试**：test_animation_polish.py 18/18、test.py 304/304、cleanup EXIT=0 全绿
**影响面**：主站四方向页面加载/滚动/跳转/打印；admin/API/数据无变更
**回滚**：`git revert` 本次提交

## [1.11.0] - 2026-12-01

### 代码体检修复 16 项（spec：`docs/specs/2026-12-01-code-audit-fix.md` rev 1，status: signed）

- **C1** 4 个 CDP 诊断脚本（cdp-mobile-opacity/cdp-resize-blank/cdp-desktop-anim/cdp-tablet-opacity）选择器 `.skill-card` 同步为 `.skill-row`（测试员负责，test/ 目录）
- **C2** admin.css 删除空规则 `.share-item + .share-item { }` 与未引用令牌 `--dur-slow`；admin.js 去除 3 处「（新增）」过时注释
- **C3** `start.bat` 行尾噪声消除（`git restore`，不进提交）
- **C4** 明文 `git rm --cached`：`public/app.js` `public/style.css` `test/test.py` 停止跟踪，`.gitignore` 补 `public/style.css` 与 `test/test.py`；仓库只跟踪 `.gz`，CI gunzip 仍可还原
- **C5** `GROUP_ICON` 改 `Object.assign(Object.create(null), {...})`，查表不命中原型链
- **C6** `style.css` print 与 preview-mode 块中 `.skill-row` 的 `grid-template-columns` 重复声明合并（每块只声明一次）
- **C7** chips 数据驱动：`data/resume.json` 的 `versions.{ai,fullstack,erp,pm}` 各补 `chips` 数组；`hero()` 改为 `D.ver.chips || ui.chips.ai`（缺省回退 ai）；删除死代码 `VER_SHORT`/`VER_SHORT_EN`、`deskshare` SVG 与 projMetrics 死键。（**更正 2026-12-18**：本条原写「删除 server.js `/it` `/test` 重定向死键」，但该提交未改动 server.js，重定向至今仍在 `server.js:930`。保留 `/it` `/test` 302 是有意为之——兼容历史链接。）
- **C8** `/api/data` 取消脱敏（手机/微信/邮箱明文，与页面一致）+ 统一返回 `{ok:true,data:{base,versions,en}}`；读取失败返回 `{ok:false,error}`
- **C9** `/api/check` 统一返回 `{ok:true,data:{authed}}`；admin.js 消费端适配 `res.data.authed`
- **C10** `/api/save` 校验收紧：`versions` 键 ⊆ VERSIONS、`featuredProject` 须引用真实项目 id、`skills` 分组名唯一；未匹配 `/api/*` 统一返回 JSON 405（不再 text 404）
- **C11** 删除 `/api/save` 的 `needsReview` 死逻辑，返回 `{ok:true}`；admin.js 同步移除 needsReview 提示分支
- **C12** CI 改进：`deploy-test.yml` `ADMIN_PASSWORD` 改 `secrets.TEST_ADMIN_PASSWORD`；`deploy-prod.yml` 增加 Run tests 门禁 + Verify 改 `127.0.0.1:3000` 本机自检 + 产物 SHA-256 比对；`ci-deploy.sh` 失败诊断改写 artifact 文件（不进公网日志），workflow `if: failure()` 上传
- **C13** `test/test.py` 断言更新为数据驱动（动态读版本集/技能组数，不硬编码）— 测试员负责
- **C14** 版本号 1.10.0 → 1.11.0（minor，涉及接口/数据/CI）

**测试**：`python -X utf8 test/test.py`（测试员 Step 4 回填）+ 4 个 CDP 诊断脚本 `node --check` 通过；自检 `node --check public/app.js`/`server.js` EXIT=0、`python -m py_compile test/test.py` 通过、`git ls-files` 三明文为空、app.js 无 VER_SHORT/deskshare、server.js 无 needsReview、`gzip -9 -n` 重打后解压 SHA-256 与明文一致
**影响面**：四方向页面（chips/NOW_TAG 数据驱动）、`/api/data` `/api/check` `/api/save`（形状/校验）、未知方法 API（405）、CI 双 workflow + ci-deploy.sh、`.gitignore`、`package.json`/`CHANGELOG`；零依赖不变
**回滚**：`git revert` 本次提交（恢复脱敏、`{ok,data}` 形状、needsReview、明文跟踪、CI 明文密码、VER_SHORT/deskshare/it-test 死键）

## [1.10.0] - 2026-12-01

### 技能区改造：单卡整行分组表（spec：`docs/specs/2026-12-01-skills-table.md` rev 1）

- **C1** `/ai` 等四方向的 03/SKILLS 由「3 列等高徽章卡」改为单卡整行分组表：`.skill-table` 容器 + 每个非空分组一行 `.skill-row`；空分组跳过，`base.skills` 为空时整区块不渲染
- **C2** 图标由逐项（54 个）收敛为分组级：`ICONS` 新增 `code/server/monitor/database/sparkles/cpu/cloud/briefcase/terminal` 9 个 24×24 线性图标，新增 `GROUP_ICON` 映射（中文 9 组 + 英文 7 组），未命中回落 `chat`；技能区 svg 数 = 分组数
- **C3** 每项技能渲染为 `.skill-chip` 胶囊（文本与 `title` 同为数据名），胶囊数 = 技能总数 54
- **C4** 区块说明文案改为实时拼装：「9 个方向 · 54 项技能，分组呈现。」（EN：`9 directions · 54 skills, grouped.`），删除 UI 字典里硬编码的 7/28 文案
- **C5** 4 个超长技能名改短名：`PostgreSQL`、`通义千问`、`BGE`、`LB + Nginx + WAS`；组数 9、技能总数 54 不变，`en` 段不动，详细描述仍保留在经历/项目段落
- **C6** 响应式三档：≥1024px 两列（标签列 172px）、560–1023px 两列（148px）、<560px 单列堆叠（标签在上、胶囊在下，gap 8px）；390px 无横向滚动
- **C7** 打印与 preview-mode 镜像的技能规则全部替换为行表规则（`.skill-table/.skill-row/.skill-row-head/.skill-row-ico/.skill-chips/.skill-chip`），`.skill-row` 加 `break-inside: avoid`，打印态与预览态不再出现两列/三列卡片网格；`.skills` 打印左右内边距保留
- **C8** 入场动效目标由 `.skill-badge` 改为 `.skill-row`（stagger 0.06s、位移 16px），移除 yoyo 漂浮动画；ScrollTrigger `items` 改为 `.skill-row`；`prefers-reduced-motion` 下无动画、无 `opacity:0` 残留；胶囊 hover 背景变 `--accent-soft`（transition .24s）
- **C9** 用 `gzip -9 -n` 重新打包 `public/app.js.gz`、`public/style.css.gz`，解压内容与明文 SHA-256 一致
- **C10** 四方向页面加载与滚动到技能区全程 `pageerror` 为 0（`skills()` 对 `base.skills` 缺失、分组值为 null 不抛异常）
- **C11** 核心功能回归：四方向页面 200、数据 API、鉴权、保存、头像上传、静态资源、404 断言；`/admin` 技能编辑保存后前台刷新可见
- **C12** 版本号 1.9.3 → 1.10.0（feature → minor）

**测试**：`python -X utf8 test/test.py` 289/289 PASS（EXIT=0）+ `node test/cdp-skills.mjs` 11/11 PASS（EXIT=0）+ `node test/cdp-print.mjs` 64/64 PASS（EXIT=0），合计 364/364，SKIP=0；报告 `docs/reviews/2026-12-01-test-report.md`
**影响面**：`/ai` `/fullstack` `/erp` `/pm` 四方向共用的 03/SKILLS 区块（`base.skills` 9 组 54 项）；数据接口、admin 技能编辑、其他区块均无变更；零依赖不变（`package.json` dependencies 仍为空）
**回滚**：`git revert` 本次提交（同时恢复 `public/app.js.gz`、`public/style.css.gz` 与 `data/resume.json` 的 4 个长名）

## [1.9.3] - 2026-12-01

### 首访冻结 + 导出 PDF 无响应 + 预览样式丢失修复（spec：`docs/specs/2026-11-30-fix-hero-freeze-print-export.md` rev 2）

- **C1** 修首访冻结：删除 resize 400ms 防抖中的 killAnims+initAnims 调用（gsap.from 以当前内联 opacity 为终点导致冻结中段），保留断点跨越 #app opacity 淡变
- **C2** 修导出无响应：openPrintPreview 幂等化（建条前移除旧 #previewBar）+ 事件绑定改用条内引用 bar.querySelector（防同 id 多元素只绑第一个）
- **C3** 修预览样式丢失：逐字恢复 v1.9.1（a69a760）style.css 尾部 L319-511（C19 打印优化 + 打印宽度钉死 10mm/4mm + pv-long 预览块），PDF 回到 1 页
- **C4** 全量回归 PASS：test.py 283/283 + cdp-print.mjs 64/64，零依赖不变

**测试**：283/283 PASS（test.py）+ 64/64 PASS（cdp-print.mjs），check_spec.py --stage verify PASS
**影响面**：/ai 页面（首访动画/预览/导出/Ctrl+P），/admin 不受影响
**回滚**：git revert 本次提交

## [1.9.2] - 2026-11-30

### Admin 视觉统一 + DESIGN.md 纳入 hub（spec：`docs/specs/2026-11-30-admin-unify-style.md` rev 1）

- **C1** admin.css 令牌体系对齐主站暖色 8 区 + 复用 hub 通用骨架（暖色令牌 11 个 + 通用骨架令牌 11 个，两类分离声明）
- **C2** 卡片+表单视觉对齐（大圆角 var(--radius) + 轻阴影 var(--shadow) + 暖色底，清杂色 #fcfaf6/#fff）
- **C3** 按钮+输入交互对齐（按压 scale(0.97)+ease-spring + 3px 焦点光环）
- **C4** 导航+版本 tab 胶囊形对齐（圆角 var(--radius-pill) + 暖色 active）
- **C5** 修 CSS 暗病（var(--border)→var(--line) + 清杂色 + 清孤立 9px 圆角）
- **C6** admin.js 清 6 处内联硬编码（改走 CSS 类 .form-hint/.save-status/.share-label）
- **C7** 6 处原生 alert 替换为 toast 提示条（showToast 函数 + .toast 样式，零依赖）
- **C8** 登录页+面试题库视觉对齐暖色
- **C9** 核心回归 + test.py 4 条断言更新 + 新增 AC1-AC12 用例（321/321 PASS）
- **C10** living-styleguide hub 新建 projects/resume/DESIGN.md（暖色 8 区项目专属，5 节结构）
- **C11** hub 索引 + sync-targets 加 resume 项
- **C12** Resume 新建 CLAUDE.md 指向 hub（不建 DESIGN.md 副本，baobaozhushou 模式）

**跨两仓改动**：hub PR #9 已合并（projects/resume/ + 索引 + sync-targets）；Resume PR 本轮提交
**hub 唯一真相源**：暖色令牌值定义在 hub projects/resume/DESIGN.md，Resume 仓不维护副本
**风格不冲突**：通用骨架复用（typography/spacing/radius/shadow/动画）+ 配色项目专属（暖色 8 区 vs 静海银并存）
**测试**：321/321 PASS（test.py 全量，含新增 AC1-AC12）

## [1.9.1] - 2026-11-27

### 打印/PDF 三问题修复（spec：`docs/specs/2026-11-25-print-fix.md` rev 4）

- **C17*** 打印预览 WYSIWYG：预览区与打印输出像素级一致
- **C18*** 不分页长页导出：@page 动态高度，PDF 恰好 1 页
- **C19*** 打印对话框：Ctrl+P 触发 beforeprint/afterprint
- **C20*** 打印样式：body padding 26mm/16mm，@page margin 0
- **C21*** 横竖屏自适应：landscape 297mm 宽，portrait 210mm 宽
- **C22*** .about break-before 已删除
- **C23*** 150ms 轮询 + 3 次相同读数或 4s 超时
- **C24*** H = ceil(scrollHeight × 25.4/96) + 20mm
- **C25*** app.js.gz 往返一致
- **C26*** 全程无未捕获 JS 异常

**测试**：335/335（test.py）+ 61/61（cdp-print.mjs）= 396/396 PASS
**部署**：test 2511c45 CI 绿；生产 4d876f6 CI 绿，app.js/style.css hash 与本地一致
**回滚**：`git revert <merge-commit>` 后推 main 触发自动重部署


## [2.0.0] - 2026-11-27 ⚠️ 破坏性更新

### 以 canon 为唯一事实来源 + 四方向重建 + Admin 大改 + 面试题库（spec：docs/specs/2026-11-27-v8-integrate-four-directions.md）

> ⚠️ 破坏性：版本结构从单 /ai 重组为四方向（ai/fullstack/erp/pm），/erp 链接语义从重定向变为有效页。base 内容大幅重写对齐 docs/canon/profile.md（唯一事实来源）。

- **C1 四方向路由**：server.js VERSIONS 扩为 ['ai','fullstack','erp','pm']；/erp 从 302 重定向转为有效路由；/it /test 保留 302→/ai
- **C2 base 对齐 canon**：删除 age/gender；workYears 改「9 年工作经验 · 8 年技术研发」；skills 7→9 组（删 C++/SAP GUI/ERP WEB GUI，补 TypeScript/FastAPI/pgvector/BGE/Vite/Jenkins/PM2/Cloudflare Tunnel/ReAct/SQL Server/微信小程序）；experience 3→4 段（补 .NET→Java 全量重构 + RMS RAG 问答机器人）；employer 改「Samsung SDS」（去「三星电子」）；RMS 起始 2019.07
- **C3 versions 四方向**：ai/fullstack/erp/pm 各含 label/title/summary/advantages/featuredProject
- **C4 app.js hardcode 修正**：VER_SHORT/NOW_TAG/chips/stats/expMetrics/projMetrics 扩四方向；去过时数字（9年/4.5年/2150+/世界500强）；projMetrics.baobao 改「28 工具」
- **C5 Admin 大改**：删 gender/age 编辑；新增 skills/experience/education 编辑入口；新增 featuredProject 选择
- **C6 面试题库数据+API**：新建 data/interview.json（45 题 7 分类）；新增 GET /api/interview（公开）+ POST /api/interview/save（需登录 + XSS 校验）
- **C7 面试题库 admin tab**：/admin 新增「面试题库」tab，按分类列表 + 行内编辑 + 按 dirs 方向筛选 + 增删
- **C8 同步提示**：简历保存时扫描被改字段，与 interview.json 的 rel 比对，返回 needsReview 提示复核（不自动改写答案）
- **C9 test.py 修绿**：6 处版本断言改新四方向 + skills 9 组 + 豹豹 6 项 + 面试题库 API 测试（此前 KeyError 'it' 崩溃，本轮修绿）
- **C10 test_resume_content/test_interest_images 适配 canon**：按契约派生原则更新断言
- **C11 内容真实性不变式 🔒**：canon 13 个量化数字锁定；雇主口径锁定；无 age/gender/科长级

### 唯一事实来源
- 新建 docs/canon/profile.md：简历唯一权威源，后续网页/PDF/面试题库全部以此派生

### 测试
- test.py 285/0 + test_interest_images.py 47/0 + test_resume_content.py 80/0 全套 PASS

## [1.9.0] - 2026-11-24

### 单版本化（仅留 /ai）+ HR 视角内容打磨（spec：`docs/specs/2026-11-24-single-version-hr-polish.md`）

- **C1 单版本路由**：server.js VERSIONS 收缩为 ['ai']；/it /test /erp 302 重定向到 /ai（保留旧链接可用性）
- **C2 删除旧版本数据**：resume.json 删除 versions.it/test/erp + en.versions.it/test/erp（6 个版本块）
- **C3 stats 项目数修正**：3→4（与实际 4 个独立项目一致）
- **C4 summary 重写**：求职目标开场 + AI Native + 9 年 + AWS + 4 项目主干，拆短去密
- **C5 advantage 功能数对齐**：summary 与「AI 落地能力」统一为 6 功能（含实时协作文档）
- **C6 荣誉去重**：experience ERP 项目「荣誉」item 改为「团队赋能」业绩；SDSC 奖仅在 honors 区出现一次
- **C7 去「在家」措辞**：summary 与豹豹助手 desc 的「在家」改为「独立开发并部署上线」
- **C8 link 补全**：知识库 desc 注明「私有项目，面试可演示」
- **C9 app.js 版本字典简化**：VER_SHORT/VER_SHORT_EN 仅留 ai
- **C10 测试收缩**：test.py 6 处版本断言改为单版本 + 新增旧 URL 302 重定向断言
- **C11 技能组改名**：「AI Agent 工具」→「AI 编程工具」/「AI Agent Tools」→「AI Coding Tools」（HR 视角更直白）
- **C12 advantage 第四条去重**：从罗列 4 个项目改为强调「持续学习 + 开源 ship-it + 学做沉淀闭环」，避免与 summary 重复
- **C13 RMS 成长轨迹**：工作经历「持续迭代」item 补「从核心开发逐步承担架构设计与技术方案把关」演进
- **C14 去「业余」措辞**：summary 与 advantage 的「业余/in spare time」改为「自主立项/independently initiated」，突出主动性
- admin 后台本轮不动（后续单独优化）

### 测试
- test.py + test_interest_images.py + test_resume_content.py 全套保持 PASS
## [1.8.3] - 2026-11-24

### 技能栈补齐 + CodeBuddy 移除 + 占位文案精简（spec：`docs/specs/2026-11-24-skills-polish-codebuddy-remove.md`）

- **C1 后端开发组**：补 Python、C++、JSON（5→8 项），JSON 作为接口/数据交换格式并入该组
- **C2 前端开发组**：补 TipTap（3→4 项，Deskshare 协作文档项目实证）
- **C3 数据库/自动化组**：补 MySQL、Python 自动化（2→4 项）
- **C4 ERP/报表组**：补 SAP GUI、ERP WEB GUI（3→5 项）
- **C5 AI Agent 工具组**：移除 CodeBuddy 单项（7→6 项，组保留：DSH/Claude Code/Codex/灵光/WorkBuddy/Trae）；同步删除 app.js 图标定义与测试断言
- **C7 secOffDutyNote**：去掉占位后缀，只留「工作之外，也在认真生活。」/「Life beyond work.」
- **C8 interests 卡片**：移除 hint「后续可替换 / 增加图片」文案 + 渲染改条件判断（中英双语）
- **C9 app.js ICONS**：删除 CodeBuddy 图标定义
- 技能组数维持 7（不增不减分组）；AI/云/系统组、LLM 模型组不变
- 中英双语镜像同步

### 测试
- test/test.py + test/test_interest_images.py + test/test_resume_content.py + cdp-print 全套保持 PASS
- test_interest_images.py C8 断言由 7 项改 6 项（去 CodeBuddy）
## [1.8.2] - 2026-11-24

### 修复 CI 大文件缺失：app.js/test.py 未进远端（spec：`docs/specs/2026-11-24-fix-ci-large-files.md`）

- **背景**：PR #15 合并后 CI 失败。公司防火墙 DPI 拦截 >36KB 的 Contents API 上传，导致 app.js(61KB)/test.py(52KB) 从未进远端，远端旧 test.py 断言技能组=5 对着新版 resume.json(7组)失败。
- **C1** server.js `unpackVendored()` 改 mtime 覆盖逻辑（gz 比 js 新则覆盖）
- **C2/C3** 新增 `public/app.js.gz`(18KB) + `test/test.py.gz`(17.5KB)，均在 36KB 阈值内可穿防火墙
- **C4/C5** deploy-test.yml + deploy-prod.yml 加 `Restore large files from .gz` 解压步骤
- **C6** 清理废弃旧 gz
- **C7** `public/app.js` 加入 .gitignore（与 gsap 模式一致，由 gz 解压生成）
- **C8** 测试：test.py 289/289 + test_interest_images 48/48 + cdp-print 31/31

## [1.8.1] - 2026-11-24

### 兴趣改写 + 项目/兴趣配真实图片 + AI 工具技能组（spec：`docs/specs/2026-11-24-interest-images-update.md`）

- **C1 兴趣 3 条改写**：技术折腾（4 个项目）、运动生活（羽毛球/徒步/游泳/健身）、摄影爱好（A7C2+2070G）
- **C2-C3 配真实图片**：7 张主题图（豹豹助手暖色扁平 + 其余线描+暖橙点缀），svgArt 增加图片分支，无图回退 SVG
- **C8-C9 技能栏新增**：AI Agent 工具组（DSH/Claude Code/Codex/灵光/WorkBuddy/CodeBuddy/Trae）+ LLM 模型组（GLM/DeepSeek/QWEN/GPT）
- **文案对齐**：secProjectsNote/secSkillsNote/chips 项目数 3→4、技能 5→7 组
- 测试：test.py 276/276 + 契约 48/48 + cdp-print 31/31

## [1.8.0] - 2026-11-23

### 简历内容更新：项目板块重组 + 多板块同步（spec：`docs/specs/2026-11-23-resume-content-update.md`）

- 项目板块 3→4（豹豹助手含豹豹文档 → ship-it → 个人知识库 → AiPro Bridge）
- ai 版 summary/advantages 更新、技能栏补 RAG/MCP/Prompt Engineering、证书荣誉口径统一、英文镜像

 (CHANGELOG)

本项目遵循 [语义化版本](https://semver.org/lang/zh-CN/) 规范。

## [1.7.2] - 2026-11-16

### 宽度变化过渡动画（spec：`docs/specs/2026-11-16-resize-transition.md`）

- **C1 CSS transition**：给响应式断点会变化的布局属性加 `transition: 0.4s ease`——`.proj-item`/`.exp-item`/`.od-item`/`.hero-inner`/`.about-wrap`/`.skill-cards`/`.eh-grid`/`.footer-main` 的 `grid-template-columns` + `gap`；section 的 `padding`；`.proj-metric`/`.exp-metric` 的 `font-size`；`.nav-menu`/`.nav-burger` 的 `opacity`。拖动窗口宽度跨越断点时布局平滑过渡而非突变。Chrome 111+ 支持 grid transition，旧浏览器降级为瞬间切换
- **C2 View Transitions API**：语言切换（中/英）用 `document.startViewTransition` 包裹 `render()`，整页交叉淡变过渡（93% 浏览器支持，不支持则直接 render 瞬间切换）

### 测试
- `test/cdp-transition-verify.mjs`（12 项）：C1 transition 声明 + C2 startViewTransition 调用 + 语言切换正确 + 既有功能不破坏
- 既有回归：test/test.py 276/276 + cdp-print.mjs 31/31 + cdp-mobile-verify.mjs 30/30
- check_spec.py 机器校验 PASS（0 错误）

## [1.7.1] - 2026-11-16

### 手机端适配修复（spec：`docs/specs/2026-11-13-mobile-projects-fix.md`）

- **C1 featured 项目塌缩**：个人作品主打项目（豹豹助手）因 CSS 特异性 bug 在 ≤1000px 未塌缩单列，内容挤在 106px 宽、卡片高 2126px、SVG 严重变形——补 `.proj-item.featured { grid-template-columns: 1fr; }` 修复
- **C2 苹果官网式汉堡菜单**：手机端（≤760px）7 项锚点菜单改为 2 条杠汉堡按钮 + 点击展开面板跳转；面板展开时导航栏常驻不隐藏；面板与导航栏留 18px 间距；背景 `backdrop-filter: blur(6px)` 虚化
- **C3 滚动隐藏/停止显示**：手机端导航栏下滑隐藏、停止 600ms 后恢复、上滑立即显示、顶部常驻、面板展开时不隐藏（iOS Safari 式）
- **C4 触摸目标 ≥44px**：lang-btn/nav-print/nav-burger/fc-links a/proj-link 在 ≤760px 加大到 ≥44px
- **C5 数据压图字号**：≤560px proj-metric/exp-metric 字号降至 32px
- **C6 中小视口禁用入场动画**：≤1024px（手机+平板）禁用 GSAP `gsap.from()` 入场动画（ScrollTrigger 在中小视口不可靠触发导致 14~28 个元素 opacity:0 大片空白）；改用 `gsap.fromTo()` + `immediateRender:false`，元素默认可见、滚动到触发点才播放动画；resize 跨断点切换无残留空白；桌面端 ≥1025px 动画不变

### 测试
- `test/cdp-mobile-verify.mjs`（30 项）：C1-C5 坐标断言 + 桌面端不变性 + 768px 断点边界
- `test/cdp-mobile-c5.mjs`（12 项）：C3 滚动隐藏/停止/上滑 + 背景虚化 + 面板展开锁定
- `test/cdp-resize-blank.mjs`：resize 三端切换无空白（9 次切换全 0 隐藏）
- `test/cdp-mobile-opacity.mjs` + `test/cdp-tablet-opacity.mjs`：手机/平板无 opacity:0 元素
- `test/cdp-anim-play.mjs`：桌面端滚动时动画正常播放（opacity 0→1）
- `test/cdp-desktop-anim.mjs`：桌面端动画初始态 + 滚动恢复
- `test/cdp-print.mjs`（31 项）：P1 断言更新（C6 修复后无 opacity:0）+ 打印横竖版
- `test/test.py`（276 项）：修复 f-string 反斜杠语法错误（main 既有 bug）
- check_spec.py 机器校验 PASS（0 错误）

## [1.7.0] - 2026-11-15

### 安全修复（代码层全面审查，spec：`docs/specs/2026-11-15-security-fixes.md`，审查记录：`docs/security-review-log.md`）

- **P0 修复**：
  - **畸形 URL 崩溃（DoS）**：`/%ZZ` 等非法 percent-encoding 使 `safeStatic` 抛 URIError 导致进程退出（任何匿名访客可单请求打崩服务，实测复现）——safeStatic 整体 try/catch + 请求处理器兜底 catch，任何未捕获异常不再终止进程
  - **管理后台保存损坏手机号**：admin.js 误用脱敏接口 `/api/data` 加载编辑器，保存时把 `176****6834` 写回文件覆盖真实号码（实测复现）——改用鉴权接口 `/api/data/full`
- **P1 修复**：
  - readBody 改 Buffer 收集再统一解码（原字符串拼接跨 TCP 分块损坏多字节中文，实测复现）
  - 登录限流防绕过：客户端 IP 取 `cf-connecting-ip` / XFF **末段**（原取 XFF 首段可伪造，无限爆破）；loginAttempts 过期清理 + 10000 条硬上限
  - 项目链接 scheme 白名单（`^https?://`），`javascript:` 链接不再渲染为可点击
- **P2 修复**：esc() 补单引号转义；`D.ver`/`p.link` 空值兜底防白屏；replace 特殊模式（`$&`/`$'`）注入防护（函数形式替换）；admin 未保存提醒脏标记生效；密码常量时间比较（sha256+timingSafeEqual）；MIME 补 `.woff2`；404/logout 补安全头；上传魔数校验收紧（超短 buffer 拒绝、webp 验 RIFF+WEBP）；数据校验黑名单扩展（iframe/object/embed/javascript:）
- **start.bat 修复**：UTF-8 代码页 65001；移除硬编码他人用户路径与密码明文回显；无 .env 时提示输入（v1.5.0 起拒绝 admin123，旧脚本实际已无法启动）
- **垃圾清理**：删除废弃脚本 `scripts/{deploy.sh, deploy.bat, deploy-remote.sh, generate-pr.sh, fix-readme.py}`（前两个含 admin123 默认回退隐患）；package.json 移除对应 npm scripts
- **测试**：新增 30 项 SF 用例（spec C1-C12 核销），总计 276 项全部通过

## 历史版本

1.6.0 及更早版本的变更记录已归档至 [`CHANGELOG-archive.md`](./CHANGELOG-archive.md)。
