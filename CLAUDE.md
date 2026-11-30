# Resume (个人简历) 项目规范

## 语言
- 必须始终使用中文回复用户，包括解释、总结、提问和报错说明。
- 代码、命令、文件路径、专有名词保留英文原文。

## 设计规范：暖色 8 区设计系统

**设计规范统一从设计中枢 `living-styleguide` 直读（本仓库不落地 DESIGN.md 副本，单一事实源防漂移）：**
- **通用共享核心**：`../living-styleguide/DESIGN.md`（相对项目根；通用骨架令牌：typography/spacing/radius/shadow/动画/按钮输入规格，与配色无关）
- **Resume 专属补充**：`../living-styleguide/projects/resume/DESIGN.md`（实现指针 + 暖色 8 区业务配色 + Known Gaps）
- **新环境 bootstrap（AI 代理发现 hub 缺失时自动执行）**：先 `git clone git@github.com:xianzhe-zhao/living-styleguide.git ../living-styleguide`（相对 Resume 根，需 GitHub SSH 权限）；之后 `python ../living-styleguide/scripts/sync-design.py` 拉取更新（自动 pull）
- 改动前先查 `public/style.css` :root（主站权威令牌）+ `public/admin.css` :root（后台令牌）。所有设计编辑都在 hub 进行，本仓库不改设计文档。

硬性红线（违者必改，详见 hub projects/resume/DESIGN.md）：
- admin 令牌两类分离声明：暖色令牌（项目专属，值见 hub projects/resume/DESIGN.md）+ 通用骨架令牌（复用 hub DESIGN.md 通用模板）；不 @import `style.css`（保持后台加载独立）
- admin 禁用原生 `prompt()` / `confirm()` / `alert()` —— 一律用 `.toast` 提示条（零依赖）
- admin 禁内联硬编码颜色（`style="color:#..."`）—— 一律走 CSS 类/变量
- admin.css 所有 `var(--xxx)` 引用必须在 `:root` 有定义（禁止 `var(--border)` 这类未定义变量）
- 零依赖约束：不引入任何前端库（package.json 依赖列表保持空）
- 主站 `style.css` 不引 `admin.css`，`admin.html` 不引 `style.css`（后台加载独立）

## 项目结构
- `server.js` — Node.js 后端（路由 + API + 鉴权 + 静态服务）
- `public/` — 前端静态资源
  - `index.html` / `style.css` / `app.js` — 主站（暖色 8 区，多版本简历展示）
  - `admin.html` / `admin.css` / `admin.js` — 管理后台（视觉对齐主站暖色 8 区）
- `data/` — 数据（resume.json + interview.json）
- `test/` — Python 自动化测试（test.py）+ CDP 测试（cdp-*.mjs）
- `docs/specs/` — ship-it spec 契约
- `docs/reviews/` — 审查报告

## 测试
- `python test/test.py` — 全量自动化测试（3999 端口自启服务器，不碰生产 3000）
- `node test/cdp-print.mjs` — 打印/PDF 的 CDP 实测（需本机 Chrome/Edge）

## CI/CD
- 双分支隔离部署：`test` 分支 → 测试环境（3002），`main` 分支 → 生产（3000）
- GitHub Actions 自托管 Runner 自动部署
- 部署细节见 `docs/ci-cd-guide.md` + `README.md`
