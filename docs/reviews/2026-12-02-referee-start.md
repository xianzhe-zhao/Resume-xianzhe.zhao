# 裁判员 Start 报告 + J1 契约审查（2026-12-02 页面加载与滚动动画优化）

- 角色: 裁判员
- 审查者: referee
- 会话标识: referee@2026-12-02T14:37:58+08:00
- 启动时间: 2026-12-02T14:37:58+08:00
- spec_revision: 1
- spec_hash: b4703d51b0a78318d56e68171fda083ae1867d301eae745319c2dcbadc5e5491
- 未参与编码声明: 是（未参与编码）
- 未参与 spec 编写声明: 是（未参与 spec 编写）
- J1 结论: PASS（C1–C15 可验证；三问 3/3；DoR 3/3；非目标合理；check_spec --stage draft PASS 0 错误 / 8 警告；附 8 项非阻断观察，OBS-2/3/4/6 建议编码前明确口径）
- 汇总来源: 无子代理报告（首轮）

> 只读角色：不审代码、不执行测试、不改代码/spec/数据；本单只做 J1 契约审查并落 start 工件。spec 已于 2026-12-02T14:36:25 签约（sign_hash=`c28b73fa…cdb99`），本 J1 属签约后补审（见 OBS-1）。

## 职责说明

- **J1 签约前/契约审查**：条款可验证性、三问、DoR、非目标合理性（本单）。
- **J2 编码后流程审计**：Step 3 自检证据、spec-first 合规、改动范围与清单一致性、垃圾文件；不审代码、不跑测试。
- **J3 核销前**：§9 核销表逐行、测试证据块、安全结论、文件范围、`check_spec --stage verify` 退出码。
- **J4 验收前**：A 项证据、验收判定边界、版本/CHANGELOG、PR 四块、回滚/清理、禁代合并。

## 一、J1 条款可验证性（C1–C15）

| 条款 | 可验证性 | 证据/口径 |
|---|---|---|
| C1 闪烁根治 | ✓ | A1：CDP 逐帧采样无「可见→消失→淡入」；CSS 初态 + 原型 v7 |
| C2 滚动进场有效 | ✓（OBS-2） | A2 默认「每次都播」；「只播一次」由原型 `SCROLL_REPLAY_EVERY` 常量承载，spec 未写选择机制 |
| C3 磁吸中心锚 | ✓ | A3：CDP 坐标断言区块中心 38%–50%；公式 `p=clamp((vh*0.88-cy)/(vh*0.5),0,1)` |
| C4 磁吸可关 | ✓（OBS-3） | 代码层开关（原型 `SCRUB_OFF`）；失败行为明确；A1–A13 未单列 C4 验收项 |
| C5 跳转到达即成品 | ✓ | A4：CDP 观察到达后无 transform/opacity 残留 |
| C6 跳转沿途静默 | ✓ | A5：CDP 观察沿途 opacity 不变 |
| C7 PDF 导出安全 | ✓（OBS-7） | A6：printToPDF 全可见；`@media print` + beforeprint 双保险；现有 app.js 已有打印预览 beforeprint 钩子（:846），需扩展 |
| C8 移动端无入场 | ✓ | A7：≤1024px 模拟；现状已跳过 |
| C9 reduced-motion | ✓ | A8：CDP 模拟 `prefers-reduced-motion:reduce` 全可见 |
| C10 零依赖 | ✓ | A11：`package.json` dependencies 为空 |
| C11 不碰 admin | ✓ | A10：admin.* git diff 为空 |
| C12 导航自动隐藏不变 | ✓ | A12：C27 行为与改前一致（基线对比） |
| C13 版本号 | ✓ | A9：1.11.0 → 1.12.0 + CHANGELOG；当前 `package.json` = 1.11.0 ✓ |
| C14 清理 | ✓ | Step 9：`tmp/` 必删；演示 HTML 保留/删除由用户定（非验收项） |
| C15 规范沉淀 hub | ✓（OBS-4） | A13：`living-styleguide/DESIGN.md` 规范节；实测该节已存在（hub `:406-429`，未提交 M，14:38:32 添加），含 C15 七项 + no-js/rAF/令牌三项 |

**结论**：C1–C15 均有可执行验收路径；C2/C4/C15 有口径待明确（OBS-2/3/4），不构成不可验证。

## 二、三问（3/3 已答）

- ① **初态取值范围**：`opacity:0|1`、`translateY(0|20|28|32|40px)`、`scale(0.98|1|1.08)` ✓（逐区块映射见原型 v7；hub 规范节补「位移 20–40px、曲线 `cubic-bezier(.22,1,.36,1)`」）。
- ② **状态机**：hidden(初态) → revealing(IO 触发) → shown → (离开)hidden(每次都播) / shown(只播一次) ✓。
- ③ **生成逻辑**：scrub `p=clamp((vh*0.88-cy)/(vh*0.5),0,1)`；跳转 `suppressIO=true→设成品→scrollIntoView→scrollend→suppressIO=false` ✓。

## 三、DoR（3/3 已自检）

- 需求无歧义：✓（C2 的「只播一次」选择机制、C4 的开关形态见 OBS-2/3，建议编码前明确）。
- 技术可行：✓（原型 v1→v7 实机验证；GSAP 已 vendor）。
- 影响面已盘：✓（`public/app.js` 动画区、`public/style.css` 动画初态/print/reduce 区；后端/data/admin 不动）；C15 的 hub 变更未列入 §2 影响面（OBS-4）。

## 四、非目标合理性

- 不改 admin / 后端 API / 数据结构 / GSAP vendor / 新前端库 / 响应式断点 / 导航自动隐藏 —— 与 C10/C11/C12 一致，合理 ✓。
- 备注：§4 写「不改响应式断点（1000/760/560 不变）」，当前 `style.css` 还有 1023/559（技能表断点），建议补全为「1000/760/560 与 1023/559 均不变」（OBS-7）。

## 五、机器闸门

```
python "C:\Users\xianzhe.zhao\.agents\skills\ship-it\scripts\check_spec.py" docs/specs/2026-12-02-page-animation-polish.md --stage draft
```

- 输出：`条款: C1…C15`、`验收: A1…A13`、`sign: c28b73fa…cdb99`、`scope: sections_1_8_a_normalized`、**结果: PASS（0 错误 / 8 警告）**，退出码 0 ✓。
- 8 条警告：§7「边界与异常」未按表填写场景（现为 bullet，内容在）；front matter 缺 7 个 accept_* 键（accept_prompt / accept_requested_at / accepted_by / accepted_at / accept_quote / accepted_items / accept_commit）。

## 六、事实核验（只读）

- `package.json` version = 1.11.0 ✓（C13 前置成立）；`public/app.js` 1151 行，`initAnims` 在 1051、`immediateRender:false` 在 1082–1091 ✓；`public/style.css` 断点 1023/559/1000/760/560、`@media print` 313 ✓。
- 原型 `docs/reviews/2026-12-02-animation-prototype.html`（25880 B）与方案演示 `docs/reviews/2026-12-02-animation-scheme-demo.html`（22541 B）均存在 ✓；原型含 `SCROLL_REPLAY_EVERY`/`SCRUB_OFF` 与模式/磁吸开关。
- hub `D:\project\living-styleguide\DESIGN.md` 的「页面进场与滚动显现动画(硬性)」节在 `:406-429`（`侧栏擦除动画` :384 之后），当前为未提交修改（M），mtime `14:38:32`；内容覆盖 C15 七项并多出 no-js 兜底、rAF 节流、令牌引用三项。

## 七、非阻断观察（OBS，不改变 PASS）

- **OBS-1（流程倒置）**：spec 已于 14:36:25 签约，本 J1 于 14:37:58 开始，属签约后补审；若主脑要求严格「J1 在签约前」，需记录该偏差（本单已记录，不影响契约内容判定）。
- **OBS-2（C2 模式选择）**：spec 未写「每次都播/只播一次」的生产选择机制；原型有 `SCROLL_REPLAY_EVERY` 常量与 demo 单选；建议在 §3 蓝图或 §9 用例注明「代码层常量，正式版无 UI；A2 默认每次，另有用例翻转常量验证只播一次」。
- **OBS-3（C4 无 A 项）**：磁吸关闭是代码层能力（原型 `SCRUB_OFF`），A1–A13 未单列；建议 §9 加 C4 用例（置 `SCRUB_OFF=true` 验证技能档案普通淡入），或加 A14。
- **OBS-4（C15 hub 与契约边界）**：hub 规范节已存在且比 C1–C15 多 no-js/rAF/令牌三项；建议在 §2 影响面写明「以 hub 规范节为准（含 no-js/rAF/令牌）」，并明确 hub 变更在 living-styleguide 仓库单独提交（不在 Resume PR）；A13 测试需处理 hub 不可用（CI 无 sibling checkout 时 SKIP，退出码 2，不得假绿）。
- **OBS-5（格式警告）**：§7 用 bullet，check_spec 警告「没有填写场景」；front matter 缺 7 个 accept_* 键。建议补 accept 空键（front matter 不在 hash scope，不改 sign_hash）；§7 若改表会改 §§1–8 hash，需 pause/re-sign。
- **OBS-6（§7「必须」未进条款）**：§7 极端情况要求 JS 失败时内容可见（`html.no-js`/IO 失败兜底），C1–C15 无对应条款/A 项；hub 规范节第 8 项已覆盖。建议加 C16（JS 失败兜底）与 A14，或在 §5 注明「由 C15/hub 第 8 项覆盖」。
- **OBS-7（事实/文字）**：§2「app.js 无 beforeprint 钩子」不准确——现有 `public/app.js:846` 已有打印预览 beforeprint 钩子，C7 应为「扩展现有钩子补完动画」；§7「JS 宧行出错」应为「运行」；§4 断点清单建议补 1023/559。
- **OBS-8（start 闸门工件）**：`tmp/first-write.json` 当前缺失；`check_roles --stage start` 需该标记且要求 start 早于 first-write。请按本任务首个写任务落盘标记（时间需晚于本 start 的 `14:37:58`，否则 start 时序校验会失败）；另 start 闸门还需 `security-start`/`auditor-start`/`auditor-patrol`，本单只负责 referee-start。

## 八、J1 结论

**PASS。** C1–C15 均有可执行验收路径（A1–A13 + 原型/hub 作为实现依据）；三问 3/3、DoR 3/3、非目标合理；`check_spec --stage draft` PASS（0 错误 / 8 警告）。OBS-1..8 为非阻断观察，其中 OBS-2/3/4/6 建议编码前明确口径（若主脑要求严格 spec-first，可用 pause/re-sign 补入；不补则由原型 v7 + hub 规范节作为实现依据）。

## 末尾声明

未执行测试、未审代码；测试归测试员，代码审查+安全检查归代码安全员；本单不替代用户验收与机器校验。
