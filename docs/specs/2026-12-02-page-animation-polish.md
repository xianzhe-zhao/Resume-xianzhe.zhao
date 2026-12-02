---
spec_version: 2
hash_scope: sections_1_8_a_normalized
spec_revision: 1
status: accepted
sign_prompt: "刚才的说明可能造成误解：是否要签约？如果需要签约，请发送"签约"两个字才可以；不发送"签约"两个字，我不会开始编码。只发送这两个字，不要加标点、引号或其他内容。"
sign_requested_at: "2026-12-02T16:05:01+08:00"
signed_by: "用户（会话内发送「签约」）"
signed_at: "2026-12-02T16:05:01+08:00"
sign_quote: "签约"
sign_hash: "b4703d51b0a78318d56e68171fda083ae1867d301eae745319c2dcbadc5e5491"
confirmed_clauses: "C1-C15"
decisions: "08磁吸(技能档案)+09呼吸(关于我)+02叠浪(其余)；跳转到达即成品无涌出；删除到达闪一下；滚动可选每次都播/只播一次；移动端沿用现状无入场；不碰admin；动画规范沉淀进living-styleguide通用DESIGN.md(C15)；版本1.12.0；不启用目标管理"
accept_prompt: "刚才的说明可能造成误解：是否需要验收？如果需要验收，请发送"验收"两个字才可以；不发送"验收"两个字，我不会进入 PR。只发送这两个字，不要加标点、引号或其他内容。"
accept_requested_at: "2026-12-02T16:30:00+08:00"
accepted_by: "用户（会话内发送「验收」）"
accepted_at: "2026-12-02T16:30:00+08:00"
accept_quote: "验收"
accept_commit: "a02988110947eeeee4165e2354c19442b59546f4"
accepted_items: "A1-A13"
---

# 2026-12-02 页面加载与滚动动画优化 — spec 契约

> 本文件是本次需求的唯一事实来源。
> 签约唯一判定：用户消息 strip() 后严格等于"签约"；验收唯一判定：严格等于"验收"。

---

## 1. 背景与目标（what & why）

**背景**：v1.11.0 上线后用户反馈页面加载动画体验不佳——技能档案、关于我等区块加载时有"闪一下"的观感；"滚动到哪里显示到哪里"的若隐若现效果基本等同无效。经实机原型多轮迭代（v1→v7），用户确认了满意的方案。

**目标**：消除加载/跳转时的闪烁与"重新加载感"，让滚动进场动画真正有效且自然，同时保证 PDF 导出安全。基于已验收的原型 `docs/reviews/2026-12-02-animation-prototype.html`（v7）落地到正式代码。

### 需求澄清记录

**R1（方案探索轮）**：
- 查验：扫描 app.js/style.css 现有动画实现，确认闪烁根因（immediateRender:false 先可见再藏）与滚动无效根因（top82% 过早触发）；调研 FOUC/IntersectionObserver/ScrollTrigger/clip-path 成熟方案。
- 据此提问：12 套动画方案中你倾向哪几套？（用户答：08 磁吸 + 09 呼吸，并要求考虑整页滚动叙事与导航跳转）

**R2（实机迭代轮）**：
- 查验：经实机原型 `docs/reviews/2026-12-02-animation-prototype.html` 七轮迭代（v1→v7），逐项验证技能档案显示全、反复滚重播、磁吸视觉中心锚、跳转挂起 IO、到达即成品。
- 据此提问：跳转到达后是否还要"涌出"动画？（用户答：不要，统一直接成品，消除"从里往外出"的重新加载感）

**R2 附带确认项**（用户在迭代中陆续明确，非单轮提问）：磁吸保留可关、删除到达闪一下、滚动可选每次都播/只播一次、移动端沿用现状不做入场、不碰 admin。

**原始需求**："尝试优化页面加载的动画……技能档案还有关于我这个部分闪了一下……滚动到哪里显示到哪里若隐若现的功能现在基本等同于没有效果……一定要考虑到导出PDF……设计至少10套动画方案……丝滑" → 经 12 套方案演示 + 实机原型 7 轮迭代，收敛为本 spec。

---

## 2. 方案自审 + 入口清单 + 流程规则

### 方案自审

**现有能力盘点**（实际查代码）：
- `public/app.js` 1050-1133 行：GSAP 动效层，已 vendor GSAP+ScrollTrigger（非 npm 依赖，符合零依赖约束）。section 入场用 `immediateRender:false` + ScrollTrigger `once:true` + `top 82%`。
- `public/style.css` 33-49 行：响应式断点 transition；313-317 行：`@media print` 强制全可见（C14 动画残留覆盖）。
- `public/app.js` 982-995 / 1020-1037：导航点击 `scrollIntoView({behavior:'smooth'})`。
- `public/app.js` 1058-1059：移动端 ≤1024px 跳过入场动画。
- **缺口**：style.css 无 `prefers-reduced-motion` CSS 处理；app.js 无 `beforeprint` 钩子。

**三选一决策**：**B 扩展**。现有 GSAP 动效层约 80% 可用，在其基础上改造（改触发逻辑、加跳转挂起、加视觉中心锚），向后兼容。放弃 A（纯复用不改）——不改无法消除闪烁；放弃 C（新建纯 CSS+IO 方案丢弃 GSAP）——丢弃已 vendor 的 GSAP 成本更高且失去 scrub 能力。

**决策树**（方案分析产出物 `docs/reviews/2026-12-02-animation-scheme-demo.html` 含 12 套选项，用户经实机原型选定）：
- 选项：12 套动画方案（晨光/叠浪/幕升/揭幕/聚焦/字行/墨晕/磁吸/呼吸/极简/序章/纸翻）
- 推荐：08 磁吸（技能档案）+ 09 呼吸（关于我）+ 02 叠浪（其余）打底
- 决策树：闪烁根因(immediateRender:false) → CSS 初态根治；滚动无效(top82%过早) → IO+视觉中心锚；跳转闪(沿途IO触发) → suppressIO挂起；重新加载感(涌出方向) → 到达即成品不重播
- 理由：用户实机七轮迭代确认，磁吸以视觉中心为锚消除"内容上去了才加载完"，跳转到达即成品消除"从里往外出"的重新加载感

**影响面**（grep 精度有限）：
- 受影响文件：`public/app.js`（initAnims/scrollToSec/navClick 区域）、`public/style.css`（动画初态/reduce-motion/print 区段）。
- 不受影响：`server.js`、`data/`、`admin.*`、API。
- 回归范围：主站所有页面入场动画 + 导航跳转 + 打印/PDF。

**入口清单**：导航 7 锚点 `#about/#experience/#projects/#skills/#edu-honors/#off-duty/#contact` + 品牌 `#hero`；打印按钮（nav-print / footer btn）。

**成本预算**：无（纯前端，无 LLM/付费 API）。

**测试策略**（DoD → 升格为 C 条款）：
1. 加载首屏无闪烁（关于我/技能档案不闪）
2. 滚动进场动画有效（反复滚每次都播 / 只播一次可选）
3. 技能档案磁吸以视觉中心为锚，展开完毕时内容在眼前
4. 导航跳转到达即成品，无涌出/闪烁
5. PDF 导出全部内容可见
6. 移动端无入场动画、跳转正常
7. prefers-reduced-motion 下无动画

**测试服务器配置**：有 test 分支（→3002），Step 7 先提 PR 到 test。

### 流程规则

- **P1**：spec-first，编码后任何需求变更先改 spec 再改代码。
- **P2**：测试从契约派生，不从代码派生。
- **P3**：团队模式必派代码安全员/监察员/裁判员/测试员。
- **P4**：移动端 ≤1024px 不做入场动画（沿用现状）。
- **P5**：零依赖约束——不引入 npm 依赖，GSAP 已 vendor 不变。

---

## 3. 技术蓝图

**前端**：
- `app.js initAnims()`：section 入场从 `immediateRender:false+once` 改为 CSS 初态 + IntersectionObserver 每次进入触发（可选只播一次）；技能档案 scrub 改以区块中心为锚。
- `app.js scrollToSec()`（导航点击）：跳转期间挂起 IO（`suppressIO`），出发前把目标设成品态，`scrollend` 后恢复 IO，不重播目标。
- `style.css`：加动画初态类（`.reveal/.stagger/.breathe-in` 初态 opacity:0+translateY）、`prefers-reduced-motion` 全可见、强化 `@media print`。
- `app.js`：加 `beforeprint` 钩子补完所有进行中动画（双保险）。
- UI 坐标断言点：技能档案展开完毕时区块中心在视口 38%-50%；跳转到达后目标无 transform/opacity 残留。

**后端**：无变更。

**数据库**：无变更。

**环境依赖**：无新增。

---

## 4. 非目标

- 不改 admin（admin.html/css/js）。
- 不改后端 API、数据结构。
- 不改 GSAP/ScrollTrigger vendor 文件本身。
- 不引入新前端库。
- 不改响应式断点（1000/760/560 不变）。
- 不改导航栏自动隐藏逻辑（C27 不变）。

---

## 5. 契约条款

### C1 闪烁根治
- 前置：section 入场动画初态由 CSS 设定（`opacity:0` + 位移）。
- 后置：元素初始即处于"将入场"态，不存在"先可见再藏"的闪烁。
- 不变式：加载全程不出现"可见→消失→淡入"序列。
- 失败行为：加载时关于我/技能档案区块出现可见→消失→淡入的闪烁 = FAIL。

### C2 滚动进场有效
- 前置：section 入场用 IntersectionObserver 触发，阈值露出 20% 即播。
- 后置：提供两种模式（默认每次都播）：(a) 每次进入视口都重播、完全离开才重置；(b) 只首次播、之后直接显示。
- 不变式：模式一旦选定，行为在该次会话内一致。
- 失败行为：反复上下滚第二次滚到无动画（在"每次都播"模式下）= FAIL。

### C3 技能档案磁吸视觉中心锚 🔒
- 前置：技能档案 scrub 进度以区块中心位置计算。
- 后置：p=0 在区块中心到视口 88%，p=1 在区块中心到视口 38%（接近视线中央）。
- 不变式：展开完毕时内容在眼前，区块中心在视口 38%-50%。
- 失败行为：展开完毕时区块顶部已达视口顶端、内容全在上半屏 = FAIL。

### C4 磁吸可关
- 前置：保留磁吸开关能力（代码层面，正式版无 UI 控制台）。
- 后置：关闭时技能档案改用与其他区块一致的淡入。
- 不变式：开关不影响其他区块。
- 失败行为：磁吸关闭后技能档案无任何进场 = FAIL。

### C5 跳转到达即成品 🔒
- 前置：点导航跳转，出发前把目标区块及内容设为最终态（`opacity:1/transform:none`）。
- 后置：平滑滚动期间挂起 IO（沿途不触发），`scrollend` 后恢复 IO。
- 不变式：目标到达后绝不重播涌出动画。
- 失败行为：跳转到达后目标出现 translateY+opacity 的"从里往外出"涌出 = FAIL。

### C6 跳转沿途静默
- 前置：跳转期间 `suppressIO=true`。
- 后置：沿途区块不触发进场动画。
- 不变式：跳转途中无任何区块 opacity 从 0 变 1。
- 失败行为：跳转途中沿途区块一个个 fade in 造成"闪一下再加载" = FAIL。

### C7 PDF 导出安全 🔒
- 前置：保留并强化 `@media print {*{opacity:1!important;visibility:visible!important;transform:none!important}}`。
- 后置：加 `window.onbeforeprint` 钩子，导出前补完所有进行中动画（设成品态）。
- 不变式：PDF 中所有区块 opacity:1、无位移。
- 失败行为：PDF 中有区块 opacity:0/位移残留不可见 = FAIL。

### C8 移动端无入场动画
- 前置：视口 ≤1024px 跳过所有入场动画，内容直接可见。
- 后置：跳转正常工作（挂起 IO 逻辑同样适用）。
- 不变式：移动端全程无入场动画、无涌出。
- 失败行为：移动端加载时区块闪烁或跳转涌出 = FAIL。

### C9 prefers-reduced-motion 全可见
- 前置：CSS 加 `@media (prefers-reduced-motion:reduce)`。
- 后置：把所有动画初态覆盖为全可见、无 transform。
- 不变式：减弱动效模式下所有区块直接可见。
- 失败行为：开启系统减弱动效后区块不可见 = FAIL。

### C10 零依赖
- 前置：不引入任何 npm 依赖（package.json 依赖列表保持空）。
- 后置：GSAP/ScrollTrigger 维持 vendor 现状。
- 不变式：package.json dependencies 始终为空。
- 失败行为：package.json 新增 dependencies = FAIL。

### C11 不碰 admin
- 前置：本次不改 admin.html/admin.css/admin.js。
- 后置：admin 文件保持现状。
- 不变式：admin.* 文件 git diff 为空。
- 失败行为：admin 文件有改动 = FAIL。

### C12 导航栏自动隐藏不变 🔒
- 前置：C27 导航栏自动隐藏逻辑（showNavBar/hideNavBar/initNavBar）保持现状。
- 后置：本次只改进场动画与跳转，不改导航显隐。
- 不变式：导航栏显隐行为与改前一致。
- 失败行为：导航栏显隐行为变化 = FAIL。

### C13 版本号
- 前置：package.json version 1.11.0 → 1.12.0（minor，新功能）。
- 后置：CHANGELOG 记录本次变更。
- 不变式：package.json 与 CHANGELOG 版本号一致。
- 失败行为：版本号未递增或两处不一致 = FAIL。

### C14 清理
- 前置：Step 9 删除临时文件。
- 后置：`tmp/` 必删；`docs/reviews/2026-12-02-animation-*.html` 为演示产物，可保留作存档或删除由用户定。
- 不变式：`tmp/` 不残留。
- 失败行为：`tmp/` 残留 = FAIL。

### C15 动画规范沉淀进设计中枢 🔒
- 前置：本次动画方案（进场/滚动显现/导航跳转/PDF 安全/减弱动效）沉淀进 living-styleguide 通用 `DESIGN.md`，新增「页面进场与滚动显现动画」规范节，置于「侧栏擦除动画」节之后。
- 后置：规范节为通用层（对所有项目适用），含：初态由 CSS 设定（杜闪烁）、IntersectionObserver 触发、磁吸以视觉中心为锚、跳转挂起 IO+到达即成品、PDF beforeprint 补完、prefers-reduced-motion 全可见、移动端无入场。
- 不变式：规范与 Resume 实现一致（单一事实源，实现从规范派生）。
- 失败行为：living-styleguide/DESIGN.md 无新增动画规范节，或规范与实现矛盾 = FAIL。

---

## 6. 验收标准

- [x] A1：加载首屏，关于我/技能档案区块无闪烁（肉眼+CDP 逐帧采样无可见→消失→淡入）。
- [x] A2：反复上下滚动同一区块，"每次都播"模式下每次滚到都有进场动画。
- [x] A3：技能档案磁吸展开完毕时，区块中心位于视口 38%-50%（CDP 坐标断言）。
- [x] A4：点导航跳到任意区块，到达后目标无涌出动画、无闪烁，是静止成品。
- [x] A5：跳转途中沿途区块不触发 fade in（CDP 观察 opacity 不变化）。
- [x] A6：Ctrl+P / 打印对话框导出 PDF，所有区块内容可见、无 opacity:0 残留。
- [x] A7：移动端（≤1024px 模拟）加载无闪烁、跳转无涌出。
- [x] A8：系统开启 prefers-reduced-motion，所有区块直接可见、无动画。
- [x] A9：package.json version = 1.12.0，CHANGELOG 有对应条目。
- [x] A10：admin.* 文件无改动（git diff 为空）。
- [x] A11：package.json dependencies 仍为空。
- [x] A12：导航栏自动隐藏行为与改前一致。
- [x] A13：living-styleguide/DESIGN.md 新增「页面进场与滚动显现动画」规范节，内容与 Resume 实现一致。

---

## 7. 边界与异常

- **GSAP 加载失败**：现有 `if(typeof gsap==='undefined')return` 降级保留；CSS 初态保证 GSAP 失败时内容仍可见（因初态由 CSS 控制，IO 仍可触发 CSS transition）。
- **scrollend 不支持**：兜底 1200ms 计时恢复 IO。
- **区块过高**：scrub travel≤0 时直接全显示（已在原型实现）。
- **打印时动画进行中**：`beforeprint` 钩子强制成品态 + `@media print` 双保险。
- **极端情况**：JS 宧行出错 → CSS 初态 `opacity:0` 会导致内容不可见 → **必须**有 CSS 兜底：`@media print` + `prefers-reduced-motion` + 一个 `no-js` 类机制或 IO 失败兜底（C1 要求 CSS 初态，但需保证 JS 失败时内容可见——用 `html.no-js` 默认可见、JS 执行后移除该类的模式，或在 IO 创建失败时强制全可见）。

---

## 8. 三问完整性检查 + DoR

**三问**：
- [x] ① 每个动画初态取值范围：`opacity:0|1`、`translateY(0|20|28|32|40px)`、`scale(0.98|1|1.08)` —— 可精确描述
- [x] ② 有状态流程：区块状态机 = hidden(初态) → revealing(IO触发) → shown → (离开)hidden(每次都播模式) / shown(只播一次) —— 可画状态机
- [x] ③ 每个输出生成逻辑：scrub `p=clamp((vh*0.88-cy)/(vh*0.5),0,1)`；跳转 `suppressIO=true→设成品→scrollIntoView→scrollend→suppressIO=false` —— 一句话可描述

**DoR 自检**：需求无歧义 ✓、技术可行 ✓（原型已验证）、影响面已盘 ✓。

## 9. 契约核销表

| 条款 | 用例名 | 用例文件 | 结果 | 路径真实性 |
|---|---|---|---|---|
| C1 | test_c1_no_flicker | test/test_animation_polish.py | ✅ | 真实(Playwright 逐帧采样) |
| C2 | test_c2_reveal_replay | test/test_animation_polish.py | ✅ | 真实(Playwright IO 触发) |
| C3 | test_c3_scrub_center_anchor | test/test_animation_polish.py | ✅ | 真实(坐标断言 区块中心 0.420) |
| C4 | test_c4_scrub_off_fade | test/test_animation_polish.py | ✅ | 真实(SCRUB_OFF 切换) |
| C5 | test_c5_jump_arrival_final | test/test_animation_polish.py | ✅ | 真实(导航点击) |
| C6 | test_c6_jump_silent_path | test/test_animation_polish.py | ✅ | 真实(八十一帧采样) |
| C7 | test_c7_print_visible | test/test_animation_polish.py | ✅ | 真实(beforeprint 加 print) |
| C8 | test_c8_mobile_no_entrance | test/test_animation_polish.py | ✅ | 真实(窄视口模拟) |
| C9 | test_c9_reduced_motion_visible | test/test_animation_polish.py | ✅ | 真实(emulate media) |
| C10 | test_c10_zero_deps | test/test_animation_polish.py | ✅ | 真实(package.json 检查) |
| C11 | test_c11_admin_untouched | test/test_animation_polish.py | ✅ | 真实(git diff 检查) |
| C12 | test_c12_navbar_autohide | test/test_animation_polish.py | ✅ | 真实(滚动检测) |
| C13 | test_c13_version | test/test_animation_polish.py | ✅ | 真实(package.json 版本) |
| C14 | test_c14_cleanup | test/test_animation_cleanup.py | ✅ | 真实(tmp 已删,cleanup EXIT=0) |
| C15 | test_c15_styleguide_section | test/test_animation_polish.py | ✅ | 真实(DESIGN.md 检查) |

- 测试报告：docs/reviews/2026-12-02-animation-test-report.md
- 核销率：15/15 全部 ✅（C14 已执行 Step 9 清理,cleanup 测试 EXIT=0）
- 分级回归：四条核心回归(http 加 sections_nav 加 print 加 mobile)全 ✅
- 代码安全员：docs/reviews/2026-12-02-security.md PASS(P0 等于零 P1 等于零)
- 目标树：本轮不启用目标管理

---

> 签约提醒：刚才的说明可能造成误解：是否要签约？如果需要签约，请发送"签约"两个字才可以；不发送"签约"两个字，我不会开始编码。只发送这两个字，不要加标点、引号或其他内容。
>
> spec：`docs/specs/2026-12-02-page-animation-polish.md`；请核对条款与决策。继续/同意/可以/确认/通过/按这个做/没问题/OK 均不算签约；"签约，按这个做"也不算。
