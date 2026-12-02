# 周期安全审查报告（2026-12-01）

- **类型**：周期安全审查（月度周期，基线 2026-11-15，距今 16 天）
- **审查者**：sec-audit（代码安全审查员，只读角色）
- **仓库根**：`D:\project\Resume\.agents\worktrees\dsh-701d415d-f219`
- **HEAD**：`2c698e1`（origin/main，v1.10.0 已上线）
- **日期**：2026-12-01（Asia/Shanghai）
- **边界声明**：只读审计——未修改任何代码 / spec / 数据 / 测试，未执行 git commit / git push；仅写本报告一个文件。
- **与同日另一份报告的关系**：`docs/reviews/2026-12-01-security.md` 是 ship-it verify 阶段针对 v1.10.0 技能表改造的**增量**安全审查；本报告是**周期**审查（六大维度全覆盖），两者互补、无重叠冲突。本报告对增量报告的关键结论做了独立复验。

---

## 一、审查范围与方法

参照 `references/security-review.md` playbook，覆盖六大维度：依赖面、外部输入面、凭据、信任边界与响应头、v1.10.0 增量、CI/CD。

### 方法要点

1. **真实下发内容为准**：`public/app.js` / `public/style.css` / `test/test.py` 的**跟踪明文均为陈旧副本**（见 §八 P2-6），服务器启动时 `unpackVendored()` 与 CI `gunzip -kf` 会用 `.gz` 解压内容覆盖明文。故本报告对前端代码的审计一律以 `.gz` 解压后的内容为真源（app.js.gz→70472B/1170 行；style.css.gz→45056B），不以陈旧明文为准。
2. **独立复验**：对增量报告（`2026-12-01-security.md`）的 v1.10.0 关键结论（`skills()` / `GROUP_ICON` / `esc()` / `.gz` 完整性）逐项重新核验，未照搬。
3. **凭据扫描**：全树 ripgrep（默认尊重 `.gitignore`）+ `git ls-files` 敏感文件名 + git 历史残留表征。
4. **联网核验状态**：
   - **Node.js**：✅ **已联网核验**。`web_fetch` 取得 `nodejs.org` October 2026 与 March 2026 安全发布公告正文（HTTP 200）。October 公告确认基线所引 **CVE-2026-111497（Brotli 解码器越界写 RCE，High，影响 24.x）**，并含 CVE-2026-105482 / -105483 / -106069 / -105481；24.22.1 为 24.x 修复版。March 公告（CVE-2026-21637 / -21710 / -21712 / -21713 / -21714 / -21717 等）更早，24.22.1 已含其修复。检索未见 2026-11 / 12 新的 24.x 安全发布——**24.22.1 截至 2026-12-01 仍为最新 24.x 安全版本**。
   - **PM2 / GSAP / ScrollTrigger**：⚠️ `web_search` 返回来源但摘要内容为空，未能交叉印证；**沿用基线 2026-11-15 已核验结论**（PM2 7.1.2 不受 GHSA-x5gf-qvw8-r2rm 影响；捆绑 ws 8.21.0 ≥ 8.20.1 不受 CVE-2026-45736 影响；GSAP/ScrollTrigger 3.12.5 无安全公告）。

---

## 二、依赖面结论

| 组件 | 版本 | 来源 | 本次核验 | 结论 |
| --- | --- | --- | --- | --- |
| package.json 依赖 | 空（无 dependencies / devDependencies） | 仓库实测 | 字段不存在 | ✅ 零依赖维持，无供应链新增面 |
| Node.js | v24.22.1 | 基线服务器实测（运行时事实，仓库不锁定） | 联网核验 nodejs.org Oct/Mar 2026 公告 | ✅ 修复版，覆盖 Mar+Oct 全部 24.x CVE；未见更新 24.x 发布 |
| PM2 | 7.1.2 | 基线服务器实测 | 联网未取得有效摘要，沿用基线 | ✅ ≥7.0.0（ReDoS GHSA-x5gf-qvw8-r2rm 修复线）；捆绑 ws 8.21.0 ≥ 8.20.1 |
| GSAP / ScrollTrigger | 3.12.5 | `public/*.gz` vendored | 联网未取得有效摘要，沿用基线 | ✅ 纯动画库，无网络/文件/DOM 注入面，无公告 |
| Python（test.py） | 3.14.5 | 基线 | 仅标准库 | ✅ OSV 不适用 |

- **零依赖红线**：`package.json` 仅 name/version/description/main/scripts/keywords/license 七字段，无任何依赖字段。前端无 CDN/外链（`style.css` 的 url() 仅指本站 /fonts/jost-latin.woff2；`app.js` 无外部脚本加载）。**若 verify 后出现任何依赖字段即判 P0 阻断**——本次未出现。
- **Node CVE 与 server.js 代码路径相关性**（联网核验延伸）：October/March 公告中影响 24.x 的 CVE 多数不被 `server.js` 触达——不做 `dns.resolve*`（CVE-2026-105482 N/A）、无出站 TLS checkServerIdentity（-105483 / -106069 N/A）、是 HTTP/1.1 服务端非 HTTP/2 客户端（-105481 / -21714 N/A）、不用 HMAC 验签（-21713 N/A，密码比对用 timingSafeEqual）；`new URL(req.url,...)` 的畸形 URL 风险（-21712）被外层 try/catch 兜底为 500 且 24.22.1 已修；Brotli（-111497）仅解压本地 `.gz` 无用户压缩输入面。即便如此，24.22.1 已统一修补，纵深防御充足。

---

## 三、外部输入面（逐端点）

`server.js` 共 10 个 API 端点 + 页面路由 + 静态文件。所有响应统一附加 SECURITY_HEADERS（X-Content-Type-Options: nosniff / X-Frame-Options: DENY / X-XSS-Protection: 1; mode=block / Referrer-Policy: strict-origin-when-cross-origin，server.js:51-56）。

| # | 端点 | 方法 | 鉴权 | 输入处理 | 结论 |
| --- | --- | --- | --- | --- | --- |
| 1 | /api/data | GET | 公开 | 返回脱敏数据；手机/微信用 `(\d{3})\d{4}(\d{4})` 掩码（server.js:358-359） | ✅ 见 P2-5（掩码正则仅匹配 11 位） |
| 2 | /api/data/full | GET | 会话 | getSession 校验，未登录 401（:364-367） | ✅ |
| 3 | /api/login | POST | 限流 | 5 次/15 分钟锁 IP（:46-48）；getClientIP 取 cf-connecting-ip 优先、XFF **末段**（:176-187，修正基线 P1-V4 XFF 首段伪造）；safePasswordCompare 用 SHA-256+timingSafeEqual 常量时间（:320-328）；Cookie HttpOnly; SameSite=Lax; Secure（:390） | ✅ |
| 4 | /api/logout | POST | 会话 | 删除会话 + 清 Cookie Max-Age=0（:401-408） | ✅ |
| 5 | /api/check | GET | — | 返回 authed 布尔（:410） | ✅ |
| 6 | /api/save | POST | 会话 | readBody Buffer 收集 + 1MB 限（:154-170，修正基线 P1-V3 多字节损坏）；validateResumeData 黑名单 `</script>` / `<script>` / `<iframe>` / `<object>` / `<embed>` / javascript:（:70-88）；原子写 .tmp+rename（:139-143） | ✅ |
| 7 | /api/upload | POST | 会话 | base64 图片；扩展名白名单（禁 SVG，:476）；魔数校验 png/jpg/gif/webp（:483-497）；webp 额外校验 RIFF+WEBP（:499-502）；2MB 限；**固定文件名** avatar.&lt;ext&gt;（:505，无路径穿越） | ✅ |
| 8 | /api/interview | GET | 公开 | 返回面试题库（纯题目）（:513-522） | ✅ |
| 9 | /api/interview/save | POST | 会话 | validateInterviewData 结构 + 同款黑名单（:91-124）；原子写（:536-538） | ✅ |
| 10 | 页面路由 / /it /test /ai /fullstack /erp /pm /admin | GET | — | /admin 设 CSP（:553）；公开页 servePublicPage 注入数据并用 \u003c / \u003e / \u0026 转义防 `</script>` 突破（:302-309，函数式 replace 防 $& 模式注入） | ✅ |
| 11 | 静态文件 | GET | — | safeStatic：decodeURIComponent 包 try/catch（畸形 %ZZ → 404，修正基线 P0-V1 进程崩溃）；path.normalize + resolve + startsWith(PUBLIC_DIR+sep) 防穿越（:247-265） | ✅ |
| 12 | 404 兜底 | — | — | 纯文本 404（:570-571） | ✅ |

**进程韧性**：http.createServer 外层 try/catch（:331-342）兜底所有未捕获异常为 500，不终止进程（基线 P0-V1 修复在位）。

**客户端 public/app.js（.gz 解压真源）外部输入面**：
- fetch / XMLHttpRequest / WebSocket / sendBeacon / EventSource 命中 **0**——前端不发任何请求，数据由服务端注入 index.html 的 `/*__RESUME_DATA__*/`。
- URLSearchParams / location.search / location.hash 命中 **0**——无 URL 参数解析面。
- eval / new Function / document.write 命中 **0**。
- innerHTML 汇点 3 处：:11 静态错误提示（无插值）；:804 打印预览条（label 为 :798 固定常量）；:1158 主渲染 navBar+hero+...+skills+...（各子渲染器数据均经 esc()）。
- esc()（:179）覆盖 &、<、>、双引号、单引号 五字符，全文件 67 处调用，属性与文本插值一致转义。
- 项目链接 href 取 esc(p.link)，且前置 `/^https?:\/\//i.test(p.link)` 协议白名单（:616，防 javascript:，基线 P1-V5 修复在位）。
- svgArt 图片兜底 onerror（:430-434）：theme 仅在命中预定义白名单映射键（ABOUT_IMG / EXP_IMGS / PROJ_IMGS / INTEREST_IMGS）或正则 `^interest(\d+)$` 时才进入 onerror 插值，用户数据无法直达 onerror JS 上下文——无注入路径（依赖 CSP unsafe-inline 允许内联处理器，见 P2-3）。
- hero() 的 alt（:507）看似未转义，实则 :487 已 esc(D.base.name) 预转义，安全。

**客户端 public/admin.js 外部输入面**：
- esc()（:10）同款五字符；登录错误消息 esc(msg)（:81）；头像 img 的 src 取 esc(res.path)（:373，res.path 来自服务端固定文件名）；版本标签/技能分组名/面试题等所有动态插值均 esc()。
- exportHTML（:663-686）payload 未做 `</script>` 转义，但依赖服务端 validateResumeData 黑名单（已存 DATA 不含 `</script>`），且导出文件供管理员本地打开，低风险。
- 无 eval / new Function / document.write；仅同源 fetch。

---

## 四、凭据扫描结论

**结论：CLEAN——当前工作树零真实凭据。**

| 模式 | 命中 | 性质 |
| --- | --- | --- |
| AWS Access Key AKIA[0-9A-Z]{16} | 0 | — |
| PEM 私钥头 -----BEGIN …PRIVATE KEY----- | 0 | — |
| GitHub 令牌 ghp_… | 0 | — |
| sk- 密钥前缀 | 0 | — |
| ADMIN_PASSWORD=… 赋值 | 11 | 全为环境变量名引用/占位文本（你的密码 / $ADMIN_PASSWORD / %ADMIN_PASSWORD%）或测试断言，无真实值 |
| password=… 赋值 | 8 | 全在 test/test.py：testpass123（本地回环 3999 端口 fixture）+ wrong 变体 |
| secret= / token= / api_key= 赋值 | 0 | — |

- **.env 处置**：git ls-files 敏感文件名扫描命中 0——.env 未被跟踪；.gitignore:3-4 覆盖 .env / .env.*。现行密码只存服务器 ~/.secrets/resume.env（600），ci-deploy.sh:54-64 读取，缺失即失败、禁默认回退。
- **start.bat**：:39-40 首次运行交互输入并写入 .env，**无硬编码默认口令**（基线 P2-1 已消解）；server.js:33 拒绝 admin123。
- **deploy-test.yml:40** 内嵌 ADMIN_PASSWORD=test_password_for_ci——CI 跑 test/test.py 的临时 fixture（3999 端口），非部署凭据；部署仍读 ~/.secrets/resume.env。PUBLIC 仓库可见，见 P2-7。
- **git 历史残留**（基线 P2-4 沿用）：fd77ca1 / 58723ba 曾明文提交管理密码（2026-11-14 双分支 CI/CD 搭建事故），80090e9（v1.6.0 加固）移除并轮换。本次复验 HEAD 三文件（deploy-test.yml / deploy-prod.yml / ci-deploy.sh）均无明文。旧值仍存于公开历史但已失效；改写公网历史成本高且属假安全，未做，接受。

---

## 五、信任边界与响应头

**信任链**（不变）：浏览器 → Cloudflare Tunnel（TLS 终止于边缘）→ localhost:3000（HOST 默认 127.0.0.1，server.js:26，仅本机监听）。

| 响应头 | 取值 | 位置 | 评价 |
| --- | --- | --- | --- |
| X-Content-Type-Options | nosniff | server.js:52（全响应） | ✅ |
| X-Frame-Options | DENY | server.js:53（全响应） | ✅ 防点击劫持 |
| X-XSS-Protection | 1; mode=block | server.js:54 | ℹ️ 现代浏览器已弃用，无害保留 |
| Referrer-Policy | strict-origin-when-cross-origin | server.js:55 | ✅ |
| Content-Security-Policy | default-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' | server.js:313（公开页）/ :553（admin，无 font-src） | ⚠️ 见 P2-3（unsafe-inline 收紧空间） |
| Set-Cookie | HttpOnly; SameSite=Lax; Secure | server.js:390（登录） | ✅；CSRF 姿态见 P2-4 |
| HSTS | 源站未设 | — | ℹ️ 由 Cloudflare 边缘统一管理 HSTS，源站无需设 |

- **fork PR 防护**：两个 workflow 仅 push（main/test）+ workflow_dispatch 触发，**无 pull_request_target**——fork PR 无法在自托管 runner 上执行代码（基线结论在位）。
- **admin.html**：含 meta robots noindex,nofollow，后台不被搜索引擎收录。

---

## 六、v1.10.0 增量结论（独立复验）

v1.10.0 改造为纯客户端渲染变更（技能区由卡片网格改为单卡整行分组表），**未新增任何服务端端点、未新增客户端网络/URL 解析汇点**。对增量报告的四项重点独立复验：

| 项 | 位置（.gz 解压真源） | 复验结论 |
| --- | --- | --- |
| skills() 渲染器 | app.js:632-662 | ✅ (D.base&&D.base.skills)||{} 空值守卫（:634）；!keys.length return ''（:636）；!Array.isArray(items)||!items.length return（:641，防 null/非数组/空）；!rows.length return ''（:652，全空分组兜底）；计数 rows.length+total 实时拼装无硬编码（:642,:654-656） |
| GROUP_ICON | app.js:275-292 | ✅ 普通对象字面量，icon(GROUP_ICON[group]||'chat')（:644）经 icon()（:293-296）ICONS[name]||ICONS['chat'] 二级查表回落，组名/技能名不进 SVG，无 SVG 注入；原型链键风险见 P2-9 |
| esc() 覆盖 | app.js:179 / 644 / 647 | ✅ 五字符；组名 esc(group) 入 h3（:644），技能名 title 属性 + 文本节点双重 esc(name)（:647），无法闭合 title 属性 |
| .gz 产物完整性 | public/*.gz | ✅ 见下表 |

**.gz 完整性实测**（zlib.gunzipSync + SHA-256 + BOM 检测）：

| 文件 | gz(B) | head | 解压(B) | sha-256(前16) | 明文(B) | 明文 sha | 相等 | BOM |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| app.js.gz | 20599 | 1f8b0800 00000000 0203 | 70472 | b4e562dfca563e48 | 58370 | e28c149c25060977 | ❌ | 无 |
| style.css.gz | 10636 | 1f8b0800 00000000 0203 | 45056 | 4d439b139d473039 | 32191 | 7d1529791a6647ab | ❌ | 无 |
| gsap.min.js.gz | 28200 | 1f8b0800 00000000 000a | 72214 | 28033e449a31ebcc | 72214 | 28033e449a31ebcc | ✅ | 无 |
| ScrollTrigger.min.js.gz | 17681 | 1f8b0800 00000000 000a | 43380 | ad33c2df9ada8a66 | 43380 | ad33c2df9ada8a66 | ✅ | 无 |
| test.py.gz | 21049 | — | 65358 | b953727cd0195a4b | 52375 | 5aee2257a9caee33 | ❌ | — |

- gzip 头 mtime=0（确定性，等价 gzip -n）；app/style XFL=02（gzip -9），gsap/ST XFL=00。均可复现构建。
- **app.js.gz / style.css.gz 解压后无 BOM，UTF-8 中文完好**（GROUP_ICON 中文键 语言/后端/前端/数据/AI 工程/模型/架构与运维/企业系统/AI 编程工具 原样可读）。
- **gsap/ScrollTrigger 的 .gz 与明文逐字节相等**（vendored 第三方库稳定，非本次变更）。
- **app.js / style.css / test.py 的跟踪明文与各自 .gz 解压内容不相等**——明文为陈旧副本，.gz 为真源（见 P2-6）。

---

## 七、CI/CD 结论

| 项 | 位置 | 结论 |
| --- | --- | --- |
| 触发方式 | deploy-prod.yml / deploy-test.yml | ✅ 仅 push（main/test）+ workflow_dispatch，**无 pull_request_target**——fork PR 无法触发 runner 执行 |
| Runner | self-hosted（/home/xianzhe/actions-runner/_work/...） | ✅ 单用户仓库，仅协作者可触发；runner 可读 ~/.secrets，接受 |
| 凭据处置 | ci-deploy.sh:54-64 | ✅ 真实密码只从 ~/.secrets/resume.env 读（缺失/为空即 exit 1，禁默认回退）；source 加载 |
| .env 写入 | ci-deploy.sh:118-120 | ✅ rsync 后 printf 直写（不回显）+ chmod 600；rsync --delete 不会清除（写在 rsync 之后） |
| 失败回滚 | ci-deploy.sh:70-99 | ✅ set -euo pipefail + trap rollback ERR；部署前 cp -r 备份（保留近 5 份）；失败恢复备份+重启+非零退出 |
| 健康检查 | ci-deploy.sh:143-161 | ✅ 20 秒轮询 HTTP 200，失败 false 显式触发 ERR trap 回滚 |
| 大文件还原 | 两 workflow Restore large files | ✅ gunzip -kf 还原 test.py/app.js/style.css 后再测试/部署 |
| 验证 | 两 workflow Verify deployment | ✅ curl HTTP 200 判定；失败 exit 1 |
| 日志披露 | ci-deploy.sh:158 / deploy-test.yml:39 | ⚠️ 健康/验证失败时 tail/cat pm2 error 日志进 Actions 日志（PUBLIC 仓库公网可见）；server.js 不记凭据，当前无泄漏，见 P2-8 |

**回滚预案**：CI 失败自动回滚到备份版本（旧代码+旧 .env）并重启；workflow 标红。生产合并前不碰生产（PR 合并触发 CI 自动部署即用户授权）。

---

## 八、P0 / P1 / P2 清单

> 每条：编号 / 级别 / 位置 path:line / 证据 / 建议 / 是否阻断。

### P0（阻断）：0 条

无。

### P1（高优）：0 条

无。

### P2（加固/观察/流程，非阻断）：10 条

| 编号 | 级别 | 位置 | 证据 | 建议 | 阻断 |
| --- | --- | --- | --- | --- | --- |
| P2-1 | P2 | 运行时（服务器） | Node 24.22.1 是 24.x 最低修复版；联网核验截至 2026-12-01 未见更新的 24.x 安全发布 | 持续关注 Node 24.x 后续安全 releases，及时升级 | 否 |
| P2-2 | P2 | git 历史 fd77ca1 / 58723ba | 旧管理密码明文曾在公开历史（已轮换失效）；HEAD 三文件已无明文（本次实测） | 维持现状（改写公网历史成本高/假安全）；后续轮换只改 ~/.secrets/resume.env + 重新部署 | 否 |
| P2-3 | P2 | server.js:313 / :553 | CSP 含 unsafe-inline，允许内联脚本与内联事件处理器（如 app.js:430-434 svgArt onerror 兜底）；当前无利用路径（数据全 esc()，onerror 仅白名单键触发） | 长期可改 nonce-based CSP + 将 /*__RESUME_DATA__*/ 内联数据迁至 script[type=application/json]，以收紧至 default-src 'self'（去 unsafe-inline） | 否 |
| P2-4 | P2 | server.js:390 / 全 POST 端点 | /api/save / /api/upload / /api/interview/save / /api/logout 无 CSRF token，依赖 SameSite=Lax Cookie | 单用户简历系统威胁模型下 Lax 足够；若将来开放多用户或子域，升 SameSite=Strict 或加 token | 否 |
| P2-5 | P2 | server.js:358-359 | /api/data 脱敏正则 `(\d{3})\d{4}(\d{4})` 仅匹配 11 位号码；非 11 位则原样返回（未脱敏）。当前数据为 11 位手机号，无泄漏 | 加长度/格式判断兜底，不符合则整体掩码或拒返 | 否 |
| P2-6 | P2 | public/app.js / public/style.css / test/test.py（跟踪明文）vs 各自 .gz | 三者明文（58370/32191/52375 B）均与 .gz 解压（70472/45056/65358 B）**不相等**——明文陈旧，.gz 为真源；.gitignore:30 仅登记 public/app.js 且对已跟踪文件无效，style.css / test.py 未登记 | 统一口径：git rm --cached 明文只留 .gz + 完善 .gitignore，或修正 spec 流程规则；审计一律以 .gz 为准（本报告已如此） | 否 |
| P2-7 | P2 | deploy-test.yml:40 | 内嵌 ADMIN_PASSWORD=test_password_for_ci 作 CI 测试 fixture（仅 3999 临时端口，非部署凭据）；PUBLIC 仓库可见 | 后续改为 GitHub Secret 或 CI 内随机生成，避免公网可见的固定测试口令 | 否 |
| P2-8 | P2 | ci-deploy.sh:158 / deploy-test.yml:39 | 健康/验证失败时 tail/cat pm2 error 日志进 Actions 日志（PUBLIC 仓库公网可见） | 保持「日志不记录凭据/敏感值」纪律；必要时将失败诊断日志改为 artifact 上传（私有）而非直打印 | 否 |
| P2-9 | P2 | app.js:275-292 / :644 | GROUP_ICON 普通对象字面量，GROUP_ICON[group] 可命中原型链键（constructor / __proto__ / toString）；实测经 icon() 二级回落 chat，不崩不注入 | 用 Object.prototype.hasOwnProperty.call(GROUP_ICON, group) 判定，或 Object.create(null) 建表 | 否 |
| P2-10 | P2 | test/cdp-mobile-opacity.mjs:24,46 / cdp-resize-blank.mjs:17,44 / cdp-desktop-anim.mjs:25 / cdp-tablet-opacity.mjs:20 | 4 个诊断脚本仍用 .skill-card 选择器，v1.10.0 改类名后命中 0，技能区静默漏检 | 统一改为 .skills .skill-row | 否 |

> 附：增量报告 2026-12-01-security.md 另列三项纯质量/流程 P2（CSS 镜像块冗余声明、CHANGELOG 测试结果待回填、start.bat CRLF 归一化噪声），与本安全审查无安全关联，此处不重复，详见该报告。

---

## 九、总结论

- **P0：0 条（清零）**
- **P1：0 条（清零）**
- **P2：10 条**（均为加固/观察/流程项，无安全阻断）

**结论：✅ PASS——放行。**

- 依赖面：零依赖维持；Node 24.22.1 联网核验为最新 24.x 安全版本且覆盖 Mar+Oct 全部 24.x CVE，多数 CVE 不被 server.js 触达；PM2/GSAP 沿用基线已核验结论。
- 外部输入面：10 端点鉴权/限流/转义/防穿越/原子写/魔数校验/常量时间比较全部在位；客户端无 eval/fetch/URL 解析，esc() 五字符一致覆盖，项目链接协议白名单防 javascript:。
- 凭据：当前工作树零真实凭据，.env 未跟踪，现行密码只在服务器 ~/.secrets/resume.env；历史残留已轮换失效（接受）。
- 信任边界与响应头：Cloudflare Tunnel→localhost:3000 不变；X-Content-Type-Options / X-Frame-Options:DENY / CSP / Referrer-Policy 在位；fork PR 无 pull_request_target 防护在位。
- v1.10.0 增量：skills() / GROUP_ICON / esc() / .gz 完整性独立复验通过，无新增攻击面。
- CI/CD：set -euo pipefail + ERR trap 回滚 + 密码出库 + 健康检查全部在位。

**下次周期审查**：建议 2026-12-15（每月一次；本项目非高危）。期间若有变更，按增量检查（新增依赖/新外部输入面）即可。
