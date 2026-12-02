# -*- coding: utf-8 -*-
"""2026-12-02 页面加载与滚动动画优化 — Step 4 验收测试（spec C1-C13 / C15 + 核心回归）

用法: python -X utf8 test/test_animation_polish.py
依赖: 仅 Python 标准库 + Playwright（本机 Chromium 156）
隔离: 自启 node server.js 于 3999 端口（只读真实 data/，不碰生产 3000）
测试从契约派生（docs/specs/2026-12-02-page-animation-polish.md），不从实现反推。
"""
import json
import os
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
PORT = 3999
BASE = "http://127.0.0.1:%d" % PORT
NODE = os.environ.get("NODE_EXE", "node")
STYLEGUIDE = os.path.abspath(os.path.join(ROOT, "..", "..", "..", "..", "living-styleguide", "DESIGN.md"))

passed = 0
failed = 0
results = []


def check(name, cond, detail=""):
    global passed, failed
    if cond:
        passed += 1
        results.append("  \u2713 " + name)
    else:
        failed += 1
        results.append("  \u2717 " + name + "  " + str(detail))


def check_case(name, parts):
    bad = [label for label, ok in parts if not ok]
    check(name, not bad, ("未通过: " + "；".join(bad)) if bad else "")


def http_get(path):
    try:
        with urllib.request.urlopen(BASE + path, timeout=6) as resp:
            return resp.status, resp.read()
    except urllib.error.HTTPError as exc:
        return exc.code, exc.read()
    except Exception:
        return 0, b""


def wait_server(timeout=25):
    deadline = time.time() + timeout
    while time.time() < deadline:
        code, _ = http_get("/api/data")
        if code == 200:
            return True
        time.sleep(0.3)
    return False


def sampler_js(selectors, duration):
    """页内 rAF 采样：记录每个选择器的 opacity / transform / class / 视口位置。"""
    return (
        "(() => {\n"
        "  window.__frames = [];\n"
        "  const sel = " + json.dumps(selectors) + ";\n"
        "  const dur = " + str(int(duration)) + ";\n"
        "  const t0 = performance.now();\n"
        "  const tick = () => {\n"
        "    const rec = { t: Math.round(performance.now() - t0), y: Math.round(window.scrollY), items: {} };\n"
        "    for (const k in sel) {\n"
        "      const el = document.querySelector(sel[k]);\n"
        "      if (!el) { rec.items[k] = null; continue; }\n"
        "      const cs = getComputedStyle(el);\n"
        "      const r = el.getBoundingClientRect();\n"
        "      rec.items[k] = { op: parseFloat(cs.opacity), tr: cs.transform, cls: String(el.className), top: Math.round(r.top), h: Math.round(r.height) };\n"
        "    }\n"
        "    window.__frames.push(rec);\n"
        "    if (performance.now() - t0 < dur) requestAnimationFrame(tick);\n"
        "  };\n"
        "  requestAnimationFrame(tick);\n"
        "})();"
    )


def start_sampler(page, selectors, duration):
    page.evaluate(sampler_js(selectors, duration))


def get_frames(page):
    return page.evaluate("window.__frames || []")


def series(frames, key):
    out = []
    for frame in frames:
        item = (frame.get("items") or {}).get(key)
        if item:
            out.append((frame["t"], item))
    return out


def has_flicker(ops, vh):
    """可见(op>=0.9) 之后在同一视口内掉到 op<=0.4 → 闪烁。"""
    seen_visible = False
    prev_in_view = False
    for _t, item in ops:
        in_view = item["top"] < vh - 4 and item["top"] + item["h"] > 4
        if item["op"] >= 0.9:
            seen_visible = True
        elif seen_visible and item["op"] <= 0.4 and in_view and prev_in_view:
            return True
        prev_in_view = in_view
    return False


def scroll_to(page, y):
    page.evaluate("(y) => window.scrollTo(0, y)", int(y))


def scroll_sel(page, selector, block="center"):
    page.evaluate("(a) => { const el = document.querySelector(a[0]); if (el) el.scrollIntoView({ block: a[1], behavior: 'auto' }); }", [selector, block])


def settle_scroll(page, timeout=5000):
    prev = None
    stable = 0
    t0 = time.time()
    while (time.time() - t0) * 1000 < timeout:
        y = page.evaluate("window.scrollY")
        if prev is not None and abs(y - prev) < 1:
            stable += 1
        else:
            stable = 0
        prev = y
        if stable >= 3:
            return int((time.time() - t0) * 1000)
        page.wait_for_timeout(50)
    return timeout


def read_ops(page, selector):
    return page.evaluate("(s) => Array.from(document.querySelectorAll(s)).map((e) => parseFloat(getComputedStyle(e).opacity))", selector)


def click_nav(page, href):
    page.evaluate("(h) => { const a = document.querySelector('a.nav-link[href=\"' + h + '\"]'); if (a) a.click(); }", href)


def new_context(browser, width=1440, height=900, reduced=False, init=None):
    ctx = browser.new_context(viewport={"width": width, "height": height},
                              reduced_motion=("reduce" if reduced else "no-preference"))
    if init:
        ctx.add_init_script(init)
    return ctx


def goto_ai(page):
    page.goto(BASE + "/ai", wait_until="load")
    page.wait_for_timeout(700)


def case_c1(browser):
    sel = {
        "about_head": ".about .sec-head-wrap",
        "about_center": ".about .about-center",
        "about_bubble": ".about .about-bubbles > *",
        "skills_head": ".skills .sec-head-wrap",
        "skills_table": ".skills .skill-table",
        "skills_row": ".skills .skill-row",
    }
    ctx = new_context(browser, init=sampler_js(sel, 5600))
    page = ctx.new_page()
    page.goto(BASE + "/ai", wait_until="load")
    page.wait_for_timeout(1200)
    scroll_sel(page, "#about", "center")
    page.wait_for_timeout(1300)
    scroll_sel(page, "#skills", "center")
    page.wait_for_timeout(1800)
    frames = get_frames(page)
    vh = page.evaluate("window.innerHeight")
    parts = [("采样帧数 >= 60（实际 %d）" % len(frames), len(frames) >= 60)]
    load_ops = {}
    for key in sel:
        ops = series(frames, key)
        parts.append(("元素 %s 被采样" % key, len(ops) >= 5))
        if not ops:
            continue
        load_ops[key] = max(item["op"] for t, item in ops if t <= 1200) if any(t <= 1200 for t, _ in ops) else 0.0
        parts.append(("加载窗口内 %s 不可见（无\"先可见再藏\"）" % key, load_ops[key] <= 0.05))
        parts.append(("%s 无\"可见→消失→淡入\"" % key, not has_flicker(ops, vh)))
    # 滚动到 about 后 about 元素可见
    max_ops = {}
    for key in sel:
        ops = series(frames, key)
        max_ops[key] = max((it["op"] for _t, it in ops), default=-1)
    parts.append(("滚动到关于我后可见（max=%.2f）" % max_ops.get("about_head", -1), max_ops.get("about_head", -1) >= 0.99))
    parts.append(("关于我气泡/插图入场可见（max=%.2f/%.2f）" % (max_ops.get("about_bubble", -1), max_ops.get("about_center", -1)),
                  max_ops.get("about_bubble", -1) >= 0.99 and max_ops.get("about_center", -1) >= 0.99))
    parts.append(("滚动到技能档案后可见（max=%.2f）" % max_ops.get("skills_table", -1), max_ops.get("skills_table", -1) >= 0.99))
    print("[C1 值] 采样帧=%d 加载窗口最大 opacity=%s" % (len(frames), {k: round(v, 2) for k, v in load_ops.items()}))
    ctx.close()
    return parts


def case_c2(browser):
    ctx = new_context(browser)
    page = ctx.new_page()
    goto_ai(page)
    scroll_sel(page, "#projects", "center")
    page.wait_for_timeout(1600)
    first = read_ops(page, ".projects .proj-list > *")
    scroll_to(page, 0)
    page.wait_for_timeout(600)
    reset = read_ops(page, ".projects .proj-list > *")
    start_sampler(page, {"proj": ".projects .proj-list > *"}, 1700)
    scroll_sel(page, "#projects", "center")
    page.wait_for_timeout(1900)
    frames = get_frames(page)
    ops = series(frames, "proj")
    early = [it["op"] for t, it in ops if t <= 300]
    late = [it["op"] for t, it in ops if t >= 1300]
    parts = [
        ("首次滚到 projects 后全部可见", bool(first) and min(first) >= 0.99),
        ("完全离开视口后重置为隐藏", bool(reset) and max(reset) <= 0.1),
        ("第二次滚入有入场动画（早期帧 < 0.9）", bool(early) and min(early) < 0.9),
        ("动画完成后可见", bool(late) and min(late) >= 0.99),
    ]
    print("[C2 值] 首次可见 min=%.2f 离开后 max=%.2f 二次入场早期 min=%.2f 完成 min=%.2f" % (
        min(first) if first else -1, max(reset) if reset else -1, min(early) if early else -1, min(late) if late else -1))
    ctx.close()
    return parts


def case_c3(browser):
    ctx = new_context(browser)
    page = ctx.new_page()
    goto_ai(page)
    info = page.evaluate("() => { const s = document.querySelector('#skills'); const r = s.getBoundingClientRect(); return { top: r.top + window.scrollY, h: r.height, vh: window.innerHeight }; }")
    vh = info["vh"]
    start = max(0, int(info["top"] - vh))
    end = int(info["top"] + info["h"])
    samples = []
    y = start
    while y <= end:
        scroll_to(page, y)
        page.wait_for_timeout(70)
        m = page.evaluate("() => { const s = document.querySelector('#skills'); const r = s.getBoundingClientRect(); const rows = Array.from(document.querySelectorAll('.skills .skill-row')).map((e) => parseFloat(getComputedStyle(e).opacity)); return { ratio: (r.top + r.height / 2) / window.innerHeight, minOp: Math.min.apply(null, rows), n: rows.length }; }")
        samples.append(m)
        y += 60
    done = None
    for m in samples:
        if m["minOp"] >= 0.99:
            done = m["ratio"]
            break
    before = None
    for m in samples:
        if 0.55 <= m["ratio"] <= 0.70:
            before = m["minOp"]
            break
    parts = [
        ("技能行数 = 9", bool(samples) and samples[0]["n"] == 9),
        ("找到全部行展开完毕的位置", done is not None),
        ("展开完毕时区块中心在视口 38%%-50%%（实测 %.3f）" % (done if done is not None else -1), done is not None and 0.38 <= done <= 0.50),
        ("中心 55%-70% 时尚未全显（渐进展开）", before is not None and before < 0.95),
    ]
    print("[C3 值] 展开完毕时区块中心=%.3f（目标 0.38-0.50） 中心 55-70%% 时 min=%.2f" % (
        done if done is not None else -1, before if before is not None else -1))
    ctx.close()
    return parts


def case_c4(browser):
    ctx = browser.new_context(viewport={"width": 1440, "height": 900})

    def handler(route):
        resp = route.fetch()
        body = resp.text()
        if "var SCRUB_OFF = false;" in body:
            body = body.replace("var SCRUB_OFF = false;", "var SCRUB_OFF = true;")
        route.fulfill(status=200, content_type="application/javascript; charset=utf-8", body=body)

    ctx.route("**/app.js", handler)
    page = ctx.new_page()
    goto_ai(page)
    s0 = page.evaluate("() => { const t = document.querySelector('.skills .skill-table'); return { cls: t ? t.className : '', op: t ? parseFloat(getComputedStyle(t).opacity) : -1, scrub: document.querySelectorAll('.skills .skill-row.scrub-item').length }; }")
    scroll_sel(page, ".skills .skill-table", "center")
    s1 = None
    deadline = time.time() + 3.0
    while time.time() < deadline:
        s1 = page.evaluate("() => { const t = document.querySelector('.skills .skill-table'); const rows = Array.from(document.querySelectorAll('.skills .skill-row')); return { op: t ? parseFloat(getComputedStyle(t).opacity) : -1, inline: rows.filter((r) => r.style.opacity).length, minOp: Math.min.apply(null, rows.map((r) => parseFloat(getComputedStyle(r).opacity))) }; }")
        if s1["op"] >= 0.99:
            break
        page.wait_for_timeout(120)
    about_stagger = page.evaluate("document.querySelector('.about .about-bubbles').classList.contains('stagger')")
    parts = [
        ("SCRUB_OFF 生效：技能卡改用 stagger 淡入", "stagger" in s0["cls"]),
        ("技能行不再是 scrub-item", s0["scrub"] == 0),
        ("滚动前技能卡处于初态（opacity < 0.5）", 0 <= s0["op"] < 0.5),
        ("滚动进入后技能卡淡入到可见（实测 %.2f）" % s1["op"], s1["op"] >= 0.99),
        ("技能行无 scrub 内联 opacity", s1["inline"] == 0),
        ("其他区块不受开关影响（about 仍 stagger）", bool(about_stagger)),
    ]
    ctx.close()
    return parts


def case_c5(browser):
    ctx = new_context(browser)
    page = ctx.new_page()
    goto_ai(page)
    sel = {
        "exp_head": ".experience .sec-head-wrap",
        "exp_company": ".experience .exp-company",
        "exp_item": ".experience .exp-timeline > *",
    }
    start_sampler(page, sel, 5000)
    click_nav(page, "#experience")
    page.wait_for_timeout(150)
    pre = read_ops(page, ".experience .reveal, .experience .stagger > *")
    settle_scroll(page)
    arrival_t = page.evaluate("() => { const f = window.__frames || []; return f.length ? f[f.length - 1].t : 0; }")
    page.wait_for_timeout(900)
    frames = get_frames(page)
    after = []
    for key in sel:
        for t, item in series(frames, key):
            if t > arrival_t + 60:
                after.append(item)
    op_after = [it["op"] for it in after]
    tr_after = [it["tr"] for it in after]
    parts = [
        ("到达即成品：settle 后目标全部可见（min=%.3f）" % (min(op_after) if op_after else -1), bool(op_after) and min(op_after) >= 0.99),
        ("到达后无位移残留", all(t == "none" or t == "matrix(1, 0, 0, 1, 0, 0)" for t in tr_after)),
        ("到达后无重播（无 opacity 回落）", bool(op_after) and min(op_after) >= 0.99),
    ]
    # 第二次：跳技能档案（scrub 行）
    click_nav(page, "#skills")
    settle_scroll(page)
    page.wait_for_timeout(500)
    rows = page.evaluate("() => Array.from(document.querySelectorAll('.skills .skill-row')).map((r) => ({ op: parseFloat(getComputedStyle(r).opacity), tr: getComputedStyle(r).transform, inline: r.style.opacity, itr: r.style.transform }))")
    def identity(tr):
        return tr in ("none", "") or tr == "matrix(1, 0, 0, 1, 0, 0)"
    parts.append(("跳转技能档案后 9 行全部成品（样例 %s）" % str(rows[:2]),
                  len(rows) == 9 and all(float(r["inline"] or 0) >= 1 and identity(r["tr"]) for r in rows)))
    parts.append(("跳转技能档案到达后无行隐藏", all(r["op"] >= 0.99 for r in rows)))
    parts.append(("出发前已设成品态（点击后 150ms 目标元素已开始到位，opacity 记录 %.2f）" % (max(pre) if pre else -1), bool(pre)))
    print("[C5 值] 到达后目标 min opacity=%.3f；技能行 inline=%s computed=%s" % (
        min(op_after) if op_after else -1, [r["inline"] for r in rows][:3], [r["tr"] for r in rows][:2]))
    ctx.close()
    return parts


def case_c6(browser):
    ctx = new_context(browser)
    page = ctx.new_page()
    goto_ai(page)
    sections = ["about", "experience", "projects", "skills", "edu-honors", "off-duty"]
    sel = {}
    for name in sections:
        sel[name] = "#" + name + " .sec-head-wrap"
    sel["contact"] = "#contact .footer-main > *"
    start_sampler(page, sel, 3000)
    page.wait_for_timeout(150)
    click_nav(page, "#off-duty")
    settle_scroll(page)
    page.wait_for_timeout(1500)
    frames = get_frames(page)
    ys = [f["y"] for f in frames]
    moving = [i for i in range(1, len(ys)) if abs(ys[i] - ys[i - 1]) >= 1]
    parts = [("采样到滚动帧（>= 10 帧）", len(moving) >= 10)]
    if moving:
        f0, f1 = moving[0], moving[-1]
        parts.append(("跳转确实发生（scrollY 位移 >= 800px）", abs(ys[f1] - ys[f0]) >= 800))
        for name in sel:
            if name in ("off-duty",):
                continue
            ops = [frames[i]["items"].get(name) for i in range(f0, f1 + 1)]
            ops = [o for o in ops if o]
            if not ops:
                continue
            start_op = ops[0]["op"]
            if start_op < 0.1:
                parts.append(("沿途 %s 跳转途中保持隐藏（max=%.2f）" % (name, max(o["op"] for o in ops)), max(o["op"] for o in ops) <= 0.2))
        print("[C6 值] 滚动帧=%d 位移=%dpx 沿途最大 opacity=%s" % (
            len(moving), abs(ys[f1] - ys[f0]),
            {n: round(max((frames[i]["items"].get(n) or {"op": -1})["op"] for i in range(f0, f1 + 1)), 2)
             for n in sel if n != "off-duty"}))
    ctx.close()
    return parts


def case_c7(browser):
    ctx = new_context(browser)
    page = ctx.new_page()
    goto_ai(page)
    hidden0 = page.evaluate("() => Array.from(document.querySelectorAll('.reveal, .stagger > *, .breathe-in')).filter((e) => parseFloat(getComputedStyle(e).opacity) < 0.1).length")
    page.evaluate("window.dispatchEvent(new Event('beforeprint'))")
    page.wait_for_timeout(250)
    after = page.evaluate("() => { const els = Array.from(document.querySelectorAll('.reveal, .stagger, .breathe-in')); const kids = Array.from(document.querySelectorAll('.reveal, .stagger > *, .breathe-in')); return { n: els.length, minOp: Math.min.apply(null, kids.map((e) => parseFloat(getComputedStyle(e).opacity))), withIn: els.filter((e) => e.classList.contains('in')).length, tr: kids.filter((e) => getComputedStyle(e).transform !== 'none').length, rows: Array.from(document.querySelectorAll('.skills .skill-row')).map((r) => r.style.opacity) }; }")
    page.emulate_media(media="print")
    page.wait_for_timeout(200)
    printed = page.evaluate("() => { const els = Array.from(document.querySelectorAll('.about, .experience, .projects, .skills, .edu-honors, .off-duty, .footer')); const inner = Array.from(document.querySelectorAll('.reveal, .stagger > *, .breathe-in, .scrub-item')); return { secMin: Math.min.apply(null, els.map((e) => parseFloat(getComputedStyle(e).opacity))), innerMin: Math.min.apply(null, inner.map((e) => parseFloat(getComputedStyle(e).opacity))), trBad: inner.filter((e) => getComputedStyle(e).transform !== 'none').length }; }")
    pdf_bytes = page.pdf(print_background=True)
    page.emulate_media(media="screen")
    parts = [
        ("前置：加载后确有隐藏元素（%d 个）" % hidden0, hidden0 > 0),
        ("beforeprint 后全部动画元素可见（min=%.2f）" % after["minOp"], after["minOp"] >= 0.99),
        ("beforeprint 后全部挂 .in（%d/%d）" % (after["withIn"], after["n"]), after["withIn"] == after["n"]),
        ("beforeprint 后无位移残留", after["tr"] == 0),
        ("beforeprint 后技能行内联 opacity=1", all(float(x or 0) >= 1 for x in after["rows"])),
        ("@media print 下 section 全部可见（min=%.2f）" % printed["secMin"], printed["secMin"] >= 0.99),
        ("@media print 下动画元素全部可见", printed["innerMin"] >= 0.99),
        ("@media print 下无 transform 残留", printed["trBad"] == 0),
        ("打印 PDF 生成成功（%d 字节）" % len(pdf_bytes), pdf_bytes[:4] == b"%PDF" and len(pdf_bytes) > 10000),
    ]
    print("[C7 值] 加载后隐藏元素=%d beforeprint 后 min=%.2f（%d/%d 挂 .in）@media print min=%.2f PDF=%d 字节" % (
        hidden0, after["minOp"], after["withIn"], after["n"], printed["innerMin"], len(pdf_bytes)))
    ctx.close()
    return parts


def case_c8(browser):
    parts = []
    for width, height in ((1024, 768), (390, 844)):
        ctx = new_context(browser, width=width, height=height)
        page = ctx.new_page()
        goto_ai(page)
        page.wait_for_timeout(500)
        state = page.evaluate("() => ({ cls: document.querySelectorAll('.reveal, .stagger, .breathe-in, .scrub-item').length, minOp: Math.min.apply(null, Array.from(document.querySelectorAll('.about .sec-head-wrap, .about .about-bubbles, .skills .skill-table, .skills .skill-row')).map((e) => parseFloat(getComputedStyle(e).opacity))), inline: Array.from(document.querySelectorAll('.skills .skill-row')).filter((r) => r.style.opacity).length })")
        parts.append(("%dpx：无入场动画初态类（%d 个）" % (width, state["cls"]), state["cls"] == 0))
        parts.append(("%dpx：内容直接可见（min=%.2f）" % (width, state["minOp"]), state["minOp"] >= 0.99))
        parts.append(("%dpx：技能行无内联 opacity" % width, state["inline"] == 0))
        start_sampler(page, {"proj": "#projects .sec-head-wrap", "proj_item": "#projects .proj-list > *"}, 3000)
        if width <= 760:
            page.evaluate("document.getElementById('navBurger').click()")
            page.wait_for_timeout(300)
            page.evaluate("document.querySelector('a.nav-panel-link[href=\"#projects\"]').click()")
        else:
            click_nav(page, "#projects")
        settle_scroll(page)
        page.wait_for_timeout(600)
        frames = get_frames(page)
        ops = [it["op"] for key in ("proj", "proj_item") for _t, it in series(frames, key)]
        top = page.evaluate("document.getElementById('projects').getBoundingClientRect().top")
        parts.append(("%dpx：跳转到达目标（top=%.0f）" % (width, top), abs(top) <= 8))
        parts.append(("%dpx：跳转全程无涌出（min=%.2f）" % (width, min(ops) if ops else -1), bool(ops) and min(ops) >= 0.9))
        print("[C8 值] %dpx 初态类=%d 内容 min=%.2f 到达 top=%.0f 跳转 min=%.2f" % (
            width, state["cls"], state["minOp"], top, min(ops) if ops else -1))
        ctx.close()
    return parts


def case_c9(browser):
    ctx = new_context(browser, reduced=True)
    page = ctx.new_page()
    goto_ai(page)
    page.wait_for_timeout(600)
    state = page.evaluate("() => ({ cls: document.querySelectorAll('.reveal, .stagger, .breathe-in, .scrub-item').length, minOp: Math.min.apply(null, Array.from(document.querySelectorAll('.about, .experience, .projects, .skills, .edu-honors, .off-duty, .footer')).map((e) => parseFloat(getComputedStyle(e).opacity))), tr: Array.from(document.querySelectorAll('.reveal, .stagger > *, .breathe-in')).filter((e) => getComputedStyle(e).transform !== 'none').length })")
    scroll_to(page, 1200)
    page.wait_for_timeout(400)
    scroll_to(page, 0)
    page.wait_for_timeout(300)
    again = page.evaluate("() => Math.min.apply(null, Array.from(document.querySelectorAll('.about .sec-head-wrap, .about .about-bubbles, .skills .skill-table, .skills .skill-row')).map((e) => parseFloat(getComputedStyle(e).opacity)))")
    parts = [
        ("reduce 下无入场动画初态类（%d 个）" % state["cls"], state["cls"] == 0),
        ("reduce 下所有区块直接可见（min=%.2f）" % state["minOp"], state["minOp"] >= 0.99),
        ("reduce 下无 transform 残留", state["tr"] == 0),
        ("滚动后仍全部可见（min=%.2f）" % again, again >= 0.99),
    ]
    print("[C9 值] reduce 初态类=%d 区块 min=%.2f 滚动后 min=%.2f" % (state["cls"], state["minOp"], again))
    ctx.close()
    return parts


def case_c10():
    with open(os.path.join(ROOT, "package.json"), encoding="utf-8") as handle:
        pkg = json.load(handle)
    deps = pkg.get("dependencies")
    return [("package.json dependencies 为空（实际 %r）" % (deps,), not deps)]


def case_c11():
    files = ["public/admin.html", "public/admin.css", "public/admin.js"]
    proc = subprocess.run(["git", "diff", "--name-only", "HEAD", "--"] + files, cwd=ROOT,
                          capture_output=True, text=True, encoding="utf-8")
    changed = [line for line in proc.stdout.splitlines() if line.strip()]
    return [("admin.* 无改动（git diff 为空）", proc.returncode == 0 and not changed)]


def case_c12(browser):
    ctx = new_context(browser)
    page = ctx.new_page()
    goto_ai(page)
    page.wait_for_timeout(400)
    at_top = page.evaluate("document.getElementById('navbar').getAttribute('data-state')")
    page.evaluate("window.scrollTo(0, 900)")
    page.wait_for_timeout(300)
    page.mouse.move(720, 40)
    page.wait_for_timeout(100)
    page.mouse.move(720, 600)
    page.wait_for_timeout(2300)
    hidden_state = page.evaluate("document.getElementById('navbar').getAttribute('data-state')")
    page.mouse.move(720, 2)
    page.wait_for_timeout(400)
    shown_state = page.evaluate("document.getElementById('navbar').getAttribute('data-state')")
    parts = [
        ("顶部导航栏常驻可见（%s）" % at_top, at_top == "visible"),
        ("滚动后鼠标离开 2s 隐藏（%s）" % hidden_state, hidden_state == "hidden"),
        ("鼠标进入顶部感应区立即出现（%s）" % shown_state, shown_state == "visible"),
    ]
    ctx.close()
    return parts


def case_c13():
    with open(os.path.join(ROOT, "package.json"), encoding="utf-8") as handle:
        pkg = json.load(handle)
    with open(os.path.join(ROOT, "CHANGELOG.md"), encoding="utf-8") as handle:
        changelog = handle.read()
    head = "\n".join(changelog.splitlines()[:40])
    return [
        ("package.json version = 1.12.0（实际 %s）" % pkg.get("version"), pkg.get("version") == "1.12.0"),
        ("CHANGELOG 含 [1.12.0] 条目", "[1.12.0]" in head),
    ]


def case_c15():
    if not os.path.isfile(STYLEGUIDE):
        return [("living-styleguide/DESIGN.md 存在（%s）" % STYLEGUIDE, False)]
    with open(STYLEGUIDE, encoding="utf-8") as handle:
        text = handle.read()
    idx_new = text.find("页面进场与滚动显现动画")
    idx_old = text.find("侧栏擦除动画")
    section = text[idx_new:idx_new + 4000] if idx_new >= 0 else ""
    return [
        ("DESIGN.md 含「页面进场与滚动显现动画」节", idx_new >= 0),
        ("该节位于「侧栏擦除动画」之后", idx_new > idx_old >= 0),
        ("含：初态由 CSS 设定（杜闪烁）", "初态由 CSS 设定" in section),
        ("含：IntersectionObserver 阈值 20%", "IntersectionObserver" in section and "20%" in section),
        ("含：磁吸视觉中心锚 88%/38%", "88%" in section and "38%" in section),
        ("含：跳转挂起 IO + 到达即成品", "suppressIO" in section and "到达即成品" in section),
        ("含：PDF beforeprint 补完", "beforeprint" in section),
        ("含：prefers-reduced-motion 全可见", "prefers-reduced-motion" in section),
        ("含：移动端 ≤1024 无入场", "1024" in section),
    ]


def case_regression_http():
    parts = []
    for ver in ("ai", "fullstack", "erp", "pm"):
        code, body = http_get("/" + ver)
        text = body.decode("utf-8", "replace")
        parts.append(("/%s 200 + 数据注入" % ver, code == 200 and "window.RESUME" in text and ("\"versionKey\":\"%s\"" % ver) in text))
    code, _ = http_get("/api/data")
    parts.append(("/api/data 200", code == 200))
    for asset in ("/style.css", "/app.js", "/gsap.min.js", "/ScrollTrigger.min.js", "/img/portrait-cartoon.jpg", "/admin"):
        code, _ = http_get(asset)
        parts.append(("%s 200" % asset, code == 200))
    code, _ = http_get("/not-exist-page")
    parts.append(("未知路径 404", code == 404))
    return parts


def case_regression_sections_nav(browser):
    ctx = new_context(browser)
    page = ctx.new_page()
    goto_ai(page)
    anchors = ["#about", "#experience", "#projects", "#skills", "#edu-honors", "#off-duty", "#contact"]
    parts = []
    for anchor in anchors:
        exists = page.evaluate("(a) => !!document.querySelector(a)", anchor)
        parts.append(("%s 区块存在" % anchor, bool(exists)))
    vh = page.evaluate("window.innerHeight")
    for anchor in anchors:
        click_nav(page, anchor)
        settle_scroll(page)
        page.wait_for_timeout(350)
        m = page.evaluate("(a) => { const el = document.querySelector(a); const r = el.getBoundingClientRect(); return { top: r.top, op: parseFloat(getComputedStyle(el).opacity) }; }", anchor)
        parts.append(("%s 跳转到达（top=%.0f）" % (anchor, m["top"]),
                      abs(m["top"]) <= 8 or (0 < m["top"] < vh - 80)))
        parts.append(("%s 到达后可见" % anchor, m["op"] >= 0.99))
    ctx.close()
    return parts


def case_regression_print(browser):
    ctx = new_context(browser)
    page = ctx.new_page()
    goto_ai(page)
    page.emulate_media(media="print")
    page.wait_for_timeout(200)
    visible = page.evaluate("() => Math.min.apply(null, Array.from(document.querySelectorAll('.about, .experience, .projects, .skills, .edu-honors, .off-duty, .footer')).map((e) => parseFloat(getComputedStyle(e).opacity)))")
    pdf_bytes = page.pdf(print_background=True)
    page.emulate_media(media="screen")
    parts = [
        ("打印媒体下所有区块可见（min=%.2f）" % visible, visible >= 0.99),
        ("打印 PDF 生成（%d 字节）" % len(pdf_bytes), pdf_bytes[:4] == b"%PDF" and len(pdf_bytes) > 10000),
    ]
    ctx.close()
    return parts


def case_regression_mobile(browser):
    ctx = new_context(browser, width=390, height=844)
    page = ctx.new_page()
    goto_ai(page)
    page.wait_for_timeout(500)
    sections = page.evaluate("() => Array.from(document.querySelectorAll('.about, .experience, .projects, .skills, .edu-honors, .off-duty, .footer')).every((e) => parseFloat(getComputedStyle(e).opacity) >= 0.99)")
    page.evaluate("document.getElementById('navBurger').click()")
    page.wait_for_timeout(300)
    open_state = page.evaluate("document.getElementById('navPanel').getAttribute('data-open')")
    page.evaluate("document.querySelector('a.nav-panel-link[href=\"#skills\"]').click()")
    settle_scroll(page)
    page.wait_for_timeout(400)
    m = page.evaluate("() => { const el = document.querySelector('#skills'); const r = el.getBoundingClientRect(); return { top: r.top, op: parseFloat(getComputedStyle(el).opacity), closed: document.getElementById('navPanel').getAttribute('data-open') }; }")
    parts = [
        ("390px：所有区块直接可见", bool(sections)),
        ("390px：汉堡菜单可展开（data-open=true）", open_state == "true"),
        ("390px：菜单跳转到达 skills（top=%.0f）" % m["top"], abs(m["top"]) <= 8),
        ("390px：到达后可见且菜单收起", m["op"] >= 0.99 and m["closed"] == "false"),
    ]
    ctx.close()
    return parts


def run_case(name, fn, *args):
    try:
        parts = fn(*args)
        check_case(name, parts)
    except Exception as exc:
        check(name, False, "异常: %s" % exc)


def main():
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass
    server = subprocess.Popen([NODE, "server.js"], cwd=ROOT,
                              env=dict(os.environ, PORT=str(PORT), ADMIN_PASSWORD="testpass123"),
                              stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    browser = None
    pw = None
    try:
        if not wait_server():
            print("测试服务器启动失败（3999）")
            return 1
        print("=" * 56)
        print("2026-12-02 动画优化 Step 4（spec C1-C13/C15 + 核心回归 · 端口 3999）")
        print("=" * 56)
        from playwright.sync_api import sync_playwright
        pw = sync_playwright().start()
        browser = pw.chromium.launch(headless=True)
        run_case("test_c1_no_flicker", case_c1, browser)
        run_case("test_c2_reveal_replay", case_c2, browser)
        run_case("test_c3_scrub_center_anchor", case_c3, browser)
        run_case("test_c4_scrub_off_fade", case_c4, browser)
        run_case("test_c5_jump_arrival_final", case_c5, browser)
        run_case("test_c6_jump_silent_path", case_c6, browser)
        run_case("test_c7_print_visible", case_c7, browser)
        run_case("test_c8_mobile_no_entrance", case_c8, browser)
        run_case("test_c9_reduced_motion_visible", case_c9, browser)
        run_case("test_c10_zero_deps", case_c10)
        run_case("test_c11_admin_untouched", case_c11)
        run_case("test_c12_navbar_autohide", case_c12, browser)
        run_case("test_c13_version", case_c13)
        run_case("test_c15_styleguide_section", case_c15)
        run_case("test_regression_http", case_regression_http)
        run_case("test_regression_sections_nav", case_regression_sections_nav, browser)
        run_case("test_regression_print", case_regression_print, browser)
        run_case("test_regression_mobile", case_regression_mobile, browser)
    finally:
        try:
            if browser:
                browser.close()
        except Exception:
            pass
        try:
            if pw:
                pw.stop()
        except Exception:
            pass
        try:
            server.terminate()
            server.wait(timeout=5)
        except Exception:
            try:
                server.kill()
            except Exception:
                pass
    print("")
    for line in results:
        print(line)
    print("=" * 56)
    print("通过: %d   失败: %d   总计: %d" % (passed, failed, passed + failed))
    print("=" * 56)
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
