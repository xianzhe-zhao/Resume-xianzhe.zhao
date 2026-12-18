# Backlog — 待办改进项

> 来源：2026-12-01 代码全面体检（docs/reviews/2026-12-01-code-audit-summary.md）
> 优先级：P1 影响正确性/可信发布；P2 质量/流程；P3 打磨
> 每项需单独开 spec 走 ship-it 9 步流程

## P1（影响正确性/可信发布）

- [x] **P1-1 test.py 断言更新 + prod 测试门禁** ✅ 已完成（test.py 已数据驱动；deploy-prod.yml 部署前跑 test.py）：test.py 旧契约断言（版本集/技能组数/baobao 条数/en 版本）与新数据冲突；deploy-prod.yml 不跑测试。需更新断言为数据驱动 + prod 加测试门禁。来源：design-review
- [ ] **P1-2 fullstack/pm chips 错配 + 死代码**：app.js 对 fullstack/pm 的 chips/NOW_TAG 回退 AI 标签、NOW 空白；VER_SHORT/deskshare 为死代码；it/test 死键。需数据驱动或补齐两版本。来源：design-review
- [ ] **P1-3 统一脱敏策略**：页面注水未脱敏（手机/邮箱/微信全露），/api/data 掩手机微信但不掩邮箱。需明确威胁模型并统一。来源：design-review
- [ ] **P1-4 API 返回形状统一 + /api/save 校验收紧**：GET 裸数据 / POST {ok} / /api/check {authed} 三套混用；未知方法返回 text 404；/api/save 不校验 versions keys/featuredProject 真实性。来源：design-review
- [ ] **P1-5 interview rel 死字段 + 中英对称**：interview.json rel/tags 全空致 needsReview 死特性；en.versions 只有 ai 致 EN 访客中英混排。需填充或删除死逻辑 + 补 en 版本或定路线。来源：design-review

## P2（质量/流程）

- [x] **P2-6 明文 git rm --cached + .gitignore（最高优先）** ✅ 已完成（v1.11.0 C4，`git ls-files` 返回 0）：public/app.js、public/style.css、test/test.py 明文与 .gz 发散，明文是误导性死重。需 git rm --cached + 完善 .gitignore。来源：security + health
- [x] **P2-7 CI ADMIN_PASSWORD 改 Secret** ✅ 已完成（2026-12-18 issue #45：注入值从未被使用，已彻底移除）：deploy-test.yml 内嵌 ADMIN_PASSWORD=test_password_for_ci，PUBLIC 仓库可见。改 GitHub Secret 或 CI 随机生成。来源：security
- [x] **P2-8 CI 失败日志改 artifact** ✅ 已完成（`ci-deploy.sh` 写 `ci-deploy-diag-*.txt`，workflow 上传 artifact）：ci-deploy.sh 失败时 tail pm2 日志进 Actions 公网日志。改 artifact 私有上传。来源：security
- [x] **P2-9 GROUP_ICON 原型链健壮性** ✅ 已完成（`Object.assign(Object.create(null), {...})`）：普通对象字面量可命中原型链键。改 hasOwnProperty 或 Object.create(null)。来源：security + health
- [ ] **P2-2 style.css preview-mode 重复声明**：.skill-row 在 print/preview 各重复声明 2 次。合并或加注释。来源：health
- [x] **P2-6b CI Verify 改本机自检** ✅ 已完成（deploy-prod.yml 用 `127.0.0.1:3000` + 产物 hash 比对）：deploy-prod.yml Verify 步骤 curl 公网 URL 偶尔抖动。改 127.0.0.1:3000 本机自检 + 产物 hash 比对。来源：health + 本次实测

## P3（打磨）

- [x] **P3-1 admin.css 令牌审计** ✅ 已完成（2026-12-18：仅剩 `--accent-deep`，已加注释说明仅供主站使用）：可能有更多未引用令牌（本次已删 --dur-slow）。来源：health
- [ ] **P3-2 注释国际化**：部分代码注释中英混杂。来源：health

## 已就地修复（2026-12-01）

- [x] 4 个诊断脚本 .skill-card 改 .skill-row（P2-10）
- [x] admin.css 删空规则 .share-item + .share-item { }
- [x] admin.css 删未引用令牌 --dur-slow
- [x] admin.js 去过时注释（3 处「新增」）
- [x] start.bat git restore（CRLF 噪声，不提交）

---

> 更新日期：2026-12-18（完成项已勾选，均经实测核实）