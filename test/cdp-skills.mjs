// 技能区 CDP 实测（spec docs/specs/2026-12-01-skills-table.md）—— 零依赖（Node 内置 WebSocket + 本机 Chrome/Edge）
// 用法: node test/cdp-skills.mjs
// 自包含：自启 node server.js（PORT=3997，只读真实数据）→ headless Chrome → 断言 → 自停
//
// 覆盖（契约 §9 用例）：
//   test_c6_skills_responsive  C6 三档响应式：1290 标签列 172px / 900 标签列 148px / 390 单列堆叠且 scrollWidth ≤ 391
//   test_c8_skills_motion      C8 行入场 stagger + 胶囊 hover 背景 + reduced-motion 无 opacity:0 残留
//   test_c10_no_page_errors    C10 /ai /fullstack /erp /pm 四页加载+滚动到技能区 pageerror = 0
// 补充 DOM 复核（C1/C2/C3/C4 的渲染真值；静态断言在 test/test.py 同名用例里）：
//   .skill-table 唯一 / .skill-row 9 / .skill-chip 54 / 旧类名 0 / svg 9 / title=文本 / 文案实时计数
// 补充 §7 边界（合成数据渲染：拦截 window.RESUME 写入，不落盘、不改 data/）：
//   空对象 / null / 空数组分组 / null 分组 / 重复技能 / 映射表外组名 / 超长技能名
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const PORT = 3997;
const BASE = 'http://127.0.0.1:' + PORT;
const NODE = process.env.NODE_EXE || 'node';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ACCENT_SOFT_RGB = 'rgb(247, 231, 205)'; // #f7e7cd

let passed = 0, failed = 0;
const results = [];
function check(name, cond, detail = '') {
  if (cond) { passed++; results.push('  ✓ ' + name); }
  else { failed++; results.push('  ✗ ' + name + '  ' + detail); }
}
function checkCase(name, parts) {
  const bad = parts.filter((p) => !p[1]).map((p) => p[0]);
  check(name, bad.length === 0, bad.length ? '未通过: ' + bad.join('；') : '');
}

// ---- 进程级兜底清理：任何退出路径都杀掉测试服务器与 Chrome ----
let serverProc = null, chromeProc = null, chromeDir = null;
process.on('exit', () => {
  try { if (chromeProc) spawnSync('taskkill', ['/pid', String(chromeProc.pid), '/T', '/F'], { stdio: 'ignore' }); } catch (e) {}
  try { if (chromeDir) rmSync(chromeDir, { recursive: true, force: true, maxRetries: 3 }); } catch (e) {}
  try { if (serverProc) serverProc.kill(); } catch (e) {}
});

function findChrome() {
  const env = process.env.CHROME_PATH || process.env.PUPPETEER_EXECUTABLE_PATH;
  if (env && existsSync(env)) return env;
  const pf = process.env.PROGRAMFILES || 'C:\\Program Files';
  const pf86 = process.env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)';
  const local = process.env.LOCALAPPDATA || '';
  const candidates = [
    join(pf, 'Google/Chrome/Application/chrome.exe'),
    join(pf86, 'Google/Chrome/Application/chrome.exe'),
    join(local, 'Google/Chrome/Application/chrome.exe'),
    join(pf86, 'Microsoft/Edge/Application/msedge.exe'),
    join(pf, 'Microsoft/Edge/Application/msedge.exe'),
  ];
  for (const c of candidates) if (c && existsSync(c)) return c;
  return null;
}

async function launchChrome() {
  const exe = findChrome();
  if (!exe) throw new Error('未找到 Chrome/Edge，可设 CHROME_PATH 环境变量');
  chromeDir = mkdtempSync(join(tmpdir(), 'resume-skills-cdp-'));
  const args = [
    '--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + chromeDir,
    '--no-first-run', '--no-default-browser-check', '--mute-audio', '--hide-scrollbars',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
    '--force-color-profile=srgb', '--window-size=1440,900', 'about:blank',
  ];
  chromeProc = spawn(exe, args, { stdio: ['ignore', 'ignore', 'pipe'] });
  const wsUrl = await new Promise((resolve, reject) => {
    let buf = '';
    const t = setTimeout(() => reject(new Error('Chrome 20s 未启动')), 20000);
    chromeProc.stderr.on('data', (d) => {
      buf += d.toString();
      const m = buf.match(/DevTools listening on (ws:\/\/[^^\s]+)/);
      if (m) { clearTimeout(t); resolve(m[1]); }
    });
    chromeProc.on('exit', (code) => { clearTimeout(t); reject(new Error('Chrome 提前退出 code=' + code)); });
  });
  return wsUrl;
}

class CDP {
  static async connect(wsUrl) {
    const ws = new WebSocket(wsUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('CDP socket failed')); });
    const c = new CDP();
    c.ws = ws; c.nextId = 1; c.pending = new Map(); c.listeners = new Map();
    ws.onmessage = (ev) => {
      const msg = JSON.parse(typeof ev.data === 'string' ? ev.data : Buffer.from(ev.data).toString());
      if (msg.id && c.pending.has(msg.id)) {
        const p = c.pending.get(msg.id);
        clearTimeout(p.timer); c.pending.delete(msg.id);
        if (msg.error) p.reject(new Error(msg.error.message)); else p.resolve(msg.result);
      } else if (msg.method) {
        const fns = c.listeners.get((msg.sessionId || '') + '|' + msg.method);
        if (fns) for (const fn of [...fns]) fn(msg.params);
      }
    };
    return c;
  }
  send(method, params = {}, sessionId, timeoutMs = 30000) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.pending.delete(id); reject(new Error('CDP timeout: ' + method)); }, timeoutMs);
      this.pending.set(id, { resolve, reject, timer });
      this.ws.send(JSON.stringify(sessionId ? { id, method, params, sessionId } : { id, method, params }));
    });
  }
  on(sessionId, method, fn) {
    const k = (sessionId || '') + '|' + method;
    if (!this.listeners.has(k)) this.listeners.set(k, new Set());
    this.listeners.get(k).add(fn);
    return () => this.listeners.get(k)?.delete(fn);
  }
}

async function newPage(cdp) {
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank', newWindow: true });
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
  const page = { targetId, sessionId, jsErrors: [] };
  cdp.on(sessionId, 'Runtime.exceptionThrown', (p) => {
    page.jsErrors.push((p.exceptionDetails?.exception?.description || p.exceptionDetails?.text || '').slice(0, 200));
  });
  page.send = (method, params = {}, timeoutMs = 30000) => cdp.send(method, params, sessionId, timeoutMs);
  await page.send('Page.enable');
  await page.send('Runtime.enable');
  await page.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  page.eval = async (expression, timeoutMs = 30000) => {
    const r = await page.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, timeoutMs);
    if (r.exceptionDetails) throw new Error('page eval: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
    return r.result?.value;
  };
  page.goto = async (url) => {
    const loaded = new Promise((resolve) => {
      const off = cdp.on(sessionId, 'Page.loadEventFired', () => { off(); resolve(); });
    });
    await page.send('Page.navigate', { url }).catch(() => {});
    await Promise.race([loaded, sleep(20000)]);
    await sleep(1400); // 等 GSAP / 渲染初始化完成
  };
  return page;
}

async function waitServer() {
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    try {
      const r = await fetch(BASE + '/api/data');
      if (r.status === 200) return true;
    } catch (e) {}
    await sleep(300);
  }
  return false;
}

async function main() {
  let serverOut = '';
  serverProc = spawn(NODE, ['server.js'], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(PORT), ADMIN_PASSWORD: 'testpass123' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  serverProc.stdout.on('data', (d) => (serverOut += d));
  serverProc.stderr.on('data', (d) => (serverOut += d));

  let cdp = null;
  try {
    if (!(await waitServer())) throw new Error('测试服务器启动失败:' + serverOut.slice(-500));

    console.log('='.repeat(56));
    console.log('技能区 CDP 实测（spec C6/C8/C10 + §7 边界 · 端口 ' + PORT + ' · headless Chrome）');
    console.log('='.repeat(56));

    const wsUrl = await launchChrome();
    cdp = await CDP.connect(wsUrl);
    const page = await newPage(cdp);

    const setViewport = (w, h) => page.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    const setMotion = (reduce) => page.send('Emulation.setEmulatedMedia', { media: '', features: [{ name: 'prefers-reduced-motion', value: reduce ? 'reduce' : 'no-preference' }] });
    const scrollSkills = () => page.eval("(() => { const s = document.querySelector('#skills'); if (s) s.scrollIntoView({ block: 'start' }); return !!s; })()");

    const measure = () => page.eval(`(() => {
      const sec = document.querySelector('.skills');
      const rows = Array.from(document.querySelectorAll('.skill-row'));
      const heads = rows.map((r) => r.querySelector('.skill-row-head'));
      const chips = Array.from(document.querySelectorAll('.skill-chip'));
      const row0 = rows[0] || null;
      const head0 = heads[0] || null;
      const chipsBox0 = row0 ? row0.querySelector('.skill-chips') : null;
      const gtc = row0 ? getComputedStyle(row0).gridTemplateColumns : '';
      const tracks = gtc.split(' ').filter(Boolean);
      const headW = head0 ? head0.getBoundingClientRect().width : null;
      const labelW = tracks.length >= 2 ? parseFloat(tracks[0]) : headW;
      return {
        rowCount: rows.length,
        tableCount: document.querySelectorAll('.skill-table').length,
        chipCount: chips.length,
        skillsHeight: sec ? Math.round(sec.getBoundingClientRect().height) : null,
        rowHeights: rows.map((r) => Math.round(r.getBoundingClientRect().height)),
        labelW: labelW === null ? null : Math.round(labelW * 10) / 10,
        tracks: tracks.length,
        stacked: (head0 && chipsBox0) ? head0.getBoundingClientRect().bottom <= chipsBox0.getBoundingClientRect().top + 1 : null,
        scrollW: document.documentElement.scrollWidth,
        chipClipped: chips.filter((c) => c.scrollWidth > c.clientWidth + 1).length,
        oldEls: document.querySelectorAll('.skill-cards, .skill-card, .skill-badge').length,
        svgCount: document.querySelectorAll('.skills .skill-row-ico svg').length,
        note: (document.querySelector('.skills .sec-note') || {}).textContent || '',
        chipTitles: chips.map((c) => [c.getAttribute('title'), c.textContent.trim()]),
      };
    })()`);

    // ================= C6 响应式三档（reduced-motion：布局不受入场 transform 干扰）=================
    await setMotion(true);
    const vpDefs = [
      { key: 'w1290', w: 1290, h: 900 },
      { key: 'w900', w: 900, h: 900 },
      { key: 'w390', w: 390, h: 844 },
    ];
    const m = {};
    for (const vp of vpDefs) {
      await setViewport(vp.w, vp.h);
      await page.goto(BASE + '/ai');
      await scrollSkills();
      await sleep(350);
      m[vp.key] = await measure();
    }
    const a = m.w1290, b = m.w900, c = m.w390;
    console.log('[C6 值] 1290: 标签列=' + a.labelW + 'px 行高=' + JSON.stringify(a.rowHeights) + ' 区块高=' + a.skillsHeight + 'px scrollW=' + a.scrollW + ' 胶囊=' + a.chipCount
      + ' | 900: 标签列=' + b.labelW + 'px tracks=' + b.tracks + ' scrollW=' + b.scrollW
      + ' | 390: scrollW=' + c.scrollW + ' 堆叠=' + c.stacked + ' 胶囊=' + c.chipCount);
    checkCase('test_c6_skills_responsive', [
      ['1290：.skill-table 唯一', a.tableCount === 1],
      ['1290：.skill-row = 9', a.rowCount === 9],
      ['1290：标签列 172px（±1）', a.labelW !== null && Math.abs(a.labelW - 172) <= 1],
      ['1290：每行高度 40–80px', a.rowHeights.length === 9 && a.rowHeights.every((h) => h >= 40 && h <= 80)],
      ['1290：.skills 区块高度 ≤ 1200px', a.skillsHeight !== null && a.skillsHeight <= 1200],
      ['1290：无横向滚动', a.scrollW <= 1291],
      ['1290：胶囊不裁切', a.chipClipped === 0],
      ['900：两列 + 标签列 148px（±1）', b.tracks === 2 && b.labelW !== null && Math.abs(b.labelW - 148) <= 1],
      ['900：无横向滚动', b.scrollW <= 901],
      ['390：单列堆叠（组名在胶囊上方）', c.stacked === true],
      ['390：scrollWidth ≤ 391', c.scrollW <= 391],
      ['390：胶囊不裁切', c.chipClipped === 0],
    ]);

    // ================= C8 动效（大屏 + prefers-reduced-motion: no-preference）=================
    await setViewport(1290, 900);
    await setMotion(false);
    await page.goto(BASE + '/ai');
    const pre = await page.eval("(() => { const rows = Array.from(document.querySelectorAll('.skill-row')); return { count: rows.length, inline0: rows.filter((r) => r.style.opacity === '0' || r.style.visibility === 'hidden').length }; })()");
    await scrollSkills();
    /* 页内 rAF 采样：避免 CDP 往返延迟错过 stagger 窗口（9 行 × 0.06s ≈ 0.48s） */
    const frames = await page.eval(`new Promise((resolve) => {
      const rows = Array.from(document.querySelectorAll('.skill-row'));
      const out = [];
      const t0 = performance.now();
      const tick = () => {
        out.push(rows.map((r) => parseFloat(getComputedStyle(r).opacity)));
        if (performance.now() - t0 < 1600) requestAnimationFrame(tick); else resolve(out);
      };
      requestAnimationFrame(tick);
    })`, 15000);
    let spread = 0;
    const frameCount = Array.isArray(frames) ? frames.length : 0;
    if (Array.isArray(frames)) {
      for (const ops of frames) {
        if (Array.isArray(ops) && ops.length === 9) {
          spread = Math.max(spread, Math.max.apply(null, ops) - Math.min.apply(null, ops));
        }
      }
    }
    /* 入场结束后轮询直到全部可见（契约 C8：不得残留 opacity: 0），最长 3s */
    let settledOps = null;
    const settleDeadline = Date.now() + 3000;
    while (Date.now() < settleDeadline) {
      settledOps = await page.eval("Array.from(document.querySelectorAll('.skill-row')).map((r) => parseFloat(getComputedStyle(r).opacity))");
      if (Array.isArray(settledOps) && settledOps.length === 9 && settledOps.every((o) => o > 0.99)) break;
      await sleep(120);
    }
    const settledAllVisible = Array.isArray(settledOps) && settledOps.length === 9 && settledOps.every((o) => o > 0.99);
    const hoverPos = await page.eval("(() => { const chip = document.querySelector('.skill-chip'); if (!chip) return null; const r = chip.getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }; })()");
    let hoverBg = null;
    if (hoverPos && hoverPos.x) {
      await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: hoverPos.x, y: hoverPos.y });
      await sleep(450);
      hoverBg = await page.eval("getComputedStyle(document.querySelector('.skill-chip')).backgroundColor");
    }
    await setMotion(true);
    await page.goto(BASE + '/ai');
    const reduced = await page.eval("(() => { const rows = Array.from(document.querySelectorAll('.skill-row')); return { count: rows.length, opacity1: rows.every((r) => getComputedStyle(r).opacity === '1'), inline0: rows.filter((r) => r.style.opacity === '0' || r.style.visibility === 'hidden').length }; })()");
    console.log('[C8 值] 采样帧数=' + frameCount + ' opacity极差=' + spread.toFixed(3) + ' 落定可见=' + settledAllVisible
      + ' hoverBg=' + hoverBg + ' 入场前内联0=' + pre.inline0);
    checkCase('test_c8_skills_motion', [
      ['入场前无内联 opacity:0（immediateRender:false）', pre.inline0 === 0 && pre.count === 9],
      ['9 行依次入场（页内采样 opacity 差异 > 0.15）', frameCount >= 10 && spread > 0.15],
      ['入场结束后无残留 opacity:0（全部可见）', settledAllVisible],
      ['胶囊 hover 背景变为 --accent-soft', hoverBg === ACCENT_SOFT_RGB],
      ['reduced-motion：元素直接可见、无内联 opacity:0', reduced.count === 9 && reduced.opacity1 === true && reduced.inline0 === 0],
    ]);

    // ================= C10 四方向页面零未捕获异常 =================
    await setViewport(1290, 900);
    await setMotion(false);
    const pagePaths = ['/ai', '/fullstack', '/erp', '/pm'];
    const pageErrs = {};
    for (const p of pagePaths) {
      const beforeLen = page.jsErrors.length;
      await page.goto(BASE + p);
      await page.eval("(() => { const s = document.querySelector('#skills'); if (s) s.scrollIntoView({ block: 'center' }); return true; })()").catch(() => {});
      await sleep(800);
      pageErrs[p] = page.jsErrors.slice(beforeLen);
    }
    checkCase('test_c10_no_page_errors', pagePaths.map((p) => [p + ' 加载+滚动到技能区 pageerror = 0', pageErrs[p].length === 0]));

    // ================= 补充 DOM 复核（C1/C2/C3/C4 渲染真值）=================
    checkCase('补充 DOM 复核：C1/C2/C3/C4 渲染真值', [
      ['.skill-table 唯一 / .skill-row = 9', a.tableCount === 1 && a.rowCount === 9],
      ['.skill-chip = 54', a.chipCount === 54],
      ['旧卡片类元素 0 个（.skill-cards/.skill-card/.skill-badge）', a.oldEls === 0],
      ['技能区 svg = 9（分组级图标，不随技能数增长）', a.svgCount === 9],
      ['每个胶囊 title 存在且等于文本', a.chipTitles.length === 54 && a.chipTitles.every((t) => t[0] && t[0] === t[1])],
      ['文案 =「9 个方向 · 54 项技能，分组呈现。」', a.note.trim() === '9 个方向 · 54 项技能，分组呈现。'],
    ]);

    // ================= 补充 §7 边界：合成数据渲染（拦截 window.RESUME 写入，不落盘）=================
    await setViewport(1290, 900);
    await setMotion(true);
    const variants = [
      { name: '§7 base.skills = {} → 技能区不渲染（无空卡片）', code: "d.base.skills = {};", verify: "!document.querySelector('.skills')" },
      { name: '§7 base.skills = null → 不抛异常且不渲染', code: "d.base.skills = null;", verify: "!document.querySelector('.skills')" },
      { name: '§7 空数组分组 → 跳过该行（不渲染空行）', code: "d.base.skills = { '语言': ['Go'], '后端': [] };", verify: "document.querySelectorAll('.skill-row').length === 1 && document.querySelectorAll('.skill-chip').length === 1" },
      { name: '§7 分组值为 null → 跳过且不抛异常', code: "d.base.skills = { '语言': ['Go'], '后端': null };", verify: "document.querySelectorAll('.skill-row').length === 1" },
      { name: '§7 同组重复技能 → 原样渲染不去重', code: "d.base.skills = { '语言': ['Go', 'Go'] };", verify: "document.querySelectorAll('.skill-chip').length === 2" },
      { name: '§7 映射表外组名 → 回落通用图标且不报错', code: "d.base.skills = { '量子计算': ['Q#'] };", verify: "(() => { const r = document.querySelector('.skill-row'); return !!r && r.textContent.indexOf('量子计算') >= 0 && !!r.querySelector('.skill-row-ico svg'); })()" },
      { name: '§7 超长技能名（>40 字符）→ 折行且无横向溢出', code: "d.base.skills = { '语言': ['这是一个超过四十个字符的极长技能名称用于验证胶囊折行与容器不被撑破的行为是否稳定可靠'] };", verify: "(() => { const c = document.querySelector('.skill-chip'); return !!c && c.getBoundingClientRect().height > 24 && document.documentElement.scrollWidth <= 1291; })()" },
    ];
    for (const v of variants) {
      const src = [
        '(() => {',
        '  let v;',
        "  Object.defineProperty(window, 'RESUME', {",
        '    configurable: true,',
        '    get: function () { return v; },',
        '    set: function (x) {',
        '      try { const d = x; ' + v.code + ' } catch (e) { window.__skillsTrapErr = String(e); }',
        '      v = x; window.__skillsTrap = true;',
        '    }',
        '  });',
        '})();',
      ].join(String.fromCharCode(10));
      const added = await page.send('Page.addScriptToEvaluateOnNewDocument', { source: src });
      const beforeLen = page.jsErrors.length;
      await page.goto(BASE + '/ai');
      const applied = await page.eval('window.__skillsTrap === true');
      const trapErr = await page.eval('window.__skillsTrapErr || ""');
      const verified = await page.eval(v.verify).catch(() => false);
      await sleep(150);
      const errs = page.jsErrors.slice(beforeLen);
      await page.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: added.identifier });
      check(v.name, applied === true && !trapErr && verified === true && errs.length === 0,
            'applied=' + applied + ' trapErr=' + trapErr + ' verified=' + verified + ' errs=' + errs.join(' | '));
    }

    results.forEach((r) => console.log(r));
    console.log('='.repeat(56));
    console.log('技能区 CDP 实测：通过 ' + passed + '   失败 ' + failed + '   总计 ' + (passed + failed));
    console.log('='.repeat(56));
  } finally {
    try { if (cdp) await cdp.send('Browser.close', {}, undefined, 3000); } catch (e) {}
    try { if (cdp) cdp.ws.close(); } catch (e) {}
  }
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((e) => { console.error('CDP 测试异常:', e.message); process.exit(1); });
