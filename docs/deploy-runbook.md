# 部署 Runbook（Resume 简历系统）

> 本文件记录环境值、部署/回退/验证命令与核心功能清单，供 ship-it Step 4/7/8 直接引用。
> 环境事实来源：`docs/ci-cd-guide.md` + `.github/workflows/deploy-test.yml` / `deploy-prod.yml` + `scripts/ci-deploy.sh`。

## 1. 系统形态与部署通道

| 项 | 值 |
|---|---|
| 形态 | 测试系统 + 正式系统（双环境） |
| 部署通道 | CI/CD 自动发布（GitHub Actions 自托管 Runner） |
| 测试环境 | 分支 `test` → 目录 `/home/xianzhe/Project/resume-test` → 端口 3002 → PM2 进程 `resume-test` |
| 生产环境 | 分支 `main` → 目录 `/home/xianzhe/Project/resume` → 端口 3000 → PM2 进程 `resume` |
| 对外入口 | https://resume.zxz0608.com（Cloudflare Tunnel） |
| 部署脚本 | `scripts/ci-deploy.sh test\|prod`（失败自动回滚最近备份） |

### 数据归属：服务器为准（issue #41）

以下路径是**服务器运行时数据**，`ci-deploy.sh` 的 `rsync --delete` 显式排除，部署不会覆盖也不会删除：

| 路径 | 归属 | 说明 |
|---|---|---|
| `data/resume.json` | **服务器** | admin「保存全部」写入；仓库版本只是初始种子 |
| `data/interview.json` | **服务器** | admin 面试题库保存 |
| `data/stats.json` | **服务器** | PV 统计 |
| `data/backups/` | **服务器** | 简历自动备份（保留最近 10 版） |
| `public/uploads/` | **服务器** | admin 上传的头像 |

**推论**：

- 想改线上简历内容 → 用 `/admin` 编辑保存，**不要**改仓库 `data/resume.json` 后部署（不会生效）
- 想改仓库种子数据（如全新环境初始化）→ 需手动 `scp` 或直接改服务器文件
- 部署日志里不会出现这些路径的同步记录，属正常

## 2. 大文件产物（部署真源）

防火墙对 >36KB 上传拦截，`public/app.js`、`public/style.css`、`test/test.py` 以 `.gz` 入库，CI 用 `gunzip -kf` 还原后再部署。

- 部署真源：`public/app.js.gz`、`public/style.css.gz`、`test/test.py.gz`
- 明文文件（`public/app.js`、`public/style.css`、`test/test.py`）**已不入库**（v1.11.0 C4 完成 `git rm --cached` + `.gitignore` 登记），仓库只有 `.gz` 真源；本地运行时由 `unpackVendored()` 或 `gunzip -kf` 还原
- 本地开发/测试前先解包：`gunzip -kf public/app.js.gz public/style.css.gz test/test.py.gz`
- 改完明文后必须重新打包并校验：`gzip -9 -n -c public/app.js > public/app.js.gz`，再解压比对字节一致

## 3. 核心功能清单（分级回归用）

> 来源：`test/test.py` 支柱 1「核心功能回归」四段（多版本页面 / 数据 API / 静态资源 / 鉴权保存上传）+ README 入口。首次登记 2026-12-01。

| # | 核心功能 | 入口 / 断言 | 只读回归方式 |
|---|---|---|---|
| 1 | 四个方向简历页可打开且内容完整（含 03/SKILLS 行表：9 行、54 胶囊、计数文案实时） | `/ai` `/fullstack` `/erp` `/pm` 返回 200、含 8 区结构、无未捕获异常 | `test.py [1]` 段 + `test/cdp-skills.mjs` |
| 2 | 数据 API 可用 | `GET /api/data`、`GET /api/interview` 返回合法 JSON，隐私字段脱敏 | `test.py [2]` 段 |
| 3 | 静态资源可用 | `/style.css` `/app.js` `/fonts/jost-latin.woff2` 返回 200 与正确 Content-Type | `test.py [3]` 段 |
| 4 | 管理后台鉴权与保存 | 登录 200/401、会话 Cookie、保存校验、头像上传魔数校验 | `test.py [4]` 段 |
| 5 | 打印/PDF 版式 | 横竖版对话框、预览条、导出 1 页 | `node test/cdp-print.mjs` |
| 6 | 访问统计（v1.13.0 新增） | `/admin` →「访问统计」tab 显示四版本 累计/今日/近7天/近30天；`GET /api/stats` 未登录 401、登录 200 且 pages 四项六字段；爬虫 UA 不计数 | `test.py [PV]` 段 + `curl` 断言 |
| 7 | admin 可视化简历编辑器（v1.14.0 新增） | 左右分栏 + A4 白纸实时预览 + 四版本切换 + 7 个表单分组；`GET /api/source-info` 数据源信息；`POST /api/save` 保存前自动备份；`GET /api/backups` + `POST /api/restore` 备份回滚；草稿 localStorage 自动保留 | `test/test_admin_editor.py`（23 条 Playwright）+ `test.py [ADMIN]` 段 |
| 8 | 部署保留线上数据（v1.16.0 新增） | `ci-deploy.sh` 的 rsync 排除 `data/resume.json` / `data/interview.json` / `public/uploads`，部署不覆盖 admin 编辑与上传 | `test.py test_c9b_deploy_preserve_runtime_data` |

## 4. 验证命令

> **测试脚本分类（issue #45）**
>
> | 类别 | 文件 | 是否进 CI | 说明 |
> |---|---|---|---|
> | 主回归 | `test/test.py` | ✅ | 343+ 条，`deploy-*.yml` 部署前必跑 |
> | 浏览器 | `test/test_admin_editor.py` | ✅ | 23 条 Playwright，v1.16.2 起进 CI |
> | 打印 | `test/cdp-print.mjs` | ✅ | 64 条 CDP，v1.16.2 起进 CI |
> | 历史契约 | `test_animation_cleanup.py` / `test_animation_polish.py` / `test_interest_images.py` / `test_resume_content.py` | ❌ | 2026-12 各 spec 的一次性验收脚本，保留作为契约证据，**不再维护**；被历史 review 报告引用 |
> | 历史诊断 | `test/cdp-{anim-play,bp-transition,desktop-anim,mobile-*,resize-blank,skills,tablet-opacity,transition-*}.mjs` | 部分 | `cdp-skills.mjs` 进 runbook §3；其余为一次性诊断脚本 |


```bash
# 全量自动化（自启 3999 端口独立服务器，不碰生产 3000）
python test/test.py

# 打印/PDF CDP 实测（需本机 Chrome/Edge）
node test/cdp-print.mjs

# 部署后线上验证
curl -s -o /dev/null -w "%{http_code} %{time_total}s\n" https://resume.zxz0608.com/ai
curl -s -o /dev/null -w "%{http_code}\n" https://resume.zxz0608.com/style.css
```

## 5. 回滚卡

| 项 | 值 |
|---|---|
| 当前生产版本 | `main` 分支最近一次成功部署的 commit |
| 上次可用产物 | 上一次成功部署的 workflow run（或 release tag） |
| 回滚动作 | `git revert <commit>` 后推 `main` 触发自动重部署；禁止手改服务器文件 |
| 回滚触发条件 | 登录失败 / 核心页面空白 / 接口 5xx 持续 >1% / 数据错乱 |
| 数据备份 | `data/resume.json` 每次保存原子写入；回滚前先 `cp -p` 备份服务器上的 `data/` |

## 6. 模型能力清单

未启用（本项目无 AI 运行时调用，团队模式角色统一使用会话默认路由）。