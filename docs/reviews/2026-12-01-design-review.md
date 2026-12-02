# 架构与接口评审报告 — 2026-12-01

> 评审员：design-audit（架构与接口评审）
> 评审对象：Resume 仓库 HEAD = origin/main = 2c698e1（package.json v1.10.0，已上线）
> 评审性质：只读审计（未改代码/spec/数据/测试，未 git commit/push）
> 评审维度：接口设计 · 框架/架构 · 数据结构 · 可维护性 · 可扩展性

---

## 0. 评审方法与证据基线

- 通读 server.js（579 行）、public/app.js（1022 行）、public/admin.js（696 行）、data/resume.json（639 行）、data/interview.json（725 行/45 题）、test/test.py（765 行）、12 个 cdp-*.mjs、两份 GitHub Actions workflow、scripts/ci-deploy.sh、.gitignore/.gitattributes/start.bat。
- 实测：在本机执行 `python test/test.py`（临时目录隔离、3999 端口），取得真实通过/失败结果作为可维护性硬证据。
- 实测：grep 验证 app.js 死代码、admin.css 与 style.css 相互独立、living-styleguide hub 存在于 D:\project\living-styleguide。
- 评分口径：P1=影响正确性/安全/可信发布的硬伤；P2=影响演进效率的中等问题；P3=打磨项。

---

## 1. 接口设计评审（逐端点结论 + 改进建议）

### 1.1 端点清单与方法分发

server.js 采用扁平 if-链按 `(pathname, method)` 双重匹配分发（handleRequest，L344-572），无路由抽象。共 13 个端点：

| 端点 | 方法 | 鉴权 | 说明 |
|---|---|---|---|
| / | GET | 无 | 302 → /ai（DEFAULT_VERSION） |
| /it, /test | GET | 无 | 302 → /ai（已下线版本保留旧链接） |
| /{ai,fullstack,erp,pm} | GET | 无 | 注入 RESUME_DATA 渲染 index.html |
| /admin | GET | 无 | 返回 admin.html |
| /api/data | GET | 无 | 公开脱敏数据（掩码手机/微信） |
| /api/data/full | GET | 登录 | 完整数据 |
| /api/login | POST | 限流 | 密码登录，下发会话 cookie |
| /api/logout | POST | 登录 | 清会话 |
| /api/check | GET | 无 | 返回 {authed} |
| /api/save | POST | 登录 | 保存简历 + needsReview 提示 |
| /api/upload | POST | 登录 | 头像上传（base64 + 魔数校验） |
| /api/interview | GET | 无 | 公开面试题库 |
| /api/interview/save | POST | 登录 | 保存面试题库 |
| 其他 | * | 无 | safeStatic 静态文件，否则 404 |

### 1.2 逐端点结论

- **GET / 与 /it,/test 重定向**：合理。DEFAULT_VERSION 集中在一处（L40），下线版本 302 保旧链接可用（L547）。建议：下线版本列表与 VERSIONS 应同源（目前 /it,/test 硬编码于 L547，与 VERSIONS 不同源，新增/下线版本易漏改）。

- **GET /{version} 页面注入**：功能正确但有耦合风险。servePublicPage（L296-317）把 `data.base`（**未脱敏**）整体注入 `window.RESUME`。后果：页脚 tel:/mailto: 直接暴露真实手机/邮箱/微信（app.js footer L600-606），而 /api/data 却对这些字段掩码（L358-359）——同一份联系信息在两条出口策略相反，威胁模型不自洽。另外 `allVersions` 字段被注入但 app.js 从不读取（grep 0 处使用），属冗余载荷。

- **GET /api/data（公开脱敏）**：返回裸对象 `{base, versions, en}`，**无 ok 信封**（L360）。脱敏仅掩手机/微信中间四位，**邮箱未掩**（L358-359 只处理 phone/wechat），脱敏策略不完整。

- **GET /api/data/full**：返回 loadData() 裸对象，**无 ok 信封**（L366）。鉴权 401 一致。

- **GET /api/interview**：返回裸 iv 或 `{categories:[]}` 兜底，**无 ok 信封**（L517-521）。文件不存在时静默返回空结构而非 404——对消费者友好但掩盖了配置错误。

- **GET /api/check**：返回 `{authed: bool}`，**又是第三种形状**（既非裸数据也非 ok 信封，L410）。三个 GET 端点三种返回形状，缺乏统一契约。

- **POST /api/login**：限流完善（5 次/15 分钟/IP 锁定，L46-47；XFF 取末段防伪造，L176-187；硬上限防内存膨胀，L48/L237）。成功返回 `{ok:true}` + Set-Cookie（HttpOnly/SameSite=Lax/Secure，L390）；失败 401 带剩余次数提示（L397）。常量时间比较到位（safePasswordCompare，L320-328）。**缺点**：每次成功登录都新建 token 且不清旧 token（L388），同账号多端登录会产生多个并存会话直至 TTL 过期。

- **POST /api/logout**：手工拼 `res.end('{"ok":true}')`（L407）而非走 sendJSON，构造风格与其余端点不一致；功能正确。

- **POST /api/save**：鉴权 + validateResumeData + 原子写（.tmp+rename，L140-143）+ needsReview 计算（L430-457）。返回 `{ok:true, needsReview:[...]}`。**缺点**：(1) validateResumeData 校验很松——只查 base/versions 存在、name 为 string、XSS 黑名单（L59-88），不校验 versions 的 key ⊆ VERSIONS、不深校验各 version 结构、不校验 featuredProject 指向真实项目 id；(2) needsReview 依赖 interview item 的 rel 字段，而实测 rel 全空（见 §3.2），该逻辑在生产中从不触发——**已实现的死特性**。

- **POST /api/upload**：鉴权 + 扩展名白名单（禁 SVG）+ 魔数校验 + webp RIFF 二次校验 + 2MB 限（L464-510）。安全实现扎实。**缺点**：无登录态速率限制（见 §1.5）。

- **POST /api/interview/save**：鉴权 + validateInterviewData（校验 categories/items/q/a/dirs，L91-124）+ 原子写。返回 `{ok:true}`。**缺点**：不校验 dirs 值 ⊆ VERSIONS、不校验分类 id 唯一性。

- **静态文件 safeStatic**：路径规范化 + 前缀校验防穿越（L247-265），decodeURIComponent 防 %2e%2e，畸形 URL 按 404 处理。Cache-Control: no-cache（L564）。实现稳健。

- **未知路由 / 错误方法**：落到 safeStatic→404 纯文本（L570-571）。**RESTful 缺口**：(1) 未知 /api/* 返回 text/plain 404 而非 JSON，破坏 API 客户端一致性；(2) 对已知 API 路径用错方法（如 DELETE /api/data）返回 404 而非 405 Method Not Allowed。

### 1.3 返回结构一致性

三类返回形状混用，无统一信封：

| 形状 | 端点 |
|---|---|
| 裸数据对象 | GET /api/data, /api/data/full, /api/interview |
| {ok, ...} | POST /api/login, /save, /upload, /interview/save, /logout |
| {authed} | GET /api/check |

错误体统一为 `{ok:false, error}`（良好），但成功体分裂。建议统一为 `{ok:true, data:...}` 或全程裸数据 + HTTP 状态码语义，二选一并文档化。

### 1.4 参数校验

- 登录：隐式容错（safePasswordCompare 处理 undefined），可接受。
- 保存：校验偏松（见上），允许任意 junk 写入 versions 子结构。
- 上传：严格（最佳实践范例）。
- GET 端点无入参，无需校验。
- **无 CSRF token**，依赖 SameSite=Lax cookie（L390）。对单人后台可接受，但 Lax 不阻挡同站子请求；若日后扩多人协作需补 token。

### 1.5 限流粒度

- 仅 /api/login 限流（5/15min/IP）。
- /api/save、/api/interview/save、/api/upload 均**无限流**，虽有 1MB 体上限（L44）兜底，但登录态被劫持时可高频写盘/刷头像。单人项目低危，但属缺口。
- 公开 /api/data、/api/interview 无限流，可被整站爬取（数据本就公开，低危）。

### 1.6 版本化与幂等性

- **无 API 版本前缀**（无 /api/v1）。所有端点裸挂 /api，破坏性变更需前后端协同发布；无第三方消费者时尚可，但限制了未来开放。
- 幂等性：GET 自然幂等；/api/save、/api/upload、/api/interview/save 为覆写式（同输入同结果，但不安全）；/api/login 每次新建 token（非幂等）。无幂等键，重试不会产生额外副作用（覆写语义保护），可接受。

### 1.7 接口设计小结

安全实现（限流、常量时间比较、魔数校验、路径穿越防护、原子写、安全头、CSP）是亮点，达单人项目上乘水准。主要短板是**返回形状不统一**、**校验偏松**、**未知/错方法 API 响应不规范**、**脱敏策略不自洽（页面注水未脱敏 vs API 脱敏）**。

---

## 2. 框架/架构评审

### 2.1 优点

- **零依赖单文件后端**（server.js 579 行，仅用 http/fs/path/crypto/zlib）：无供应链风险、启动快、审计容易、部署只需 Node 运行时。对单人简历系统是恰当选型，避免了为 CRUD 引入 express/fastify 的过度工程。
- **前后端分离边界清晰**：主站靠服务端注水首屏直出（SEO/首屏友好），admin 走 HTTP API（/api/data/full、/api/interview）松耦合。admin.html 不引 style.css、admin.css 不 @import style.css（grep 实测：admin.css 仅在注释提及 style.css，无 @import；style.css 0 处引用 admin.css），后台加载独立性强，符合 CLAUDE.md 红线。
- **数据驱动渲染**：页面内容由 resume.json 驱动，新增版本/技能理论上数据可改。.gz 解包机制（unpackVendored，L272-293）巧妙化解公司防火墙 >36KB 上传拦截，仅用内置 zlib，mtime 比较避免重复解压。
- **CI/CD 双分支隔离**：test→3002(resume-test)、main→3000(resume)，独立 PM2 进程名与目录（ci-deploy.sh L19-34），脚本只操作自身进程绝不 pm2 kill all（L9 注释）。部署脚本加固成熟：set -euo pipefail、ERR trap 自动回滚备份（L68-99）、健康检查 20 秒探 /ai（L143-161）、密码只存服务器 ~/.secrets/resume.env 不进 git（L53-64）。

### 2.2 风险

- **页面注水的隐性耦合**：servePublicPage 通过字面量 `/*__RESUME_DATA__*/` 占位替换注入（L309），契约完全隐式——index.html 必须含该精确字面量、app.js 必须读 window.RESUME、payload 形状 {base,version,versionKey,allVersions,en} 无 schema 文档。任一侧改动另一侧不知情；占位符一旦被格式化工具改写即静默失败（app.js 显示“数据加载失败”）。
- **注水未脱敏 vs API 脱敏的不自洽**（§1.2）：威胁模型模糊。要么承认页面就是给招聘方看完整联系方式（则 /api/data 脱敏多余），要么真要保护（则页面注水必须同样脱敏）。当前两边各做一半。
- **.gz 作为源码入库的可读性代价**：.gitignore 将 public/app.js、public/style.css、public/gsap.min.js、public/ScrollTrigger.min.js 标为运行时产物（L27-30），**真正入库的是 .gz 二进制**。后果：GitHub 上 app.js/style.css 的 diff 不可读、git blame 失效、本地改完 app.js 因被 gitignore 必须 re-gzip 提交 .gz。这是防火墙约束下的无奈取舍，但显著抬高代码评审与历史追溯成本。
- **prod 无测试门禁**：deploy-prod.yml（L1-39）**不运行 test.py**，只有 deploy-test.yml 跑测试（L27-30）。结合 §4.1 test.py 已崩溃，意味着 main 分支部署到生产**完全没有自动化测试拦截**——v1.10.0 能上线正是因为 prod CI 跳过了测试。
- **会话存内存**：sessions/loginAttempts 纯内存（L42/L45），重启即失效、多实例不共享。单人单实例可接受，但水平扩展或优雅重启会丢会话。
- **startup 解包与 CI 解包重复**：CI workflow 先 gunzip（deploy-*.yml L20-25），server 启动又 unpackVendored（L293）。幂等无害，但职责重叠；且 prod 部署目录仍带 .gz 死重（rsync 未排除 *.gz）。

### 2.3 改进建议

- 给注水契约写一份最小 schema（payload 字段表）放进 docs/，并把占位符替换改为带校验的注入（缺占位符启动期报错而非静默）。
- 统一脱敏策略：页面注水与 /api/data 二者择一同口径。
- prod workflow 增加 test 门禁（哪怕只跑 test.py 的核心回归段），消除“测试坏了照样上线”。

---

## 3. 数据结构评审

### 3.1 resume.json

顶层 = {base, versions, en}。base 为各版本共享，versions 按变体分（ai/fullstack/erp/pm），en 为英文镜像。

- **中英不对称（重大）**：en.versions **只有 ai 一个变体**（其余 3 个缺失）。app.js dataFor() 在 EN + fullstack/erp/pm 时，ver 回退到中文 R.version（app.js L198-205），于是英文访客在 /fullstack 等页面看到**英文 base + 中文 version 摘要/优势**的混合语言渲染。这不是崩溃而是 UX 缺陷，且无人察觉（无测试覆盖）。
- **中英并非翻译而是两份独立简历**：zh skills 9 组（语言/后端/前端/数据/AI 工程/模型/架构与运维/企业系统/AI 编程工具），en skills 7 组（Backend/Frontend/Database/Automation/ERP/Reporting/AI/Cloud/Systems/AI Coding Tools/LLM Models）——分组与成员都不对应。experience 也已漂移：zh RMS 2019.07 起、en RMS Jan 2020 起；zh baobao 6 条 items、en baobao 7 条；certs 顺序不同；workYears zh “9 年·8 年研发”、en “9 years”（丢了 8 年研发语义）。两份各自维护必然持续漂移，维护成本翻倍且无一致性保障。
- **experience 是数组却只用 [0]**：schema 支持多雇主，但 admin.js 全程硬编码 DATA.base.experience[0]（L162/L167/L478/L485），app.js 也只取 exp[0] 作公共头（app.js L462）。新增第二家公司无法经后台完成，UI 与模型不匹配。
- **projects[].id 是软外键**：version.featuredProject 用字符串引用 project id，validateResumeData 不校验其存在；app.js 找不到对应项目时静默不加 featured（app.js L534）。改名 id 即断链，无 FK 约束。
- **skills 用自由文本分组名为对象键**：admin 新增分组取名 “新分组 N”，重名会互相覆盖丢数据（admin.js collectCurrent 用 skills[name]=…，L516-521）。无唯一性约束。
- **可选字段与兜底**：app.js fb() 做 en↔zh 回退（L189-195）、dataFor() ver 兜底空对象防白屏（L198-205），韧性良好，是数据缺失不崩的关键。

### 3.2 interview.json

结构 categories[{id,label,items[{id,q,a[],tags[],rel[],dirs[]}]}}]，7 分类 45 题。

- **rel 与 tags 全空 = 死字段**：实测 45 题中 rel=[]、tags=[] 占比 100%。但 server.js /api/save 花费近 30 行（L430-457）基于 rel 计算 needsReview，admin.js 也提供 rel/tags 编辑入口（L313-314）。这是一条**端到端已实现却从未激活的特性**——基础设施齐备，唯独数据没人填。要么填充 rel 让 needsReview 生效，要么删除这条死链路减负。
- **dirs 分布失衡**：fullstack=45（全覆盖）、ai=28、pm=25、erp=8。ERP 方向仅 8 题可练，与其他方向差距悬殊，与“4 个版本平等”的产品定位不符。
- **id 生成有碰撞风险**：admin 新增题目用 `cat.id.toLowerCase()+'-'+(items.length+1)`（admin.js L575），删除后再加会复用已删 id。
- **无 schema 约束 dirs ⊆ VERSIONS**：可填任意字符串，server 不校验。

### 3.3 数据结构小结

韧性兜底做得好（不崩页），但**中英不对称/非翻译式双语**、**experience 数组与单雇主 UI 错配**、**rel/tags 死字段**是三大结构性问题。

---

## 4. 可维护性评审

### 4.1 测试套件已崩溃（硬证据）

实测 `python test/test.py`（临时目录、3999 端口）**退出码 1，在 C4 段抛 KeyError 崩溃**：

```
File test/test.py, line 267, in main
    titles = {v: d["versions"][v]["title"] for v in ("ai","it","test","erp")}
KeyError: 'it'
```

根因：test.py 编码的是**旧契约**——4 版本 {ai,it,test,erp}、5 技能组、baobao 5 条 items、en 含 4 版本；而 v1.10.0 数据已是 {ai,fullstack,erp,pm}、9 技能组、baobao 6 条、en 仅 ai。多处断言与新数据冲突：

- [1] 段对 /it、/test 期望 200 与职位文案，但二者现已 302→/ai（server.js L547）→失败；
- C4 L267 直接 KeyError 崩溃，测试根本跑不完，连 ✓/✗ 汇总都未输出；
- C5 要求每个技能名都在 app.js ICONS 有专属图标键，但新技能（Python/C#/Spring Boot/FastAPI/Vite/MySQL/SQL Server/Agent 编排…）大多无图标键→失败；
- C12 期望 en.versions keys == {ai,it,test,erp}，实际 {ai}→失败；
- C19 要求 4 版本各 4 条 advantages，it/test 不存在→KeyError；
- C22 期望技能组数==5，实际 9→失败；
- C28 仍遍历 [ai,it,test,erp] 期望 200→失败。

更值得警惕的是：**cdp-print.mjs 已为 2026-12-01 技能区改造更新基线**（见其注释），但 test.py 未同步——同一套测试矩阵一部分跟进、一部分停滞，维护不一致。2026-11-30 回顾记录也已承认“简历内容自 v1.9.1 演进后多个数值断言过时”，但当时只当数值漂移，未识别出结构性崩溃。叠加 deploy-prod.yml 不跑测试（§2.2），形成“测试坏了→prod 不拦→坏测试长期共存”的闭环。

### 4.2 测试耦合实现细节而非行为

test.py 大量断言绑死 CSS 类名、JS 函数名、精确字符串（如 'function svgArt('、'cubic-bezier(0.22,1,0.36,1)'、'translateY(-130%)'）。任何无害重构都会触发失败，而真正的行为回归反而可能被遗漏。CDP 系列同理（断言像素/尺寸基线）。无针对 validateResumeData/validateInterviewData 的单元测试，无数据 schema 测试。

### 4.3 app.js 死代码与硬编码漂移

grep 实测：
- **VER_SHORT / VER_SHORT_EN**（app.js L173-174）定义后**零使用**——纯死代码，且只含 ai/it/test/erp，缺 fullstack/pm。
- **NOW_TAG**（L176）含 ai/it/test/erp，L409 取 `NOW_TAG[lang][versionKey]`：fullstack/pm 取到 undefined→`||''`→**NOW 状态卡对 fullstack/pm 两版本显示空白**（渲染 bug，非崩溃）。
- **chips**（UI 字典）只定义 ai/it/test/erp，hero() L407 `ui.chips[versionKey] || ui.chips.ai`：fullstack/pm 回退到 ai 的 chips→**全栈/PM 页面顶栏显示 AI 专用标签**（“AWS 认证”“3 个独立 AI 项目”），内容错配。
- **deskshare**：projMetrics/projMetricLabels（L89-90/L163-164）与 svgArt('deskshare')（L309）共 5 处，但项目 id 实际为 baobao/ship-it/knowledge-base/aipro-bridge，**deskshare 是孤儿**；反之 ship-it、knowledge-base 无 svgArt 键→回退通用 rms 插画，也无 projMetric。
- **expMetrics/themes 按下标配对**（app.js L451-455）：themes=['rms','rpa','erp']、metrics=['4.5年','1400h','9年'] 按项目索引分配，但实际 4 个项目依次是 RMS/AI应用/RPA/ERP——AI应用拿到 rpa 插画与“1400h RPA 年替代人工”指标、RPA 拿到 erp 插画与“9年 ERP”指标、ERP 落空。**插画与量化指标和项目内容错位**。
- **stats/expMetrics/projMetrics 全部硬编码在 app.js**，不来自 resume.json，已与数据漂移（如“4.5 年 RMS”与数据 2019.07 起/~7 年矛盾；“1400h”仅 en experience 出现）。
- **ICONS 按技能名字符串匹配**（app.js L240-260）：zh 用“ASP.NET”“Vue3 + TypeScript”“微信小程序”，ICONS 键却是 'ASP.Net'/'Vue.js'/'小程序'→多数 zh 技能无图标，回退通用 chat 图标。数据字符串与图标键强耦合且已不匹配。

### 4.4 admin.js 维护性

- 全程 `DATA.base.experience[0]` 硬编码（见 §3.1），不支持多雇主。
- 表单用字符串拼接重建，每次增删分组/经历段/题目都 `renderEditor()/renderInterview()` 全量重绘（L447/L503 等），**丢失焦点与滚动位置**，长表单体验差。
- 分隔符脆弱：经历要点与优势用 `label|text`（L526/L531），项目要点用换行；若 label/text 含 `|` 则解析错乱。无转义。
- 无前端校验，全靠 server 兜底；保存失败仅 toast 文案，无字段级定位。

### 4.5 模块化潜力

三者皆单体：server.js 可拆 routes/auth/static/data-validator；app.js 可按 8 区拆渲染模块；admin.js 可按编辑器拆。零依赖约束使打包不便，但 ES Modules + 简单 concat 仍可行。当前 server 用 CommonJS、前端用 IIFE，风格不统一。

### 4.6 可维护性小结

最大隐患是**测试套件结构性崩溃且 prod 无门禁**，使“回归保护”名存实亡；其次是 app.js 大量死代码与硬编码-数据漂移导致的**静默渲染错配**（NOW 空、chings 错、插画/指标错位），这些不会被崩溃暴露，只能靠人眼巡检。

---

## 5. 可扩展性评审

### 5.1 新增简历版本的成本

需触动 4-5 处：server.js VERSIONS（L39）+ resume.json versions + en.versions（否则 EN 混语言）+ app.js chips/NOW_TAG（硬编码，非数据驱动）+ interview items 的 dirs。**app.js 的 chips/NOW_TAG 是最大摩擦**——它们本应来自 versions[*].label 或专门字段，却被硬编码在 UI 字典里。VER_SHORT 还停留在旧版本集。

### 5.2 新增技能组 / 技能项

技能组数据驱动（加 base.skills 键即可），但**图标不数据驱动**：新技能名若不在 app.js ICONS 键里就只能拿通用图标。新增一项技能想有专属图标必须改 app.js 源码（且 app.js 还是 .gz 入库，改完要 re-gzip）。半数据驱动。

### 5.3 新增面试题分类

成本最低：admin 支持“+ 添加分类/题目”，数据驱动，server 校验 categories 数组。dirs/tags/rel 字段已预留。这是当前扩展性最好的方向。

### 5.4 新增个人项目

**非纯数据驱动**：新增 project 后，想在项目卡上有专属插画与量化指标，必须在 app.js 补 svgArt(<id>) 与 projMetrics[<id>]（app.js L89/L309）。否则回退通用 rms 插画、无指标。项目 id 同时是 svgArt 键与 projMetrics 键，三处需一致，无校验。

### 5.5 设计规范解耦（living-styleguide hub）

hub 实存于 D:\project\living-styleguide（含 DESIGN.md、projects/、scripts/sync-design.py）。CLAUDE.md 声称 hub 是设计单一事实源、本仓库不落地 DESIGN.md 副本。**实际解耦是部分的**：hub 是设计**文档**的事实源，但真正生效的令牌在 public/style.css :root 与 public/admin.css :root（CLAUDE.md 亦要求“改动前先查 style.css :root”）。于是存在“hub 文档权威 vs style.css 代码权威”的双源张力——sync-design.py 拉取的是文档，开发者却直接改 style.css，二者漂移无机器校验。Known Gaps 也写在 hub，本仓库无镜像，跨仓库协作时易脱节。

### 5.6 可扩展性小结

面试题方向扩展性好；简历版本/项目/技能图标均**半数据驱动**，新增需改 app.js 源码（且经 .gz 入库），摩擦集中在 app.js 的硬编码 UI 字典与 svgArt/projMetrics 映射。设计规范的 hub 解耦理念先进但落地为“文档集中、代码分散”的半解耦。

---

## 6. 改进建议汇总（按优先级）

### P1（影响正确性/可信发布，应优先）

1. **修复 test.py 使其对新契约绿灯**（或至少不崩溃）
   - 建议：把版本集改为从 /api/data 动态读取、删除 it/test 硬编码、放宽技能图标断言为“有图标或回退”、baobao items 数改为 >=5、en.versions 断言改为含 ai 即可；行为断言替代字面量断言。
   - 收益：恢复回归保护，CI test 门禁重新有效，阻断“坏测试长期共存”。
   - 成本：中（约半天，纯测试改动，不动产线代码）。

2. **给 deploy-prod.yml 加测试门禁**
   - 建议：prod workflow 在 Deploy 前跑 test.py（同 test 分支），失败即止。
   - 收益：杜绝“测试坏了照样上线”，与 P1-1 形成“测试有效+门禁存在”的双重保障。
   - 成本：低（几行 yaml；前提是 P1-1 完成）。

3. **修正 app.js 对 fullstack/pm 的静默渲染错配**
   - 建议：chips 与 NOW_TAG 改为按 versionKey 数据驱动（从 versions[*] 读或补字段），至少补齐 fullstack/pm 的 chips/NOW_TAG，删除 it/test 死键与 VER_SHORT 死代码。
   - 收益：消除全栈/PM 页面顶栏显示 AI 标签、NOW 卡空白的内容错误。
   - 成本：低-中（局部改 app.js UI 字典，需 re-gzip）。

4. **统一脱敏策略（页面注水 vs /api/data）**
   - 建议：明确威胁模型——若页面就是要给招聘方看完整联系方式，则去掉 /api/data 的掩码（或保留但文档说明仅 API 掩码）；若要保护，则 servePublicPage 注水前同样掩码。同时补掩邮箱或显式声明邮箱公开。
   - 收益：消除同一 PII 两条出口策略相反的自洽性问题，避免误导后续安全决策。
   - 成本：低（几行 server.js + 一句文档）。

### P2（影响演进效率）

5. **统一 API 返回形状与错误响应**
   - 建议：GET 数据端点统一包 `{ok:true,data:...}` 或全程裸数据；未知 /api/* 返回 JSON 404；错方法返回 405。补一份 API 契约文档。
   - 收益：前端消费一致、第三方可预期、减少 admin.js 里 `res.ok` 与裸对象混用的判断分歧。
   - 成本：低-中（server.js 重构 + admin.js 适配）。

6. **收紧 /api/save 校验**
   - 建议：校验 versions keys ⊆ VERSIONS、各 version 结构（title/summary/advantages/featuredProject 类型）、featuredProject 指向真实 project id、skills 分组名唯一。
   - 收益：阻止脏数据落盘，降低 app.js 兜底压力与静默错配概率。
   - 成本：中（validateResumeData 扩充 + 测试）。

7. **处理 interview.json rel/tags 死字段**
   - 建议：二选一——要么为关键题目填充 rel（让 needsReview 真正生效，兑现已实现特性），要么删除 server.js L430-457 的 needsReview 逻辑与 admin 的 rel/tags 入口减负。同时校验 dirs ⊆ VERSIONS。
   - 收益：消除“端到端已实现却永不触发”的死特性，代码与数据自洽。
   - 成本：低（删逻辑）或中（填数据）。

8. **解决中英不对称/非翻译式双语**
   - 建议：短期补齐 en.versions 的 fullstack/erp/pm（至少用 fb 回退标注“待译”）；中长期决定 en 是“zh 翻译”还是“独立英文简历”——若翻译则抽公共结构只换文案、若独立则停止假装对称并去掉 EN 切换对非 ai 版的混合回退。
   - 收益：消除英文访客在 /fullstack 等页面的中英混排，降低双语维护成本。
   - 成本：中-高（取决于路线选择）。

9. **experience 数组与 UI 对齐**
   - 建议：要么把 admin 改为支持多雇主（experience 数组增删），要么把 schema 收为单对象并文档化“仅支持一段主经历”，停止用数组暗示可扩展。
   - 收益：模型与 UI 一致，避免后人误以为可加多公司。
   - 成本：低（文档化）或中（admin 改造）。

### P3（打磨项）

10. **清理 app.js 死代码与硬编码指标**
    - 建议：删 VER_SHORT、deskshare 孤儿、it/test 相关死键；stats/expMetrics/projMetrics 改为从 resume.json 读取或集中到一处可维护的映射；icons 改为按稳定 id 而非技能名字符串匹配。
    - 收益：减小体积、降低漂移、提升可读性与扩展性。
    - 成本：中（需回归视觉）。

11. **缓解 .gz 入库的可读性代价**
    - 建议：评估用 gitpush skill（Git Data API 推送 >36KB）替代 app.js/style.css 的 .gz 化，让源码以明文入库、diff/blame 可用；或在 docs 说明 .gz 解包流程并附 re-gzip 脚本。
    - 收益：恢复代码评审与历史追溯能力。
    - 成本：中（流程切换）。

12. **admin.js 表单体验与分隔符**
    - 建议：增删改为局部 DOM 增量而非全量重绘（保焦点）；label|text 分隔符改为 JSON 或转义；补前端字段校验。
    - 收益：长表单编辑体验与数据可靠性提升。
    - 成本：中。

13. **注水契约显式化 + allVersions 冗余载荷**
    - 建议：把 `/*__RESUME_DATA__*/` 注水写成带校验的注入并补 schema 文档；移除未被使用的 allVersions 字段（或让 app.js 用于版本切换）。
    - 收益：降低前后端隐性耦合、减小首屏载荷。
    - 成本：低。

14. **登录态写接口补限流**
    - 建议：对 /api/save、/api/upload、/api/interview/save 加登录态速率限制（如 30/min）。 
    - 收益：防会话劫持后的高频写滥用。
    - 成本：低。

15. **设计令牌双源收敛**
    - 建议：让 sync-design.py 不仅拉文档，还能校验/同步 style.css :root 与 hub DESIGN.md 令牌一致，或反过来以 style.css 为源生成 hub 文档，消除“文档权威 vs 代码权威”漂移。
    - 收益：真正实现设计单一事实源。
    - 成本：中（跨仓库脚本）。

 ---

## 附录：关键证据定位

- server.js：脱敏 L358-359、注水 L296-317、needsReview L430-457、限流 L46-47/L190-245、safeStatic L247-265、unpackVendored L272-293、VERSIONS L39、/it,/test 重定向 L547。
- app.js：VER_SHORT 死代码 L173-174、NOW_TAG L176/L409、chings 回退 L407、expMetrics/themes 按下标 L451-455、deskshare 孤儿 L89/L309、fb 回退 L189-195、dataFor ver 兜底 L198-205、footer 联系方式 L600-606。
- admin.js：experience[0] 硬编码 L162/L167/L478/L485、skills 重名覆盖 L516-521、分隔符 label|text L526/L531、全量重绘 L447/L503、exportHTML 不内联图片 L660-678。
- data/resume.json：en.versions 仅 ai（L612-637）、zh skills 9 组 vs en 7 组（L14-86/L390-441）、experience 数组仅 1 段（L88-181）。
- data/interview.json：rel/tags 全空（45/45）、dirs 分布 fullstack45/ai28/pm25/erp8。
- test.py：崩溃点 L267、旧契约贯穿 [1]/C4/C5/C12/C19/C22/C28。
- CI：deploy-prod.yml 无测试步骤、deploy-test.yml L27-30 跑 test.py、ci-deploy.sh 回滚 L68-99/健康检查 L143-161。
- .gitignore L27-30：app.js/style.css/gsap/ScrollTrigger 的 .js 为运行时产物，.gz 才入库。

> 本报告仅基于 2c698e1（main）快照；test 分支可能持有已修复的 test.py，但 main 为已上线版本，故以 main 为准。