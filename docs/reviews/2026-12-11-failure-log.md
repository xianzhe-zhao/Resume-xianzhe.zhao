# 2026-12-11 失败记录（failure log）— admin 可视化简历编辑器（issue #36）

> 记录人：监察员（auditor-2026-12-11）；记录范围：Step 3–Step 5 过程中实际发生的失败与修正，按发生顺序排列。
> 字段口径：task / subagent / failure_class / attempt / 证据 / 动作 / 结论（由 `check_roles.py --stage verify` 机器解析）。
> 关联报告：`docs/reviews/2026-12-11-referee-J2.md`、`docs/reviews/2026-12-11-backend-selfcheck.md`、`docs/reviews/2026-12-11-test-report.md`、`docs/reviews/2026-12-11-security.md`。

## 一、失败记录

- task：J2 编码后流程审计（开发自测证据落盘）
- subagent：后端开发（backend-dev）+ 前端开发（frontend-dev）
- failure_class：execution_failed
- attempt：1
- 证据：docs/reviews/2026-12-11-referee-J2.md:73（P1-1 后端自测证据不可复核，tmp/backend-test 当时不存在）、docs/reviews/2026-12-11-referee-J2.md:74（P1-2 前端自测证据不可复核）、docs/reviews/2026-12-11-referee-J2.md:99（第 1 版结论 BLOCK）
- 动作：开发侧补落盘证据 —— docs/reviews/2026-12-11-backend-selfcheck.md、docs/reviews/2026-12-11-frontend-selfcheck.md、tmp/backend-test/、tmp/frontend-e2e.mjs、tmp/frontend-shots/，并附 C 条款追溯表
- 结论：13:20:10 复审 PASS，P1-1/P1-2/P1-3 闭环，可进 Step 4（docs/reviews/2026-12-11-referee-J2.md:141）

- task：spec §7 请求体超过 1MB 的响应行为
- subagent：后端开发（backend-dev）+ 测试员（tester）
- failure_class：execution_failed
- attempt：1
- 证据：docs/specs/2026-12-11-admin-resume-editor.md:261（要求返回 413）；docs/reviews/2026-12-11-security.md:88（P2-3 实测 1,048,577 字节为连接中断，curl 显示 Empty reply from server）；测试员首轮同样未拿到 413
- 动作：后端修 server.js 的 readBody（超限不再 req.destroy()，置 aborted 标记后 reject，由 handler 正常返回 413，错误文案保持「请求体过大（限 1MB）」）；413 专项自测 20/20 并回归原 28 断言；测试员用例断言同步为 HTTP 413 + 精确文案
- 结论：复测通过，/api/save 与 /api/restore 均返回 413 且文件不变、服务器存活（docs/reviews/2026-12-11-backend-selfcheck.md:131、docs/reviews/2026-12-11-test-report.md:151）

- task：后端隔离自测首次运行（3997 端口）
- subagent：后端开发（backend-dev）
- failure_class：execution_failed
- attempt：1
- 证据：tmp/backend-selftest-attempt1-port-collision.log（6352 字节）；docs/reviews/2026-12-11-backend-selfcheck.md:121（13:12:55 报 EADDRINUSE，端口被同团队并发实例占用，断言打到他人实例导致全量 401）
- 动作：runner 增加三道守卫（启动前端口空闲检测并回退候选端口、启动后校验监听者 PID = 本次进程、登录冒烟校验），重跑自测
- 结论：守卫后通过，后端自测 20/20 + 8/8（docs/reviews/2026-12-11-backend-selfcheck.md:57-59）

- task：后端隔离自测第二次运行（备份排序断言口径）
- subagent：后端开发（backend-dev）
- failure_class：execution_failed
- attempt：2
- 证据：tmp/backend-selftest-attempt2-testassert-bug.log（7991 字节）；docs/reviews/2026-12-11-backend-selfcheck.md:122（20/20 + 7/8，失败项 backups-sorted-mtime-desc 用文件名字典序判断，与 spec「按 mtime 倒序」口径不符）
- 动作：把断言改为比较 mtime 倒序（对齐 spec 口径），实现代码未改
- 结论：重跑 8/8 通过，合计 28/28（docs/reviews/2026-12-11-backend-selfcheck.md:59）

- task：支柱 1 核心功能基线回归（既有 314 用例）
- subagent：测试员（tester）
- failure_class：execution_failed
- attempt：1
- 证据：docs/reviews/2026-12-11-test-report.md:120（环境缺失：运行时产物未解包，基线 309/5 → 解包后 312/2）、docs/reviews/2026-12-11-test-report.md:121（既有 PV C6 静态断言过期：admin tab 改动态渲染后 data-tab="stats" 字面量不再存在）、docs/reviews/2026-12-11-test-report.md:168（断言过期类 1 条）
- 动作：按 docs/deploy-runbook.md §2 从入库 .gz 解包运行时产物；把 PV C6 子断言改为语义等价（tabs 定义含 resume/interview/stats + data-tab 仍动态渲染），并在 test_c12_admin_tabs_runtime 增加浏览器运行时核验
- 结论：基线 314 用例全通过（docs/reviews/2026-12-11-test-report.md:105），未删除或弱化其他既有断言

- task：测试报告格式校验（check_spec --stage verify 可解析字段）
- subagent：测试员（tester）
- failure_class：execution_failed
- attempt：1
- 证据：现象来源为主脑交接（首版测试报告缺 check_spec 可解析的 PASS 标记与证据块）；修正后落盘位置 docs/reviews/2026-12-11-test-report.md:60-74（§3.1 证据块 path/pre_sha256/post_sha256/run_started_at/run_finished_at）、docs/reviews/2026-12-11-test-report.md:13-15（PASS 汇总行）
- 动作：补 §3.1 机器可解析证据块与 PASS 汇总行，字段口径按 check_spec.py 解析规则对齐；证据原始 JSON 落盘 tmp/evidence.json
- 结论：修正后 check_spec.py --stage verify 退出码 0（PASS，0 错误 / 0 警告）

## 二、证据

- docs/reviews/2026-12-11-referee-J2.md:73-75 — J2 第 1 版三项 P1 阻断理由；docs/reviews/2026-12-11-referee-J2.md:141 — 复审 PASS
- docs/reviews/2026-12-11-backend-selfcheck.md:121-122 — 端口冲突 / 断言口径两次失败尝试留档
- docs/reviews/2026-12-11-backend-selfcheck.md:131 — 413 修复后专项自测 20/20、10/10 均返回 413
- docs/reviews/2026-12-11-test-report.md:120-121 — 基线环境缺失与 PV C6 静态断言过期处理；docs/reviews/2026-12-11-test-report.md:168 — 失败项记录
- docs/reviews/2026-12-11-test-report.md:60-74 — §3.1 机器可解析证据块
- docs/reviews/2026-12-11-security.md:88 — P2-3 超 1MB 连接中断实测
- 命令 `python "C:\Users\xianzhe.zhao\.agents\skills\ship-it\scripts\check_spec.py" docs/specs/2026-12-11-admin-resume-editor.md --stage verify` → 退出码 0（PASS，0 错误 / 0 警告）
- 命令 `python -X utf8 test/test.py` → 退出码 0（通过 330 / 失败 0）；命令 `python -X utf8 test/test_admin_editor.py` → 退出码 0（通过 23 / 失败 0 / SKIP 0）
- tmp/backend-selftest-attempt1-port-collision.log（6352 字节）、tmp/backend-selftest-attempt2-testassert-bug.log（7991 字节）、tmp/evidence.json — 失败尝试与证据原始工件（Step 9 前保留）
