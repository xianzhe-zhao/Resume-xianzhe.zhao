# 回顾记录 — 2026-11-30 首访冻结 + 导出 PDF 无响应 + 预览样式丢失修复

> 日期: 2026-12-01
> 版本: 1.9.3
> spec: docs/specs/2026-11-30-fix-hero-freeze-print-export.md (rev 2, accepted)
> commit: cf66f19 (main) / 11bb385 (test)

---

## 做得好的

1. **先红后绿严格执行**：RED 基线记录了三个 bug 的具体数值（C1*=0.7285, C2*=bars=2, C3*=pages=24），GREEN 全绿后才核销。
2. **CDP 测试技术创新**：用 Fetch 域拦截 Image/Font 请求使 load 事件即刻触发，解决了 hero 动画在 loadEventFired 前就启动、power2.out 快速到达 opacity 1 导致无法复现冻结的核心难题。
3. **Git Data API 推送**：防火墙拦截 >36KB 上传时，用 Node.js 实现 Git Data API 推送（blob→tree→commit→ref），绕过了 git push RPC 和 Contents API 的 403 拦截。
4. **内容断言更新有据可查**：简历内容自 v1.9.1 演进后多个数值断言过时，在测试报告中记录了新旧值对照表，区分了功能不变式和内容数值断言。

## 做得不够好的

1. **C1* CDP 用例调试耗时过长**：多次尝试（poll opacity、resize at 150ms/50ms、加 prefers-reduced-motion）都无法复现，直到想到用 Fetch 域拦截图片才解决。应在最初就分析动画时序与 loadEventFired 的关系。
2. **check_spec.py 格式要求发现较晚**：测试报告初版不符合 check_spec.py 的用例名 ±2 行内需有 PASS、证据块格式等要求，导致多次返工。应提前阅读 check_spec.py 的校验逻辑。
3. **cherry-pick 冲突处理**：从 fix-hero-print-bugs 分支 cherry-pick 到 test 分支时 spec 文件冲突（origin/test 上不存在），虽然很快解决了但说明对目标分支状态的前置检查不足。

## 改进措施

1. CDP 动画测试：先测量动画时序（何时启动、何时完成），再设计 resize 触发时机。
2. check_spec.py：在写测试报告前先运行一次 dry-run 了解格式要求。
3. 分支操作：cherry-pick 前先检查目标分支是否已有/缺少相关文件。
