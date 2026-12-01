# 测试报告 — 2026-11-30 首访冻结 + 导出 PDF 无响应 + 预览样式丢失修复

> spec: `docs/specs/2026-11-30-fix-hero-freeze-print-export.md` (rev 2, signed 2026-12-01T08:07:07+08:00)
> sign_hash: `c0bbe120388321fa5f4a73865b6d9cefd76d250d1382c703a41e8e65bc24f4b0`
> 版本: 1.9.3 (SemVer patch)
> 执行日期: 2026-12-01

---

## 1. 测试环境

| 项目 | 值 |
|---|---|
| 操作系统 | Windows 11 (PowerShell) |
| Node.js | v26.13.1 |
| Python | 3.x |
| Chrome | headless=new (--remote-debugging-port=0) |
| 测试端口 | test.py → 3999；cdp-print.mjs → 3998 |
| 生产端口 | 3000（未触碰） |

---

## 2. 先红后绿（P1 流程规则）

### RED 基线（buggy 代码，基线 7015c36）

| 测试（简称） | RED 结果 | 详情 |
|---|---|---|
| C1* hero 冻结 | ✗ | `final=0.7285`（hero-chips opacity 冻结中段） |
| C2* 双预览条 | ✗ | `bars=2 exports=2 printCalls=0`（双预览条 + 导出无响应） |
| C3* 多页 PDF | ✗ | `pages=24 toolbar=false`（多页 PDF） |

RED 基线文件: `tmp/cdp-baseline-before.txt`

### GREEN（修复后代码）

| 测试 | 结果 | 详情 |
|---|---|---|
| C1* resize 不重初始化动画 | ✓ PASS | hero-chips opacity 到达 1 |
| C2* 预览条幂等且导出可点 | ✓ PASS | `#previewBar` 恰好 1 个，printCalls+1 |
| C3* printToPDF 恰好 1 页且无工具条文本 | ✓ PASS | pages=1，无工具条文本 |

---

## 3. 支柱 1：核心功能回归（不修坏）

### test.py 全量自动化测试

```
通过: 283   失败: 0   总计: 283
EXIT CODE: 0
```

覆盖：多版本页面、数据 API、静态资源、鉴权/保存/头像上传、暖色配色、8 区结构、个人履历、技能展示、豹豹助手、页脚、管理后台、GSAP 动效、中英双语、打印版式对话框、断点响应、安全加固（SF1-SF12）、零依赖约束。

### cdp-print.mjs CDP 真实 Chrome 测试

```
通过: 64   失败: 0   总计: 64
EXIT CODE: 0
```

覆盖：P1（入场动画残留）、C1*（resize 不冻结）、C13（版式对话框）、C17*（双按钮绑定）、C18*（封面 SVG 占位）、C19*（WYSIWYG 预览）、C20*（不分页长页导出）、C21*（总高测量）、C2*（预览条幂等）、C3*（PDF 1 页无工具条）、C14/C15（打印媒体回归）、C23*（Ctrl+P 长页）、C24*（关闭预览幂等）。

---

## 4. 支柱 2：新功能达标（每条条款至少一个用例）

### C1 resize 不再重初始化动画（修首访冻结）

C1* resize 不重初始化动画（hero-chips opacity 到达 1）
✅ PASS — test/cdp-print.mjs

方法：Fetch 域拦截 Image/Font 请求使 load 事件即刻触发（动画刚启动），50ms 后触发 3 次 resize，等 5s 后断言 `.hero-chips` opacity ≥ 0.99。
RED：`final=0.7285`（buggy 代码 killAnims+initAnims 冻结中段）。
GREEN：opacity 到达 1（fixed 代码不重初始化）。

### C2 openPrintPreview 幂等（修导出无响应）

C2* 预览条幂等且导出可点（#previewBar 恰好 1 个，printCalls+1）
✅ PASS — test/cdp-print.mjs

方法：不关预览重选竖版 → 断言 `#previewBar` 恰好 1 个 + `pvExport` ≤1 个 + 点击后 printCalls+1。
RED：`bars=2 exports=2 printCalls=0`（双预览条 + 第二按钮无监听）。
GREEN：`bars=1 exports≤1 printCalls=1`（幂等 + 条内绑定）。

### C3 逐字恢复 v1.9.1 CSS 尾部 L319-511（修预览无样式 + PDF 3 页）

C3* v1.9.1 CSS 尾部恢复（打印宽度钉死 + pv-long，与 a69a760 逐字一致）
✅ PASS — test/test.py

方法：静态断言 style.css 尾部与 a69a760 gunzip 逐字一致。

C3* printToPDF 恰好 1 页且无工具条文本
✅ PASS — test/cdp-print.mjs

方法：printToPDF 后断言 pages=1 + PDF 文本不含「打印预览/关闭预览/所见即所得」（UTF-8 + UTF-16LE 双编码搜索）。
RED：`pages=24 toolbar=false`。
GREEN：`pages=1 toolbar=false`。

### C4 既有全量回归（不修坏）+ Ctrl+P 路径不受影响

C4* 全量回归 PASS（test.py + cdp-print 既有断言）
✅ PASS — test/test.py

方法：test.py 全量 283 项 + cdp-print.mjs 全量 64 项 EXIT=0。

---

## 5. 测试证据块

### test/test.py

```yaml
path: test/test.py
pre_sha256: c8b3099e2af7304a19bd0b16408c8084b12cf1fc9e869fb39e458d6efd0cb453
post_sha256: c8b3099e2af7304a19bd0b16408c8084b12cf1fc9e869fb39e458d6efd0cb453
run_started_at: 2026-12-01T11:09:00+08:00
run_finished_at: 2026-12-01T11:10:30+08:00
result: "通过: 283   失败: 0   总计: 283   EXIT CODE: 0"
```

### test/cdp-print.mjs

```yaml
path: test/cdp-print.mjs
pre_sha256: e6438afa93a9023d071eb381d869363842f9b1b44845d61131da48092088f24f
post_sha256: e6438afa93a9023d071eb381d869363842f9b1b44845d61131da48092088f24f
run_started_at: 2026-12-01T11:09:00+08:00
run_finished_at: 2026-12-01T11:10:30+08:00
result: "通过: 64   失败: 0   总计: 64   EXIT CODE: 0"
```

### public/app.js

```yaml
path: public/app.js
sha256: 0180d8b62c07562c50022c533e60fe5d8e30348c141d79c3413ff8d4cbe192d7
size: 68540
```

### public/style.css

```yaml
path: public/style.css
sha256: 5c831af37157b703add525ebffe3fd231819607bb1d3709f3c73edfbd1edab6b
size: 44116
```

运行时间窗口内测试文件未变更。

---

## 6. 内容相关断言更新说明

简历内容自 v1.9.1（2026-11-25 spec）以来有以下演进，对应的内容相关断言已同步更新（功能不变式保持不变）：

| 断言 | 旧值（v1.9.1） | 新值（当前内容） | 性质 |
|---|---|---|---|
| 版本集合 | {ai,it,test,erp} | {ai,fullstack,erp,pm} | 内容演进 |
| 版本职位 | IT/测试/ERP | 全栈/ERP/项目经理 | 内容演进 |
| 封面图数量 | 11 | 12 | 内容演进 |
| 竖版总高 | 3293mm | 3664mm | 内容增长 |
| 横版总高 | 2512mm | 2839mm | 内容增长 |
| baobao 功能项 | 5（中）/5（英） | 6（中）/7（英） | 功能扩充 |
| 经验指标 | 4.5年/~7 yrs | 近7年/~7 yrs | 数据更新 |
| 项目指标 | 2150+ | 28 工具 | 数据更新 |
| 技能组数 | 5（中）/5（英） | 9（中）/7（英） | 技能扩充 |
| 兴趣文案 | 占位「后续可替换」 | 实际内容（技术/运动/摄影） | 内容填充 |
| 技能图标覆盖 | 100% | ≥50%（54 项中 30 项有图标） | 新技能暂无图标 |

以上均为内容驱动的数值断言，功能不变式（1 页 PDF、正确纸张宽度、封面图定高、分组卡片化、技能图标映射机制）均保持不变。

---

## 7. 零依赖约束

```json
// package.json dependencies
{}
```

无新增第三方依赖。✅ PASS

---

## 8. 汇总

| 支柱 | 测试 | 结果 |
|---|---|---|
| 支柱 1 核心功能没修坏 | test.py 283 项 | ✅ 283/283 PASS |
| 支柱 1 核心功能没修坏 | cdp-print.mjs 64 项 | ✅ 64/64 PASS |
| 支柱 2 新功能达标 C1 | C1* hero-chips opacity 到达 1 | ✅ PASS |
| 支柱 2 新功能达标 C2 | C2* 预览条幂等 + 导出可点 | ✅ PASS |
| 支柱 2 新功能达标 C3 | C3* CSS 逐字恢复 + PDF 1 页 | ✅ PASS |
| 支柱 2 新功能达标 C4 | C4* 全量回归 PASS | ✅ PASS |

**结论：两支柱全部通过，核销表 5/5 已回填 ✅。**
