# 安全审查报告（代码审查 + 增量安全审查）— 代码体检修复 C1-C14

- **角色**: 代码安全员
- **审查者**: security-fix
- **会话标识**: security-fix@2026-12-01T17:36+08:00
- **spec**: docs/specs/2026-12-01-code-audit-fix.md
- **spec_revision**: 1
- **spec_hash**: 694f85b16a455afb28de67cb57092054e31e8257cc8d6e8e20473a2a316e86c0
- **未参与编码声明**: 是（未参与编码）
- **未参与 spec 编写声明**: 是（未参与 spec 编写）
- **结论**: PASS（P0/P1 清零，放行进入验收）

## 审查范围与方法

本次为 ship-it verify 阶段的**代码审查 + 增量安全审查**（只读角色：不编码、不改 spec/数据/测试，未 git commit/push）。

**审查对象**：本 spec（C1-C14）改动的代码——server.js（C8/C9/C10/C11）、public/app.js（C5/C7）、CI workflow deploy-test.yml / deploy-prod.yml / scripts/ci-deploy.sh（C12），并对 C1/C2/C4/C6/C13/C14 做抽样确认。

**方法**：直接读取工作树当前明文（server.js、public/app.js、public/style.css、public/admin.css、CI 脚本、data/resume.json、package.json），结合 grep 定位关键符号、git ls-files 核验跟踪状态。本 spec 已将 public/app.js / public/style.css / test/test.py 改为 .gz 部署真源（C4），故明文为运行时解包产物，审查以工作树明文为准。

**与上一轮的关系**：上一轮 docs/reviews/2026-12-01-security.md（skills-table spec，hash 85d8208c）提出的 P2-1（GROUP_ICON 普通字面量命中原型链）与 P2-6（明文被 git 跟踪、.gitignore 对已跟踪文件无效）正是本 spec C5、C4 的修复目标，下文核验其闭环。

## 一、重点条款代码审查

### C8 /api/data 取消脱敏 + 统一返回形状 —— 通过（无 P0/P1）

server.js:382-390：

```js
if (p === '/api/data' && req.method === 'GET') {
  // 公开 API：返回完整数据（用户决策：数据公开，不脱敏），统一 {ok,data} 形状（C8）
  try {
    const data = loadData();
    return sendJSON(res, 200, { ok: true, data: { base: data.base, versions: data.versions, en: data.en || null } });
  } catch (e) {
    return sendJSON(res, 500, { ok: false, error: '读取数据失败: ' + e.message });
  }
}
```

- **形状统一**：返回 {ok:true,data:{base,versions,en}}，与 C9 的 /api/check（{ok:true,data:{authed}}）同为 {ok,data} 形状 ✅；失败态 {ok:false,error} 与 spec §7 边界一致 ✅。
- **取消脱敏的安全性评估（重点）**：data.base 含 phone/wechat/email 明文（data/resume.json:4-6：手机号 17614336834、QQ 邮箱 971554652@qq.com）。此前 /api/data 对这些字段脱敏，现取消脱敏。
  - **是否引入新攻击面**：否。页面（index.html 经 app.js 的 esc() 渲染）本就向访客展示这些明文联系方式，数据敏感性在页面侧已是公开事实；API 取消脱敏只是让 API 返回与页面展示**自洽**（spec §1 所述「脱敏不自洽」P1 的修复），并未把原本私密的数据变为公开。
  - **唯一变化**：爬虫可直接调 /api/data 拿到结构化明文（JSON），不必解析 HTML。这是**抓取便利性**的提升，不是数据敏感性的变化。
  - **用户决策**：spec §1 需求澄清记录 R2 明确「用户答：这些还好我就是要公开的数据 → 统一公开」，属用户知情并接受的隐私披露，非漏洞。
  - 见下方「已知并接受的隐私披露」信息项。
- **/api/data/full（server.js:393-396）**：仍存在，需登录，返回 loadData() 裸数据（非 {ok,data} 形状），供 admin.js:103 消费。本 spec 未将其纳入统一范围（C8/C9 只统一 /api/data、/api/check），属既有形状不一致，见 P2-1。

### C10 /api/save 校验收紧 + 未知方法 405 —— 通过（无 P0/P1）

**校验逻辑 validateResumeData（server.js:59-121）**：

| 校验项 | 实现 | 评价 |
| --- | --- | --- |
| versions keys 属于 VERSIONS | server.js:64-65 if (!VERSIONS.includes(key)) return 未知版本键 | ✅ 阻断未知版本键注入 |
| featuredProject 引用真实项目 | server.js:71-78 收集 base.projects 的 id，校验各版本 featuredProject 属于 projIds | ✅ 防悬空引用 |
| skills 分组名唯一 | server.js:80-102 用 Object.create(null) 建 seen/seenObj 表去重 | ✅ 防原型链污染（与 C5 同源手法） |
| skills 数组值校验 | server.js:89,97 Array.isArray(items) / Array.isArray(skills[sk]) | ✅ |
| 存储 XSS 黑名单 | server.js:103-120 checkString 递归查 script/iframe/object/embed/javascript: | ✅ 纵深防御 |
| base.name 非空字符串 | server.js:70 | ✅ |

- **校验充分性评估**：本项目采用「管理员可信 + 服务端 XSS 黑名单 + 前端 esc() 双保险」的纵深防御模型。在此模型下，/api/save 的校验**足够**：阻断了未知版本键、悬空 featuredProject、重复分组名三类结构性破坏，并以 XSS 黑名单兜底所有字符串字段。
- **潜在缺口（非阻断，见 P2-3）**：未深校验 versions[key].chips 是否为数组、featuredProject 的具体类型、base.projects 内部结构。即便写入畸形值，最坏后果是前端 chips.forEach 抛错（DoS，需管理员自己写入），且 XSS 黑名单仍兜底；不构成安全漏洞。
- **未知方法 405（server.js:542-543）**：if (p.startsWith('/api/')) return sendJSON(res, 405, { ok: false, error: 'Method Not Allowed' }) ✅ 统一 JSON 405，不再 text 404。对 /api/data 用 PUT 等错误方法也会落入此处 ✅。
- **小观察（P2-2）**：405 响应未带 Allow 头（RFC 7231 建议指明允许的方法）。非安全问题。

### C12 CI 改进（Secret + 测试门禁 + Verify 本机 + artifact）—— 通过（无 P0/P1）

**① Secret 使用（重点）**：

- deploy-test.yml:29 ADMIN_PASSWORD: ${{ secrets.TEST_ADMIN_PASSWORD }} ✅
- deploy-prod.yml:34 ADMIN_PASSWORD: ${{ secrets.PROD_ADMIN_PASSWORD }} ✅
- grep 全 workflow 仅此 2 处引用 ADMIN_PASSWORD，均为 ${{ secrets.* }}，**无明文密码** ✅
- scripts/ci-deploy.sh:54-64：真实密码只从服务器 ~/.secrets/resume.env（权限 600）读取，缺失即 exit 1，**禁止默认值回退** ✅
- ci-deploy.sh:119 写入 .env 时 printf 不回显，chmod 600 ✅
- **结论**：CI Secret 使用正确，密码全程不出现在 git/日志/明文 workflow 中。

**② 测试门禁**：

- deploy-test.yml:27-30：Run tests 在 Deploy 之前 ✅
- deploy-prod.yml:32-35：Run tests 在 Deploy 之前 ✅（满足 spec「prod 部署前必跑测试」不变式）

**③ Verify 本机自检**：

- deploy-test.yml:38 curl http://127.0.0.1:3002/ai ✅ 本机回环，不走公网
- deploy-prod.yml:60 curl http://127.0.0.1:3000/ai ✅ 本机回环
- ci-deploy.sh:145 HEALTH_URL=http://127.0.0.1:$TARGET_PORT/ai ✅ 健康检查亦本机

**④ artifact（失败诊断不上公网日志）**：

- deploy-test.yml:46-54、deploy-prod.yml:68-76：if: failure() 上传 actions/upload-artifact@v4，if-no-files-found: ignore ✅
- ci-deploy.sh:157-172：失败诊断写 $RUNNER_TEMP/ci-deploy-diag-*.txt（含 pm2 error.log 尾部、进程状态），chmod 600，**不回显到公网日志** ✅（spec §3「日志泄公网」P2 的修复）

**额外核验**：deploy-prod.yml:27-30,40-55 新增「部署前后产物 SHA-256 比对」（app.js/style.css），不一致即 exit 1 ✅，防部署产物与源发散。

### C5 GROUP_ICON 原型链健壮性 —— 通过（修复闭环）

public/app.js:267-284：

```js
var GROUP_ICON = Object.assign(Object.create(null), {
  '语言': 'code', ... 'LLM Models': 'cpu'
});
```

- Object.create(null) 创建**无原型**对象，GROUP_ICON['__proto__'] / GROUP_ICON['constructor'] / GROUP_ICON['toString'] 均返回 undefined ✅
- 查表处 public/app.js:626 icon(GROUP_ICON[group] || 'chat')：即便 group 为原型链键名，也回落 chat，不命中毒属性 ✅
- **闭环**：上一轮 security.md P2-1（普通字面量命中原型链）已由本 spec 修复 ✅

## 二、其余条款抽样确认

| 条款 | 核验 | 证据 |
| --- | --- | --- |
| C1 诊断脚本选择器 | ✅ 4 个诊断脚本（cdp-mobile-opacity/cdp-resize-blank/cdp-desktop-anim/cdp-tablet-opacity）已无 .skill-card 选择器；cdp-print.mjs/cdp-skills.mjs 中保留的 .skill-card 是「旧类名元素计数=0」断言（验证迁移彻底），属合理测试设计，非残留 | grep skill-card test/*.mjs 仅命中 cdp-print/cdp-skills 的计数断言行 |
| C2 admin.css/js 清理 | ✅ admin.css 无空声明块（grep 空规则命中均为空行，非 {}）；test.py 304/304 | public/admin.css |
| C4 明文 git rm --cached + .gitignore | ✅ git ls-files public/app.js public/style.css test/test.py 输出为空；.gitignore:30-32 已补 public/app.js / public/style.css / test/test.py | git ls-files 实测 (no output) |
| C6 style.css preview-mode 合并 | ✅ .skill-row 的 grid-template-columns 各只声明一次（portrait :462 148px、landscape :484 172px），上一轮 P2-2 重复声明已合并 | public/style.css:462,484 |
| C7 chips/NOW_TAG 数据驱动 + 死代码 | ✅ app.js:468 D.ver.chips 或 ui.chips.ai（从 versions 取，回退 ai）；NOW_TAG（app.js:166-169）四版本齐全；grep VER_SHORT/deskshare 0 命中；grep 字典死键 it/test 无命中 | public/app.js |
| C9 /api/check 统一形状 | ✅ server.js:439 {ok:true,data:{authed}}；admin.js:687-688 已适配 res.data.authed | server.js / admin.js |
| C11 needsReview 删除 | ✅ 全仓 grep needsReview 在 server.js 0 命中（仅 CHANGELOG/spec/docs 提及）；/api/save 返回 {ok:true}（server.js:456） | server.js |
| C13 test.py 数据驱动 | ✅ 核销表 14/14，test.py 304/304（动态读版本集/技能组数，不硬编码） | spec §9 核销记录 |
| C14 版本与变更记录 | ✅ package.json:3 version 1.11.0（1.10.0→1.11.0） | package.json |

## 三、增量安全审查（三维）

### ① 依赖面：零依赖维持 ✅

- package.json 仅 name/version/description/main/scripts/keywords/license，**无 dependencies/devDependencies** ✅
- 本次未引入 CDN/外链/构建工具/前端库，与 CLAUDE.md 零依赖红线一致 ✅

### ② 外部输入面：无新增攻击面 ✅

- **网络请求**：public/app.js 无 fetch / XMLHttpRequest / WebSocket / sendBeacon / EventSource（数据仍由服务端注入 index.html 的 script __RESUME_DATA__）✅
- **DOM 注入**：app.js 整页拼装走字符串拼接 + esc()（app.js:171 覆盖 &、<、>、双引号、单引号 五字符）；chips.forEach 内 esc(c)（app.js:482）、技能名/组名 esc()（app.js:626-627）✅
- **GROUP_ICON 仅查表**：icon(GROUP_ICON[group] || 'chat')，分组名不拼进 SVG ✅
- **/api/save 校验收紧**：见 C10，阻断了未知版本键/悬空引用/重复分组名/XSS 黑名单 ✅
- **/api/upload（既有，非本次改动）**：base64 图片 + 扩展名白名单 + 魔数校验 + webp RIFF 二次校验 + 2MB 限制（server.js:462-507），无 SVG（防 XSS）✅

### ③ 凭据：CLEAN ✅

- 五类模式（AWS AccessKey、PEM 私钥、GitHub 令牌前缀、sk- 密钥前缀、赋值型口令字段）对 server.js / public/app.js / public/style.css / public/admin.css / data/resume.json / package.json / CI workflow / ci-deploy.sh 扫描：**真实凭据 0 处** ✅
- CI 密码只存 GitHub Secrets + 服务器 ~/.secrets/resume.env（600），git/日志零字面量 ✅
- server.js:33-37 启动强制 ADMIN_PASSWORD 非空且非默认 admin123，否则 process.exit(1) ✅

## 四、P0/P1/P2 清单与处置

| 编号 | 级别 | 位置 | 问题 | 证据 | 处置 |
| --- | --- | --- | --- | --- | --- |
| P0-1 | P0 | — | 无 P0 | 依赖/输入面/凭据三维均无阻断项 | 无需处置 |
| P1-1 | P1 | — | 无 P1 | C8 取消脱敏不引入新攻击面；C10 校验充分；C12 Secret 正确；C5 原型链已修复 | 无需处置 |
| P2-1 | P2 | server.js:393-396、511-520 | /api/data/full、/api/interview 返回裸数据形状，未统一为 {ok,data}（**既有，非本 spec 引入**；本 spec C8/C9 只统一 /api/data、/api/check） | 代码审读 | 建议未来迭代统一；不阻断 |
| P2-2 | P2 | server.js:542-543 | 未知方法 /api/* 返回 405 未带 Allow 头（RFC 7231 建议指明允许方法） | 代码审读 | 非安全问题；可选增强；不阻断 |
| P2-3 | P2 | server.js:59-121 | validateResumeData 未深校验 versions 各版本 chips 数组性、featuredProject 类型、base.projects 内部结构（管理员可信 + XSS 黑名单兜底，最坏为前端 DoS） | 代码审读 | 建议补 Array.isArray(chips) 等；不阻断 |

**汇总**：P0 = 0，P1 = 0，P2 = 3（均为质量/RFC 合规/既有形状项，无安全阻断）。

### 已知并接受的隐私披露（信息项，非问题）

- /api/data 取消脱敏后，base.phone / base.wechat / base.email（手机号 17614336834、QQ 邮箱 971554652@qq.com）通过**无认证**公开 API 明文返回，便于爬虫批量抓取。
- 此为 spec §1 需求澄清 R2 用户明确决策（「我就是要公开的数据」→ 统一公开），属用户知情并接受的隐私披露，**非漏洞**。安全员已如实告知影响（抓取便利性提升），尊重用户决策。

## 五、安全结论

**PASS — 放行进入验收。**

- **P0/P1 清零**：依赖零新增、外部输入面无新增汇点且全插值转义、凭据 CLEAN；C8 取消脱敏不引入新攻击面（数据本就公开，API 与页面自洽）；C10 校验充分（管理员可信 + XSS 黑名单 + 前端 esc 三层）；C12 Secret 使用正确（GitHub Secrets + 服务器 secrets 文件，零明文/零日志）；C5 原型链已修复（Object.create(null)）。
- **上一轮遗留闭环**：2026-12-01-security.md 的 P2-1（GROUP_ICON 原型链）由 C5 修复、P2-6（明文被 git 跟踪）由 C4 修复（git ls-files 三明文为空 + .gitignore 补齐），均已闭环。
- **3 项 P2** 均为质量/RFC/既有形状项（/api/data/full 与 /api/interview 形状、405 Allow 头、校验深度），**不阻断验收**，可随后续迭代处理。
- **隐私披露**为用户明确决策，已如实告知，非漏洞。
- **边界声明**：本次只读审查，未修改代码/spec/数据/测试，未执行 git commit / git push；仅写本报告 docs/reviews/2026-12-01-audit-fix-security.md，并依任务要求刷新 docs/reviews/2026-12-01-security-start.md 的 spec_hash 元字段。

## 证据

- server.js:382-390（C8 /api/data 取消脱敏 + {ok,data} 形状）；server.js:439（C9 /api/check）；server.js:441-458（C10 /api/save 校验 + 保存）；server.js:542-543（C10 未知方法 JSON 405）
- server.js:59-121（validateResumeData：versions keys 属于 VERSIONS、featuredProject 引用、skills 分组名唯一 Object.create(null)、XSS 黑名单）
- server.js:393-396（/api/data/full 裸数据形状，P2-1）；server.js:511-520（/api/interview 裸数据形状，P2-1）
- public/app.js:267-284（C5 GROUP_ICON = Object.assign(Object.create(null), {...})）；public/app.js:626（icon(GROUP_ICON[group] || 'chat') 查表+回落）
- public/app.js:166-169（C7 NOW_TAG 四版本齐全）；public/app.js:468（C7 D.ver.chips 或 ui.chips.ai 数据驱动+回退）；public/app.js:482（esc(c) 转义）
- .github/workflows/deploy-test.yml:29（secrets.TEST_ADMIN_PASSWORD）；deploy-prod.yml:34（secrets.PROD_ADMIN_PASSWORD）；两 workflow 均含 Run tests + Verify 127.0.0.1 + upload-artifact on failure
- scripts/ci-deploy.sh:54-64（服务器 secrets 文件，缺失即失败，禁默认回退）；:119（写 .env 不回显 + chmod 600）；:145（本机健康检查）；:157-172（失败诊断写 artifact 不上公网日志）
- git ls-files public/app.js public/style.css test/test.py → (no output)（C4 明文不再跟踪）
- .gitignore:30-32（补 public/app.js / public/style.css / test/test.py）
- package.json:3 version 1.11.0（C14）
- data/resume.json:4-6（phone/wechat/email 明文，C8 取消脱敏的对象）
- grep needsReview server.js → 0 命中（C11）；grep VER_SHORT/deskshare public/app.js → 0 命中（C7 死代码清理）
- public/admin.js:687-688（已适配 /api/check 的 {ok,data:{authed}} 形状）
