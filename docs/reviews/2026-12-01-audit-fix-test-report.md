# 代码体检修复 测试报告 — 2026-12-01

> spec：docs/specs/2026-12-01-code-audit-fix.md（spec_revision 1，sign_hash 694f85b16a455afb28de67cb57092054e31e8257cc8d6e8e20473a2a316e86c0）
> 测试员：tester-fix（会话标识 tester-fix@2026-12-01）
> 日期：2026-12-01

## 一、测试概况

| 套件 | 命令 | 退出码 | 通过 | 失败 | 总计 |
|---|---|---|---|---|---|
| test.py 全量 | `python -X utf8 test/test.py` | 0 | 304 | 0 | 304 |
| cdp-skills | `node test/cdp-skills.mjs` | 0 | 11 | 0 | 11 |
| cdp-print | `node test/cdp-print.mjs` | 0 | 64 | 0 | 64 |
| **合计** | — | — | **379** | **0** | **379** |

## 二、契约用例核销（C1-C14）

| 条款 | 用例名 | 用例文件 | 结果 |
|---|---|---|---|
| C1 | test_c1_audit_fix | test/test.py | ✅ PASS |
| C2 | test_c2_audit_fix | test/test.py | ✅ PASS |
| C3 | test_c3_audit_fix | test/test.py | ✅ PASS |
| C4 | test_c4_audit_fix | test/test.py | ✅ PASS |
| C5 | test_c5_audit_fix | test/test.py | ✅ PASS |
| C6 | test_c6_audit_fix | test/test.py | ✅ PASS |
| C7 | test_c7_audit_fix | test/test.py | ✅ PASS |
| C8 | test_c8_audit_fix | test/test.py | ✅ PASS |
| C9 | test_c9_audit_fix | test/test.py | ✅ PASS |
| C10 | test_c10_audit_fix | test/test.py | ✅ PASS |
| C11 | test_c11_audit_fix | test/test.py | ✅ PASS |
| C12 | test_c12_audit_fix | test/test.py | ✅ PASS |
| C13 | test_c13_audit_fix | test/test.py | ✅ PASS |
| C14 | test_c14_audit_fix | test/test.py | ✅ PASS |

## 三、文件哈希记录

```
path: test/test.py
pre_sha256: 1acfe0d30a920bed808f5c28b1ff515d533a8e7c4b20b43c7ce2ddc5f3780741
post_sha256: 1acfe0d30a920bed808f5c28b1ff515d533a8e7c4b20b43c7ce2ddc5f3780741
run_started_at: 2026-12-01T17:32:00+08:00
run_finished_at: 2026-12-01T17:34:00+08:00
```

```
path: test/test.py.gz
pre_sha256: 6a24e0dd7dda94d1b6f293ffcff43171c92286035f71c9dd3f35cbf271b65d57
post_sha256: 6a24e0dd7dda94d1b6f293ffcff43171c92286035f71c9dd3f35cbf271b65d57
run_started_at: 2026-12-01T17:32:00+08:00
run_finished_at: 2026-12-01T17:34:00+08:00
```

```
path: public/app.js
pre_sha256: c19235c19a95b76c1d3df67df4b5242166b6d2b1ab4f2c121dcc2ca9d2944fca
post_sha256: c19235c19a95b76c1d3df67df4b5242166b6d2b1ab4f2c121dcc2ca9d2944fca
run_started_at: 2026-12-01T17:32:00+08:00
run_finished_at: 2026-12-01T17:34:00+08:00
```

```
path: public/style.css
pre_sha256: 9fc1225e708736ae0975eb8c99e3ee1dfb1c67ed81ab9e633f2d2aa2338b2124
post_sha256: 9fc1225e708736ae0975eb8c99e3ee1dfb1c67ed81ab9e633f2d2aa2338b2124
run_started_at: 2026-12-01T17:32:00+08:00
run_finished_at: 2026-12-01T17:34:00+08:00
```

## 四、分级回归

- **支柱 1 核心功能没修坏**：触及 API（/api/data /api/check /api/save）+ 四方向页面（/ai /fullstack /erp /pm）+ 鉴权（登录/登出/限流）+ 保存往返。test.py 支柱 1 全绿（304/304）。
- **支柱 2 新功能达标**：14 条契约用例（test_c1 至 test_c14）全部 PASS，覆盖 C1-C14 每条条款。
- **异常路径**：/api/save 非法 versions key → 400；未登录 → 401；未知方法 → 405 JSON；versions[versionKey].chips 不存在 → 回退 ai chips。

## 五、入口清单跳转

| 入口 | 预期 | 结果 |
|---|---|---|
| /ai | 200 渲染 | ✅ |
| /fullstack | 200 渲染 | ✅ |
| /erp | 200 渲染 | ✅ |
| /pm | 200 渲染 | ✅ |
| / | 302 → /ai | ✅ |
| /it | 302 → /ai | ✅ |
| /test | 302 → /ai | ✅ |
| /admin | 200 admin.html | ✅ |
| /api/data GET | 200 {ok,data} | ✅ |
| /api/check GET | 200 {ok,data:{authed}} | ✅ |
| /api/save POST | 200/400/401 | ✅ |
| 未知方法 /api/* | 405 JSON | ✅ |

## 六、结论

三套测试全绿（379/379），14 条契约用例全部 PASS，入口清单逐条通过。test.py 断言已改为数据驱动（C13），不再硬编码版本集/组数。gz 产物 SHA-256 与明文一致。

> 汇总来源：tester-fix 报告（会话内交付）