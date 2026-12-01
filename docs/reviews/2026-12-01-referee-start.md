# 裁判员 Start 报告（2026-12-01 技能区改造 · 方案 02 整行分组表）

- 角色: 裁判员
- 审查者: referee
- 会话标识: referee@2026-12-01T13:03:55+08:00
- 启动时间: 2026-12-01T13:03:55+08:00
- spec_revision: 1
- spec_hash: 85d8208c5cf9d530da25fb5c89ecdaa2de458468a89a3a44c7bd4a7589ac961e
- 未参与编码声明: 是（未参与编码）
- 未参与 spec 编写声明: 是（未参与 spec 编写）

## 职责说明

本单为 2026-12-01 技能区改造（需求：简历 03/SKILLS 由“图标在上、名称在下”的徽章墙改为方案 02「单卡整行分组表」）的裁判员 start 工件。执行形态为形态 1 小改（多文件单模块、低风险、无外部输入），团队为主脑 lead + 前端开发 + 代码安全员 + 监察员 + 测试员 + 裁判员。

裁判员为只读角色：不改代码、不改 spec、不改数据、不执行 git commit/push，只写本角色报告文件；不审代码、不执行测试。四道关卡：

- **J1 签约前契约审查**：审 spec §§1–8 的完整性、C1–C12 可验证性、A1–A8 可验收性、与项目 `CLAUDE.md` / 全局 `AGENTS.md` 的冲突、机器闸门退出码；产出 `docs/reviews/2026-12-01-referee-J1.md`。
- **J2 编码后流程审计**：审 Step 3 自检证据、spec-first 合规、改动文件与文件清单一致性、无关改动与垃圾文件；不审代码、不跑测试。
- **J3 核销前**：审 §9 核销表用例名/用例文件/结果/路径真实性、测试报告与证据链、`check_spec.py --stage verify` 退出码。
- **J4 验收前**：审 A1–A8 验收证据、机器校验与用户验收边界、版本号/CHANGELOG、PR 说明四块、回滚与清理。

审查依据：spec `docs/specs/2026-12-01-skills-table.md`（spec_revision 1，§§1–8 SHA-256 = 85d8208c5cf9d530da25fb5c89ecdaa2de458468a89a3a44c7bd4a7589ac961e）+ 项目 `CLAUDE.md` + 全局 `AGENTS.md` + `docs/deploy-runbook.md` + `docs/ci-cd-guide.md`。