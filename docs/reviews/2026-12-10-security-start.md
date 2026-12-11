# 代码安全员开工报告（security-start · 2026-12-10 简历页面访问统计 #34）

- 角色: 代码安全员
- 审查者: security
- 会话标识: security@2026-12-10T14:32:05+08:00
- 启动时间: 2026-12-10T14:32:05+08:00
- spec_revision: 1
- spec_hash: 99a75e0636ebe4d5640082ebbb0860288331a51d1a9e2e4a6f65706baae320a0
- 未参与编码声明: 是（未参与编码）
- 未参与 spec 编写声明: 是（未参与 spec 编写）
- 汇总来源: 无子代理报告（叶子会话）

## 职责说明（编码后执行，本轮不执行）

本次为 ship-it 团队模式「2026-12-10 简历页面访问统计 #34」**开工闸门阶段**的 start 工件，由独立只读角色代码安全员本人落盘，供 `check_roles.py --stage start` 校验。本轮只做开工材料，不做代码审查。

编码完成后（verify 阶段）由本角色执行两件事，均**只报告、不改代码**：

1. **代码审查**：正确性（C1–C10 是否按契约实现）、质量（可维护性 / 异常路径 / 边界）、注释（新增函数与关键分支是否有必要说明）、重复功能（是否重复造轮子、是否与既有 `loadData`/`saveData`/`sendJSON` 等能力重复）。
2. **安全检查**：安全漏洞（鉴权、输入处理、XSS、路径与信息泄露）、依赖（零依赖红线）、权限（`/api/stats` 与 admin 权限面）、敏感信息（提交内容是否夹带凭据 / 是否把访客数据写入仓库）。

产出物：`docs/reviews/2026-12-10-security.md`（逐文件结论 + P0/P1/P2 清单 + 是否放行结论）。本 start 工件仅为开工材料，**不构成放行结论**。

## 只读边界

- 本会话唯一可写文件：`docs/reviews/2026-12-10-security-start.md`；编码后唯一可写报告：`docs/reviews/2026-12-10-security.md`。
- 不写 `server.js` / `public/admin.js` / `public/admin.css` / `scripts/ci-deploy.sh` / `test/test.py`，不改 spec、数据、看板，不执行 `git commit` / `git push`。
- 未参与编码、未参与 spec 编写；与监察员、裁判员为不同会话（身份独立性由 `check_roles.py` 的会话标识唯一性校验兜底）。

## 本次安全审查关注点（读 spec 后确定）

1. **`/api/stats` 鉴权与信息泄露**（`spec:170`、C5 `spec:227-233`、§7 `spec:298,304`）
   - 必须复用既有会话鉴权（实测 `server.js:177-181` `getSession`），未登录 401 固定文案；读取异常 500 只返回固定文案，不含文件路径 / 堆栈 / 内部错误；错误细节只进服务端日志 `[STATS]`（C1 `spec:200`、`spec:171`）。
2. **`User-Agent` 外部输入处理**（`spec:102,169`、C2 `spec:203-209`、§8 ① `spec:309`）
   - 只读请求头；截断 512 字符、转小写、**只做关键字匹配**；不落盘 UA 原文、不回显到响应或 HTML；缺失 / 为空按普通访客计数（`spec:208`）。
   - verify 检查点：UA 是否进入 `data/stats.json`、日志原文或页面输出；超长 / 畸形 UA 是否引发异常或放大写入。
3. **`data/stats.json` 原子写与损坏自愈**（`spec:166`、C4 `spec:219-225`、§7 `spec:294-296`）
   - 复用既有 tmp + rename 原子写模式（实测 `server.js:171-176` `saveData`）；文件不存在 / 非法 JSON / 结构不符均归一为「从空结构开始」，不把异常抛给响应；写入失败页面仍 200（`spec:200`）。
   - verify 检查点：tmp 文件名是否独立（不与 `resume.json.tmp` / `interview.json.tmp` 共用）、rename 目标是否固定 `data/stats.json`、是否引入路径拼接。
4. **版本 key 白名单**（§8 ① `spec:309`）
   - 计数键必须 ∈ {`ai`,`fullstack`,`erp`,`pm`}；不得由 URL / UA 派生任意键写入统计文件，避免统计文件被外部输入污染或无限膨胀。
5. **前端渲染 XSS**（`spec:170` `label` 取自 `resume.json`、C7 `spec:243-249`）
   - `label` 是 admin 可编辑数据，统计视图拼 DOM 必须走既有 `esc()` 或 `textContent`；占比条宽度 / 千分位 / 百分比不得把未转义字符串拼进 `innerHTML`。
6. **零依赖与仓库卫生**（P4 `spec:154`、C10 `spec:267-273`、§4 `spec:186`）
   - 开工基线实测：`package.json` 无 `dependencies` 字段（零依赖）；任何新增依赖 = **P0**。
   - `data/stats.json` 必须进 `.gitignore`（`spec:122`），避免访客统计数据进入 git 历史 / 产物。
7. **admin 禁用原生对话框**（C6 `spec:240`、A12 `spec:288`、项目 `CLAUDE.md`）
   - 统计加载失败只显示「统计加载失败」文字提示，不得出现 `alert` / `confirm` / `prompt`。
8. **部署保留与数据完整性**（C9 `spec:259-265`、§7 `spec:305`）
   - `scripts/ci-deploy.sh` 的 rsync 必须带 `--exclude='data/stats.json'`（`spec:175`），部署后统计不被 `--delete` 清空。

## 开工核对证据（实测）

### 机器闸门与退出码（2026-12-10）

- 开工首跑（补件前）：`python check_roles.py --date 2026-12-10 --stage start` → 退出码 1；`2026-12-10-security-start.md` 缺文件（本文件即补件），另有 `tmp/first-write.json` 缺失、`2026-12-10-auditor-start.md` 的 `spec_hash` 陈旧（`e9c8862f…`，当前 `99a75e06…`）两项非本文件错误。
- 补件后复跑：`python check_roles.py --date 2026-12-10 --stage start` → 退出码 1；四个报告条目全部 PASS，**无任何 error 归属 `2026-12-10-security-start.md`**；唯一剩余错误为 `first-write marker 不存在：tmp/first-write.json`（C6 首个写任务标记，由首个写任务方在写前创建，非本角色职责）；`auditor-start` 的 `spec_hash` 已由该角色自行更新为 `99a75e06…`。
- `python check_spec.py docs/specs/2026-12-10-page-view-stats.md --stage draft` → 退出码 0，`结果: PASS（0 错误 / 0 警告）`，`sign: 99a75e0636ebe4d5640082ebbb0860288331a51d1a9e2e4a6f65706baae320a0`，`scope: sections_1_8_a_normalized`。
- spec_hash 复核：`spec_hash.py` 的 `sign_hash()` 计算得 `99a75e06…20a0`，与本工件 `spec_hash`、front matter `spec_revision: 1`（`spec:4`）一致。

### 时序与只读

- 开工时 `git log` 最新提交为 `dc2a17f Merge pull request #33`；工作树只有未跟踪的 spec / 审查文档，**无本次实现文件改动**，`tmp/first-write.json` 尚未产生 → 本会话启动早于首个实现提交与首个写任务。
- 启动时间取本会话首次系统时钟采样（`Get-Date -Format o` 实测 `2026-12-10T14:32:05+08:00`，Asia/Shanghai）；会话标识与启动时间为同一时间串。

## 风险预判（verify 阶段盯防）

| 编号 | 关注点 | 触发条件 | 级别 |
| --- | --- | --- | --- |
| R1 | 新增依赖 | 统计功能引入库 / CDN | P0（违反零依赖红线 P4 / C10） |
| R2 | `/api/stats` 未鉴权或泄露内部信息 | 漏 `getSession`，或 500 带文件路径 / 堆栈 | P0 / P1（C5 FAIL） |
| R3 | UA 原文落盘或回显 | UA 写进 `stats.json`、日志原文、页面输出 | P1（信息泄露 + 日志注入面） |
| R4 | 统计视图 XSS | `label`（admin 可编辑 `resume.json`）未转义进 `innerHTML` | P1（存储型 XSS 面） |
| R5 | 统计写入非原子 | 直接 `writeFileSync` 或 tmp 名与他人共用 | P2（C4 FAIL，数据损坏风险） |
| R6 | 原生对话框 | 统计加载失败弹 `alert` / `confirm` / `prompt` | P2（项目红线 + C6 / A12 FAIL） |
| R7 | 统计数据进仓库 | `.gitignore` 漏配 `data/stats.json` | P1（数据泄露 / 产物污染） |

当前 P0 / P1 遗留：**无**（本轮为开工材料，未发现阻断项）。

## 结论

开工材料齐备：`spec_revision` 1 与 `spec_hash` `99a75e06…20a0` 与当前 spec §§1–8（`sections_1_8_a_normalized`）逐字符一致，`check_spec.py --stage draft` 退出码 0；本角色在首个写任务前就位，未参与编码与 spec 编写，只读边界遵守。**不构成放行结论**，放行以 verify 阶段 `docs/reviews/2026-12-10-security.md` 为准。
