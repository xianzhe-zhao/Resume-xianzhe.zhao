---
spec_version: 2
hash_scope: sections_1_8_a_normalized
spec_revision: 1
status: accepted
sign_prompt: "刚才的说明可能造成误解：是否要签约？如果需要签约，请发送“签约”两个字才可以；不发送“签约”两个字，我不会开始编码。只发送这两个字，不要加标点、引号或其他内容。"
sign_requested_at: "2026-12-01T17:03:57+08:00"
signed_by: "用户（会话内发送「签约」）"
signed_at: "2026-12-01T17:03:57+08:00"
sign_quote: "签约"
sign_hash: "694f85b16a455afb28de67cb57092054e31e8257cc8d6e8e20473a2a316e86c0"
confirmed_clauses: "C1-C14"
decisions: "全部16项修复；脱敏统一公开；EN只支持ai回退；API统一{ok,data}；明文git rm --cached；CI改Secret；版本1.11.0；不启用目标管理"
accept_prompt: "刚才的说明可能造成误解：是否需要验收？如果需要验收，请发送“验收”两个字才可以；不发送“验收”两个字，我不会进入 PR。只发送这两个字，不要加标点、引号或其他内容。"
accept_requested_at: "2026-12-02T08:12:30+08:00"
accepted_by: "用户（会话内发送「验收」）"
accepted_at: "2026-12-02T08:12:30+08:00"
accept_quote: "验收"
accept_commit: "2c698e10c9590555d09fdad36bec9f449cee5726"
accepted_items: "A1-A10"
---

# 2026-12-01 代码体检修复（16 项）— spec 契约

> 本文件是本次需求的唯一事实来源。
> 签约唯一判定：用户消息 strip() 后严格等于"签约"；验收唯一判定：严格等于"验收"。

---

## 1. 背景与目标（what & why）

2026-12-01 代码全面体检发现 16 项问题（安全 P2x5 + 健康 P3x4 + 架构 P1x5 + P2x2）。安全面 P0/P1 清零，但架构面有 5 项 P1 影响正确性（test.py 断言过时、fullstack/pm 页面错配、脱敏不自洽、API 形状混乱、interview 死字段），且明文与 .gz 发散是最重要的卫生问题。目标是全部修复，版本 1.10.0 -> 1.11.0（minor，涉及接口/数据/CI）。
需求来源：用户原话"全部做修复。再次检索是否有不应该上传的内容在Git上"+ 代码体检报告 docs/reviews/2026-12-01-audit-fix-analysis.html。

### 需求澄清记录（Step 1 产出，签约时展示给用户确认）

- **原始需求**："全部做修复。再次检索是否有不应该上传的内容在Git上。"
- **优化后需求**：修复代码体检发现的全部 16 项问题（5 项可就地修 + 5 项 P1 + 6 项 P2），覆盖安全/健康/架构三个维度；同时扫描 git 历史确认无凭据泄露。
- **优化说明**：把"全部做修复"拆成可验证的 14 条条款；明确了脱敏策略（用户决策：数据公开）、EN 版本策略、API 形状统一方案。
- **用户问答（分轮决策清单）**：
  - R1｜本轮查验：三份审计报告 + 可视化 HTML 报告；据此提问：修哪些（A 只修低风险 / B 修低风险+部分P2 / C 全部16项 / D 自选）；用户答："全部做修复"。
  - R2｜本轮查验：P1-3 脱敏策略有三种方案（页面脱敏/接口公开/统一公开）；据此提问：脱敏策略选哪个；用户答："这些还好我就是要公开的数据" -> 统一公开（/api/data 取消脱敏）。
  - R3｜本轮查验：git 历史扫描完成（无真实凭据、.env 从未入库、.dsh-project-memory 已删除+gitignored）；据此提问：EN 版本策略（补全 4 版本 vs 声明只支持 ai 回退）；推荐 B 声明只支持 ai（EN 访客极少，fb() 已有回退机制） -> 待用户确认。
- **用户约束（裁判员规则源）**：项目 CLAUDE.md（暖色 8 区、零依赖、admin 禁原生弹窗）；全局 AGENTS.md（ship-it 9 步、禁 AI 合并 PR）；docs/deploy-runbook.md（双分支 CI）。
- **决策展示记录**：可视化报告 docs/reviews/2026-12-01-code-audit-report.html 已展示给用户；决策树 docs/reviews/2026-12-01-audit-fix-analysis.html 含 5 个决策点。
- **四零件清晰度自评**：角色 高（简历维护者）、任务 高（修复 16 项体检问题）、背景 高（体检报告已量化）、要求 高（每项有修复方案+涉及文件+风险）。

## 2. 方案自审（怎么做）

- **复用盘点**：server.js 的 sendJSON() 可复用（统一返回形状）；app.js 的 fb() 回退机制可复用（EN 版本回退）；CI workflow 的 gunzip 步骤可复用（明文 rm --cached 后仍能还原）；test.py 的 check() 框架可复用（断言更新）。
- **决策**：B 扩展 -- 复用现有 sendJSON/fb()/CI gunzip/test 框架，扩展返回形状、补齐数据驱动、清理死代码。放弃了 A 复用（仅改配置无法修复 P1）；放弃了 C 新建（无新建组件需求，复用成本低）。
- **影响面**：页面 /ai /fullstack /erp /pm（chips/NOW_TAG 改数据驱动）；接口 /api/data（取消脱敏+统一形状）、/api/check（统一形状）、/api/save（校验收紧）、未知方法（JSON 405）；数据 resume.json（chips 移入 versions）、interview.json（rel 字段）；CI deploy-test.yml（Secret）、deploy-prod.yml（加测试+改 Verify）、ci-deploy.sh（artifact）；.gitignore（补 style.css/test.py）；test.py（断言更新）；public/app.js（chips/VER_SHORT/NOW_TAG/死代码/GROUP_ICON）；public/style.css（preview-mode 重复）；public/admin.css/js（清理）；4 个 cdp 诊断脚本（选择器）。
- **入口清单**：四方向页面（chips/NOW_TAG 显示）；/api/data GET（形状变化）；/api/check GET（形状变化）；/api/save POST（校验收紧）；/admin（技能编辑保存）；未知方法 API（405）；CI test/prod workflow。
- **兼容性**：/api/data 形状变化（裸数据->{ok,data}）会影响 admin.js 消费端，需同步改；chips 移入 versions 后 ai 版本需补数据；EN 访客访问 /fullstack 等回退 zh（fb() 已有）。
- **成本预算**：无（无 LLM/付费 API）。
- **安全增量**：自上次审查无新增依赖/外部输入面；本次 /api/data 取消脱敏是用户决策（数据公开），不引入新攻击面。
- **测试策略**：test.py 断言更新为数据驱动（动态读版本集/技能组数）；deploy-prod.yml 加测试门禁；坐标断言量 API 返回形状；回归范围=核心功能回归（四方向页面+API+鉴权+保存）。
- **前端演示**：N/A（无 UI 视觉变更，chips/NOW_TAG 是数据内容变化非布局变化）。
- **方案分析产出物**：docs/reviews/2026-12-01-audit-fix-analysis.html（5 个决策树 + 3 个最危险假设）。
- **变更涉及的文件清单**：public/app.js.gz、public/style.css.gz、public/admin.css、public/admin.js、data/resume.json、data/interview.json、server.js、test/test.py.gz、test/cdp-print.mjs、test/cdp-mobile-opacity.mjs、test/cdp-resize-blank.mjs、test/cdp-desktop-anim.mjs、test/cdp-tablet-opacity.mjs、.gitignore、.github/workflows/deploy-test.yml、.github/workflows/deploy-prod.yml、scripts/ci-deploy.sh、package.json、CHANGELOG.md、docs/specs/2026-12-01-code-audit-fix.md、docs/reviews/2026-12-01-audit-fix-analysis.html、docs/reviews/2026-12-01-*.md、docs/backlog.md、docs/security-review-log.md、docs/deploy-runbook.md。
- **降级声明**：Playwright 可用（坐标断言）；ast-grep/LSP 未安装 -> 影响面用 grep；CI/CD 可用（gh CLI）。
- **执行形态/角色矩阵**：形态 2 中改（跨模块、前后端联动、有接口变更）；必派 代码安全员+监察员+测试员+裁判员(J1/J3/J4)；按需 需求分析师（需求已由体检报告收敛）。
- **闸门**：开工前 check_roles --stage start；核销 --stage verify；验收 --stage accept。

**流程规则（P1..P3）**：

- **P1** 部署真源是 .gz（同上一个 spec）：编辑前先 gunzip -kf 还原，改完 gzip -9 -n 重打并校验 SHA-256。
- **P2** public/app.js/style.css/test.py 明文本次 git rm --cached 停止跟踪 + .gitignore 补 style.css/test.py（app.js 已在 .gitignore）。
- **P3** 测试断言按本契约重写，不从代码派生。

## 3. 技术蓝图

- **前端**：app.js 删除 VER_SHORT/VER_SHORT_EN/deskshare 死代码；chips 从 UI 字典移到 versions[versionKey].chips（ai/fullstack/erp/pm 各补）；NOW_TAG 改数据驱动；it/test 死键删除；GROUP_ICON 改 Object.create(null)；admin.css 删空规则+未引用令牌；admin.js 去过时注释；style.css preview-mode 重复声明合并。
- **后端**：/api/data 取消脱敏 + 返回改为 {ok:true,data:{base,versions,en}}；/api/check 改为 {ok:true,data:{authed}}；/api/save 校验收紧（versions keys、featuredProject、skills 分组名唯一）；未知方法 API 返回 JSON 405；删除 needsReview 死逻辑。
- **数据库**：无变更（文件存储）。data/resume.json 的 versions 各版本补 chips 字段；interview.json rel 字段保留不动。
- **环境依赖**：无新增依赖。CI：deploy-test.yml ADMIN_PASSWORD 改 secrets；deploy-prod.yml 加测试步骤 + Verify 改 127.0.0.1:3000 本机自检 + 产物 hash；ci-deploy.sh 失败诊断改 artifact 上传。

## 4. 非目标

- 不做：EN 版本补全（fullstack/erp/pm 的 en versions，EN 访客回退 zh 即可）。
- 不做：admin 编辑 UI 改版。
- 不做：新增功能或页面。
- 不做：引入任何前端库或构建工具。
- 不做：git 历史清理（.dsh-project-memory 历史残留接受，当前已删除+gitignored）。

## 变更类型

轨道：**refactor**（重构 + 修复）。步骤序列：1 澄清->2 spec->3 编码->4 既有测试全绿->5 核销->6 验收->7 PR->8 发布->9 清理。

## 5. 契约条款（C1 / C2 / ...）

### C1 4 诊断脚本选择器同步（revision: 1）

- **验收方式**：ai
- **前置条件**：test/cdp-*.mjs 存在
- **后置条件**：4 个 cdp 脚本 .skill-card 改 .skill-row；node --check 退出码 0；.skill-card 全部改为 .skill-row
- **失败行为**：脚本不存在则跳过（退出码 2）
- **不变式**：4 个脚本不再出现 .skill-card
- **修订台账**：rev1（原始）：4 诊断脚本选择器同步 -- 签约时确立，authority: user。

### C2 admin.css/js 清理（revision: 1）

- **验收方式**：ai
- **前置条件**：admin.css/admin.js 存在
- **后置条件**：admin.css 删空规则+未引用令牌；admin.js 去过时注释；无空规则、无未引用令牌、无过时注释
- **失败行为**：无
- **不变式**：admin.css 无空声明块
- **修订台账**：rev1（原始）：admin.css/js 清理 -- 签约时确立，authority: user。

### C3 start.bat CRLF 噪声消除（revision: 1）

- **验收方式**：ai
- **前置条件**：start.bat 存在
- **后置条件**：git diff --ignore-cr-at-eol --stat 输出为空；不进入提交；工作区与 HEAD 内容一致（忽略行尾）
- **失败行为**：无
- **不变式**：start.bat 不进提交
- **修订台账**：rev1（原始）：start.bat CRLF 噪声消除 -- 签约时确立，authority: user。

### C4 明文 git rm --cached + .gitignore（revision: 1）

- **验收方式**：ai
- **前置条件**：三件明文被跟踪
- **后置条件**：git ls-files 三件明文输出为空；.gitignore 补 style.css/test.py；git ls-files 输出为空；CI gunzip 仍能还原
- **失败行为**：git rm --cached 失败则停止
- **不变式**：仓库只跟踪 .gz
- **修订台账**：rev1（原始）：明文 git rm --cached + .gitignore -- 签约时确立，authority: user。

### C5 GROUP_ICON 原型链健壮性（revision: 1）

- **验收方式**：ai
- **前置条件**：GROUP_ICON 为普通对象
- **后置条件**：GROUP_ICON 改 Object.create(null)；不命中原型链键
- **失败行为**：无
- **不变式**：查表不命中原型链
- **修订台账**：rev1（原始）：GROUP_ICON 原型链健壮性 -- 签约时确立，authority: user。

### C6 style.css preview-mode 重复声明合并（revision: 1）

- **验收方式**：ai
- **前置条件**：preview-mode 有重复声明
- **后置条件**：同一选择器 grid-template-columns 只声明一次；无冗余声明
- **失败行为**：无
- **不变式**：preview-mode 与 print 一致但无冗余
- **修订台账**：rev1（原始）：style.css preview-mode 重复声明合并 -- 签约时确立，authority: user。

### C7 chips/NOW_TAG 数据驱动 + 死代码清理（revision: 1）

- **验收方式**：ai
- **前置条件**：chips 在 UI 字典按 4 键
- **后置条件**：chips 从 versions 取；NOW_TAG 补 fullstack/pm；删 VER_SHORT/deskshare/it/test；chips 从 versions[versionKey].chips 取；四方向显示正确；死代码删除
- **失败行为**：versions[versionKey].chips 不存在回退 ai
- **不变式**：chips 数=版本数；NOW_TAG 每版本有值
- **修订台账**：rev1（原始）：chips/NOW_TAG 数据驱动 + 死代码清理 -- 签约时确立，authority: user。

### C8 /api/data 取消脱敏 + 统一返回形状（revision: 1）

- **验收方式**：ai
- **前置条件**：返回裸数据且脱敏
- **后置条件**：返回 {ok:true,data:{base,versions,en}}，不脱敏；返回 {ok,true,data}，phone/wechat/email 明文；admin.js 适配
- **失败行为**：读取失败返回 {ok,false,error}
- **不变式**：/api/data 与页面一致（均公开）
- **修订台账**：rev1（原始）：/api/data 取消脱敏 + 统一返回形状 -- 签约时确立，authority: user。

### C9 /api/check 统一返回形状（revision: 1）

- **验收方式**：ai
- **前置条件**：返回 {authed:bool}
- **后置条件**：返回 {ok:true,data:{authed:bool}}；返回 {ok:true,data:{authed}}
- **失败行为**：无
- **不变式**：所有 GET API 返回 {ok:true,data}
- **修订台账**：rev1（原始）：/api/check 统一返回形状 -- 签约时确立，authority: user。

### C10 /api/save 校验收紧 + 未知方法 405（revision: 1）

- **验收方式**：ai
- **前置条件**：校验偏松；未知方法 text 404
- **后置条件**：校验 versions keys/featuredProject/skills 分组名唯一；未知方法 JSON 405；校验收紧；未知方法返回 JSON 405
- **失败行为**：校验失败 400；未登录 401
- **不变式**：所有 POST 返回 {ok,bool}；未知方法 405
- **修订台账**：rev1（原始）：/api/save 校验收紧 + 未知方法 405 -- 签约时确立，authority: user。

### C11 interview needsReview 死逻辑删除（revision: 1）

- **验收方式**：ai
- **前置条件**：needsReview 逻辑存在
- **后置条件**：server.js 删 needsReview；/api/save 返回 {ok:true}；删除；返回不含 needsReview
- **失败行为**：无
- **不变式**：/api/save 返回不含 needsReview
- **修订台账**：rev1（原始）：interview needsReview 死逻辑删除 -- 签约时确立，authority: user。

### C12 CI 改进（Secret+测试门禁+Verify 本机+artifact）（revision: 1）

- **验收方式**：ai
- **前置条件**：CI 有明文密码/无测试/公网验证/日志泄公网
- **后置条件**：deploy-test.yml 改 Secret；deploy-prod.yml 加测试+Verify 本机；ci-deploy.sh 改 artifact；不含明文密码；prod 有测试；Verify 本机；失败诊断 artifact
- **失败行为**：Secret 未设置 workflow 报错
- **不变式**：CI 不含明文密码；prod 部署前必跑测试
- **修订台账**：rev1（原始）：CI 改进（Secret+测试门禁+Verify 本机+artifact） -- 签约时确立，authority: user。

### C13 test.py 断言更新为数据驱动（revision: 1）

- **验收方式**：ai
- **前置条件**：断言旧契约
- **后置条件**：动态读版本集/技能组数；不硬编码；断言数据驱动；全量通过
- **失败行为**：断言失败退出码 1
- **不变式**：test.py 不硬编码版本集/组数
- **修订台账**：rev1（原始）：test.py 断言更新为数据驱动 -- 签约时确立，authority: user。

### C14 版本与变更记录（revision: 1）

- **验收方式**：ai
- **前置条件**：package.json 1.10.0
- **后置条件**：1.10.0 -> 1.11.0；CHANGELOG 顶部新增条目；1.11.0；CHANGELOG 含四要素
- **失败行为**：不一致即失败
- **不变式**：版本号两处一致
- **修订台账**：rev1（原始）：版本与变更记录 -- 签约时确立，authority: user。

## 6. 验收标准（用户逐条打勾）

- [x] A1 /ai /fullstack /erp /pm 四方向页面的 chips 和 NOW_TAG 显示正确（非 AI 标签、非空白）
- [x] A2 /api/data 返回 {ok:true,data:{...}}，手机/微信/邮箱明文（与页面一致）
- [x] A3 /api/check 返回 {ok:true,data:{authed:bool}}
- [x] A4 /api/save 校验收紧（versions keys 不合法返回 400）
- [x] A5 未知方法 API 返回 JSON 405（不再 text 404）
- [x] A6 /admin 技能编辑保存后前台刷新可见（API 形状变化后不崩）
- [x] A7 git ls-files public/app.js public/style.css test/test.py 输出为空（明文不再跟踪）
- [x] A8 CI deploy-test.yml 不含明文 ADMIN_PASSWORD；deploy-prod.yml 含测试步骤 + Verify 本机自检
- [x] A9 test.py 全量通过（断言数据驱动，不再硬编码 5 组/4 版本）
- [x] A10 app.js 无 VER_SHORT/deskshare/it/test 死代码；GROUP_ICON 不命中原型链

## 7. 边界与异常

| 场景 | 期望表现 |
|---|---|
| versions[versionKey].chips 不存在 | 回退 ai 版 chips（不空白） |
| en.versions[versionKey] 不存在 | 回退 zh 版本数据（fb() 机制） |
| /api/data 读取失败 | 返回 {ok:false,error:"..."} |
| /api/save versions keys 含非法值 | 返回 400 {ok:false,error:"..."} |
| CI Secret 未设置 | workflow 报错（不静默跳过） |
| git rm --cached 后本地 node server.js | unpackVendored() 从 .gz 解包生成明文 |

## 8. 三问完整性检查 + DoR

- [x] ① **取值范围**：版本集 = VERSIONS 数组；chips = string[][]；NOW_TAG = string；API 返回 = {ok:bool,data/error}；HTTP 方法 = GET/POST/其他。
- [x] ② **状态流转**：无业务状态机；API 返回形状统一为 {ok,data}/{ok,error} 两态。
- [x] ③ **生成逻辑**：sendJSON(res,code,obj) 统一输出；chips 从 versions[versionKey].chips 取。

**DoR 自检**：需求无歧义、技术可行、影响面已盘。

---

## 9. 核销记录（Step 5 填写）

| 条款 | 用例名 | 用例文件 | 结果 | 路径真实性 |
|---|---|---|---|---|
| C1 | `test_c1_audit_fix` | `test/test.py` | ✅ | `python -X utf8 test/test.py` EXIT=0（304/304） |
| C2 | `test_c2_audit_fix` | `test/test.py` | ✅ | `python -X utf8 test/test.py` EXIT=0（304/304） |
| C3 | `test_c3_audit_fix` | `test/test.py` | ✅ | `python -X utf8 test/test.py` EXIT=0（304/304） |
| C4 | `test_c4_audit_fix` | `test/test.py` | ✅ | `python -X utf8 test/test.py` EXIT=0（304/304） |
| C5 | `test_c5_audit_fix` | `test/test.py` | ✅ | `python -X utf8 test/test.py` EXIT=0（304/304） |
| C6 | `test_c6_audit_fix` | `test/test.py` | ✅ | `python -X utf8 test/test.py` EXIT=0（304/304） |
| C7 | `test_c7_audit_fix` | `test/test.py` | ✅ | `python -X utf8 test/test.py` EXIT=0（304/304） |
| C8 | `test_c8_audit_fix` | `test/test.py` | ✅ | `python -X utf8 test/test.py` EXIT=0（304/304） |
| C9 | `test_c9_audit_fix` | `test/test.py` | ✅ | `python -X utf8 test/test.py` EXIT=0（304/304） |
| C10 | `test_c10_audit_fix` | `test/test.py` | ✅ | `python -X utf8 test/test.py` EXIT=0（304/304） |
| C11 | `test_c11_audit_fix` | `test/test.py` | ✅ | `python -X utf8 test/test.py` EXIT=0（304/304） |
| C12 | `test_c12_audit_fix` | `test/test.py` | ✅ | `python -X utf8 test/test.py` EXIT=0（304/304） |
| C13 | `test_c13_audit_fix` | `test/test.py` | ✅ | `python -X utf8 test/test.py` EXIT=0（304/304） |
| C14 | `test_c14_audit_fix` | `test/test.py` | ✅ | `python -X utf8 test/test.py` EXIT=0（304/304） |
- 测试报告：docs/reviews/2026-12-01-audit-fix-test-report.md
- 核销率：14/14（Step 5 回填，依据 test.py 304/304 + cdp-skills 11/11 + cdp-print 64/64 = 379/379）
- 分级回归：核心功能回归（触及 API + 四方向页面）——支柱 1 全绿，报告见测试运行结果。