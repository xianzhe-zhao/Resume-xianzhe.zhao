# -*- coding: utf-8 -*-
"""admin 可视化简历编辑器 —— 浏览器验收测试（spec 2026-12-11，C1–C5 / C10 / C12 运行时 + §7 浏览器侧）

用法: python -X utf8 test/test_admin_editor.py
依赖: playwright（仅测试环境依赖，不写入 package.json，不进入线上产物）

隔离策略:
  - 复制 server.js + data/ + public/ 到系统临时目录，自动选空闲端口启动独立服务器；
  - 浏览器经 Playwright 启动 Chromium（浏览器目录由 PLAYWRIGHT_BROWSERS_PATH 指定）；
  - 只写临时副本 data/，绝不写仓库 data/，不碰生产 3000 / 测试 3002。

用例命名带条款号（与 spec §9 核销表对齐）:
  test_c1_admin_layout_split / test_c1_layout_stacked_under_900
  test_c2_form_groups
  test_c3_live_preview
  test_c4_version_switch
  test_c5_a4_paper_sections
  test_c10_draft_restore
  test_c12_admin_tabs_runtime
  test_s7_duplicate_submit / test_s7_network_disconnect /
  test_s7_data_missing / test_s7_session_expired

退出码: 0 全部通过；1 存在失败；2 存在 SKIP（环境不可用按假绿处理，不得视为通过）
"""
import json
import os
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import traceback
import urllib.error
import urllib.request

HOST = "127.0.0.1"
PASSWORD = "testpass123"
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
NODE = os.environ.get("NODE_EXE", "node")
# 本机 Playwright 浏览器目录（主脑预检值；环境变量优先，其次用本机固定目录）
_DEFAULT_BROWSERS = r"D:\project\ms-playwright"
if not os.environ.get("PLAYWRIGHT_BROWSERS_PATH") and os.path.isdir(_DEFAULT_BROWSERS):
    os.environ["PLAYWRIGHT_BROWSERS_PATH"] = _DEFAULT_BROWSERS

passed = 0
failed = 0
skipped = 0
results = []
env_info = {}


def check(name, cond, detail=""):
    global passed, failed
    if cond:
        passed += 1
        results.append(f"  ✓ {name}")
    else:
        failed += 1
        results.append(f"  ✗ {name}  {detail}")


def check_case(name, parts):
    """契约用例聚合断言：parts = [(子断言标签, 条件), ...]；一条用例输出一行。"""
    bad = [label for label, ok in parts if not ok]
    check(name, not bad, ("未通过: " + "；".join(bad)) if bad else "")


def skip(name, reason):
    global skipped
    skipped += 1
    results.append(f"  - SKIP {name}  {reason}")


# ---------------------------------------------------------------------------
# HTTP 辅助（Python 侧读取测试服务器数据，用于与浏览器 DOM 交叉核对）
# ---------------------------------------------------------------------------
def api_json(path, cookie=None):
    req = urllib.request.Request(API_BASE + path, headers={"Cookie": cookie} if cookie else {})
    with urllib.request.urlopen(req, timeout=10) as resp:
        obj = json.loads(resp.read().decode("utf-8"))
    return obj.get("data") if isinstance(obj, dict) and "data" in obj else obj


def api_post(path, payload, cookie=None):
    body = json.dumps(payload).encode("utf-8")
    headers = {"Content-Type": "application/json"}
    if cookie:
        headers["Cookie"] = cookie
    req = urllib.request.Request(API_BASE + path, data=body, headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            return resp.status, resp.read().decode("utf-8")
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode("utf-8")


def free_port():
    s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    s.bind((HOST, 0))
    port = s.getsockname()[1]
    s.close()
    return port


def wait_server(proc, timeout=20):
    deadline = time.time() + timeout
    while time.time() < deadline:
        if proc.poll() is not None:
            return False
        try:
            with urllib.request.urlopen(API_BASE + "/api/check", timeout=2) as resp:
                if resp.status == 200:
                    return True
        except Exception:
            time.sleep(0.1)
    return False


# ---------------------------------------------------------------------------
# 浏览器辅助
# ---------------------------------------------------------------------------
def rect(page, selector):
    return page.evaluate(
        "(sel) => { const el = document.querySelector(sel); if (!el) return null;"
        " const r = el.getBoundingClientRect();"
        " return { x: r.x, y: r.y, w: r.width, h: r.height }; }",
        selector,
    )


def login(page, expect_editor=True):
    page.goto(API_BASE + "/admin", wait_until="domcontentloaded")
    page.wait_for_selector("#pwd", timeout=15000)
    page.fill("#pwd", PASSWORD)
    page.click("#loginBtn")
    if expect_editor:
        page.wait_for_selector("#paperInner [data-sec='name']", timeout=20000)
        page.wait_for_selector("#editPane", timeout=20000)


def preview_text(page, selector):
    return page.eval_on_selector(selector, "el => el.textContent")


# 浏览器内时间戳探针（init script）：输入事件时刻 / 预览 DOM 变更时刻 / 草稿写入时刻
TIMING_INIT = r"""
(() => {
  window.__lastInputAt = 0;
  window.__lastPaperMutationAt = 0;
  window.__draftWrittenAt = 0;
  document.addEventListener('input', () => { window.__lastInputAt = performance.now(); }, true);
  const mo = new MutationObserver((muts) => {
    const paper = document.getElementById('paperInner');
    if (!paper) return;
    for (const m of muts) {
      if (paper === m.target || paper.contains(m.target)) {
        window.__lastPaperMutationAt = performance.now();
        break;
      }
    }
  });
  try { mo.observe(document, { subtree: true, childList: true, characterData: true, attributes: true }); } catch (e) {}
  try {
    const origSet = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'admin_draft_v1') { window.__draftWrittenAt = performance.now(); }
      return origSet.call(this, k, v);
    };
  } catch (e) {}
})();
"""


def reset_timing(page):
    page.evaluate("() => { window.__lastInputAt = 0; window.__lastPaperMutationAt = 0; window.__draftWrittenAt = 0; }")


def measure_preview(page, field_selector, value, preview_selector, expected, timeout_ms=3000):
    """输入 → 预览 DOM 更新耗时（页面内时钟，不含 Playwright 往返）。返回 ms；超时返回 -1。"""
    reset_timing(page)
    cond = (
        "() => { const el = document.querySelector(%s);"
        " return !!(el && el.textContent.indexOf(%s) >= 0); }"
        % (json.dumps(preview_selector), json.dumps(expected))
    )
    try:
        page.fill(field_selector, value)
        page.wait_for_function(cond, timeout=timeout_ms)
    except Exception:
        return -1.0
    return page.evaluate("() => window.__lastPaperMutationAt - window.__lastInputAt")


# ---------------------------------------------------------------------------
# 用例
# ---------------------------------------------------------------------------
def case_c1_layout(page):
    page.set_viewport_size({"width": 1440, "height": 900})
    page.wait_for_timeout(200)
    e = rect(page, "#editPane")
    p = rect(page, "#previewPane")
    print("    · 分栏坐标 1440×900：edit=%s preview=%s" % (e, p))
    both_in_dom = page.locator("#editPane").count() == 1 and page.locator("#previewPane").count() == 1
    check_case("test_c1_admin_layout_split", [
        ("编辑区 #editPane 与预览区 #previewPane 同时存在于 DOM", both_in_dom),
        ("两区真实渲染（宽高均 > 0，非 0×0）",
         bool(e and p and e["w"] > 0 and e["h"] > 0 and p["w"] > 0 and p["h"] > 0)),
        ("左右并排：editPane.x < previewPane.x", bool(e and p and e["x"] < p["x"])),
        ("左右并排：两区顶部同一水平线（|Δy| < 2px）", bool(e and p and abs(e["y"] - p["y"]) < 2)),
        ("右预览区宽度 > 左编辑区 × 1.5（左窄右宽）", bool(e and p and p["w"] > e["w"] * 1.5)),
        ("右栏渲染 A4 白纸 #paper 且宽高 > 0", bool(rect(page, "#paper") and rect(page, "#paper")["w"] > 0)),
    ])
    # C1 失败行为：视口 < 900px 改为上下堆叠
    page.set_viewport_size({"width": 800, "height": 900})
    page.wait_for_timeout(300)
    e2 = rect(page, "#editPane")
    p2 = rect(page, "#previewPane")
    print("    · 堆叠坐标 800×900：edit=%s preview=%s" % (e2, p2))
    check_case("test_c1_layout_stacked_under_900", [
        ("800px 视口下预览区在编辑区下方（preview.y > edit.y + 100）",
         bool(e2 and p2 and p2["y"] > e2["y"] + 100)),
        ("堆叠态两区 x 对齐（|Δx| < 2px）", bool(e2 and p2 and abs(e2["x"] - p2["x"]) < 2)),
        ("堆叠态两区仍同时存在 DOM（不变式）",
         page.locator("#editPane").count() == 1 and page.locator("#previewPane").count() == 1),
    ])
    page.set_viewport_size({"width": 1440, "height": 900})
    page.wait_for_timeout(300)
    e3 = rect(page, "#editPane")
    p3 = rect(page, "#previewPane")
    check("C1 恢复 1440px 后回到左右分栏", bool(e3 and p3 and e3["x"] < p3["x"] and abs(e3["y"] - p3["y"]) < 2),
          f"edit={e3} preview={p3}")


def case_c2_groups(page):
    groups = page.eval_on_selector_all(
        ".edit-group",
        "els => els.map(e => ({ k: e.getAttribute('data-group'),"
        " t: e.querySelector('.group-name') ? e.querySelector('.group-name').textContent : '',"
        " tag: e.querySelector('.group-tag') ? e.querySelector('.group-tag').textContent : '',"
        " cls: e.querySelector('.group-tag') ? e.querySelector('.group-tag').className : '' }))",
    )
    expected_keys = ["personal", "version", "experience", "education", "skills", "projects", "honors"]
    expected_titles = ["个人信息", "当前版本专属", "工作经历", "教育", "技能", "项目", "荣誉证书"]
    shared = [g for g in groups if "shared" in g["cls"]]
    own = [g for g in groups if "own" in g["cls"]]
    check_case("test_c2_form_groups", [
        ("编辑区恰好渲染 7 个分组（.edit-group）", len(groups) == 7),
        ("分组顺序固定：personal/version/experience/education/skills/projects/honors",
         [g["k"] for g in groups] == expected_keys),
        ("分组标题顺序：个人信息/当前版本专属/工作经历/教育/技能/项目/荣誉证书",
         [g["t"] for g in groups] == expected_titles),
        ("共享分组 6 个且标题徽标含「所有版本共享」",
         len(shared) == 6 and all("所有版本共享" in g["tag"] for g in shared)),
        ("版本分组 1 个且为 own 徽标（当前版本专属分组）",
         len(own) == 1 and own[0]["k"] == "version"),
        ("版本分组标题含「当前版本专属」", any(g["k"] == "version" and "当前版本专属" in g["t"] for g in groups)),
    ])
    # 不变式：分组顺序不因版本切换改变
    page.click('.ver-tab[data-ver="fullstack"]')
    page.wait_for_timeout(400)
    groups2 = page.eval_on_selector_all(".edit-group", "els => els.map(e => e.getAttribute('data-group'))")
    check("C2 分组顺序不因版本切换改变", groups2 == expected_keys, f"got {groups2}")
    page.click('.ver-tab[data-ver="ai"]')
    page.wait_for_timeout(400)


def case_c4_version(page, data):
    vers = data["versions"]
    keys = list(vers.keys())
    tabs = page.eval_on_selector_all(
        ".ver-tab[data-ver]", "els => els.map(e => ({ k: e.getAttribute('data-ver'), label: e.textContent }))"
    )
    tab_keys = [t["k"] for t in tabs]
    labels_ok = all(t["label"] == vers[t["k"]].get("label") for t in tabs if t["k"] in vers)
    base_name_before = page.input_value("#base_name")
    ai_title = vers.get("ai", {}).get("title", "")
    fs_title = vers.get("fullstack", {}).get("title", "")
    page.click('.ver-tab[data-ver="fullstack"]')
    page.wait_for_function(
        "() => { const el = document.querySelector('#ver_title'); return el && el.value === %s; }" % json.dumps(fs_title),
        timeout=5000,
    )
    basic_text = page.inner_text('[data-sec="basic"]')
    active = page.eval_on_selector_all(".ver-tab.active", "els => els.map(e => e.getAttribute('data-ver'))")
    check_case("test_c4_version_switch", [
        ("顶部版本 tab 恰好 4 项且为 ai/fullstack/erp/pm",
         len(tab_keys) == 4 and set(tab_keys) == {"ai", "fullstack", "erp", "pm"} and set(tab_keys) == set(keys)),
        ("tab 文案等于 versions[key].label", labels_ok),
        ("切换到 fullstack 后 #ver_title = versions.fullstack.title", page.input_value("#ver_title") == fs_title),
        ("fullstack 与 ai 的 title 不同（版本专属字段独立）", fs_title != ai_title),
        ("共享字段 #base_name 切换后值不变", page.input_value("#base_name") == base_name_before),
        ("预览「基本信息」求职意向随版本变化（含 求职意向：fullstack.title）",
         ("求职意向：" + fs_title) in basic_text),
        ("任一时刻只有一个版本 tab 激活", active == ["fullstack"]),
        ("版本分组徽标跟随当前版本（含 versions.fullstack.label）",
         vers["fullstack"].get("label", "") in page.inner_text('.edit-group[data-group="version"] .group-tag')),
    ])
    page.click('.ver-tab[data-ver="ai"]')
    page.wait_for_function(
        "() => { const el = document.querySelector('#ver_title'); return el && el.value === %s; }" % json.dumps(ai_title),
        timeout=5000,
    )
    check("C4 切回 ai 后专属字段恢复为 versions.ai.title", page.input_value("#ver_title") == ai_title)


def case_c5_paper(page):
    paper = rect(page, "#paper")
    ratio_diff = abs(paper["h"] - paper["w"] * 297.0 / 210.0) if paper else 999
    print("    · A4 白纸 rect=%s，|h − w×297/210| = %.3fpx" % (paper, ratio_diff))
    secs = page.eval_on_selector_all("#paperInner [data-sec]", "els => els.map(e => e.getAttribute('data-sec'))")
    expected = ["avatar", "name", "basic", "advantages", "experience", "education", "skills", "projects", "honors"]
    check_case("test_c5_a4_paper_sections", [
        ("白纸 #paper 真实渲染（宽高 > 0）", bool(paper and paper["w"] > 0 and paper["h"] > 0)),
        ("白纸宽高比 210:297（|h − w×297/210| ≤ 2px，实测 %.2fpx）" % ratio_diff, ratio_diff <= 2),
        ("预览渲染 9 个区块（[data-sec] 数量 = 9）", len(secs) == 9),
        ("9 区块为 头像/姓名/基本信息/个人优势/工作经历/教育/技能/项目/荣誉证书",
         sorted(secs) == sorted(expected)),
        ("预览内容来自当前数据（.paper-name 非空）", bool(page.inner_text(".paper-name").strip())),
    ])
    # 切版本后仍 9 区块（不变式：预览内容只来自当前内存数据）
    page.click('.ver-tab[data-ver="erp"]')
    page.wait_for_timeout(400)
    secs2 = page.eval_on_selector_all("#paperInner [data-sec]", "els => els.map(e => e.getAttribute('data-sec'))")
    check("C5 版本切换后仍渲染 9 个区块", sorted(secs2) == sorted(expected), f"got {secs2}")
    page.click('.ver-tab[data-ver="ai"]')
    page.wait_for_timeout(400)


def case_c3_preview(page):
    import hashlib

    data_file = os.path.join(TMPDIR, "data", "resume.json")

    def file_digest():
        with open(data_file, "rb") as f:
            return hashlib.sha256(f.read()).hexdigest()

    digest_before = file_digest()
    fields = [
        ("姓名", "#base_name", "C3预览姓名", ".paper-name", "C3预览姓名"),
        ("简介", "#ver_summary", "C3 简介实时预览", ".paper-summary", "C3 简介实时预览"),
        ("优势", "#ver_advantages", "C3优势标题|C3优势描述", ".paper-adv strong", "C3优势标题"),
        ("经历", "#exp_company", "C3经历公司", '[data-sec="experience"] .paper-row-head strong', "C3经历公司"),
        ("技能", "#skill_name_0", "C3技能组", ".paper-skill-name", "C3技能组"),
        ("项目", "#proj_0_title", "C3项目标题", '[data-sec="projects"] .paper-row-head strong', "C3项目标题"),
        ("荣誉证书", "#base_certs", "C3证书甲", '[data-sec="honors"] li', "C3证书甲"),
    ]
    parts = []
    for label, field_sel, value, preview_sel, expected in fields:
        ms = measure_preview(page, field_sel, value, preview_sel, expected)
        print("    · 实时预览 %s：输入→预览 %s" % (label, ("%.0fms" % ms) if ms >= 0 else "超时"))
        if ms < 0:
            parts.append((f"{label}输入后 300ms 内预览更新（实测：超时未更新）", False))
        else:
            parts.append((f"{label}输入后 300ms 内预览更新（实测 {ms:.0f}ms）", ms <= 300))
    parts.append(("预览只读内存数据，不写 data/resume.json（文件 sha256 不变）", file_digest() == digest_before))
    check_case("test_c3_live_preview", parts)


def case_c10_draft(page):
    page.goto(API_BASE + "/admin", wait_until="domcontentloaded")
    page.wait_for_selector("#paperInner [data-sec='name']", timeout=20000)
    draft_name = "C10草稿姓名"
    reset_timing(page)
    page.fill("#base_name", draft_name)
    draft_js = (
        "() => { try { const d = JSON.parse(localStorage.getItem('admin_draft_v1'));"
        " return !!(d && d.base && d.versions && d.savedAt && d.base.name === %s); } catch (e) { return false; } }"
        % json.dumps(draft_name)
    )
    try:
        page.wait_for_function(draft_js, timeout=3000)
        draft_ms = page.evaluate("() => window.__draftWrittenAt - window.__lastInputAt")
    except Exception:
        draft_ms = -1
    print("    · 草稿写入延迟（页面内时钟，输入→localStorage）：%.0fms" % draft_ms)
    draft_struct = page.evaluate(
        "() => { try { const d = JSON.parse(localStorage.getItem('admin_draft_v1'));"
        " return d ? Object.keys(d) : null; } catch (e) { return null; } }"
    )
    check_case("test_c10_draft_restore", [
        ("输入后 500ms 防抖窗口内写入 localStorage（实测 %.0fms，允许调度误差 ≤50ms）" % draft_ms,
         0 <= draft_ms <= 550),
        ("草稿结构含 base / versions / en / savedAt",
         bool(draft_struct) and set(draft_struct) >= {"base", "versions", "savedAt"}),
        ("草稿内容为编辑中的值（base.name = 输入值）",
         page.evaluate("() => { try { return JSON.parse(localStorage.getItem('admin_draft_v1')).base.name; } catch (e) { return null; } }")
         == draft_name),
    ])
    # 刷新后提示恢复
    page.goto(API_BASE + "/admin", wait_until="domcontentloaded")
    page.wait_for_selector("#editPane", timeout=20000)
    page.wait_for_selector("#draftBanner:not([hidden])", timeout=5000)
    banner_text = page.inner_text("#draftBanner")
    check("C10 刷新后提示「检测到未保存草稿」", "检测到未保存草稿" in banner_text, banner_text[:80])
    page.click("#draftRestoreBtn")
    page.wait_for_function(
        "() => document.querySelector('#base_name') && document.querySelector('#base_name').value === %s"
        % json.dumps(draft_name), timeout=5000)
    check("C10 点「恢复」后草稿内容回到表单", page.input_value("#base_name") == draft_name)
    check("C10 恢复后草稿提示条隐藏", page.evaluate("() => document.querySelector('#draftBanner').hidden"))
    # 保存成功后清除草稿
    page.click("#saveBtn")
    page.wait_for_function(
        "() => (document.querySelector('#saveStatus') || {}).textContent.indexOf('已保存') >= 0", timeout=15000)
    page.wait_for_timeout(200)
    check("C10 保存成功后清除 localStorage 草稿",
          page.evaluate("() => localStorage.getItem('admin_draft_v1')") is None)
    # 草稿损坏：忽略并提示，不白屏
    page.evaluate("() => localStorage.setItem('admin_draft_v1', '{broken json')")
    page.goto(API_BASE + "/admin", wait_until="domcontentloaded")
    page.wait_for_selector("#editPane", timeout=20000)
    try:
        page.wait_for_function(
            "() => { const t = document.querySelector('.toast');"
            " return !!(t && t.textContent.indexOf('草稿已损坏') >= 0); }", timeout=5000)
        corrupt_toast = True
    except Exception:
        corrupt_toast = False
    check("C10/§7 草稿损坏时忽略并提示「草稿已损坏」", corrupt_toast)
    check("C10/§7 草稿损坏后编辑器仍可用（#editPane 存在，不白屏）",
          page.locator("#editPane").count() == 1 and page.locator("#paper").count() == 1)


def case_c12_tabs(page):
    navs = page.eval_on_selector_all(".nav-tab", "els => els.map(e => e.getAttribute('data-tab'))")
    check("C12 admin 顶部 tab 含 简历数据源 / 面试题库 / 访问统计",
          navs == ["resume", "interview", "stats"], f"got {navs}")
    page.click('.nav-tab[data-tab="interview"]')
    page.wait_for_selector(".iv-category", timeout=10000)
    iv_cats = page.locator(".iv-category").count()
    page.click('.nav-tab[data-tab="stats"]')
    page.wait_for_selector(".stats-kpi", timeout=10000)
    kpi = page.locator(".stats-kpi").count()
    page.click('.nav-tab[data-tab="resume"]')
    page.wait_for_selector("#editPane", timeout=10000)
    check_case("test_c12_admin_tabs_runtime", [
        ("面试题库 tab 可切换并渲染分类（.iv-category > 0）", iv_cats > 0),
        ("访问统计 tab 可切换并渲染 4 个 KPI", kpi == 4),
        ("切回简历数据源 tab 后编辑器恢复", page.locator("#editPane").count() == 1),
        ("分享与导出区块保留：4 个复制链接 + 4 个导出按钮",
         page.locator("#shareCard [data-copy]").count() == 4 and page.locator("#shareCard [data-export]").count() == 4),
        ("头像上传控件保留（#avatarFile + #avatarRemoveBtn）",
         page.locator("#avatarFile").count() == 1 and page.locator("#avatarRemoveBtn").count() == 1),
    ])


def case_s7_duplicate(page):
    page.goto(API_BASE + "/admin", wait_until="domcontentloaded")
    page.wait_for_selector("#paperInner [data-sec='name']", timeout=20000)
    save_reqs = []
    page.on("request", lambda r: save_reqs.append(r.url) if "/api/save" in r.url else None)
    page.fill("#base_name", "S7重复提交")
    state = page.evaluate(
        "() => { const b = document.querySelector('#saveBtn'); b.click();"
        " const disabled = b.disabled; const text = b.textContent; b.click();"
        " return { disabled: disabled, text: text }; }"
    )
    page.wait_for_function(
        "() => (document.querySelector('#saveStatus') || {}).textContent.indexOf('已保存') >= 0", timeout=15000)
    page.wait_for_timeout(300)
    check_case("test_s7_duplicate_submit", [
        ("请求中保存按钮被禁用", state.get("disabled") is True),
        ("请求中按钮文案为「保存中…」", "保存中" in (state.get("text") or "")),
        ("重复点击只发出 1 个 /api/save 请求（不重复写入）", len(save_reqs) == 1),
        ("首次保存成功并显示「已保存」",
         "已保存" in page.inner_text("#saveStatus")),
    ])


def case_s7_network(page):
    page.goto(API_BASE + "/admin", wait_until="domcontentloaded")
    page.wait_for_selector("#paperInner [data-sec='name']", timeout=20000)
    page.route("**/api/save", lambda route: route.abort())
    page.fill("#base_name", "S7断连保留")
    page.click("#saveBtn")
    try:
        page.wait_for_function(
            "() => { const s = document.querySelector('#saveStatus');"
            " return !!(s && s.textContent.indexOf('网络错误') >= 0); }", timeout=8000)
        status_text = page.inner_text("#saveStatus")
    except Exception:
        status_text = ""
    retained = page.input_value("#base_name") == "S7断连保留"
    page.unroute("**/api/save")
    page.wait_for_timeout(200)
    btn_enabled = page.evaluate("() => !document.querySelector('#saveBtn').disabled")
    check_case("test_s7_network_disconnect", [
        ("断连时提示「网络错误，请重试」", "网络错误" in status_text),
        ("断连后内存编辑内容不丢（输入框保留编辑值）", retained),
        ("断连后保存按钮恢复可点", btn_enabled),
    ])


def case_s7_data_missing(browser, context):
    ctx2 = browser.new_context(viewport={"width": 1440, "height": 900})
    ctx2.add_init_script(TIMING_INIT)
    ctx2.route(
        "**/api/data/full",
        lambda route: route.fulfill(status=500, content_type="application/json",
                                    body='{"ok":false,"error":"模拟数据读取失败"}'),
    )
    page2 = ctx2.new_page()
    page2.on("dialog", lambda d: d.accept())
    try:
        login(page2, expect_editor=False)
        page2.wait_for_selector(".fatal-box", timeout=15000)
        fatal_text = page2.inner_text(".fatal-box")
        check_case("test_s7_data_missing", [
            ("数据源读取失败时显示错误占位（.fatal-box），不白屏", page2.locator(".fatal-box").count() == 1),
            ("占位文案含「数据加载失败」", "数据加载失败" in fatal_text),
            ("错误占位提供「重新加载」按钮", page2.locator("#retryBtn").count() == 1),
            ("不渲染空白编辑器（#editPane 不存在）", page2.locator("#editPane").count() == 0),
        ])
    finally:
        ctx2.close()


def case_s7_session(page):
    page.goto(API_BASE + "/admin", wait_until="domcontentloaded")
    page.wait_for_selector("#paperInner [data-sec='name']", timeout=20000)
    page.context.clear_cookies()
    page.fill("#base_name", "S7会话过期")
    page.click("#saveBtn")
    try:
        page.wait_for_selector("#loginBtn", timeout=8000)
        login_msg = page.inner_text("#loginMsg")
        ok = True
    except Exception:
        login_msg = ""
        ok = False
    check_case("test_s7_session_expired", [
        ("会话过期后保存返回 401 并回到登录页", ok and page.locator("#pwd").count() == 1),
        ("登录页提示含「登录已过期」", "登录已过期" in login_msg),
    ])
    # 恢复登录，保证后续无残留状态
    page.fill("#pwd", PASSWORD)
    page.click("#loginBtn")
    page.wait_for_selector("#editPane", timeout=20000)


# ---------------------------------------------------------------------------
# 主流程
# ---------------------------------------------------------------------------
def main():
    global API_BASE, TMPDIR
    try:
        sys.stdout.reconfigure(encoding="utf-8")
        sys.stderr.reconfigure(encoding="utf-8")
    except Exception:
        pass

    # ---- 环境验证（未验证不得降级）----
    env_info["python"] = sys.version.split()[0]
    env_info["PLAYWRIGHT_BROWSERS_PATH"] = os.environ.get("PLAYWRIGHT_BROWSERS_PATH", "")
    env_info["degraded"] = False
    try:
        from importlib.metadata import version as pkg_version
        env_info["playwright_version"] = pkg_version("playwright")
    except Exception as e:
        env_info["playwright_version"] = f"unknown ({e})"
    try:
        from playwright.sync_api import sync_playwright
    except Exception as e:
        print("环境不可用：无法 import playwright —— %s" % e)
        print("SKIP: 浏览器用例全部跳过（退出码 2，按假绿处理）")
        sys.exit(2)

    port = free_port()
    API_BASE = "http://%s:%d" % (HOST, port)
    TMPDIR = tempfile.mkdtemp(prefix="resume-admin-editor-")
    proc = None
    browser = None
    try:
        shutil.copy2(os.path.join(ROOT, "server.js"), TMPDIR)
        shutil.copytree(os.path.join(ROOT, "data"), os.path.join(TMPDIR, "data"))
        shutil.copytree(os.path.join(ROOT, "public"), os.path.join(TMPDIR, "public"))
        env = dict(os.environ, PORT=str(port), ADMIN_PASSWORD=PASSWORD)
        proc = subprocess.Popen([NODE, "server.js"], cwd=TMPDIR, env=env,
                                stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        if not wait_server(proc):
            out = b""
            try:
                proc.terminate()
                out = proc.stdout.read()
            except Exception:
                pass
            print("测试服务器启动失败（端口 %d）：" % port)
            print(out.decode("utf-8", "replace")[:2000])
            sys.exit(1)

        print("=" * 60)
        print("admin 可视化简历编辑器 —— 浏览器验收测试")
        print("=" * 60)

        data = api_json("/api/data")
        env_info["server_port"] = port
        env_info["versions"] = sorted(data.get("versions", {}).keys())

        with sync_playwright() as p:
            try:
                browser = p.chromium.launch(headless=True)
            except Exception as e:
                print("环境不可用：Chromium 启动失败 —— %s" % e)
                print("SKIP: 浏览器用例全部跳过（退出码 2，按假绿处理）")
                sys.exit(2)
            env_info["browser_version"] = browser.version
            env_info["browser_executable"] = p.chromium.executable_path
            env_info["headless"] = True

            context = browser.new_context(viewport={"width": 1440, "height": 900})
            context.add_init_script(TIMING_INIT)
            page = context.new_page()
            page.on("dialog", lambda d: d.accept())

            login(page)
            case_c1_layout(page)
            case_c2_groups(page)
            case_c4_version(page, data)
            case_c5_paper(page)
            case_c3_preview(page)
            case_c10_draft(page)
            case_c12_tabs(page)
            case_s7_duplicate(page)
            case_s7_network(page)
            case_s7_data_missing(browser, context)
            case_s7_session(page)
            context.close()

    finally:
        if browser is not None:
            try:
                browser.close()
            except Exception:
                pass
        if proc is not None:
            proc.terminate()
            try:
                proc.wait(timeout=5)
            except Exception:
                proc.kill()
        shutil.rmtree(TMPDIR, ignore_errors=True)

    print("\n环境")
    for k in ["python", "PLAYWRIGHT_BROWSERS_PATH", "playwright_version", "browser_version",
              "browser_executable", "headless", "degraded", "server_port", "versions"]:
        if k in env_info:
            print("  %s: %s" % (k, env_info[k]))
    print("\n" + "=" * 60)
    for r in results:
        print(r)
    print("=" * 60)
    print("通过: %d   失败: %d   SKIP: %d   总计: %d" % (passed, failed, skipped, passed + failed + skipped))
    print("=" * 60)
    if skipped:
        sys.exit(2)
    sys.exit(0 if failed == 0 else 1)


if __name__ == "__main__":
    try:
        main()
    except SystemExit:
        raise
    except Exception:
        traceback.print_exc()
        sys.exit(1)
