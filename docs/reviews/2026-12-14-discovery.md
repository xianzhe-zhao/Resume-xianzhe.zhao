# 需求确认单 · 工作经历封面修正 + issue #38 P2 加固

> 日期：2026-12-14（Asia/Shanghai）
> 状态：**待你确认**（确认后请发送「立项」两个字，我再进分析页与 spec）
> 性质：需求分析记录（Discovery），只记录“要什么 / 现状是什么 / 怎么算完成”，**不含实现方案**。
> 关联：框架图 `docs/reviews/2026-12-14-requirement-framework.png` · issue #38 · 交接文档 `docs/reviews/2026-12-14-p2-handoff.md`

---

## 1. 原始需求（用户原话）

1. 「我想把这个左侧图片中的文字更改，这里的这个近7年的白色文字明显就跟这个时间不符合。前面了写了近8年然后这里写了7年 就不要显示白色文字了。」
2. 「还有第二张截图你看看也是有问题。根本就跟ai没有关系。那个图片是RPA的」
3. 「工作经历部分的图片和文字内容要求重新审查并严格符合左右对称」
4. 「RMS系统介绍可以补充一句。RMS 系统是跟ERP系统对接FSC（全国各大维修站）人员使用的系统。把返品过程中的登记判定的流程发送给ERP系统的系统。」
5. 「修复 GitHub issue #38（v1.14.0 遗留 P2 加固）」——P2-1 回滚未复跑结构校验；P2-6 413 超限后连接不立即回收。

补充决策（对话中确认）：

- 本轮把「工作经历 4 项修正」和「issue #38」**合并一轮**交付（一个 spec、一个版本、一个 PR）。
- 工作经历封面的白色数据压图**全部移除**（近7年 / 1400h / 9年）。
- AI 封面图由用户生成提供（已落盘 `public/img/exp-ai.jpg`，1024×1024，28.9KB）。
- 左右对称的标准 = **结构对称 + 修正图/文错配**（保持严格交替、两列等宽、同行等高）。
- RMS 补充句**润色为「系统定位」首条**，放在 RMS 项目要点最前面。
- 放弃 SVG 插画方案探索，回到最小修复。

## 2. 优化后需求（编号 需求 1–6）

### 需求 1 删除工作经历封面的白色数据压图

- **现状（已核实）**：`public/app.js:82-83` 定义 `expMetrics = ['近7年','1400h','9年']` 与标签；`app.js:555` 在 `.exp-cover` 内渲染 `.exp-metric` / `.exp-metric-label`；实测 RMS 封面显示「近7年 / RMS 持续迭代」，与正文「近 8 年」口径冲突。
- **期望行为**：四张工作经历封面都不再显示白色数据文字。
- **完成口径**：页面不存在 `.exp-metric` 元素；`近7年`、`1400h`、`9年` 不再作为封面压图出现在工作经历区（测试可断言）。

### 需求 2 修正工作经历封面图文错配

- **现状（已核实）**：`app.js:538` 写死 `themes = ['rms','rpa','erp']`（3 个），`app.js:299` 的 `EXP_IMGS` 也只有 3 张图；但 `resume.json` 的工作经历有 4 个项目（RMS / AI 应用与研发效能 / RPA / ERP）。实测：AI 卡片用 `exp-rpa.jpg`、RPA 卡片用 `exp-erp.jpg`、ERP 卡片回退 `exp-rms.jpg`（与 RMS 重复）。
- **期望行为**：四张封面与项目一一对应——RMS → `exp-rms.jpg`；AI → `exp-ai.jpg`；RPA → `exp-rpa.jpg`；ERP → `exp-erp.jpg`。
- **完成口径**：四张卡片的封面图/主题与项目标题一一对应，无重复图；AI 卡片不再出现机械臂/齿轮。

### 需求 3 左右镜像结构复核

- **现状（已核实）**：`public/style.css:155-157` 为 `.exp-item { grid-template-columns: 1fr 1fr }` + `.mirror` 交换封面顺序；实测两列各 586px、同行等高；当前顺序为 01 图左文右 / 02 文左图右 / 03 图左文右 / 04 文左图右。
- **期望行为**：保持严格交替与两列等宽等高，本轮不改变布局骨架。
- **完成口径**：四张卡片镜像顺序符合上述规则；同一行两列宽度差 ≤1px、高度一致。

### 需求 4 RMS 系统介绍补充「系统定位」

- **现状**：`docs/canon/profile.md` §3.1 与 `data/resume.json` 的 RMS 项目要点中没有 FSC / ERP 对接描述。
- **期望行为**：在 RMS 项目要点最前面新增一条「系统定位」：
  > RMS 是与 ERP 系统对接、供 FSC（全国各大维修站）人员使用的系统，负责把返品流程中的登记判定结果发送给 ERP 系统。
- **完成口径**：`docs/canon/profile.md` 与 `data/resume.json` 均包含该条（canon 先改）；主站 RMS 卡片可见。

### 需求 5 issue #38 P2-1：回滚前复跑结构校验

- **现状（已核实）**：`server.js:874-887` 回滚只 `JSON.parse` 校验备份是合法 JSON，不跑 `validateResumeData`；内容为 `{"foo":1}` 的备份会被写入 `data/resume.json`。
- **期望行为**：回滚前对备份内容跑 `validateResumeData`；不通过则拒绝回滚（400 或 500 + 固定文案），不写入文件。
- **完成口径**：构造 `{"foo":1}` 的合法文件名备份 → 回滚被拒；`data/resume.json` 的 sha256 前后一致。

### 需求 6 issue #38 P2-6：413 超限后立即回收连接

- **现状（已核实）**：`server.js:392-418` 的 `readBody` 超 1MB 只 reject，不销毁连接；5 个 POST 接口的 413 分支（`628 / 664 / 693 / 753 / 863` 行）返回 413 后连接保持打开，受 Node 默认 `requestTimeout`（约 300s）约束。
- **期望行为**：413 响应后连接在 1 秒内关闭（`res.end` 回调里 `req.destroy()` 或响应头 `Connection: close`）。
- **完成口径**：发送 >1MB 请求 → 收到 413，且客户端观测到连接 1 秒内关闭。

## 3. 范围

**本轮做**：需求 1–6；对应测试用例；`test/test.py.gz` 重打包；版本号与 CHANGELOG。

**本轮不做**：SVG 插画方案；主站版式与配色调整；数据格式与 `validateResumeData` 规则变更；新增前端/后端依赖；admin 功能扩展。

## 4. 约束与红线

- 零依赖：`package.json` 依赖保持为空。
- 主站 `public/style.css` 不改；只改 `public/app.js` 及其 `.gz`。
- 测试只打 3999（本地）/ 3002（测试环境），不碰生产 3000。
- `git push` 受防火墙限制：拆小批次提交 + 重试。
- 合并 PR 只能由你本人点击。

## 5. 依赖与影响面

| 文件 | 用途 |
|---|---|
| `server.js` | 需求 5、6 |
| `public/app.js` + `public/app.js.gz` | 需求 1、2（需求 3 校验） |
| `data/resume.json` | 需求 4 |
| `docs/canon/profile.md` | 需求 4（唯一事实源，先改） |
| `public/img/exp-ai.jpg` | 需求 2（已落盘） |
| `test/test.py` + `test/test.py.gz` | 需求 1–6 用例 |
| `package.json`、`CHANGELOG.md` | 版本号与变更记录 |

## 6. 风险与回滚

- `app.js` 需重新 gzip（`gzip -9 -n`）并校验解压一致，否则 CI 部署旧版。
- 回滚：`git revert <commit>` 推回 `main` 触发自动重部署；禁止手改服务器文件。
- 数据风险：需求 5 只增加拒绝分支，不改合法回滚路径。

## 7. 待确认项

1. 版本号：默认按 **v1.15.0**（内容修正 + 安全加固）；若你要求只升 patch（v1.14.1）请在立项时说明。
2. 验收环境：在 test 分支部署的 3002 测试环境验收，通过后再提 test→main PR。
3. 立项记录：待你发送「立项」后补记原话与时间。

## 8. 参考

- 框架图：[2026-12-14-requirement-framework.png](2026-12-14-requirement-framework.png)（[SVG 源文件](2026-12-14-requirement-framework.svg)）
- 交接文档：[2026-12-14-p2-handoff.md](2026-12-14-p2-handoff.md)
- 安全审查 P2 节：[2026-12-11-security.md](2026-12-11-security.md)
- issue #38：https://github.com/xianzhe-zhao/Resume-xianzhe.zhao/issues/38
