# 2026-12-11 后端自检报告 — admin 可视化简历编辑器（issue #36）

> 用途：J2 裁判员 P1 补证。本文只记录**实际重跑**的后端隔离自测证据；被测实现文件未做任何修改（`server.js` / `.gitignore` / `scripts/ci-deploy.sh` 与交付版一致）。
> 完整命令与原始输出：`tmp/backend-selftest.log`（UTF-8，无 BOM，8128 字节）。
> 隔离运行目录：`tmp/backend-test/`（保留至 Step 9 清理）。

## 1. 自测环境

| 项 | 值 |
|---|---|
| Node | v26.13.1（`node -v`） |
| PowerShell | 7.7.0（`pwsh`） |
| OS | Microsoft Windows 11 企业版 |
| 工作目录 | `D:\project\Resume\.agents\worktrees\dsh-ff720e92-7906` |
| 隔离目录 | `tmp/backend-test/`（`server.js` + `package.json` + `data/` + `public/` 的完整副本） |
| 端口 | 3997（运行前经空闲检测；启动后校验监听者 PID = 本次启动的 node 进程） |
| 启动命令 | `$env:PORT=3997; $env:ADMIN_PASSWORD=test_pwd_3997; node server.js`（`Start-Process` 后台启动，PID 22280） |
| 被测实现 sha256 | `server.js`=`c785fa45448f3e23ee6bba541aa10b6b03845bdcc822583946021b9b8073d256`（§2–§7 自检时版本；Step 4 修复 `readBody` 413 偏差后为 `9eab11a8ef029aeab3ee36fe134310209a903988f0a30e69ae983ac8dda75a7c`，见 §10）；`.gitignore`=`a1ce28309a01e8939b17875e363976fdddb270f0214b4ba4b7e4f111b6151430`；`ci-deploy.sh`=`ff6091ffa85b504cbb3d95f5503a289148f066492112c3b02a51117ce0265364` |
| 隔离副本 `data/resume.json` | 34583 字节，sha256 `dc1d46bd…e69a`（与仓库 HEAD 版逐字节一致） |

## 2. 命令清单与结果

| # | 命令 / 请求 | 退出码 / HTTP | 断言结果 |
|---|---|---|---|
| 1 | `node --check server.js` | exit 0 | 语法通过 |
| 2 | `bash -n scripts/ci-deploy.sh`（Git Bash） | exit 0 | 脚本语法通过 |
| 3 | 复制 `server.js`+`package.json`+`data/`+`public/` → `tmp/backend-test/` | — | `copy_result: data, public, package.json, run-api-test.ps1, run-extra-test.ps1, server.js` |
| 4 | `PORT=3997 ADMIN_PASSWORD=test_pwd_3997 node server.js`（后台） | — | `ready_probe=GET /api/check ready=True`；`listener_owner_pid=22280 expected_server_pid=22280 match=True`；`login_smoke_code=200` |
| 5 | `POST /api/login {"password":"test_pwd_3997"}` | 200 | PASS，拿到 `resume_session` cookie |
| 6 | `GET /api/source-info`（带 cookie） | 200 | PASS：`size=34583`、`stats.versions=4`、`skillGroups=9`、`projects=4`、`path=data/resume.json`、响应无绝对路径 |
| 7 | `GET /api/backups`（初始） | 200 | PASS：`data` 为数组、`[]` |
| 8 | `POST /api/save`（合法数据，`base.name` 改为 `Test User 3997`） | 200 | PASS：`{"ok":true}` |
| 9 | 检查 `tmp/backend-test/data/backups/` | — | PASS：出现 `resume-20261211-131601.json`（34583 字节，与保存前文件逐字节相同） |
| 10 | `GET /api/source-info`（保存后） | 200 | PASS：`backups.count=1`、`latest` 非空 |
| 11 | `POST /api/restore {"name":"resume-20261211-131601.json"}` | 200 | PASS：`{"ok":true}`；`base.name` 回滚为「赵先哲」 |
| 12 | `GET /api/backups`（回滚后） | 200 | PASS：`count=2`（回滚前又备份了当前版） |
| 13 | 未登录 `GET /api/source-info` | 401 | PASS：`{"ok":false,"error":"未登录"}` |
| 14 | 未登录 `GET /api/backups` | 401 | PASS：`{"ok":false,"error":"未登录"}` |
| 15 | 未登录 `POST /api/restore` | 401 | PASS：`{"ok":false,"error":"未登录"}` |
| 16 | `POST /api/restore {"name":"../../data/resume.json"}` | 400 | PASS：`{"ok":false,"error":"非法备份文件名"}`（路径穿越拒绝） |
| 17 | `POST /api/restore {"name":"resume-2026-12-11.json"}` | 400 | PASS：`{"ok":false,"error":"非法备份文件名"}` |
| 18 | `POST /api/restore {"name":"resume-99991231-235959.json"}` | 404 | PASS：`{"ok":false,"error":"备份不存在"}` |
| 19 | `GET /api/check` | 200 | PASS：`{"ok":true,"data":{"authed":false}}`（现有接口回归） |
| 20 | `GET /api/data` | 200 | PASS：`{"ok":true}`，keys=`base,en,versions`（现有接口回归） |
| 21 | `GET /api/stats`（带 cookie） | 200 | PASS：`pages=4`（现有接口回归） |
| 22 | 连续 12 次 `POST /api/save` | 均 200 | PASS：`/api/backups` 恰好 10 条、按 mtime 倒序、名称全部匹配白名单 |
| 23 | 破坏备份目录（`data/backups` 换成同名文件）后 `POST /api/save` | 500 | PASS：`{"ok":false,"error":"备份失败，已中止保存"}`，`data/resume.json` 逐字节未变（P1） |
| 24 | 恢复备份目录后 `GET /api/backups` | 200 | PASS：`count=10`，服务无需重启 |
| 25 | `Stop-Process -Id 22280 -Force` | — | `server_stopped=True`、`port3997_listening=False`（只停本次测试实例） |
| 26 | `node -e` 对比 `data/resume.json` 与 `git HEAD:data/resume.json` | — | `resume_identical_to_HEAD=true`（真实数据未改动） |
| 27 | `git status --porcelain -- data/` | — | 输出为空（真实 `data/` 零改动） |

## 3. 断言统计

| 测试脚本 | 断言数 | 通过 | 失败 | 退出码 |
|---|---|---|---|---|
| `run-api-test.ps1`（接口主链路 + 鉴权 + 异常路径 + 现有接口回归） | 20 | 20 | 0 | 0 |
| `run-extra-test.ps1`（10 版保留策略 + P1 备份失败中止） | 8 | 8 | 0 | 0 |
| **合计** | **28** | **28** | **0** | — |

## 4. 运行时间窗（实际重跑）

- `started_at`: **2026-12-11T13:15:52+08:00**
- `finished_at`: **2026-12-11T13:16:16+08:00**
- 其中：服务启动 13:15:58；测试 1（20 断言）13:16:00–13:16:02；测试 2（8 断言）13:16:02–13:16:06；停服 13:16:08；数据完整性核对 13:16:16。

## 5. 关键输出摘要（摘自 `tmp/backend-selftest.log`）

- `/api/source-info`（保存后、带登录态）原始响应：
  ```json
  {"ok":true,"data":{"path":"data/resume.json","size":34583,"mtime":"2026-12-11T05:16:01.483Z","stats":{"versions":4,"skillGroups":9,"projects":4},"backups":{"count":2,"latest":"2026-12-11T05:16:01.430Z"}}}
  ```
- 保存后备份文件名：`resume-20261211-131601.json`（34583 字节，北京时间命名；内容与保存前文件逐字节一致）
- `/api/restore` 结果：`200 {"ok":true}`；回滚后 `base.name` 恢复为「赵先哲」；回滚前自动备份为 `resume-20261211-131602.json`
- 未登录（401）：`GET /api/source-info`、`GET /api/backups`、`POST /api/restore` 均返回 `{"ok":false,"error":"未登录"}`
- 非法文件名（400）：`../../data/resume.json`、`resume-2026-12-11.json` → `{"ok":false,"error":"非法备份文件名"}`
- 备份不存在（404）：`resume-99991231-235959.json` → `{"ok":false,"error":"备份不存在"}`
- 10 版保留：12 次连续保存后 `/api/backups` 恰好 10 条，mtime 倒序 `05:16:04.522 … 05:16:04.250`
- P1 备份失败中止：`500 {"ok":false,"error":"备份失败，已中止保存"}`，`data/resume.json` 内容 `unchanged=True`
- 服务端内部日志（`tmp/backend-test/server.out.log`，属运维日志、不进入 HTTP 响应）：
  ```
  [BACKUP] 保存前已备份当前数据: resume-20261211-131601.json
  [SAVE] 数据已更新 by session
  [RESTORE] 已回滚到备份 resume-20261211-131601.json（回滚前已备份为 resume-20261211-131602.json）
  [BACKUP] 清理旧备份: resume-20261211-131601.json
  ```
- `server.err.log` 中 `[BACKUP] 备份失败，中止保存: ENOENT …` 是 P1 用例**故意制造**的失败路径日志（服务端日志含绝对路径属正常运维日志；对应 HTTP 响应体已断言不含绝对路径，符合 C14 口径）

## 6. 条款追溯表

| 条款 | server.js 行号 | 实现说明 | 本次证据 |
|---|---|---|---|
| C6 数据唯一性 | L28（`DATA_FILE` 单一数据文件）、L176–180（`saveData` tmp+rename）、L646–672（`/api/save`）、L667 | 全部读写只指向 `data/resume.json`，不存在分版本副本；整份 JSON 原子写入 | 保存后仅一个数据文件变化；`/api/data` keys=base,en,versions；主站接口回归通过 |
| C7 保存 | L646–672（`/api/save`）、L654–658（复用 `validateResumeData`）、L659–666（保存前备份）、L667（原子写）、L669 | 校验通过 → 先备份旧版 → tmp+rename 写入 → `{ok:true}`；备份失败 500 且不写 | 保存 200；备份内容=保存前文件；P1 用例 500 且文件未变 |
| C8 自动备份 | L33（`BACKUP_KEEP=10`）、L193–198（北京时间命名）、L222–238（复制 + 同秒顺延 + 清理）、L241–255（按 mtime 保留最近 10）、L271–272（启动建目录） | 每次保存前复制当前版到 `data/backups/resume-YYYYMMDD-HHmmss.json`，只留最近 10 版 | 备份文件生成且内容一致；12 次保存后恰好 10 条 |
| C9 备份回滚 | L845–873（`/api/restore`）、L831–842（`/api/backups`）、L201–218（`listBackupFiles` 白名单 + mtime 倒序）、L34（文件名白名单正则）、L222–238（回滚前备份复用） | 回滚只接受 `data/backups/` 下 `resume-*.json`；先备份当前版再原子覆盖 | restore 200 且内容回滚；非法名 400、不存在 404、未登录 401 |
| C11 数据源信息 | L801–828（`/api/source-info`）、L258–269（`resumeStructureStats`） | 返回相对路径、字节大小、ISO mtime、结构统计（版本数/技能组数/项目数）、备份数量与最近备份时间 | 响应 `size=34583`、`versions=4`、`skillGroups=9`、`projects=4`、`backups.count` 随保存/回滚变化 |
| C14 安全 | L802/L832/L846（三个新接口登录校验）、L854（回滚文件名白名单）、L824–827/L838–841/L869–872（固定中文错误文案，不含路径）、L654（保存复用 `validateResumeData`）、L663–666（备份失败 500） | 未登录 401；非法名 400；不存在 404；响应不泄露服务器绝对路径 | 401×3、400×2、404×1 全部通过；`/api/source-info`、`/api/backups`、500 响应体均断言无绝对路径 |

## 7. 真实 `data/resume.json` 未改动证据

- 逐字节对比：`resume_identical_to_HEAD=true`，sha256 `dc1d46bdc32fe9fa3c8deb4c712bbd15fd784b58a2b313e71db3ce7e5899e69a`（与 `git cat-file -p HEAD:data/resume.json` 完全一致）
- 文件属性：34583 字节，mtime `2026-12-11 10:37:17`（与开工前一致）
- `git status --porcelain -- data/` → 空；真实 `data/backups/` 不存在（目录只在真实服务启动/保存时创建，本次只跑隔离副本）
- 隔离副本内的改动全部发生在 `tmp/backend-test/data/`，不涉及仓库 `data/`

## 8. 证据路径

| 路径 | 说明 |
|---|---|
| `tmp/backend-selftest.log` | 最终重跑完整命令与输出（UTF-8，无 BOM，8128 字节） |
| `tmp/backend-test/` | 隔离副本（`server.js`、`package.json`、`data/`、`public/`、两个测试脚本、`server.out.log`、`server.err.log`，`data/backups/` 保留 10 个备份文件） |
| `tmp/backend-test-runner.ps1` | 一键重跑脚本（重建副本 → 选空闲端口 → 启动 → 断言 → 停服 → 数据完整性核对 → 写日志） |
| `tmp/backend-test-scripts/run-api-test.ps1` | 主链路 20 断言脚本（运行时复制进隔离目录） |
| `tmp/backend-test-scripts/run-extra-test.ps1` | 保留策略 + P1 共 8 断言脚本 |
| `tmp/backend-selftest-attempt1-port-collision.log` | 失败尝试留档 1：3997 被并发队友实例占用导致 `EADDRINUSE`（见 §9） |
| `tmp/backend-selftest-attempt2-testassert-bug.log` | 失败尝试留档 2：测试脚本断言口径错误（见 §9） |

## 9. 失败尝试留档与已知边界（透明度）

1. **attempt1（端口冲突，非实现缺陷）**：13:12:55 启动时报 `EADDRINUSE 127.0.0.1:3997` —— 当时 3997 被同团队并发实例占用（启动前检测为空闲，属竞争窗口）。我们的进程崩溃后，断言实际打到**别人的服务器**（密码不同 → 全量 401）。已给 runner 增加三道守卫：启动前端口空闲检测（占用时记录 owner PID/命令行并回退候选端口）、启动后校验监听者 PID = 本次进程、登录冒烟校验密码一致；守卫后重跑通过。
2. **attempt2（测试断言口径错误，非实现缺陷）**：20/20 + 7/8，失败项 `backups-sorted-mtime-desc` 用**文件名字典序**判断排序；快速连续保存（同一秒内 12 次）时同秒顺延命名会因清理回收出现「名称非单调但 mtime 正确」的情况。spec 口径是「按 mtime 倒序」，`listBackupFiles` 实现正确，已把断言改为比较 mtime 后 8/8 通过。
3. **已知边界（实现未改，供 J2 判断是否需要后续加固）**：同一秒内超过 10 次连续保存时，被清理的旧备份名可能被后续备份复用（名称看起来比实际旧/新）；API 始终按 mtime 倒序返回、回滚按文件真实内容生效，功能与 spec 条款一致。真实人工保存间隔为秒级以上，不触发该边界。本次任务按要求**未修改任何实现文件**。

## 10. 附：Step 4 修复 `readBody` 413 偏差（2026-12-11 13:44–13:46）

测试员反馈 spec §7「请求体超过 1MB 返回 413」未达标：旧实现超限时 `req.destroy()` 直接掐断连接，客户端 `RemoteDisconnected`、拿不到 HTTP 响应。

- **修复**：`server.js` L388–418（`readBody`）——超限不再 `req.destroy()`，改为置 `aborted` 标记后 `reject`（错误文案保持「请求体过大（限 1MB）」），后续 data 块只消费不缓存（防内存增长），`end` / `error` 在 `aborted` 后不再重复结算。其余实现未改（`git diff` 仅此一处 hunk）。
- **修复后 sha256**：`server.js` = `9eab11a8ef029aeab3ee36fe134310209a903988f0a30e69ae983ac8dda75a7c`（`node --check` exit 0）
- **413 专项自测**（`tmp/backend-413-fix.log`，20/20，2026-12-11T13:44:52+08:00 → 13:45:18+08:00）：`/api/login`、`/api/save`、`/api/upload`、`/api/interview/save`、`/api/restore` 各用 Invoke-WebRequest + curl 发 1,153,434 字节 body，**10/10 均返回 HTTP 413 + `{"ok":false,"error":"请求体过大（限 1MB）"}`**；`/api/save` 超限后 `data/resume.json` sha256 不变、未生成备份；服务器存活（后续 `/api/check` 200）；正常小 body 保存/登录回归 200。
- **回归**（`tmp/backend-regression-after-413.log`，20/20 + 8/8，独立隔离目录 `tmp/backend-regression-413/`）：修复后重跑原 28 断言套件全绿；旧证据 `tmp/backend-test/` 与 `tmp/backend-selftest.log` 保持原样。
