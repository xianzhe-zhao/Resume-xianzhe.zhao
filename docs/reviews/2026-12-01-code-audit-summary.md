# 代码全面体检报告 — 2026-12-01

> 体检对象：Resume 仓库 HEAD = 2c698e1（v1.10.0 已上线）
> 体检维度：安全审查 / 代码健康 / 架构与接口（三方并行只读审计）
> 子报告：docs/reviews/2026-12-01-security-review.md（安全）、docs/reviews/2026-12-01-code-health.md（健康）、docs/reviews/2026-12-01-design-review.md（架构接口）
> 性质：只读审计汇总 + 可就地修项的处置计划

---

## 一、总体结论

| 维度 | P0 | P1 | P2/P3 | 总结论 |
|---|---|---|---|---|
| 安全 | 0 | 0 | 10 | 放行（P0/P1 清零） |
| 代码健康 | 0 | 0 | 5 垃圾 + 4 死代码 + 5 注释 + 5 一致性 | 良好，6 项 P2 待处理 |
| 架构接口 | 0 | 5 | 10 | 安全实现上乘，数据/测试有结构性债务 |

无 P0 阻断。安全面 P0/P1 清零，与上月持平。架构面发现 5 项 P1（影响正确性/可信发布），需后续 spec 处理。

## 二、最重要的发现（三方交叉确认）

### 明文与 .gz 发散（安全 P2-6 + 健康 G1-G3 + 架构隐性前提）

public/app.js、public/style.css、test/test.py 三件明文仍被 git 跟踪，但内容是 v1.10.0 之前的旧版（.skill-card 徽章墙），而各自的 .gz 是新版（.skill-table 行表）。生产由 CI gunzip -kf 还原 .gz 覆盖明文，所以线上是对的，但仓库里的明文是误导性死重：本地 node server.js 可能因 mtime 启发式跳过解包跑旧版；admin.js 的 exportHTML 可能导出旧版；审计/diff/blame 全部失真。

处置：git rm --cached 三件明文 + 完善 .gitignore，只留 .gz。需走 spec（改仓库结构）。

### test.py 在工作区崩溃是误报

design-audit 报告 test.py 退出码 1、KeyError(it)。经主脑独立核实：这是工作区明文陈旧所致——reset --hard 后 test.py 明文回到旧版（断言旧 5 组结构），但 app.js/style.css 也是旧明文。解包 .gz 到正确状态后，python test/test.py 289/289 全绿。CI 在干净 checkout 上也是 289/289（已见日志）。

design-audit 的其他发现（fullstack/pm chips 错配、脱敏不自洽、interview rel 死字段）仍然有效，需认真对待。

## 三、安全审查结论（sec-audit）

### 依赖面
- package.json 零依赖
- Node.js 24.22.1：联网核验 nodejs.org 公告，24.22.1 覆盖全部 24.x CVE，截至 2026-12-01 仍最新
- PM2 7.1.2 / GSAP 3.12.5 / ScrollTrigger 3.12.5：无新安全公告

### 外部输入面
- server.js 13 个端点：限流（5 次/15 分钟锁 IP）、常量时间比较、魔数校验、路径穿越防护、XSS 转义、CSP、X-Frame-Options 全部在位
- v1.10.0 增量：skills() 对缺失/null/空数组有守卫；GROUP_ICON 仅查表；esc() 覆盖 5 字符；.gz 无 BOM、UTF-8 完好

### 凭据
- 全树扫描：AWS Key / PEM / ghp_ / sk_ 全 0；ADMIN_PASSWORD= 11 处全为占位/变量名；password= 8 处全在 test.py（fixture）
- .env 未被 git 跟踪

### 新增 P2（本次发现）
| # | 级别 | 内容 | 处置 |
|---|---|---|---|
| P2-6 | P2 | 明文/.gz 发散 | 需 spec：git rm --cached + .gitignore |
| P2-7 | P2 | deploy-test.yml 内嵌 ADMIN_PASSWORD=test_password_for_ci（PUBLIC 仓库可见） | 改 GitHub Secret 或 CI 随机生成 |
| P2-8 | P2 | ci-deploy.sh 失败时 tail pm2 日志进 Actions 公网日志 | 改 artifact 私有上传 |
| P2-9 | P2 | GROUP_ICON 原型链健壮性 | hasOwnProperty 或 Object.create(null) |
| P2-10 | P2 | 4 诊断脚本旧选择器 .skill-card | 改 .skill-row（可就地修） |

## 四、代码健康结论（health-audit）

### 可就地修的低风险项
1. admin.css:267 删除空规则 .share-item + .share-item { }
2. admin.css:40 删除未引用令牌 --dur-slow（可选）
3. admin.js:154/:160/:174 去掉过时注释
4. start.bat git restore 丢弃 CRLF 噪声（P2-4）
5. P2-3 4 个 test/cdp-*.mjs 将 .skills .skill-card 改 .skills .skill-row（P2-10）

### 需 spec 的项
- P2-1 GROUP_ICON 原型链（P2-9）
- P2-2 style.css preview-mode 重复声明
- P2-5 明文三件 git rm --cached（P2-6，最高优先）
- P2-6 CI Verify 出公网抖动
- 4 项死代码（VER_SHORT/deskshare/it/test 死键等，与架构 P1-2 交叉）

## 五、架构与接口结论（design-audit）

### 5 项 P1（影响正确性/可信发布）
| # | 内容 | 影响 | 处置 |
|---|---|---|---|
| P1-1 | test.py 旧契约断言与新数据冲突；deploy-prod.yml 不跑测试 | 回归保护名存实亡 | 需 spec：更新断言 + prod 加测试门禁 |
| P1-2 | app.js 对 fullstack/pm 的 chips/NOW_TAG 静默错配；VER_SHORT/deskshare 死代码 | 全栈/PM 页面显示错误 | 需 spec：数据驱动或补齐 |
| P1-3 | 脱敏不自洽：页面注水未脱敏，/api/data 掩手机微信但不掩邮箱 | PII 泄露 | 需 spec：统一脱敏策略 |
| P1-4 | API 返回形状三套混用；未知方法返回 text 404；/api/save 校验偏松 | 消费不一致 | 需 spec |
| P1-5 | interview.json rel/tags 全空致 needsReview 死特性；中英不对称 | 代码数据不自洽 | 需 spec |

### 亮点
- 安全实现达单人项目上乘（限流/常量时间/魔数/路径穿越/原子写/安全头）
- 零依赖单文件后端 + 双分支 CI 隔离 + ci-deploy.sh 加固（ERR trap 回滚/20s 健康检查/secrets 不进 git）
- admin.css 与 style.css 实测相互独立（无 @import），后台加载独立性好

## 六、处置计划

### A. 本次就地修复（低风险，不需 spec）
1. 4 个诊断脚本 .skill-card 改 .skill-row（P2-10/P2-3）
2. admin.css 删空规则 + 未引用令牌
3. admin.js 去过时注释
4. start.bat git restore（不提交）
5. 建 docs/backlog.md 记录所有需 spec 的项

### B. 需后续 spec 的项（记入 backlog）
- [P1-1] test.py 断言更新 + prod 测试门禁
- [P1-2] fullstack/pm chips 错配 + 死代码清理
- [P1-3] 统一脱敏策略
- [P1-4] API 返回形状统一 + /api/save 校验收紧
- [P1-5] interview rel 死字段 + 中英对称
- [P2-6] 明文 git rm --cached + .gitignore（最高优先）
- [P2-7] CI ADMIN_PASSWORD 改 Secret
- [P2-8] CI 失败日志改 artifact
- [P2-9] GROUP_ICON 原型链
- [P2-2] style.css preview-mode 重复声明
- [P2-6] CI Verify 改本机自检

## 七、与上次审查对比

| 项 | 2026-11-15 | 2026-12-01 |
|---|---|---|
| P0 | 0 | 0 |
| P1 | 0 | 0（安全面）；架构面新发现 5 项 |
| 依赖 | Node 24.22.1 最新 | 24.22.1 仍最新 |
| start.bat 默认口令 | P2（已修） | 消解 |
| 新发现 | — | 明文/.gz 发散、CI fixture 可见、诊断脚本旧选择器 |

---

> 本报告汇总三方只读审计。就地修复项将在后续执行；需 spec 的项记入 docs/backlog.md。