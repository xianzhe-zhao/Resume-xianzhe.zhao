/* 简历管理后台：登录 → 可视化简历编辑器（左表单编辑 + 右 A4 白纸实时预览）
   → 四版本切换 / 草稿自动保留 / 保存（自动备份）/ 备份回滚 → 面试题库 / 访问统计 / 分享导出 */
(function () {
  var root = document.getElementById('root');
  var DATA = null;         // 完整数据 {base, versions, en}
  var IV = null;           // 面试题库 {categories}
  var curVer = 'ai';       // 当前编辑的版本
  var curTab = 'resume';   // 当前 tab：resume | interview | stats
  var dirty = false;       // 是否有未保存改动
  var STATS = null;        // 访问统计缓存
  var SOURCE_INFO = null;  // 数据源信息：null=加载中 / false=读取失败 / object=数据
  var BACKUPS = null;      // 备份列表：null=加载中 / false=读取失败 / array=数据
  var DRAFT = null;        // 页面加载时检测到的未保存草稿
  var SAVING = false;      // 保存请求进行中（防重复提交）
  var RESTORING = false;   // 回滚请求进行中
  var DRAFT_KEY = 'admin_draft_v1'; // 草稿 localStorage 键
  var DRAFT_OK = true;     // localStorage 是否可用
  var DRAFT_WARNED = false; // 是否已提示过草稿不可用
  var SOURCE_TOKEN = 0;    // 数据源信息请求令牌（丢弃过期响应）
  var BACKUP_TOKEN = 0;    // 备份列表请求令牌
  var previewTimer = null; // 预览重渲染防抖
  var draftTimer = null;   // 草稿写入防抖（500ms）
  var toastTimer = null;
  var paperZoom = 'fit';   // 预览缩放：fit=适应 A4 一页（默认，保持 210:297）/ actual=实际大小（长页可读）

  /* ============ 基础工具 ============ */
  function $(id) { return document.getElementById(id); }
  function qsa(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  /* 多行文本 → 字符串数组（每行一条，忽略空行） */
  function splitLines(text) {
    return String(text == null ? '' : text).split('\n').map(function (s) { return s.trim(); }).filter(function (s) { return s; });
  }
  /* 多行「A|B」→ 对象数组；key 为前半段字段名（优势用 title，经历要点用 label） */
  function parsePairs(text, key) {
    return String(text == null ? '' : text).split('\n').map(function (line) { return line.trim(); }).filter(function (line) { return line; }).map(function (line) {
      var i = line.indexOf('|');
      var o = {};
      o[key] = i >= 0 ? line.slice(0, i).trim() : line;
      o.text = i >= 0 ? line.slice(i + 1).trim() : '';
      return o;
    });
  }
  function setByPath(obj, path, value) {
    var parts = String(path).split('.');
    var cur = obj;
    for (var i = 0; i < parts.length - 1; i++) {
      var k = parts[i];
      if (cur[k] == null) cur[k] = {};
      cur = cur[k];
    }
    cur[parts[parts.length - 1]] = value;
  }
  /* 字节数 → 可读大小 */
  function fmtSize(n) {
    var v = Number(n);
    if (n == null || n === '' || !isFinite(v)) return '—';
    if (v < 1024) return v + ' B';
    if (v < 1024 * 1024) return (v / 1024).toFixed(1) + ' KB';
    return (v / 1024 / 1024).toFixed(2) + ' MB';
  }
  /* 时间戳 / ISO 字符串 → YYYY-MM-DD HH:mm（无法解析时原样返回，如备份文件名） */
  function fmtTime(t) {
    if (t == null || t === '') return '—';
    var d;
    if (typeof t === 'number') d = new Date(t < 1e12 ? t * 1000 : t);
    else d = new Date(t);
    if (isNaN(d.getTime())) return String(t);
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  /* ============ Toast 提示条（替代原生 alert）============ */
  function showToast(msg, type) {
    var old = document.querySelector('.toast');
    if (old) { old.remove(); }
    if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
    var el = document.createElement('div');
    el.className = 'toast' + (type === 'err' ? ' err' : '');
    /* 读屏播报：错误用 alert（打断），普通提示用 status（礼貌） */
    el.setAttribute('role', type === 'err' ? 'alert' : 'status');
    el.setAttribute('aria-live', type === 'err' ? 'assertive' : 'polite');
    el.textContent = msg;
    document.body.appendChild(el);
    /* 触发进入动画 */
    requestAnimationFrame(function () { el.classList.add('show'); });
    toastTimer = setTimeout(function () {
      el.classList.remove('show');
      setTimeout(function () { if (el.parentNode) el.remove(); }, 300);
      toastTimer = null;
    }, 2200);
  }

  /* ============ 自定义下拉框（替代原生 select，暖色统一）============ */
  function initCustomSelect(id, onSelect) {
    var trigger = $(id + '_trigger');
    var panel = $(id + '_panel');
    var label = $(id + '_label');
    var hidden = $(id);
    if (!trigger || !panel || !hidden) return;
    trigger.onclick = function (e) {
      e.stopPropagation();
      var willOpen = panel.hidden;
      panel.hidden = !willOpen;
      trigger.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
      if (willOpen) { trigger.classList.add('open'); } else { trigger.classList.remove('open'); }
    };
    qsa('.bb-select-option', panel).forEach(function (opt) {
      opt.onclick = function () {
        var val = opt.getAttribute('data-value');
        var lbl = opt.getAttribute('data-label');
        hidden.value = val;
        if (label) label.textContent = lbl;
        qsa('.bb-select-option', panel).forEach(function (o) { o.classList.remove('selected'); });
        opt.classList.add('selected');
        panel.hidden = true;
        trigger.setAttribute('aria-expanded', 'false');
        trigger.classList.remove('open');
        if (onSelect) onSelect(val, lbl);
      };
    });
  }
  /* 点外部关闭自定义下拉 + Esc 关闭：全局只绑定一次，避免重复渲染累积监听 */
  document.addEventListener('click', function (e) {
    qsa('.bb-select-panel').forEach(function (panel) {
      if (panel.hidden) return;
      var wrap = panel.closest ? panel.closest('.bb-select') : null;
      if (wrap && !wrap.contains(e.target)) {
        panel.hidden = true;
        var trigger = wrap.querySelector('.bb-select-trigger');
        if (trigger) { trigger.setAttribute('aria-expanded', 'false'); trigger.classList.remove('open'); }
      }
    });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    qsa('.bb-select-panel').forEach(function (panel) {
      if (panel.hidden) return;
      panel.hidden = true;
      var wrap = panel.closest ? panel.closest('.bb-select') : null;
      var trigger = wrap ? wrap.querySelector('.bb-select-trigger') : null;
      if (trigger) { trigger.setAttribute('aria-expanded', 'false'); trigger.classList.remove('open'); }
    });
  });

  /* ============ 登录页 ============ */
  function renderLogin(msg, msgType) {
    root.innerHTML =
      '<div class="login-box">' +
      '<h1>简历管理后台</h1>' +
      '<p>请输入管理密码登录</p>' +
      '<div class="msg ' + (msgType || '') + '" id="loginMsg">' + esc(msg || '') + '</div>' +
      '<input type="password" id="pwd" placeholder="管理密码" autofocus>' +
      '<button class="btn" id="loginBtn">登录</button>' +
      '</div>';
    var btn = $('loginBtn');
    var pwd = $('pwd');
    function doLogin() {
      var p = pwd.value;
      fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: p }) })
        .then(function (r) { return r.json(); })
        .then(function (res) {
          if (res.ok) { loadData(); }
          else { renderLogin(res.error || '密码错误', 'err'); }
        })
        .catch(function () { renderLogin('网络错误', 'err'); });
    }
    btn.onclick = doLogin;
    pwd.onkeydown = function (e) { if (e.key === 'Enter') doLogin(); };
  }

  /* 数据加载失败 / 渲染异常时的错误占位（不白屏） */
  function renderFatal(msg) {
    root.innerHTML =
      '<div class="login-box fatal-box">' +
      '<h1>简历管理后台</h1>' +
      '<p class="msg err">' + esc(msg || '页面加载失败') + '</p>' +
      '<button class="btn" id="retryBtn">重新加载</button>' +
      '</div>';
    var btn = $('retryBtn');
    if (btn) btn.onclick = function () { loadData(); };
  }

  /* ============ 加载数据 ============ */
  function loadData() {
    fetch('/api/data/full').then(function (r) {
      if (r.status === 401) { var e = new Error('未登录'); e.auth = true; throw e; }
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (d) {
      if (!d || !d.base || !d.versions) throw new Error('数据结构不完整');
      DATA = d;
      var keys = Object.keys(DATA.versions);
      if (!DATA.versions[curVer]) curVer = keys[0] || 'ai';
      dirty = false;
      DRAFT = readDraft();
      // 同时加载面试题库（失败不阻塞编辑器）
      return fetch('/api/interview').then(function (r) { return r.json(); }).catch(function () { return { categories: [] }; });
    }).then(function (iv) {
      IV = iv || { categories: [] };
      curTab = 'resume';
      renderEditor();
      if (!DRAFT_OK) {
        showToast('当前浏览器不支持本地存储，草稿不会自动保留', 'err');
      }
    }).catch(function (e) {
      if (e && e.auth) { renderLogin('登录已过期，请重新登录', 'err'); return; }
      renderFatal('数据加载失败（' + (e && e.message ? e.message : '未知错误') + '），请重试或检查后端服务');
    });
  }

  /* ============ 头部 / tab ============ */
  function headerHTML() {
    var tabs = [['resume', '简历数据源'], ['interview', '面试题库'], ['stats', '访问统计']];
    return '<div class="admin-header"><h1>简历管理后台</h1>' +
      '<div class="admin-nav">' + tabs.map(function (t) {
        return '<button type="button" class="nav-tab' + (curTab === t[0] ? ' active' : '') + '" data-tab="' + t[0] + '" aria-selected="' + (curTab === t[0] ? 'true' : 'false') + '">' + t[1] + '</button>';
      }).join('') + '</div>' +
      '<button class="mini-btn" id="logoutBtn">退出登录</button></div>';
  }
  function bindChrome(collect) {
    qsa('.nav-tab').forEach(function (t) {
      t.onclick = function () {
        if (collect) collect();
        var tab = t.getAttribute('data-tab');
        if (!tab || tab === curTab) return;
        curTab = tab;
        qsa('.nav-tab').forEach(function (x) { x.setAttribute('aria-selected', x === t ? 'true' : 'false'); });
        render();
      };
    });
    var lo = $('logoutBtn');
    if (lo) lo.onclick = function () {
      fetch('/api/logout', { method: 'POST' }).then(function () { DATA = null; IV = null; STATS = null; renderLogin(); })
        .catch(function () { DATA = null; IV = null; STATS = null; renderLogin(); });
    };
  }
  function render() {
    if (!DATA) { renderLogin(); return; }
    if (curTab === 'interview') { renderInterview(); return; }
    if (curTab === 'stats') { renderStats(); return; }
    renderEditor();
  }

  /* ============ 编辑器：整体布局（C1 左右分栏）============ */
  function editorHTML() {
    var vers = DATA.versions;
    var verKeys = Object.keys(vers);
    var v = vers[curVer] || vers[verKeys[0]] || {};
    var verTabs = verKeys.map(function (k) {
      return '<button type="button" class="ver-tab' + (k === curVer ? ' active' : '') + '" data-ver="' + esc(k) + '" role="tab" aria-selected="' + (k === curVer ? 'true' : 'false') + '">' + esc(vers[k].label || k) + '</button>';
    }).join('');
    var draftText = '草稿自动保存已开启';
    if (!DRAFT_OK) draftText = '草稿不可用（本地存储被禁用）';
    return '<div class="admin-wrap editor-wrap">' +
      headerHTML() +
      '<div class="editor-toolbar">' +
      '<div class="ver-tabs" id="verTabs" role="tablist">' + verTabs + '</div>' +
      '<div class="toolbar-actions">' +
      '<span class="draft-state" id="draftState">' + esc(draftText) + '</span>' +
      '<button class="mini-btn" id="sourceInfoJumpBtn">数据源信息</button>' +
      '<button class="mini-btn" id="backupJumpBtn">备份与回滚</button>' +
      '</div></div>' +
      '<div class="draft-banner" id="draftBanner"' + (DRAFT ? '' : ' hidden') + '>' +
      '<span class="draft-text">检测到未保存草稿' + (DRAFT && DRAFT.savedAt ? '（保存于 ' + esc(fmtTime(DRAFT.savedAt)) + '）' : '') + '</span>' +
      '<span class="draft-actions"><button class="mini-btn accent" id="draftRestoreBtn">恢复</button>' +
      '<button class="mini-btn" id="draftDiscardBtn">丢弃</button></span>' +
      '</div>' +
      '<div class="editor-layout" id="editorLayout">' +
      '<section class="edit-pane" id="editPane" aria-label="简历编辑区">' + editGroupsHTML(v) + '</section>' +
      '<section class="preview-pane" id="previewPane" aria-label="A4 简历预览">' +
      '<div class="preview-head"><span class="preview-title">实时预览 · A4 白纸</span>' +
      '<span class="preview-head-actions"><span class="preview-scale" id="previewScale">A4 · 100%</span>' +
      '<button class="mini-btn" id="paperZoomBtn">实际大小</button></span></div>' +
      '<div class="paper" id="paper"><div class="paper-inner" id="paperInner"></div></div>' +
      '</section>' +
      '</div>' +
      saveBarHTML() +
      '</div>';
  }

  function saveBarHTML() {
    return '<div class="save-bar" id="saveBar">' +
      '<button class="btn accent" id="saveBtn">保存全部</button>' +
      '<span id="saveStatus" class="save-status" role="status" aria-live="polite"></span>' +
      '<span class="save-hint">保存前自动备份当前版本（保留最近 10 版）</span>' +
      '</div>';
  }

  /* ============ 编辑器：7 个固定顺序分组（C2）============ */
  function groupHead(title, tagText, tagClass) {
    return '<div class="group-head"><h2><span class="group-name">' + esc(title) + '</span>' +
      '<span class="group-tag ' + tagClass + '">' + esc(tagText) + '</span></h2></div>';
  }
  function groupOpen(key, title, tagText, tagClass) {
    return '<div class="edit-group" data-group="' + key + '">' + groupHead(title, tagText, tagClass);
  }
  function groupClose() { return '</div>'; }

  function row(label, id, bind, val) {
    return '<div class="form-row"><label for="' + esc(id) + '">' + esc(label) + '</label>' +
      '<input type="text" id="' + esc(id) + '" data-bind="' + esc(bind) + '" value="' + esc(val == null ? '' : val) + '"></div>';
  }
  function rowTA(label, id, bind, val, kind, rows) {
    return '<div class="form-row"><label for="' + esc(id) + '">' + esc(label) + '</label>' +
      '<textarea id="' + esc(id) + '" data-bind="' + esc(bind) + '" data-kind="' + esc(kind || 'text') + '" rows="' + (rows || 3) + '">' +
      esc(val == null ? '' : val) + '</textarea></div>';
  }

  function editGroupsHTML(v) {
    var b = DATA.base || {};
    var html = '';
    /* —— 1 个人信息（共享）—— */
    html += groupOpen('personal', '个人信息', '所有版本共享', 'shared') +
      avatarHTML() +
      '<div class="form-grid">' +
      row('姓名', 'base_name', 'base.name', b.name) +
      row('工作年限', 'base_workYears', 'base.workYears', b.workYears) +
      row('手机号', 'base_phone', 'base.phone', b.phone) +
      row('微信', 'base_wechat', 'base.wechat', b.wechat) +
      row('邮箱', 'base_email', 'base.email', b.email) +
      row('期望城市', 'base_city', 'base.city', b.city) +
      '</div>' + groupClose();

    /* —— 2 当前版本专属（C4）—— */
    html += groupOpen('version', '当前版本专属', v.label || curVer, 'own') +
      row('求职意向 / 职位标题', 'ver_title', 'ver.title', v.title) +
      rowTA('个人简介', 'ver_summary', 'ver.summary', v.summary, 'text', 3) +
      rowTA('核心优势（每行一条：标题|描述）', 'ver_advantages', 'ver.advantages',
        (v.advantages || []).map(function (a) { return (a.title || '') + '|' + (a.text || ''); }).join('\n'), 'pairs', 5) +
      featuredProjectHTML(v) +
      groupClose();

    /* —— 3 工作经历（共享）—— */
    html += groupOpen('experience', '工作经历', '所有版本共享', 'shared') + experienceHTML() + groupClose();

    /* —— 4 教育（共享）—— */
    html += groupOpen('education', '教育', '所有版本共享', 'shared') + educationHTML() + groupClose();

    /* —— 5 技能（共享）—— */
    html += groupOpen('skills', '技能', '所有版本共享', 'shared') + skillsHTML() + groupClose();

    /* —— 6 项目（共享）—— */
    html += groupOpen('projects', '项目', '所有版本共享', 'shared') + projectsHTML() + groupClose();

    /* —— 7 荣誉证书（共享）—— */
    html += groupOpen('honors', '荣誉证书', '所有版本共享', 'shared') + honorsHTML() + groupClose();

    /* —— 分享与导出（C12 保留）—— */
    html += shareHTML();
    /* —— 数据源信息区（C11）—— */
    html += '<div class="admin-card source-info" id="sourceInfo">' +
      '<div class="card-head"><h2>数据源信息</h2><button class="mini-btn" id="sourceInfoRefresh">刷新</button></div>' +
      '<div class="info-grid" id="sourceInfoBody"><div class="info-empty">读取中…</div></div></div>';
    /* —— 备份与回滚（C8/C9）—— */
    html += '<div class="admin-card backup-panel" id="backupPanel">' +
      '<div class="card-head"><h2>备份与回滚</h2><button class="mini-btn" id="backupRefresh">刷新</button></div>' +
      '<p class="form-hint">每次保存前自动备份当前版本，保留最近 10 版。回滚会先备份当前文件再覆盖，未保存的编辑将丢失。</p>' +
      '<div class="backup-list" id="backupList"><div class="info-empty">读取中…</div></div></div>';
    return html;
  }

  /* 头像上传（C12 保留） */
  function avatarHTML() {
    var b = DATA.base || {};
    return '<div class="form-row"><label>个人头像</label><div class="avatar-row">' +
      '<div id="avatarPreview" class="avatar-preview">' +
      (b.avatar ? '<img src="' + esc(b.avatar) + '" alt="头像">' : esc(((b.name || '?') + '').charAt(0))) +
      '</div><div class="avatar-side"><input type="file" id="avatarFile" accept="image/*">' +
      '<p class="avatar-hint">支持 JPG/PNG/GIF/WebP，限 2MB。上传后点「保存全部」生效。</p>' +
      '<button class="mini-btn avatar-remove" id="avatarRemoveBtn">移除头像</button></div></div></div>';
  }

  /* 主打项目下拉（版本专属字段） */
  function featuredProjectHTML(v) {
    var projects = (DATA.base && DATA.base.projects) || [];
    var cur = null;
    projects.forEach(function (p) { if (p.id === v.featuredProject) cur = p; });
    var label = cur ? cur.title : '未选择';
    var options = projects.map(function (p, i) {
      var pid = p.id || ('p' + i);
      return '<div class="bb-select-option' + (pid === v.featuredProject ? ' selected' : '') + '" role="option" data-value="' + esc(pid) + '" data-label="' + esc(p.title) + '">' + esc(p.title) + '</div>';
    }).join('');
    var hiddenOpts = projects.map(function (p, i) {
      var pid = p.id || ('p' + i);
      return '<option value="' + esc(pid) + '"' + (pid === v.featuredProject ? ' selected' : '') + '>' + esc(p.title) + '</option>';
    }).join('');
    return '<div class="form-row"><label>主打项目（featuredProject）</label><div class="bb-select" id="featuredProjectWrap">' +
      '<button type="button" class="bb-select-trigger" id="ver_featuredProject_trigger" aria-haspopup="listbox" aria-expanded="false">' +
      '<span class="bb-select-value" id="ver_featuredProject_label">' + esc(label) + '</span>' +
      '<svg class="bb-select-arrow" width="12" height="12" viewBox="0 0 12 12"><path d="M2 4 L6 8 L10 4" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
      '</button><div class="bb-select-panel" id="ver_featuredProject_panel" role="listbox" hidden>' + options + '</div>' +
      '<select id="ver_featuredProject" hidden>' + hiddenOpts + '</select></div></div>';
  }

  /* 工作经历（共享）：公共字段 + 经历段列表 */
  function experienceHTML() {
    var b = DATA.base;
    if (!b.experience || !b.experience.length) {
      /* 用户验收调整：编辑区不再提供「并行说明」（parallel）输入，新建经历段时也不写该字段；
         已有数据里的 parallel 原样保留（主站与预览均不渲染，向后兼容） */
      b.experience = [{ company: '', role: '', period: '', location: '', scope: '', projects: [] }];
    }
    var html = '<div id="experienceEditor" class="experience-editor">';
    b.experience.forEach(function (exp, ei) {
      var prefix = ei === 0 ? 'exp_' : 'exp_' + ei + '_';
      html += '<div class="sub-card exp-edit" data-ei="' + ei + '">';
      if (b.experience.length > 1) html += '<div class="sub-head"><span>工作经历 ' + (ei + 1) + '</span></div>';
      html += '<div class="form-grid">' +
        row('公司', prefix + 'company', 'base.experience.' + ei + '.company', exp.company) +
        row('职位', prefix + 'role', 'base.experience.' + ei + '.role', exp.role) +
        row('时间段', prefix + 'period', 'base.experience.' + ei + '.period', exp.period) +
        row('地点', prefix + 'location', 'base.experience.' + ei + '.location', exp.location) +
        row('服务范围', prefix + 'scope', 'base.experience.' + ei + '.scope', exp.scope) +
        '</div>';
      var projs = exp.projects || [];
      html += projs.map(function (p, pi) {
        var path = 'base.experience.' + ei + '.projects.' + pi;
        var pid = 'exp_' + pi + '_';
        return '<div class="sub-card exp-project-edit" data-ei="' + ei + '" data-pi="' + pi + '">' +
          '<div class="sub-head"><span>经历段 ' + (pi + 1) + '</span>' +
          '<button class="mini-btn del del-exp-project" data-del-exp="' + pi + '" data-ei="' + ei + '">删除此段</button></div>' +
          '<div class="form-grid">' +
          row('段标题', pid + 'title', path + '.title', p.title) +
          row('时间段', pid + 'period', path + '.period', p.period) +
          '</div>' +
          row('技术栈', pid + 'stack', path + '.stack', p.stack) +
          rowTA('要点（每行一条：标签|内容）', pid + 'items', path + '.items',
            (p.items || []).map(function (it) { return (it.label || '') + '|' + (it.text || ''); }).join('\n'), 'items', 4) +
          '</div>';
      }).join('');
      html += '<button class="mini-btn add" id="' + (ei === 0 ? 'addExpProject' : 'addExpProject' + ei) + '" data-add-exp="' + ei + '">+ 添加经历段</button>';
      html += '</div>';
    });
    html += '</div>';
    return html;
  }

  /* 教育（共享） */
  function educationHTML() {
    var b = DATA.base;
    if (!b.education) b.education = [];
    var html = '<div id="educationEditor" class="education-editor">';
    html += b.education.map(function (e, ei) {
      return '<div class="sub-card edu-edit" data-ei="' + ei + '">' +
        '<div class="sub-head"><span>教育经历 ' + (ei + 1) + '</span>' +
        '<button class="mini-btn del del-edu" data-del-edu="' + ei + '">删除</button></div>' +
        '<div class="form-grid">' +
        row('学校', 'edu_' + ei + '_school', 'base.education.' + ei + '.school', e.school) +
        row('时间段', 'edu_' + ei + '_period', 'base.education.' + ei + '.period', e.period) +
        '</div>' +
        row('详情', 'edu_' + ei + '_detail', 'base.education.' + ei + '.detail', e.detail) +
        row('附加', 'edu_' + ei + '_extra', 'base.education.' + ei + '.extra', e.extra) +
        '</div>';
    }).join('');
    html += '</div>';
    html += '<button class="mini-btn add" id="addEdu" data-add-edu="1">+ 添加教育条目</button>';
    return html;
  }

  /* 技能（共享，分组编辑） */
  function skillsHTML() {
    var b = DATA.base;
    if (!b.skills || typeof b.skills !== 'object') b.skills = {};
    var keys = Object.keys(b.skills);
    var html = '<div id="skillsEditor" class="skills-editor">';
    html += keys.map(function (name, gi) {
      return '<div class="sub-card skill-group-edit skill-edit" data-gi="' + gi + '">' +
        '<div class="sub-head"><span>技能分组 ' + (gi + 1) + '</span>' +
        '<button class="mini-btn del del-skill-group" data-del-skill="' + gi + '">删除分组</button></div>' +
        '<div class="form-row"><label>分组名</label>' +
        '<input type="text" class="skill-name skill-group-name" id="skill_name_' + gi + '" data-skill-name="' + gi + '" data-gi="' + gi + '" value="' + esc(name) + '"></div>' +
        '<div class="form-row"><label>技能条目（每行一条）</label>' +
        '<textarea class="skill-items" id="skill_items_' + gi + '" data-skill-items="' + gi + '" data-gi="' + gi + '" rows="3">' + esc((b.skills[name] || []).join('\n')) + '</textarea></div>' +
        '</div>';
    }).join('');
    html += '</div>';
    html += '<button class="mini-btn add" id="addSkillGroup" data-add-skill="1">+ 添加技能分组</button>';
    return html;
  }

  /* 项目（共享） */
  function projectsHTML() {
    var b = DATA.base;
    if (!b.projects) b.projects = [];
    return b.projects.map(function (p, pi) {
      var path = 'base.projects.' + pi;
      return '<div class="sub-card project-edit" data-pi="' + pi + '">' +
        '<div class="sub-head"><span>个人项目 ' + (pi + 1) + '</span></div>' +
        '<div class="form-grid">' +
        row('项目标题', 'proj_' + pi + '_title', path + '.title', p.title) +
        row('徽章', 'proj_' + pi + '_badge', path + '.badge', p.badge) +
        '</div>' +
        row('链接', 'proj_' + pi + '_link', path + '.link', p.link) +
        rowTA('项目描述', 'proj_' + pi + '_desc', path + '.desc', p.desc, 'text', 2) +
        rowTA('要点（每行一条）', 'proj_' + pi + '_items', path + '.items', (p.items || []).join('\n'), 'lines', 3) +
        rowTA('技术栈（每行一条）', 'proj_' + pi + '_stack', path + '.stack', (p.stack || []).join('\n'), 'lines', 2) +
        '</div>';
    }).join('');
  }

  /* 荣誉证书（共享） */
  function honorsHTML() {
    var b = DATA.base;
    return rowTA('证书（每行一条）', 'base_certs', 'base.certs', (b.certs || []).join('\n'), 'lines', 3) +
      rowTA('荣誉（每行一条）', 'base_honors', 'base.honors', (b.honors || []).join('\n'), 'lines', 3);
  }

  /* 分享与导出（C12 保留） */
  function shareHTML() {
    var vers = DATA.versions;
    var verKeys = Object.keys(vers);
    return '<div class="admin-card share-card" id="shareCard"><h2>分享与导出</h2>' +
      '<p class="form-hint">把对应版本的链接发给不同的人，或导出独立 HTML 文件离线分享。</p>' +
      verKeys.map(function (k) {
        return '<div class="share-item"><div><div class="share-label">' + esc(vers[k].label || k) + '（' + esc(vers[k].title || '') + '）</div>' +
          '<div class="url">' + esc(location.origin + '/' + k) + '</div></div>' +
          '<div class="actions"><button class="mini-btn" data-copy="' + esc(k) + '">复制链接</button>' +
          '<button class="mini-btn accent" data-export="' + esc(k) + '">导出 HTML</button>' +
          '<a class="mini-btn" href="/' + esc(k) + '" target="_blank" rel="noopener">预览</a></div></div>';
      }).join('') + '</div>';
  }

  /* ============ 编辑器渲染入口 ============ */
  function renderEditor() {
    if (!DATA) { renderLogin(); return; }
    try {
      root.innerHTML = editorHTML();
    } catch (e) {
      renderFatal('编辑器渲染失败：' + e.message);
      return;
    }
    bindEditorEvents();
    renderPreview();
    renderSourceInfo();
    renderBackupList();
    bindChrome(null);
    if (SOURCE_INFO === null) loadSourceInfo();
    if (BACKUPS === null) loadBackups();
  }

  /* ============ A4 白纸预览（C3 / C5）============ */
  function paperSection(key, title, inner) {
    return '<section class="paper-sec paper-block" data-sec="' + key + '">' +
      '<h2 class="paper-sec-title">' + esc(title) + '</h2>' +
      (inner || '<div class="paper-empty">（暂无内容）</div>') +
      '</section>';
  }

  /* 预览 9 区块：头像 / 姓名 / 基本信息 / 个人优势 / 工作经历 / 教育 / 技能 / 项目 / 荣誉证书
     所有用户文本一律 esc 转义（C14） */
  function paperHTML() {
    var b = DATA.base || {};
    var v = (DATA.versions && DATA.versions[curVer]) || {};
    var html = '';

    /* —— 区块 1-3：头像 / 姓名 / 基本信息 —— */
    var avatar = b.avatar
      ? '<img src="' + esc(b.avatar) + '" alt="头像">'
      : esc(((b.name || '?') + '').charAt(0));
    var meta = [];
    if (b.workYears) {
      /* workYears 可能已含「工作经验」字样（如「9 年工作经验 · 8 年技术研发」），避免重复拼接 */
      var wy = String(b.workYears);
      meta.push(esc(wy) + (/经验/.test(wy) ? '' : '工作经验'));
    }
    if (v.title) meta.push('求职意向：' + esc(v.title));
    if (b.city) meta.push('期望城市：' + esc(b.city));
    var contact = [];
    if (b.phone) contact.push(esc(b.phone));
    if (b.email) contact.push(esc(b.email));
    if (b.wechat) contact.push('微信：' + esc(b.wechat));
    var basicInner = '';
    if (meta.length) basicInner += '<div class="paper-meta">' + meta.join(' · ') + '</div>';
    if (contact.length) basicInner += '<div class="paper-contact">' + contact.join(' · ') + '</div>';
    if (!basicInner) basicInner = '<div class="paper-empty">（暂无基本信息）</div>';
    html += '<div class="paper-head">' +
      '<div class="paper-avatar paper-block" data-sec="avatar">' + avatar + '</div>' +
      '<div class="paper-head-main">' +
      '<h1 class="paper-name paper-block" data-sec="name">' + esc(b.name || '未命名') + '</h1>' +
      '<div class="paper-basic paper-block" data-sec="basic">' + basicInner + '</div>' +
      '</div></div>';

    /* —— 区块 4：个人优势（简介 + 优势列表）—— */
    var advs = (v.advantages || []).map(function (a) {
      return '<li><strong>' + esc(a.title || '') + '</strong>' + (a.text ? '：' + esc(a.text) : '') + '</li>';
    }).join('');
    var advInner = '';
    if (v.summary) advInner += '<p class="paper-summary">' + esc(v.summary) + '</p>';
    if (advs) advInner += '<ul class="paper-adv">' + advs + '</ul>';
    html += paperSection('advantages', '个人优势', advInner);

    /* —— 区块 5：工作经历 —— */
    var expInner = ((b.experience || []).map(function (e) {
      var projs = (e.projects || []).map(function (p) {
        var items = (p.items || []).map(function (it) {
          return '<li><strong>' + esc(it.label || '') + '</strong>' + (it.text ? '：' + esc(it.text) : '') + '</li>';
        }).join('');
        return '<div class="paper-proj">' +
          '<div class="paper-row-head"><strong>' + esc(p.title || '') + '</strong><span>' + esc(p.period || '') + '</span></div>' +
          (p.stack ? '<div class="paper-stack">' + esc(p.stack) + '</div>' : '') +
          (items ? '<ul class="paper-items">' + items + '</ul>' : '') +
          '</div>';
      }).join('');
      var subs = [esc(e.role || ''), esc(e.location || ''), esc(e.scope || '')].filter(function (x) { return x; }).join(' · ');
      return '<div class="paper-exp">' +
        '<div class="paper-row-head"><strong>' + esc(e.company || '') + '</strong><span>' + esc(e.period || '') + '</span></div>' +
        (subs ? '<div class="paper-sub">' + subs + '</div>' : '') +
        projs + '</div>';
    }).join(''));
    html += paperSection('experience', '工作经历', expInner);

    /* —— 区块 6：教育 —— */
    var eduInner = ((b.education || []).map(function (e) {
      var subs = [esc(e.detail || ''), esc(e.extra || '')].filter(function (x) { return x; }).join(' · ');
      return '<div class="paper-edu">' +
        '<div class="paper-row-head"><strong>' + esc(e.school || '') + '</strong><span>' + esc(e.period || '') + '</span></div>' +
        (subs ? '<div class="paper-sub">' + subs + '</div>' : '') +
        '</div>';
    }).join(''));
    html += paperSection('education', '教育', eduInner);

    /* —— 区块 7：技能 —— */
    var skills = b.skills || {};
    var skillInner = Object.keys(skills).map(function (g) {
      return '<div class="paper-skill-row"><span class="paper-skill-name">' + esc(g) + '</span>' +
        '<span class="paper-skill-items">' + esc((skills[g] || []).join('、')) + '</span></div>';
    }).join('');
    html += paperSection('skills', '技能', skillInner);

    /* —— 区块 8：项目 —— */
    var projInner = ((b.projects || []).map(function (p) {
      return '<div class="paper-proj-block">' +
        '<div class="paper-row-head"><strong>' + esc(p.title || '') + '</strong>' + (p.badge ? '<span>' + esc(p.badge) + '</span>' : '') + '</div>' +
        (p.desc ? '<div class="paper-summary">' + esc(p.desc) + '</div>' : '') +
        (p.items && p.items.length ? '<ul class="paper-items">' + p.items.map(function (it) { return '<li>' + esc(it) + '</li>'; }).join('') + '</ul>' : '') +
        (p.stack && p.stack.length ? '<div class="paper-stack">' + esc(p.stack.join(' / ')) + '</div>' : '') +
        (p.link ? '<div class="paper-link">' + esc(p.link) + '</div>' : '') +
        '</div>';
    }).join(''));
    html += paperSection('projects', '项目', projInner);

    /* —— 区块 9：荣誉证书 —— */
    var honors = (b.certs || []).concat(b.honors || []);
    var honorInner = honors.length
      ? '<ul class="paper-honor">' + honors.map(function (h) { return '<li>' + esc(h) + '</li>'; }).join('') + '</ul>'
      : '';
    html += paperSection('honors', '荣誉证书', honorInner);

    return html;
  }

  /* 渲染预览：渲染异常时保留上一版预览并提示，不白屏（C3 失败行为） */
  function renderPreview() {
    var paper = $('paper');
    var inner = $('paperInner');
    if (!paper || !inner || !DATA) return;
    try {
      inner.innerHTML = paperHTML();
      fitPaper();
    } catch (e) {
      showToast('预览渲染失败：' + e.message, 'err');
    }
  }

  function schedulePreview() {
    if (previewTimer) clearTimeout(previewTimer);
    previewTimer = setTimeout(function () {
      previewTimer = null;
      renderPreview();
    }, 30); // 远小于 C3 要求的 300ms
  }

  /* A4 白纸自适应：白纸保持 210:297 比例，内容按需等比缩放到一页内。
     先按白纸内容宽度量出自然高度 H0；若 H0 > 可用高度，取缩放 s = sqrt(可用高/H0)，
     同时把内容布局宽度放大到 1/s（缩放后视觉宽度正好铺满纸面）。 */
  function fitPaper() {
    var paper = $('paper');
    var inner = $('paperInner');
    if (!paper || !inner) return;
    var badge = $('previewScale');
    /* 实际大小模式：白纸保持 A4 宽度、随内容高度伸展（长页可滚动阅读），内容不缩放 */
    if (paperZoom === 'actual') {
      paper.classList.add('paper-actual');
      inner.style.transform = '';
      inner.style.width = '';
      if (badge) badge.textContent = '实际大小 · 100%';
      return;
    }
    paper.classList.remove('paper-actual');
    inner.style.transform = '';
    inner.style.width = '';
    var cs = window.getComputedStyle(paper);
    var padTop = parseFloat(cs.paddingTop) || 0;
    var padBottom = parseFloat(cs.paddingBottom) || 0;
    var padLeft = parseFloat(cs.paddingLeft) || 0;
    var padRight = parseFloat(cs.paddingRight) || 0;
    var availH = paper.clientHeight - padTop - padBottom;
    var availW = paper.clientWidth - padLeft - padRight;
    if (availH <= 0 || availW <= 0) return;
    var naturalH = inner.offsetHeight;
    if (!naturalH || naturalH <= 0) return;
    var scale = 1;
    if (naturalH > availH) {
      scale = Math.sqrt(availH / naturalH);
      if (scale < 0.25) scale = 0.25; // 极端长文兜底，避免小到不可读
    }
    if (scale < 1) {
      inner.style.width = (100 / scale).toFixed(4) + '%';
      inner.style.transformOrigin = 'top left';
      inner.style.transform = 'scale(' + scale.toFixed(4) + ')';
      /* 二次校正：布局宽度变化后重新量一次，保证缩放后高度不超页 */
      var h2 = inner.offsetHeight;
      if (h2 && h2 * scale > availH + 0.5) {
        var fix = scale * (availH / (h2 * scale));
        if (fix > 0.25) {
          scale = fix;
          inner.style.width = (100 / scale).toFixed(4) + '%';
          inner.style.transform = 'scale(' + scale.toFixed(4) + ')';
        }
      }
    }
    if (badge) badge.textContent = scale < 0.999 ? '适应 A4 · ' + Math.round(scale * 100) + '%' : 'A4 · 100%';
  }

  /* ============ 编辑器事件绑定 ============ */
  function bindEditorEvents() {
    var editPane = $('editPane');
    if (editPane) {
      editPane.addEventListener('input', onEditInput);
      editPane.addEventListener('change', onEditInput);
      editPane.addEventListener('click', onEditClick);
    }
    /* 四版本切换（C4） */
    qsa('.ver-tab[data-ver]').forEach(function (t) {
      t.onclick = function () {
        var k = t.getAttribute('data-ver');
        if (!DATA.versions[k] || k === curVer) return;
        curVer = k;
        renderEditor();
      };
    });
    /* 主打项目下拉（版本专属） */
    initCustomSelect('ver_featuredProject', function (val) {
      if (!DATA.versions[curVer]) return;
      DATA.versions[curVer].featuredProject = val;
      markDirty();
      schedulePreview();
      scheduleDraft();
    });
    bindAvatar();
    var saveBtn = $('saveBtn');
    if (saveBtn) saveBtn.onclick = saveAll;
    var siRefresh = $('sourceInfoRefresh');
    if (siRefresh) siRefresh.onclick = function () { loadSourceInfo(); };
    var bkRefresh = $('backupRefresh');
    if (bkRefresh) bkRefresh.onclick = function () { loadBackups(); };
    var siJump = $('sourceInfoJumpBtn');
    if (siJump) siJump.onclick = function () { jumpTo('sourceInfo'); };
    var bkJump = $('backupJumpBtn');
    if (bkJump) bkJump.onclick = function () { jumpTo('backupPanel'); };
    /* 预览缩放切换：默认「适应 A4 一页」，可切到「实际大小」长页阅读 */
    var zoomBtn = $('paperZoomBtn');
    if (zoomBtn) zoomBtn.onclick = function () {
      paperZoom = paperZoom === 'fit' ? 'actual' : 'fit';
      zoomBtn.textContent = paperZoom === 'fit' ? '实际大小' : '适应 A4';
      renderPreview();
    };
    var draftRestore = $('draftRestoreBtn');
    if (draftRestore) draftRestore.onclick = restoreDraft;
    var draftDiscard = $('draftDiscardBtn');
    if (draftDiscard) draftDiscard.onclick = discardDraft;
    var backupList = $('backupList');
    if (backupList) backupList.onclick = onBackupClick;
  }

  /* 滚动左栏到指定卡片（数据源信息 / 备份面板） */
  function jumpTo(id) {
    var el = $(id);
    if (!el) return;
    if (el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
  }

  /* 输入事件：把表单值同步进内存 DATA → 重渲染预览 + 草稿（C3 / C10） */
  function onEditInput(e) {
    var el = e.target;
    if (!el || el.nodeType !== 1) return;
    if (el.hasAttribute('data-skill-name') || el.hasAttribute('data-skill-items')) {
      collectSkills();
    } else {
      var bind = el.getAttribute('data-bind');
      if (!bind) return;
      applyBind(el, bind, el.getAttribute('data-kind') || 'text');
    }
    markDirty();
    schedulePreview();
    scheduleDraft();
  }

  function applyBind(el, bind, kind) {
    var value;
    if (kind === 'lines') value = splitLines(el.value);
    else if (kind === 'pairs') value = parsePairs(el.value, 'title');
    else if (kind === 'items') value = parsePairs(el.value, 'label');
    else value = el.value;
    if (bind.indexOf('ver.') === 0) {
      var key = bind.slice(4);
      if (!DATA.versions[curVer]) return;
      DATA.versions[curVer][key] = value;
      return;
    }
    setByPath(DATA, bind, value);
  }

  /* 技能分组：从 DOM 收集全部组（保持 DOM 顺序） */
  function collectSkills() {
    var skills = {};
    qsa('.skill-edit').forEach(function (g) {
      var nameEl = g.querySelector('.skill-name');
      var itemsEl = g.querySelector('.skill-items');
      if (!nameEl || !itemsEl) return;
      var name = nameEl.value.trim() || '未命名';
      skills[name] = splitLines(itemsEl.value);
    });
    DATA.base.skills = skills;
  }

  /* 结构增删（技能分组 / 经历段 / 教育条目）：改数据后整块重渲染并保持左栏滚动位置 */
  function onEditClick(e) {
    var el = e.target;
    if (!el || el.nodeType !== 1) return;
    var t = el.closest ? el.closest('[data-add-skill],[data-add-exp],[data-add-edu],[data-del-skill],[data-del-exp],[data-del-edu]') : null;
    if (!t) return;
    if (t.hasAttribute('data-add-skill')) { addSkillGroup(); return; }
    if (t.hasAttribute('data-add-exp')) { addExpProject(parseInt(t.getAttribute('data-add-exp'), 10) || 0); return; }
    if (t.hasAttribute('data-add-edu')) { addEdu(); return; }
    if (t.hasAttribute('data-del-skill')) { delSkillGroup(parseInt(t.getAttribute('data-del-skill'), 10)); return; }
    if (t.hasAttribute('data-del-exp')) { delExpProject(parseInt(t.getAttribute('data-ei'), 10) || 0, parseInt(t.getAttribute('data-del-exp'), 10)); return; }
    if (t.hasAttribute('data-del-edu')) { delEdu(parseInt(t.getAttribute('data-del-edu'), 10)); return; }
  }
  function addSkillGroup() {
    var keys = Object.keys(DATA.base.skills || {});
    DATA.base.skills['新分组 ' + (keys.length + 1)] = [];
    afterStructureChange();
  }
  function delSkillGroup(gi) {
    var keys = Object.keys(DATA.base.skills || {});
    if (isNaN(gi) || keys[gi] == null) return;
    delete DATA.base.skills[keys[gi]];
    afterStructureChange();
  }
  function addExpProject(ei) {
    var exp = (DATA.base.experience || [])[ei];
    if (!exp) return;
    if (!exp.projects) exp.projects = [];
    exp.projects.push({ title: '新经历段', period: '', stack: '', items: [] });
    afterStructureChange();
  }
  function delExpProject(ei, pi) {
    var exp = (DATA.base.experience || [])[ei];
    if (!exp || !exp.projects || isNaN(pi)) return;
    exp.projects.splice(pi, 1);
    afterStructureChange();
  }
  function addEdu() {
    if (!DATA.base.education) DATA.base.education = [];
    DATA.base.education.push({ school: '', period: '', detail: '', extra: '' });
    afterStructureChange();
  }
  function delEdu(ei) {
    if (!DATA.base.education || isNaN(ei)) return;
    DATA.base.education.splice(ei, 1);
    afterStructureChange();
  }
  function afterStructureChange() {
    markDirty();
    var pane = $('editPane');
    var top = pane ? pane.scrollTop : 0;
    renderEditor();
    var pane2 = $('editPane');
    if (pane2) pane2.scrollTop = top;
    scheduleDraft();
  }

  /* 头像上传（C12 保留） */
  function bindAvatar() {
    var avatarFile = $('avatarFile');
    if (avatarFile) {
      avatarFile.onchange = function () {
        var file = avatarFile.files && avatarFile.files[0];
        if (!file) return;
        if (file.size > 2 * 1024 * 1024) { showToast('图片不能超过 2MB', 'err'); return; }
        var reader = new FileReader();
        reader.onload = function () {
          fetch('/api/upload', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data: reader.result }) })
            .then(function (r) { return r.json(); })
            .then(function (res) {
              if (res && res.ok) {
                DATA.base.avatar = res.path;
                var prev = $('avatarPreview');
                if (prev) prev.innerHTML = '<img src="' + esc(res.path) + '" alt="头像">';
                markDirty();
                schedulePreview();
                scheduleDraft();
                setSaveStatus('头像已上传，请点「保存全部」生效', 'warn');
              } else {
                showToast((res && res.error) || '上传失败', 'err');
              }
            })
            .catch(function () { showToast('上传失败，请重试', 'err'); });
        };
        reader.readAsDataURL(file);
      };
    }
    var avatarRemove = $('avatarRemoveBtn');
    if (avatarRemove) {
      avatarRemove.onclick = function () {
        DATA.base.avatar = '';
        var prev = $('avatarPreview');
        if (prev) prev.innerHTML = esc(((DATA.base.name || '?') + '').charAt(0));
        markDirty();
        schedulePreview();
        scheduleDraft();
      };
    }
  }

  function markDirty() { dirty = true; }

  function setSaveStatus(text, type) {
    var st = $('saveStatus');
    if (!st) return;
    st.textContent = text || '';
    st.className = 'save-status' + (type ? ' ' + type : '');
  }

  /* ============ 数据源信息区（C11）============ */
  function loadSourceInfo() {
    var token = ++SOURCE_TOKEN;
    SOURCE_INFO = null;
    renderSourceInfo();
    fetch('/api/source-info')
      .then(function (r) { return r.json(); })
      .then(function (res) { return (res && res.ok && res.data) ? res.data : false; })
      .catch(function () { return false; })
      .then(function (data) {
        if (token !== SOURCE_TOKEN) return; // 丢弃过期响应
        SOURCE_INFO = data;
        renderSourceInfo();
      });
  }
  function infoItem(label, value) {
    return '<div class="info-item"><span class="info-label">' + esc(label) + '</span>' +
      '<span class="info-value">' + value + '</span></div>';
  }
  function renderSourceInfo() {
    var box = $('sourceInfoBody');
    if (!box) return;
    if (SOURCE_INFO === null) { box.innerHTML = '<div class="info-empty">读取中…</div>'; return; }
    if (SOURCE_INFO === false) { box.innerHTML = '<div class="info-empty">读取失败（数据源信息不可用，不影响编辑）</div>'; return; }
    var d = SOURCE_INFO || {};
    var st = d.stats || {};
    var bk = d.backups || {};
    var statsText = (st.versions != null ? st.versions : '—') + ' 个版本 · ' +
      (st.skillGroups != null ? st.skillGroups : '—') + ' 个技能组 · ' +
      (st.projects != null ? st.projects : '—') + ' 个项目';
    var bkText = (bk.count != null ? bk.count : '—') + ' 份' + (bk.latest ? ' · 最近 ' + fmtTime(bk.latest) : '');
    box.innerHTML =
      infoItem('文件路径', esc(d.path || 'data/resume.json')) +
      infoItem('文件大小', esc(fmtSize(d.size))) +
      infoItem('最后更新', esc(fmtTime(d.mtime))) +
      infoItem('结构统计', esc(statsText)) +
      infoItem('备份状态', esc(bkText));
  }

  /* ============ 备份列表与回滚（C8 / C9）============ */
  function loadBackups() {
    var token = ++BACKUP_TOKEN;
    BACKUPS = null;
    renderBackupList();
    fetch('/api/backups')
      .then(function (r) { return r.json(); })
      .then(function (res) { return (res && res.ok && Array.isArray(res.data)) ? res.data : false; })
      .catch(function () { return false; })
      .then(function (data) {
        if (token !== BACKUP_TOKEN) return;
        BACKUPS = data;
        renderBackupList();
      });
  }
  function renderBackupList() {
    var box = $('backupList');
    if (!box) return;
    if (BACKUPS === null) { box.innerHTML = '<div class="info-empty">读取中…</div>'; return; }
    if (BACKUPS === false) { box.innerHTML = '<div class="info-empty">读取失败（备份列表不可用，不影响编辑）</div>'; return; }
    if (!BACKUPS.length) { box.innerHTML = '<div class="info-empty">暂无备份，保存后自动生成</div>'; return; }
    var list = BACKUPS.slice(0, 10);
    /* 按修改时间倒序（后端已排序，前端再兜底一次） */
    list.sort(function (a, b) {
      var ta = new Date(a && a.mtime).getTime() || 0;
      var tb = new Date(b && b.mtime).getTime() || 0;
      return tb - ta;
    });
    box.innerHTML = list.map(function (b) {
      var name = (b && b.name) || '';
      return '<div class="backup-item" data-name="' + esc(name) + '">' +
        '<div class="backup-main"><span class="backup-time">' + esc(fmtTime(b.mtime)) + '</span>' +
        '<span class="backup-size">' + esc(fmtSize(b.size)) + '</span>' +
        '<span class="backup-name">' + esc(name) + '</span></div>' +
        '<div class="backup-actions">' +
        '<button class="mini-btn backup-restore" data-restore="' + esc(name) + '">回滚</button>' +
        '<span class="backup-confirm" hidden><span class="backup-confirm-text">确认回滚到此版本？</span>' +
        '<button class="mini-btn accent backup-confirm-btn" data-restore-confirm="' + esc(name) + '">确认回滚</button>' +
        '<button class="mini-btn backup-cancel" data-restore-cancel="1">取消</button></span>' +
        '</div></div>';
    }).join('');
  }
  function onBackupClick(e) {
    var el = e.target;
    if (!el || el.nodeType !== 1) return;
    var row = el.closest ? el.closest('.backup-item') : null;
    if (!row) return;
    var confirmBox = row.querySelector('.backup-confirm');
    var restoreBtn = row.querySelector('[data-restore]');
    if (el.closest('[data-restore]')) {
      /* 内联二次确认（禁止原生 confirm） */
      if (confirmBox) confirmBox.hidden = false;
      if (restoreBtn) restoreBtn.hidden = true;
      return;
    }
    if (el.closest('[data-restore-cancel]')) {
      if (confirmBox) confirmBox.hidden = true;
      if (restoreBtn) restoreBtn.hidden = false;
      return;
    }
    var confirmBtn = el.closest('[data-restore-confirm]');
    if (confirmBtn) { doRestore(confirmBtn.getAttribute('data-restore-confirm')); }
  }
  function doRestore(name) {
    if (!name || RESTORING) return;
    RESTORING = true;
    showToast('正在回滚…');
    fetch('/api/restore', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: name }) })
      .then(function (r) { return r.json().then(function (res) { return { status: r.status, res: res }; }); })
      .then(function (o) {
        if (o.status === 401) { renderLogin('登录已过期，请重新登录', 'err'); return; }
        if (o.res && o.res.ok) {
          showToast('已回滚到备份：' + name);
          return reloadData();
        }
        showToast((o.res && o.res.error) || ('回滚失败（HTTP ' + o.status + '）'), 'err');
      })
      .catch(function () { showToast('网络错误，回滚失败', 'err'); })
      .then(function () {
        RESTORING = false;
        loadSourceInfo();
        loadBackups();
      });
  }
  /* 回滚成功后重新拉取完整数据（内存与文件保持一致） */
  function reloadData() {
    return fetch('/api/data/full')
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d || !d.base || !d.versions) throw new Error('数据结构不完整');
        DATA = d;
        var keys = Object.keys(DATA.versions);
        if (!DATA.versions[curVer]) curVer = keys[0] || 'ai';
        clearDraft();
        dirty = false;
        renderEditor();
      })
      .catch(function () { showToast('数据刷新失败，请手动刷新页面', 'err'); });
  }

  /* ============ 保存（C7）============ */
  function saveAll() {
    if (SAVING || !DATA) return;
    SAVING = true;
    var btn = $('saveBtn');
    if (btn) { btn.disabled = true; btn.textContent = '保存中…'; }
    setSaveStatus('保存中…', '');
    var payload = { base: DATA.base, versions: DATA.versions, en: DATA.en || null };
    fetch('/api/save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      .then(function (r) {
        return r.json().then(function (res) { return { status: r.status, res: res }; }).catch(function () { return { status: r.status, res: null }; });
      })
      .then(function (o) {
        if (o.status === 401) { renderLogin('登录已过期，请重新登录', 'err'); return; }
        if (o.res && o.res.ok) {
          dirty = false;
          clearDraft();
          var now = new Date();
          setSaveStatus('已保存 ' + pad2(now.getHours()) + ':' + pad2(now.getMinutes()), 'ok');
          showToast('保存成功，已自动备份上一版');
          loadSourceInfo();
          loadBackups();
        } else {
          /* 失败时保留内存编辑内容，只提示错误（C7 失败行为） */
          var msg = (o.res && o.res.error) || ('保存失败（HTTP ' + o.status + '）');
          setSaveStatus(msg, 'err');
          showToast(msg, 'err');
        }
      })
      .catch(function () {
        setSaveStatus('网络错误，请重试', 'err');
        showToast('网络错误，请重试', 'err');
      })
      .then(function () {
        SAVING = false;
        var b = $('saveBtn');
        if (b) { b.disabled = false; b.textContent = '保存全部'; }
      });
  }

  /* ============ 草稿自动保留（C10）============ */
  function initDraftSupport() {
    try {
      var probe = '__admin_probe__';
      window.localStorage.setItem(probe, '1');
      window.localStorage.removeItem(probe);
      DRAFT_OK = true;
    } catch (e) {
      DRAFT_OK = false;
    }
  }
  function readDraft() {
    if (!DRAFT_OK) return null;
    var raw = null;
    try { raw = window.localStorage.getItem(DRAFT_KEY); } catch (e) { return null; }
    if (!raw) return null;
    try {
      var d = JSON.parse(raw);
      if (!d || !d.base || !d.versions) throw new Error('结构不完整');
      return d;
    } catch (e2) {
      /* 草稿损坏：忽略并提示（§7 边界） */
      try { window.localStorage.removeItem(DRAFT_KEY); } catch (e3) { /* ignore */ }
      showToast('草稿已损坏，已忽略', 'err');
      return null;
    }
  }
  function scheduleDraft() {
    if (!DRAFT_OK || !DATA) return;
    var st = $('draftState');
    if (st) st.textContent = '草稿保存中…';
    if (draftTimer) clearTimeout(draftTimer);
    draftTimer = setTimeout(function () {
      draftTimer = null;
      writeDraftNow();
    }, 500);
  }
  function writeDraftNow() {
    if (!DRAFT_OK || !DATA) return;
    try {
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify({
        base: DATA.base,
        versions: DATA.versions,
        en: DATA.en || null,
        savedAt: new Date().toISOString()
      }));
      var st = $('draftState');
      var now = new Date();
      if (st) st.textContent = '草稿已自动保存 ' + pad2(now.getHours()) + ':' + pad2(now.getMinutes());
    } catch (e) {
      DRAFT_OK = false;
      var st2 = $('draftState');
      if (st2) st2.textContent = '草稿不可用（本地存储被禁用）';
      if (!DRAFT_WARNED) { DRAFT_WARNED = true; showToast('本地存储不可用，草稿不会保留', 'err'); }
    }
  }
  function clearDraft() {
    if (draftTimer) { clearTimeout(draftTimer); draftTimer = null; }
    DRAFT = null;
    try { window.localStorage.removeItem(DRAFT_KEY); } catch (e) { /* ignore */ }
    var banner = $('draftBanner');
    if (banner) banner.hidden = true;
    var st = $('draftState');
    if (st && DRAFT_OK) st.textContent = '草稿自动保存已开启';
  }
  function restoreDraft() {
    if (!DRAFT || !DRAFT.base || !DRAFT.versions) { showToast('草稿已损坏，无法恢复', 'err'); return; }
    DATA = { base: DRAFT.base, versions: DRAFT.versions, en: DRAFT.en || DATA.en || null };
    var keys = Object.keys(DATA.versions);
    if (!DATA.versions[curVer]) curVer = keys[0] || 'ai';
    DRAFT = null;
    dirty = true;
    renderEditor();
    showToast('草稿已恢复（尚未保存）');
    scheduleDraft();
  }
  function discardDraft() {
    clearDraft();
    showToast('草稿已丢弃');
  }

  /* ============ 面试题库渲染（C12 保留）============ */
  function renderInterview() {
    var cats = (IV && IV.categories) || [];
    root.innerHTML = '<div class="admin-wrap">' +
      headerHTML() +
      '<div class="admin-card"><h2>面试题库（' + cats.reduce(function (s, c) { return s + (c.items || []).length; }, 0) + ' 题 · ' + cats.length + ' 分类）</h2>' +
      '<p class="form-hint">每条答案用 rel 绑定简历字段，用 dirs 标记所属方向。简历改动后只提示复核，不自动改写答案。</p>' +
      '<div id="interviewFilter" class="interview-filter">' +
      '<button type="button" class="iv-chip on" data-dir="ALL" aria-pressed="true">全部</button>' +
      '<button type="button" class="iv-chip" data-dir="ai" aria-pressed="false">AI</button>' +
      '<button type="button" class="iv-chip" data-dir="fullstack" aria-pressed="false">全栈</button>' +
      '<button type="button" class="iv-chip" data-dir="erp" aria-pressed="false">ERP</button>' +
      '<button type="button" class="iv-chip" data-dir="pm" aria-pressed="false">PM</button>' +
      '</div>' +
      cats.map(function (c, ci) {
        return '<div class="iv-category" data-ci="' + ci + '">' +
          '<div class="form-grid">' +
          row('分类ID', 'iv_cat_' + ci + '_id', 'iv.category.id', c.id) +
          row('分类名', 'iv_cat_' + ci + '_label', 'iv.category.label', c.label) +
          '</div>' +
          '<div class="iv-items">' + (c.items || []).map(function (it, ii) {
            return '<div class="iv-item-edit" data-ci="' + ci + '" data-ii="' + ii + '">' +
              row('问题', 'iv_q_' + ci + '_' + ii, 'iv.item.q', it.q) +
              rowTA('答案要点（每行一条）', 'iv_a_' + ci + '_' + ii, 'iv.item.a', (it.a || []).join('\n'), 'text', 3) +
              '<div class="form-grid">' +
              row('标签（逗号分隔）', 'iv_tags_' + ci + '_' + ii, 'iv.item.tags', (it.tags || []).join(',')) +
              row('关联简历字段 rel（逗号分隔）', 'iv_rel_' + ci + '_' + ii, 'iv.item.rel', (it.rel || []).join(',')) +
              row('所属方向 dirs（逗号分隔）', 'iv_dirs_' + ci + '_' + ii, 'iv.item.dirs', (it.dirs || []).join(',')) +
              '</div>' +
              '<button class="mini-btn del del-iv-item" data-ci="' + ci + '" data-ii="' + ii + '">删除题目</button>' +
              '</div>';
          }).join('') + '</div>' +
          '<button class="mini-btn add add-iv-item" data-ci="' + ci + '">+ 添加题目</button> ' +
          '<button class="mini-btn del del-iv-cat" data-ci="' + ci + '">删除分类</button>' +
          '</div>';
      }).join('') +
      '<button class="mini-btn add" id="addIvCat">+ 添加分类</button>' +
      '</div>' +
      '<div class="btn-row">' +
      '<button class="btn accent" id="saveInterviewBtn">保存题库</button>' +
      '<button class="btn ghost" id="backResumeBtn">返回简历</button>' +
      '<span id="ivSaveStatus" class="save-status"></span>' +
      '</div>' +
      '</div>';
    bindChrome(collectInterview);
    bindInterviewEvents();
  }

  /* ============ 面试题库事件绑定 ============ */
  function bindInterviewEvents() {
    /* 方向筛选 */
    qsa('.iv-chip').forEach(function (c) {
      c.onclick = function () {
        qsa('.iv-chip').forEach(function (x) { x.classList.remove('on'); x.setAttribute('aria-pressed', 'false'); });
        c.classList.add('on');
        c.setAttribute('aria-pressed', 'true');
        var dir = c.getAttribute('data-dir');
        qsa('.iv-item-edit').forEach(function (item) {
          var dirsInput = item.querySelector('[id^="iv_dirs_"]');
          var dirs = dirsInput ? dirsInput.value.split(',').map(function (s) { return s.trim(); }) : [];
          item.style.display = (dir === 'ALL' || dirs.indexOf(dir) >= 0) ? '' : 'none';
        });
      };
    });
    /* 增删题目/分类 */
    qsa('.add-iv-item').forEach(function (b) {
      b.onclick = function () {
        collectInterview();
        var ci = parseInt(b.getAttribute('data-ci'), 10);
        if (!IV.categories[ci]) return;
        IV.categories[ci].items.push({ id: String(IV.categories[ci].id || 'new').toLowerCase() + '-' + (IV.categories[ci].items.length + 1), q: '新问题', a: [], tags: [], rel: [], dirs: [] });
        renderInterview();
      };
    });
    qsa('.del-iv-item').forEach(function (b) {
      b.onclick = function () {
        collectInterview();
        var ci = parseInt(b.getAttribute('data-ci'), 10);
        var ii = parseInt(b.getAttribute('data-ii'), 10);
        if (!IV.categories[ci]) return;
        IV.categories[ci].items.splice(ii, 1);
        renderInterview();
      };
    });
    qsa('.del-iv-cat').forEach(function (b) {
      b.onclick = function () {
        collectInterview();
        var ci = parseInt(b.getAttribute('data-ci'), 10);
        IV.categories.splice(ci, 1);
        renderInterview();
      };
    });
    var addIvCat = $('addIvCat');
    if (addIvCat) addIvCat.onclick = function () {
      collectInterview();
      IV.categories.push({ id: 'NEW' + (IV.categories.length + 1), label: '新分类', items: [] });
      renderInterview();
    };
    var backResumeBtn = $('backResumeBtn');
    if (backResumeBtn) backResumeBtn.onclick = function () { collectInterview(); curTab = 'resume'; renderEditor(); };
    var saveInterviewBtn = $('saveInterviewBtn');
    if (saveInterviewBtn) saveInterviewBtn.onclick = saveInterview;
  }

  /* 面试题库：从 DOM 收集回 IV（沿用旧实现的字段规则） */
  function collectInterview() {
    if (!IV || !IV.categories) return;
    var cats = [];
    qsa('.iv-category').forEach(function (ce) {
      var ci = parseInt(ce.getAttribute('data-ci'), 10);
      var c = IV.categories[ci] || {};
      c.id = val('iv_cat_' + ci + '_id');
      c.label = val('iv_cat_' + ci + '_label');
      var items = [];
      ce.querySelectorAll('.iv-item-edit').forEach(function (ie) {
        var ii = parseInt(ie.getAttribute('data-ii'), 10);
        var it = (IV.categories[ci] && IV.categories[ci].items[ii]) || {};
        it.q = val('iv_q_' + ci + '_' + ii);
        it.a = lines('iv_a_' + ci + '_' + ii);
        it.tags = val('iv_tags_' + ci + '_' + ii).split(',').map(function (s) { return s.trim(); }).filter(function (x) { return x; });
        it.rel = val('iv_rel_' + ci + '_' + ii).split(',').map(function (s) { return s.trim(); }).filter(function (x) { return x; });
        it.dirs = val('iv_dirs_' + ci + '_' + ii).split(',').map(function (s) { return s.trim(); }).filter(function (x) { return x; });
        items.push(it);
      });
      c.items = items;
      cats.push(c);
    });
    IV.categories = cats;
  }
  function val(id) { var el = $(id); return el ? el.value : ''; }
  function lines(id) { return splitLines(val(id)); }

  /* ============ 访问统计（C12 保留）============ */
  function loadStats() {
    fetch('/api/stats').then(function (r) { return r.json(); }).then(function (res) {
      STATS = res && res.ok ? res.data : false;
      if (curTab === 'stats') renderStats();
    }).catch(function () { STATS = false; if (curTab === 'stats') renderStats(); });
  }
  function num(n) { return STATS ? (+n || 0).toLocaleString('zh-CN') : '—'; }
  function renderStats() {
    if (STATS === null) loadStats();
    var pages = (STATS && STATS.pages) || [], sum = 0, today = 0, l7 = 0, l30 = 0, max = 0;
    pages.forEach(function (p) {
      var t = p.total || 0;
      sum += t; today += p.today || 0; l7 += p.last7 || 0; l30 += p.last30 || 0;
      if (t > max) max = t;
    });
    /* data-label 供移动端 CSS ::before 显示（≤760px 隐藏表头后不再是无标签裸数字） */
    var td = function (v, label) { return '<span class="stats-num" data-label="' + esc(label || '') + '">' + v + '</span>'; };
    var kpi = function (l, v) { return '<div class="stats-kpi"><span class="stats-kpi-label">' + l + '</span><span class="stats-kpi-value">' + v + '</span></div>'; };
    var body = '<div class="stats-empty"><strong>' + (STATS === false ? '统计加载失败' : '统计加载中…') + '</strong></div>';
    if (STATS) {
      body = !sum ? '<div class="stats-empty"><strong>暂无访问数据</strong>有人打开简历页面后，这里会出现各版本的打开次数</div>' :
        '<div class="stats-table"><div class="stats-row stats-row-head"><span>版本</span>' + td('累计') + td('今日') + td('近 7 天') + td('近 30 天') + '<span>占比</span></div>' + pages.map(function (p) {
          var t = p.total || 0;
          return '<div class="stats-row"><span class="stats-ver">' + esc(p.label || p.key) + '</span>' + td(num(t), '累计') + td(num(p.today), '今日') + td(num(p.last7), '近 7 天') + td(num(p.last30), '近 30 天') + '<span class="stats-bar-cell"><span class="stats-bar"><i style="width:' + (t / (max || 1) * 100).toFixed(1) + '%"></i></span><span class="stats-pct">' + (t / (sum || 1) * 100).toFixed(1) + '%</span></span></div>';
        }).join('') + '</div>';
    }
    var upd = STATS ? new Date(STATS.generatedAt).toLocaleString('zh-CN', { hour12: false }).slice(0, 16) : '—';
    root.innerHTML = '<div class="admin-wrap">' + headerHTML() +
      '<div class="admin-card"><h2>访问总览</h2><p class="stats-sub">四个版本页合计 · 每次页面打开计 1 次 · 已过滤爬虫与预取</p><div class="stats-kpi-grid">' + kpi('累计打开', num(sum)) + kpi('今日', num(today)) + kpi('近 7 天', num(l7)) + kpi('近 30 天', num(l30)) + '</div></div>' +
      '<div class="admin-card"><h2>各版本页面</h2>' + body + '<div class="stats-foot"><span>最近更新：' + upd + '</span><button class="mini-btn" id="statsRefreshBtn">刷新数据</button></div></div></div>';
    bindChrome(null);
    var refresh = $('statsRefreshBtn');
    if (refresh) refresh.onclick = loadStats;
  }

  /* ============ 保存面试题库（C12 保留）============ */
  function saveInterview() {
    collectInterview();
    var st = $('ivSaveStatus');
    if (st) st.textContent = '保存中...';
    fetch('/api/interview/save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(IV) })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (res.ok) { if (st) st.textContent = '已保存'; dirty = false; setTimeout(function () { if (st) st.textContent = ''; }, 2000); }
        else { if (st) st.textContent = res.error || '保存失败'; }
      })
      .catch(function () { if (st) st.textContent = '网络错误'; });
  }

  /* ============ 导出独立 HTML（C12 保留）============ */
  function exportHTML(verKey) {
    var ver = DATA.versions[verKey];
    if (!ver) { showToast('版本不存在', 'err'); return; }
    /* 转义 < > & 防止数据中出现 </script> 破坏导出页 */
    var payload = JSON.stringify({ base: DATA.base, version: ver, versionKey: verKey, allVersions: [verKey], en: DATA.en || null })
      .replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
    Promise.all([
      fetch('/index.html').then(function (r) { return r.text(); }),
      fetch('/style.css').then(function (r) { return r.text(); }),
      fetch('/app.js').then(function (r) { return r.text(); }),
      fetch('/gsap.min.js').then(function (r) { return r.text(); }),
      fetch('/ScrollTrigger.min.js').then(function (r) { return r.text(); })
    ]).then(function (parts) {
      var html = parts[0]
        .replace('<link rel="stylesheet" href="/style.css">', function () { return '<style>' + parts[1] + '</style>'; })
        .replace('/*__RESUME_DATA__*/', function () { return 'window.RESUME = ' + payload + ';'; })
        .replace('<script src="/gsap.min.js"></script>', function () { return '<script>' + parts[3] + '</script>'; })
        .replace('<script src="/ScrollTrigger.min.js"></script>', function () { return '<script>' + parts[4] + '</script>'; })
        .replace('<script src="/app.js"></script>', function () { return '<script>' + parts[2] + '</script>'; });
      var blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'resume-' + verKey + '.html';
      a.click();
      URL.revokeObjectURL(a.href);
    }).catch(function () { showToast('导出失败，请重试', 'err'); });
  }
  /* 复制链接 / 导出按钮（编辑区内事件委托，避免重渲染丢失绑定） */
  document.addEventListener('click', function (e) {
    var el = e.target;
    if (!el || el.nodeType !== 1) return;
    var copyBtn = el.closest ? el.closest('[data-copy]') : null;
    if (copyBtn) {
      var k = copyBtn.getAttribute('data-copy');
      var url = location.origin + '/' + k;
      var done = function () {
        copyBtn.textContent = '已复制';
        setTimeout(function () { copyBtn.textContent = '复制链接'; }, 1500);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(done).catch(function () { showToast('复制失败，请手动复制：' + url, 'err'); });
      } else {
        showToast('浏览器不支持自动复制，请手动复制：' + url, 'err');
      }
      return;
    }
    var exportBtn = el.closest ? el.closest('[data-export]') : null;
    if (exportBtn && DATA) { exportHTML(exportBtn.getAttribute('data-export')); }
  });

  /* ============ 启动 ============ */
  initDraftSupport();
  root.addEventListener('input', function () { dirty = true; });
  root.addEventListener('change', function () { dirty = true; });
  /* resize 用 rAF 节流：fitPaper 内部有两次强制同步重排，每次 resize 事件直接调用会抖动 */
  var resizeRaf = 0;
  window.addEventListener('resize', function () {
    if (resizeRaf) return;
    resizeRaf = requestAnimationFrame(function () {
      resizeRaf = 0;
      if (previewTimer) { clearTimeout(previewTimer); previewTimer = null; }
      if (DATA && curTab === 'resume') fitPaper();
    });
  });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { if (DATA && curTab === 'resume') fitPaper(); });
  }
  fetch('/api/check').then(function (r) { return r.json(); }).then(function (res) {
    if (res && res.data && res.data.authed) { loadData(); } else { renderLogin(); }
  }).catch(function () { renderLogin(); });

  window.addEventListener('beforeunload', function (e) { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
})();
