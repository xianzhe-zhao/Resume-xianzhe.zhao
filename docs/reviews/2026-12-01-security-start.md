# 安全审查开工报告（security-start）

- **角色**: 代码安全员
- **审查者**: security
- **会话标识**: security@2026-12-01T12:59:52+08:00
- **启动时间**: 2026-12-01T12:59:52+08:00
- **spec_revision**: 1
- **spec_hash**: 85d8208c5cf9d530da25fb5c89ecdaa2de458468a89a3a44c7bd4a7589ac961e
- **未参与编码声明**: 是（未参与编码）
- **未参与 spec 编写声明**: 是（未参与 spec 编写）

## 职责说明（本次增量安全检查范围）

本次为 ship-it 团队模式「简历 03/SKILLS 技能区改造为方案 02 整行分组表」（形态 1 小改：多文件单模块、低风险、无外部输入）的**开工材料**。安全审查是周期任务，本次只做增量检查，不重跑全量周期审查。

### ① 依赖面：零依赖维持

确认 `package.json` 依赖仍为空，本次不新增任何依赖（含 devDependencies、构建工具、前端库）。

- 现状核查：`package.json` 全文无 `dependencies` / `devDependencies` 字段（仅 `name/version/description/main/scripts/keywords/license`），依赖集合为空 ✅
- spec §3「环境依赖」已声明「无新增依赖（`package.json` 依赖保持为空）；无新增端口与环境变量」，与项目 `CLAUDE.md` 零依赖红线一致 ✅
- verify 阶段动作：对提交内容执行 `package.json` 逐字段 diff，确认无依赖字段新增；若出现依赖即判 **P0 阻断**（违反零依赖约束）。

### ② 外部输入面：不引入新攻击面

确认 `public/app.js` / `public/style.css` 改动不引入：新的网络请求、URL 参数解析、用户可控数据进入 `innerHTML` / `eval`。

- 网络请求：`public/app.js` 中 `fetch(` / `XMLHttpRequest` / `WebSocket` / `sendBeacon` / `EventSource` 命中数 **0** ✅（数据由服务端注入 `index.html` 的 `<script>/*__RESUME_DATA__*/</script>`，前端不发请求）
- URL 参数解析：`URLSearchParams` / `location.search` / `location.hash` 命中数 **0** ✅（本次新增的 `GROUP_ICON` 映射与计数文案均为纯数据驱动，不读 URL）
- DOM 注入面：`app.js` 仅 2 处 `innerHTML` —— 第 11 行静态错误提示串、第 1011 行整页拼装；无 `outerHTML` / `insertAdjacentHTML` / `document.write` / `eval(` / `new Function` 命中 ✅
- 转义机制在位：`esc()` 覆盖 `& < > " '` 五字符；现有 `skills()`（app.js:553-578）对 `group` 与 `name` 均走 `esc()`，`icon(name)`（app.js:231-234）把 `name` **仅作 `ICONS` 查表键**、未命中回落 `chat`，不把输入拼进 SVG ✅
- 样式侧：`public/style.css` 仅 1 处 `url()`，指向本站静态资源 `/fonts/jost-latin.woff2`；无 `@import`、无外部 `http(s)://` 引用 ✅
- verify 阶段动作：① 复核新增 `GROUP_ICON` 仍为「查表键 + 固定回落」形态，禁止把分组名/技能名拼进 `innerHTML` 的未转义位置；② 复核计数文案 `secSkillsNote` 由数据实时拼装时仍走 `esc()`；③ 复核 `style.css` 未新增外部资源引用；④ 复核未新增任何 `fetch`/`eval`/`new Function`。

### ③ 凭据：提交内容不含密钥/令牌/口令

确认提交内容不含密钥、令牌、口令等敏感信息。

- 开工基线扫描（`public/app.js`、`public/style.css`、`data/resume.json`、`server.js`、本次 spec）：五类模式（AWS AccessKey、PEM 私钥、GitHub 令牌前缀、`sk-` 密钥前缀、赋值型口令/密钥/令牌字段）**全部 CLEAN**（0 命中）✅
- 与周期审查结论一致：仓库零真实凭据；密码只存服务器 `~/.secrets/resume.env`（600），`start.bat` 的本地默认值属既有 P2 已知项（本地单机，不阻断）
- verify 阶段动作：对本次 diff（`public/app.js.gz`、`public/style.css.gz`、`data/resume.json`、`test/*`、`docs/**`）复扫五类凭据模式；确认 `.gz` 产物解压后同样干净（二进制不会夹带明文凭据）。

### ④ 正式报告：verify 阶段出具

编码完成后（verify 阶段，测试与核销前后）出具正式报告 **`docs/reviews/2026-12-01-security.md`**，内容包含：本次 diff 的逐文件增量结论（依赖 / 输入面 / 凭据三维）、`check_spec.py --stage verify` 机器闸门证据、P0/P1/P2 清单与处置、以及是否放行进入验收的明确结论。本 start 工件仅为开工材料，**不构成放行结论**。

## 开工核对证据

### 机器闸门（可直接复跑）

```
python "C:\Users\xianzhe.zhao\.agents\skills\ship-it\scripts\check_spec.py" docs/specs/2026-12-01-skills-table.md --stage draft
```

实测输出（2026-12-01，退出码 0）：

```
spec   : docs/specs/2026-12-01-skills-table.md
stage  : draft
mode   : new
条款   : C1, C2, C3, C4, C5, C6, C7, C8, C9, C10, C11, C12
验收   : A1, A2, A3, A4, A5, A6, A7, A8
sign   : 85d8208c5cf9d530da25fb5c89ecdaa2de458468a89a3a44c7bd4a7589ac961e
scope  : sections_1_8
结果   : PASS（0 错误 / 0 警告）
```

闸门 `sign` 与本报告 `spec_hash` 逐字符一致，且 `scope = sections_1_8` 与任务给定哈希口径（§§1–8）一致 ✅

### 只读角色与边界确认

- 本会话仅写 `docs/reviews/2026-12-01-security-start.md` 一个文件；未修改 `public/*`、`data/*`、`test/*`、`docs/specs/*`，未执行 `git commit` / `git push` ✅
- 开工时工作树状态：分支 `dsh-701d415d-f219`；改动仅 `start.bat`（M）与未跟踪的 `docs/deploy-runbook.md`、`docs/reviews/2026-12-01-skills-analysis.html`、`docs/specs/2026-12-01-skills-table.md`、`docs/specs/2026-12-01-skills-table/`；**编码尚未开始**，与「未参与编码」声明相符 ✅

## 风险预判（verify 阶段重点盯防）

| 编号 | 关注点 | 触发条件 | 级别 |
| --- | --- | --- | --- |
| R1 | 分组名/技能名未转义直插 HTML | 新 `skills()` 渲染字符串漏 `esc()` | P1（存储型 XSS 面，数据来自 admin 可编辑的 `resume.json`） |
| R2 | 图标映射把输入拼进 SVG | `GROUP_ICON` 若按名字拼接而非查表 + 回落 | P1（SVG 注入） |
| R3 | 新增依赖或 CDN 资源 | 为图标/样式引入前端库或外链 | P0（违反零依赖红线） |
| R4 | `.gz` 与明文不一致导致产物漂移 | 改明文未重新 gzip（流程规则 P1） | P2（一致性，非安全） |
| R5 | 提交内容夹带凭据 | 误提交 `.env`/令牌 | P0 |

当前 P0 / P1 遗留：**无**（本轮为开工材料，未发现阻断项）。

## 结论

开工材料齐备：spec_revision 1 / spec_hash 与机器闸门 `sign` 一致（PASS，0 错误 0 警告）；三维增量基线（依赖空 / 无新输入面 / 凭据 CLEAN）核查通过；本角色只读边界遵守。**不构成放行结论**，放行以 verify 阶段 `docs/reviews/2026-12-01-security.md` 为准。
