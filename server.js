/* 简历系统服务端 —— 纯 Node.js，无第三方依赖
   启动：node server.js   （默认端口 3000，可用 PORT 环境变量修改）
   管理密码：必须设置环境变量 ADMIN_PASSWORD，禁止使用默认密码 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');

// 读取 .env 文件（如果存在）
const envFile = path.join(__dirname, '.env');
if (fs.existsSync(envFile)) {
  fs.readFileSync(envFile, 'utf8').split('\n').forEach(function (line) {
    line = line.trim();
    if (!line || line.startsWith('#')) return;
    var eq = line.indexOf('=');
    if (eq > 0) {
      var key = line.substring(0, eq).trim();
      var val = line.substring(eq + 1).trim();
      if (!process.env[key]) process.env[key] = val;
    }
  });
}

const PORT = parseInt(process.env.PORT, 10) || 3000;
const HOST = process.env.HOST || '127.0.0.1'; // 默认只监听本地，通过反向代理暴露
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const DATA_FILE = path.join(__dirname, 'data', 'resume.json');
const INTERVIEW_FILE = path.join(__dirname, 'data', 'interview.json');
const STATS_FILE = path.join(__dirname, 'data', 'stats.json');
const PUBLIC_DIR = path.join(__dirname, 'public');
const BACKUP_DIR = path.join(__dirname, 'data', 'backups'); // 简历数据备份目录（C8，不入库）
const BACKUP_KEEP = 10; // 最多保留的备份份数（C8）
const BACKUP_NAME_RE = /^resume-\d{8}-\d{6}\.json$/; // 备份文件名白名单（C9 / C14）

// 安全检查：必须设置强密码
if (!ADMIN_PASSWORD || ADMIN_PASSWORD === 'admin123') {
  console.error('[FATAL] 必须设置环境变量 ADMIN_PASSWORD，且不能为默认密码 admin123');
  console.error('  启动方式: ADMIN_PASSWORD=你的强密码 node server.js');
  process.exit(1);
}

const VERSIONS = ['ai', 'fullstack', 'erp', 'pm'];
const DEFAULT_VERSION = 'ai';

// 无原型对象：键来自请求方（cookie token / XFF IP），普通 {} 会继承 Object.prototype，
// 传入 __proto__ / constructor / toString 等键会被真值判断误判为已存在（P0 鉴权绕过 + 原型污染）
const sessions = Object.create(null); // 内存会话，重启失效
const SESSION_TTL = 24 * 60 * 60 * 1000; // 24 小时过期
const MAX_BODY_SIZE = 1024 * 1024; // 1MB 请求体限制（数据类接口）
// 头像上传专用上限（issue #42）：base64 膨胀 4/3，2MB 原图编码后约 2.73MB；
// 留足余量取 3MB，保证界面声明的「限 2MB」真正可达，而非被 1MB 请求体上限拦成 413。
const MAX_UPLOAD_BODY_SIZE = 3 * 1024 * 1024;
const loginAttempts = Object.create(null); // IP 登录尝试记录
const LOGIN_MAX_ATTEMPTS = 5; // 5 次失败后锁定
const LOGIN_LOCK_TIME = 15 * 60 * 1000; // 锁定 15 分钟
const LOGIN_ATTEMPTS_MAX_KEYS = 10000; // 防 XFF 伪造导致的内存膨胀上限

// 安全响应头（所有响应统一添加）
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'X-XSS-Protection': '1; mode=block',
  'Referrer-Policy': 'strict-origin-when-cross-origin'
};

// 数据校验：保存时验证 JSON 结构
function validateResumeData(data) {
  if (!data || typeof data !== 'object') return '数据必须是对象';
  if (!data.base || typeof data.base !== 'object') return '缺少 base 字段';
  if (!data.versions || typeof data.versions !== 'object') return '缺少 versions 字段';
  // 检查每个版本的结构
  for (const key of Object.keys(data.versions)) {
    if (!VERSIONS.includes(key)) return '未知版本键: ' + key;
    const v = data.versions[key];
    if (!v || typeof v !== 'object') return '版本 ' + key + ' 格式错误';
  }
  // 检查 base 中必要字段
  if (!data.base.name || typeof data.base.name !== 'string') return '缺少姓名';
  // C10：featuredProject 必须引用 base.projects 中真实存在的项目 id
  if (Array.isArray(data.base.projects)) {
    const projIds = data.base.projects.map(function (pp) { return pp && pp.id; }).filter(function (id) { return id != null && id !== ''; });
    for (const vk of Object.keys(data.versions)) {
      const fp = data.versions[vk].featuredProject;
      if (fp != null && fp !== '' && projIds.indexOf(fp) === -1) return '版本 ' + vk + ' 的 featuredProject 不存在: ' + fp;
    }
  }
  // C10：技能分组名唯一 + 每组为字符串数组（对象形式键天然唯一，仍显式校验非空与数组值）
  if (data.base.skills != null) {
    if (Array.isArray(data.base.skills)) {
      const seen = Object.create(null);
      for (const g of data.base.skills) {
        if (!g || typeof g !== 'object') return '技能分组格式错误';
        const gn = g.name;
        if (typeof gn !== 'string' || !gn) return '技能分组名不能为空';
        if (seen[gn]) return '技能分组名重复: ' + gn;
        seen[gn] = true;
        if (!Array.isArray(g.items)) return '技能分组 ' + gn + ' 缺少 items 数组';
      }
    } else if (typeof data.base.skills === 'object') {
      const seenObj = Object.create(null);
      for (const sk of Object.keys(data.base.skills)) {
        if (!sk) return '技能分组名不能为空';
        if (seenObj[sk]) return '技能分组名重复: ' + sk;
        seenObj[sk] = true;
        if (!Array.isArray(data.base.skills[sk])) return '技能分组 ' + sk + ' 必须为字符串数组';
      }
    } else {
      return 'skills 必须是对象或数组';
    }
  }
  // 检查字段值中不含危险内容（防存储型 XSS，纵深防御：黑名单 + 前端 esc 双保险）
  function checkString(obj, path) {
    if (typeof obj === 'string') {
      const dangerous = ['</script', '<script', '<iframe', '<object', '<embed', 'javascript:'];
      for (const d of dangerous) {
        if (obj.includes(d)) {
          return '字段 ' + path + ' 包含不允许的内容（' + d + '）';
        }
      }
    } else if (obj && typeof obj === 'object') {
      for (const key of Object.keys(obj)) {
        const result = checkString(obj[key], path + '.' + key);
        if (result) return result;
      }
    }
    return null;
  }
  return checkString(data, 'root');
}

// 面试题库数据校验：保存时验证结构与防 XSS
function validateInterviewData(data) {
  if (!data || typeof data !== 'object') return '数据必须是对象';
  if (!data.categories || !Array.isArray(data.categories)) return '缺少 categories 数组';
  for (let i = 0; i < data.categories.length; i++) {
    const c = data.categories[i];
    if (!c || typeof c !== 'object') return '分类 ' + i + ' 格式错误';
    if (!c.id || typeof c.id !== 'string') return '分类 ' + i + ' 缺少 id';
    if (!c.label || typeof c.label !== 'string') return '分类 ' + i + ' 缺少 label';
    if (!c.items || !Array.isArray(c.items)) return '分类 ' + i + ' 缺少 items 数组';
    for (let j = 0; j < c.items.length; j++) {
      const it = c.items[j];
      if (!it || typeof it !== 'object') return '题目 ' + i + '.' + j + ' 格式错误';
      if (!it.q || typeof it.q !== 'string') return '题目 ' + i + '.' + j + ' 缺少 q';
      if (!it.a || !Array.isArray(it.a)) return '题目 ' + i + '.' + j + ' 缺少 a 数组';
      if (!it.dirs || !Array.isArray(it.dirs)) return '题目 ' + i + '.' + j + ' 缺少 dirs 数组';
    }
  }
  // 复用 checkString 防 XSS
  function checkIVString(obj, path) {
    if (typeof obj === 'string') {
      const dangerous = ['</script', '<script', '<iframe', '<object', '<embed', 'javascript:'];
      for (const d of dangerous) {
        if (obj.includes(d)) return '字段 ' + path + ' 包含不允许的内容（' + d + '）';
      }
    } else if (obj && typeof obj === 'object') {
      for (const key of Object.keys(obj)) {
        const result = checkIVString(obj[key], path + '.' + key);
        if (result) return result;
      }
    }
    return null;
  }
  return checkIVString(data, 'root');
}

// HTML 转义：防止 XSS
function escapeForScript(str) {
  return str
    .replace(/\\/g, '\\\\')
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/'/g, '\\u0027')
    .replace(/"/g, '\\u0022');
}

/* ---------- 工具 ---------- */
function loadData() { return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')); }
function saveData(data) {
  const tmp = DATA_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, DATA_FILE); // 原子写
}

/* ---------- 数据备份与回滚（C7 / C8 / C9）----------
   保存与回滚前把当前 data/resume.json 复制到 data/backups/，
   文件名固定 resume-YYYYMMDD-HHmmss.json（北京时间），只保留最近 10 份。
   备份目录不入库（.gitignore）、部署时由 ci-deploy.sh 排除保留。 */
// 确保备份目录存在（启动时调用一次；保存 / 回滚时兜底再调用）
function ensureBackupDir() {
  if (!fs.existsSync(BACKUP_DIR)) fs.mkdirSync(BACKUP_DIR, { recursive: true });
}

// 北京时间（UTC+8）备份文件名：resume-YYYYMMDD-HHmmss.json
// 与 dateKeyBeijing 同思路：先加 8 小时再取 UTC 分量，不依赖服务器本地时区（C8）
function backupNameBeijing(ms) {
  const d = new Date(ms + 8 * 3600 * 1000);
  function pad(n) { return n < 10 ? '0' + n : String(n); }
  return 'resume-' + d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()) + '-' +
    pad(d.getUTCHours()) + pad(d.getUTCMinutes()) + pad(d.getUTCSeconds()) + '.json';
}

// 列出全部合法备份，按 mtime 倒序（同一秒按文件名倒序兜底）；目录读不到按空列表处理
function listBackupFiles() {
  let names;
  try { names = fs.readdirSync(BACKUP_DIR); } catch (e) { return []; }
  const list = [];
  for (const name of names) {
    if (!BACKUP_NAME_RE.test(name)) continue; // 只认白名单文件名，忽略 .tmp 等其他文件
    try {
      const st = fs.statSync(path.join(BACKUP_DIR, name));
      if (!st.isFile()) continue;
      list.push({ name: name, size: st.size, mtime: st.mtime.toISOString(), mtimeMs: st.mtimeMs });
    } catch (e) { /* 并发删除，忽略 */ }
  }
  list.sort(function (a, b) {
    if (b.mtimeMs !== a.mtimeMs) return b.mtimeMs - a.mtimeMs;
    return a.name < b.name ? 1 : (a.name > b.name ? -1 : 0);
  });
  return list;
}

// 备份当前数据文件，返回备份文件名（当前文件不存在时返回 null）
// 失败直接抛出，由调用方中止保存 / 回滚（P1：备份失败不写数据）
function backupCurrentData() {
  ensureBackupDir();
  if (!fs.existsSync(DATA_FILE)) {
    console.warn('[BACKUP] 当前数据文件不存在，跳过备份');
    return null;
  }
  // 同一秒内多次保存：顺延 1 秒取空位，避免覆盖已有备份
  let ms = Date.now();
  let name = backupNameBeijing(ms);
  for (let i = 0; i < 60 && fs.existsSync(path.join(BACKUP_DIR, name)); i++) {
    ms += 1000;
    name = backupNameBeijing(ms);
  }
  fs.copyFileSync(DATA_FILE, path.join(BACKUP_DIR, name));
  pruneBackups();
  return name;
}

// 只保留最近 BACKUP_KEEP 份（按 mtime 倒序删除更旧的）；清理失败只告警，不影响本次保存（C8）
function pruneBackups() {
  try {
    const files = listBackupFiles();
    for (let i = BACKUP_KEEP; i < files.length; i++) {
      try {
        fs.unlinkSync(path.join(BACKUP_DIR, files[i].name));
        console.log('[BACKUP] 清理旧备份: ' + files[i].name);
      } catch (e) {
        console.warn('[BACKUP] 清理旧备份失败: ' + files[i].name + '（' + e.message + '）');
      }
    }
  } catch (e) {
    console.warn('[BACKUP] 清理旧备份失败: ' + e.message);
  }
}

// 数据源结构统计（C11）：版本数 / 技能组数 / 项目数；结构缺失按 0 计，不抛异常
function resumeStructureStats(data) {
  const stats = { versions: 0, skillGroups: 0, projects: 0 };
  if (!data || typeof data !== 'object') return stats;
  if (data.versions && typeof data.versions === 'object' && !Array.isArray(data.versions)) {
    stats.versions = Object.keys(data.versions).length;
  }
  const skills = data.base ? data.base.skills : null;
  if (Array.isArray(skills)) stats.skillGroups = skills.length;
  else if (skills && typeof skills === 'object') stats.skillGroups = Object.keys(skills).length;
  if (data.base && Array.isArray(data.base.projects)) stats.projects = data.base.projects.length;
  return stats;
}

// 启动时确保备份目录存在（C8；创建失败不阻塞启动，保存时会再次尝试）
try { ensureBackupDir(); } catch (e) { console.warn('[BACKUP] 创建备份目录失败: ' + e.message); }

/* ---------- 访问统计（PV，落盘 data/stats.json）----------
   纯 Node.js 实现：模块级内存缓存 statsCache + 每次计数原子落盘（tmp + rename）。
   统计读写异常只记 [STATS] 服务端日志，绝不影响页面响应（C1 失败行为）。 */
// 常见爬虫 / 预取 UA 关键字：命中任一即不计数（C2）
const BOT_UA_KEYWORDS = ['bot', 'spider', 'crawler', 'preview', 'headless', 'facebookexternalhit', 'slurp', 'bingpreview'];

// 北京时间（UTC+8）日期键 YYYY-MM-DD：先加 8 小时再取 UTC 年月日，不依赖服务器本地时区（C3）
// offsetDays：0 = 今日、1 = 昨日，以此类推（用于近 7 天 / 近 30 天求和）
function dateKeyBeijing(offsetDays) {
  const ms = Date.now() + 8 * 3600 * 1000 - (offsetDays || 0) * 24 * 3600 * 1000;
  const d = new Date(ms);
  const m = d.getUTCMonth() + 1;
  const day = d.getUTCDate();
  return d.getUTCFullYear() + '-' + (m < 10 ? '0' + m : String(m)) + '-' + (day < 10 ? '0' + day : String(day));
}

// 空统计结构：四个版本固定存在，days 为空（C5 不变式：pages 始终四项）
function emptyStats() {
  const pages = {};
  for (const key of VERSIONS) pages[key] = { days: {} };
  return { version: 1, pages: pages, updatedAt: '' };
}

// 归一化：pages 缺失 / 类型错误 → 整体空结构；单个版本损坏 → 该版本清空；非法日计数丢弃（C4 + §7）
function normalizeStats(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw) || !raw.pages || typeof raw.pages !== 'object' || Array.isArray(raw.pages)) {
    return emptyStats();
  }
  const stats = emptyStats();
  stats.updatedAt = typeof raw.updatedAt === 'string' ? raw.updatedAt : '';
  for (const key of VERSIONS) {
    const page = raw.pages[key];
    if (!page || typeof page !== 'object' || !page.days || typeof page.days !== 'object' || Array.isArray(page.days)) continue;
    const days = {};
    for (const dk of Object.keys(page.days)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dk)) continue; // 只保留合法日期键
      const n = page.days[dk];
      if (typeof n === 'number' && isFinite(n) && n >= 0) days[dk] = Math.floor(n);
    }
    stats.pages[key].days = days;
  }
  return stats;
}

// 原子写统计文件（复用 saveData 的 tmp + rename 模式，C4）
function writeStats(stats) {
  const dir = path.dirname(STATS_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const tmp = STATS_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(stats, null, 2), 'utf8');
  fs.renameSync(tmp, STATS_FILE);
}

// 启动时载入统计：文件不存在 / JSON 损坏 / 结构不符都归一为空结构，损坏时覆盖写一次（C4）
function loadStats() {
  try {
    if (!fs.existsSync(STATS_FILE)) return emptyStats();
    let raw;
    try {
      raw = JSON.parse(fs.readFileSync(STATS_FILE, 'utf8'));
    } catch (e) {
      console.error('[STATS] 文件损坏，按空结构重建: ' + e.message);
      const empty = emptyStats();
      try { writeStats(empty); } catch (e2) { console.error('[STATS] 写入失败: ' + e2.message); }
      return empty;
    }
    const stats = normalizeStats(raw);
    // 结构不符（pages 缺失 / 类型错误）：覆盖写一次，让文件回到合法形状
    if (!raw || typeof raw !== 'object' || !raw.pages || typeof raw.pages !== 'object' || Array.isArray(raw.pages)) {
      try { writeStats(stats); } catch (e3) { console.error('[STATS] 写入失败: ' + e3.message); }
    }
    return stats;
  } catch (e) {
    console.error('[STATS] 读取失败，按空结构处理: ' + e.message);
    return emptyStats();
  }
}

const statsCache = loadStats(); // 模块级内存缓存，重启后从文件恢复（C4）

// 计数 +1 并原子落盘（C1 / C4）：写失败只记日志不抛出，页面照常返回 200
function bumpStats(version) {
  try {
    if (!statsCache.pages[version]) statsCache.pages[version] = { days: {} };
    const days = statsCache.pages[version].days;
    const dk = dateKeyBeijing();
    days[dk] = (Number(days[dk]) || 0) + 1;
    statsCache.updatedAt = new Date().toISOString();
    writeStats(statsCache);
  } catch (e) {
    console.error('[STATS] 写入失败: ' + e.message);
  }
}

// 爬虫 / 预取 UA 判断：截断 512 字符转小写后匹配关键字（C2）；UA 缺失或为空按普通访客计数
function isBotUA(ua) {
  const s = String(ua || '').slice(0, 512).toLowerCase();
  if (!s) return false;
  for (const kw of BOT_UA_KEYWORDS) {
    if (s.indexOf(kw) !== -1) return true;
  }
  return false;
}

function getSession(req) {
  const cookie = req.headers.cookie || '';
  const m = cookie.match(/resume_session=([^;]+)/);
  return m && sessions[m[1]] ? m[1] : null;
}
function sendJSON(res, code, obj, headers) {
  const h = Object.assign({}, SECURITY_HEADERS, { 'Content-Type': 'application/json; charset=utf-8' }, headers || {});
  res.writeHead(code, h);
  res.end(JSON.stringify(obj));
}
// 413 统一出口（C7）：请求体超限后先正常送达 413，再在 1 秒内回收连接。
// 1) 响应头加 Connection: close，让客户端不再复用这条连接；
// 2) res.end 回调（响应已 flush 到 socket）里 req.destroy()，避免在响应送达前掐断导致客户端收不到 413；
// 3) settled 标记 + res 'close' 清理定时器，保证不重复结算、不悬挂；
// 4) 1 秒兜底定时器：客户端不读完响应 / 网络慢时也强制回收（C7 后置：连接 1 秒内关闭）。
function sendBodyTooLarge(req, res, msg) {
  let settled = false;
  let timer = null;
  function settle() {
    if (settled) return; // 不重复结算
    settled = true;
    if (timer) { clearTimeout(timer); timer = null; }
    try { req.destroy(); } catch (e) { /* 已断开，忽略 */ }
    try { res.destroy(); } catch (e) { /* 已断开，忽略 */ }
  }
  res.writeHead(413, Object.assign({}, SECURITY_HEADERS, {
    'Content-Type': 'application/json; charset=utf-8',
    'Connection': 'close'
  }));
  res.end(JSON.stringify({ ok: false, error: msg }), settle);
  timer = setTimeout(settle, 1000);
  if (timer.unref) timer.unref();
  res.on('close', function () { if (timer) { clearTimeout(timer); timer = null; } });
  // 客户端在响应送达前断开时 res 可能抛 'error'：显式吞掉，避免未处理 error 终止进程；
  // 连接回收仍由上面 1 秒兜底定时器完成（C7 / spec §7「413 后客户端提前断开无副作用」）。
  res.on('error', function () { /* 已断开，忽略 */ });
}
// 读取请求体（默认上限 MAX_BODY_SIZE = 1MB；头像上传传 MAX_UPLOAD_BODY_SIZE = 3MB）
// 超限时不能 req.destroy()：那会直接掐断连接，客户端收不到 413（spec §7 要求 413）。
// 改为置 aborted 标记后 reject，让调用方照常回 413；后续数据块只消费不缓存（防内存增长），
// end / error 在 aborted 后不再重复 resolve / reject。
function readBody(req, maxSize) {
  const limit = maxSize || MAX_BODY_SIZE;
  const limitText = limit >= 1024 * 1024 ? Math.round(limit / (1024 * 1024)) + 'MB' : Math.round(limit / 1024) + 'KB';
  return new Promise(function (resolve, reject) {
    const chunks = []; // 以 Buffer 收集，最后统一解码，防止多字节 UTF-8 跨块损坏
    let size = 0;
    let aborted = false; // 已按超限 / 出错结算：忽略后续事件，避免重复 resolve / reject
    req.on('data', function (c) {
      if (aborted) return; // 超限后只让流继续消费，不再缓存
      size += c.length;
      if (size > limit) {
        aborted = true;
        chunks.length = 0; // 丢弃已缓存分块，尽早释放内存
        reject(new Error('请求体过大（限 ' + limitText + '）'));
        return;
      }
      chunks.push(c);
    });
    req.on('end', function () {
      if (aborted) return; // 已按超限 reject，不再 resolve
      resolve(Buffer.concat(chunks).toString('utf8'));
    });
    req.on('error', function (e) {
      if (aborted) return; // 已结算（超限 / 客户端提前断开），不重复 reject
      aborted = true;
      reject(e);
    });
  });
}

// 获取客户端 IP（支持反向代理）
// 注意取值顺序与 XFF 解析方向：
//   - cf-connecting-ip 由 Cloudflare 边缘强制覆盖，客户端无法伪造（优先）
//   - X-Forwarded-For 链中客户端可伪造前段，真实 IP 在末段，取 LAST 而非 FIRST
function getClientIP(req) {
  const cf = req.headers['cf-connecting-ip'];
  if (cf) return String(cf).trim();
  const xff = req.headers['x-forwarded-for'];
  if (xff) {
    const parts = String(xff).split(',').map(function (s) { return s.trim(); }).filter(Boolean);
    if (parts.length) return parts[parts.length - 1]; // 末段 = 最近一跳追加的真实 IP
  }
  const real = req.headers['x-real-ip'];
  if (real) return String(real).trim();
  return (req.connection && req.connection.remoteAddress) || 'unknown';
}

// 检查登录限流
function checkLoginRate(ip) {
  const now = Date.now();
  if (!loginAttempts[ip]) loginAttempts[ip] = { count: 0, lockUntil: 0 };
  const record = loginAttempts[ip];
  
  // 解锁过期
  if (record.lockUntil && now > record.lockUntil) {
    record.count = 0;
    record.lockUntil = 0;
  }
  
  // 检查是否锁定
  if (record.lockUntil && now < record.lockUntil) {
    return false; // 仍被锁定
  }
  
  return true;
}

// 清理过期会话（每小时执行一次）；顺带清理登录尝试记录，防伪造 IP 无限堆积
const ATTEMPT_TTL = 24 * 60 * 60 * 1000; // 失败记录 24 小时后过期
function cleanExpiredSessions() {
  const now = Date.now();
  let cleaned = 0;
  for (const token in sessions) {
    if (now - sessions[token] > SESSION_TTL) {
      delete sessions[token];
      cleaned++;
    }
  }
  if (cleaned > 0) console.log('[SESSION] 清理过期会话 ' + cleaned + ' 个');
  let cleanedAttempts = 0;
  for (const ip in loginAttempts) {
    const r = loginAttempts[ip];
    const expired = (r.lockUntil && now > r.lockUntil) || (now - (r.lastFail || 0) > ATTEMPT_TTL);
    if (expired) { delete loginAttempts[ip]; cleanedAttempts++; }
  }
  if (cleanedAttempts > 0) console.log('[SECURITY] 清理过期登录尝试记录 ' + cleanedAttempts + ' 条');
}
setInterval(cleanExpiredSessions, 60 * 60 * 1000);

// 记录登录失败
function recordLoginFailure(ip) {
  // 硬上限：防伪造 IP 伪装出无限计数桶（极端情况下整体重置，牺牲计数保可用性）
  // 必须放在取桶之前：整体重置会删掉当前 ip 的桶，若先取桶再重置，后续读 .count 会抛 TypeError
  if (Object.keys(loginAttempts).length > LOGIN_ATTEMPTS_MAX_KEYS) {
    console.warn('[SECURITY] 登录尝试记录超上限，整体重置');
    for (const k in loginAttempts) delete loginAttempts[k];
  }
  if (!loginAttempts[ip]) loginAttempts[ip] = { count: 0, lockUntil: 0, lastFail: 0 };
  loginAttempts[ip].count++;
  loginAttempts[ip].lastFail = Date.now();
  if (loginAttempts[ip].count >= LOGIN_MAX_ATTEMPTS) {
    loginAttempts[ip].lockUntil = Date.now() + LOGIN_LOCK_TIME;
    console.warn('[SECURITY] IP ' + ip + ' 登录失败 ' + LOGIN_MAX_ATTEMPTS + ' 次，锁定 15 分钟');
  }
}
// 安全静态文件服务：严格路径校验
function safeStatic(p) {
  try {
    // 解码 URL 编码，防止 %2e%2e 绕过；畸形编码（如 %ZZ）抛 URIError 时按 404 处理
    const decoded = decodeURIComponent(p);
    // 规范化路径，解析所有 .. 和 .
    const normalized = path.normalize(decoded);
    // 构建完整路径
    const fp = path.resolve(PUBLIC_DIR, '.' + normalized);
    // 严格检查：必须在 PUBLIC_DIR 内
    if (!fp.startsWith(PUBLIC_DIR + path.sep) && fp !== PUBLIC_DIR) {
      return null;
    }
    // 检查文件是否存在且是文件
    const stat = fs.statSync(fp);
    return stat.isFile() ? fp : null;
  } catch (e) {
    return null; // 畸形 URL / 不存在的路径统一 404
  }
}
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

/* ---------- 启动时解压 vendored 库（.gz -> .js） ----------
   公司防火墙拦截 >36KB 的上传，gsap/ScrollTrigger/app.js 等以 .gz 形式入库，
   服务器启动时自动解压为同名去 .js 文件。gz 比 js 新（或 js 不存在）则覆盖，
   否则跳过——既保证新版 gz 能更新旧 js，又不重复解压未变的库。零依赖，仅用内置 zlib。 */
function unpackVendored() {
  let names;
  try { names = fs.readdirSync(PUBLIC_DIR); } catch (e) { return; }
  for (const name of names) {
    if (!name.endsWith('.gz')) continue;
    const gzPath = path.join(PUBLIC_DIR, name);
    const outPath = path.join(PUBLIC_DIR, name.slice(0, -3));
    try {
      if (fs.existsSync(outPath)) {
        // gz 比 js 新才覆盖（mtime 比较）；同样新旧视为已最新，跳过
        const gzMtime = fs.statSync(gzPath).mtimeMs;
        const jsMtime = fs.statSync(outPath).mtimeMs;
        if (gzMtime <= jsMtime) continue;
      }
      fs.writeFileSync(outPath, zlib.gunzipSync(fs.readFileSync(gzPath)));
      console.log('[unpack] ' + name + ' -> ' + path.basename(outPath));
    } catch (e) {
      console.error('[unpack] 失败 ' + name + ': ' + e.message);
    }
  }
}
unpackVendored();

/* ---------- 公共页面（注入数据）---------- */
function servePublicPage(res, version, ua, method) {
  const data = loadData();
  const realVer = data.versions[version] ? version : DEFAULT_VERSION;
  const payload = JSON.stringify({ base: data.base, version: data.versions[realVer], versionKey: realVer, allVersions: Object.keys(data.versions), en: data.en || null });
  
  // 转义 JSON 中的危险字符，防止 </script> 突破
  const safePayload = payload
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');

  let html = fs.readFileSync(path.join(PUBLIC_DIR, 'index.html'), 'utf8');
  // 用函数形式替换，防数据内容含 $& / $' / $` 等 replace 特殊模式被错误展开
  html = html.replace('/*__RESUME_DATA__*/', function () { return 'window.RESUME = ' + safePayload + ';'; });

  // C1 / C2：写响应前计数 +1；仅 GET 计数（HEAD / POST 等仍返回页面但不计数），
  // 爬虫 / 预取 UA 不计数，UA 缺失按普通访客计数
  if (method === 'GET' && !isBotUA(ua)) bumpStats(realVer);
  
  const h = Object.assign({}, SECURITY_HEADERS, {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Security-Policy': "default-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'"
  });
  res.writeHead(200, h);
  res.end(html);
}

// 密码常量时间比较（防时序侧信道）：先 SHA-256 归一长度，再 timingSafeEqual
function safePasswordCompare(input, expected) {
  try {
    const a = crypto.createHash('sha256').update(String(input), 'utf8').digest();
    const b = crypto.createHash('sha256').update(String(expected), 'utf8').digest();
    return crypto.timingSafeEqual(a, b);
  } catch (e) {
    return false;
  }
}

/* ---------- 路由 ---------- */
const server = http.createServer(async function (req, res) {
  try {
    await handleRequest(req, res);
  } catch (e) {
    // 兜底：任何未捕获异常（含畸形 URL 的 URIError）不得终止进程
    console.error('[ERROR] 请求处理异常 ' + req.url + ': ' + e.message);
    if (!res.headersSent) {
      res.writeHead(500, Object.assign({}, SECURITY_HEADERS, { 'Content-Type': 'text/plain; charset=utf-8' }));
    }
    try { res.end('500 Internal Server Error'); } catch (e2) { /* 已断开 */ }
  }
});

async function handleRequest(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const p = url.pathname;

  // API
  if (p === '/api/data' && req.method === 'GET') {
    // 公开 API：返回完整数据（用户决策：数据公开，不脱敏），统一 {ok,data} 形状（C8）
    try {
      const data = loadData();
      return sendJSON(res, 200, { ok: true, data: { base: data.base, versions: data.versions, en: data.en || null } });
    } catch (e) {
      // C14：错误细节只进服务端日志，响应体用固定文案（e.message 可能含服务器绝对路径）
      console.error('[DATA] 读取失败: ' + e.message);
      return sendJSON(res, 500, { ok: false, error: '读取数据失败' });
    }
  }

  // 完整数据 API（需登录）
  if (p === '/api/data/full' && req.method === 'GET') {
    if (!getSession(req)) return sendJSON(res, 401, { ok: false, error: '未登录' });
    return sendJSON(res, 200, loadData());
  }

  if (p === '/api/login' && req.method === 'POST') {
    const ip = getClientIP(req);
    
    // 检查登录限流
    if (!checkLoginRate(ip)) {
      const remaining = Math.ceil((loginAttempts[ip].lockUntil - Date.now()) / 60000);
      return sendJSON(res, 429, { ok: false, error: '登录尝试过多，请 ' + remaining + ' 分钟后再试' });
    }
    
    let body;
    try { body = await readBody(req); }
    catch (e) { return sendBodyTooLarge(req, res, e.message); }
    
    try {
      const obj = JSON.parse(body || '{}');
      if (safePasswordCompare(obj.password, ADMIN_PASSWORD)) {
        // 登录成功，清除失败记录
        delete loginAttempts[ip];
        const token = crypto.randomBytes(16).toString('hex');
        sessions[token] = Date.now();
        console.log('[LOGIN] 登录成功 IP: ' + ip);
        return sendJSON(res, 200, { ok: true }, { 'Set-Cookie': 'resume_session=' + token + '; HttpOnly; Path=/; SameSite=Lax; Secure' });
      }
      // 登录失败，记录
      recordLoginFailure(ip);
      const attempts = loginAttempts[ip]?.count || 0;
      const remaining = LOGIN_MAX_ATTEMPTS - attempts;
      console.warn('[LOGIN] 登录失败 IP: ' + ip + ' 剩余尝试: ' + remaining);
      return sendJSON(res, 401, { ok: false, error: '密码错误' + (remaining <= 3 ? '（剩余 ' + remaining + ' 次尝试）' : '') });
    } catch (e) { return sendJSON(res, 400, { ok: false, error: '请求格式错误' }); }
  }

  if (p === '/api/logout' && req.method === 'POST') {
    const sid = getSession(req); if (sid) delete sessions[sid];
    res.writeHead(200, Object.assign({}, SECURITY_HEADERS, {
      'Content-Type': 'application/json; charset=utf-8',
      'Set-Cookie': 'resume_session=; HttpOnly; Path=/; Max-Age=0'
    }));
    return res.end('{"ok":true}');
  }

  if (p === '/api/check' && req.method === 'GET') return sendJSON(res, 200, { ok: true, data: { authed: !!getSession(req) } });

  if (p === '/api/save' && req.method === 'POST') {
    if (!getSession(req)) return sendJSON(res, 401, { ok: false, error: '未登录' });
    let body;
    try { body = await readBody(req); }
    catch (e) { return sendBodyTooLarge(req, res, e.message); }
    try {
      const data = JSON.parse(body);
      // 数据校验：防止写入恶意内容
      const validationError = validateResumeData(data);
      if (validationError) {
        console.warn('[SECURITY] 数据校验失败: ' + validationError);
        return sendJSON(res, 400, { ok: false, error: '数据校验失败: ' + validationError });
      }
      // C7 / C8：写入前先备份当前版，备份失败中止保存（P1）
      try {
        const backupName = backupCurrentData();
        if (backupName) console.log('[BACKUP] 保存前已备份当前数据: ' + backupName);
      } catch (e) {
        console.error('[BACKUP] 备份失败，中止保存: ' + e.message); // 不回传路径（C14）
        return sendJSON(res, 500, { ok: false, error: '备份失败，已中止保存' });
      }
      try {
        saveData(data);
      } catch (e) {
        // 写盘失败（磁盘满 / 权限拒绝）是服务端故障，不是客户端数据格式问题 → 500 且不泄露路径
        console.error('[SAVE] 写入失败: ' + e.message); // C14：不回传路径
        return sendJSON(res, 500, { ok: false, error: '保存失败，请稍后重试' });
      }
      console.log('[SAVE] 数据已更新 by session');
      return sendJSON(res, 200, { ok: true });
    }
    catch (e) {
      // JSON.parse 失败等客户端数据问题 → 400，固定文案（C14：e.message 可能含路径）
      console.warn('[SAVE] 请求数据无法解析: ' + e.message);
      return sendJSON(res, 400, { ok: false, error: '数据格式错误' });
    }
  }

  // 头像上传（需登录）：接收 base64 图片，存到 public/uploads/，返回可访问路径
  if (p === '/api/upload' && req.method === 'POST') {
    if (!getSession(req)) return sendJSON(res, 401, { ok: false, error: '未登录' });
    let body;
    // 头像专用上限（3MB 请求体 → 约 2.2MB 原图），保证界面声明的「限 2MB」可达（issue #42）
    try { body = await readBody(req, MAX_UPLOAD_BODY_SIZE); }
    catch (e) { return sendBodyTooLarge(req, res, e.message); }
    try {
      const obj = JSON.parse(body);
      if (!obj.data || !obj.data.startsWith('data:image/')) return sendJSON(res, 400, { ok: false, error: '非图片数据' });
      // 解析 data:image/png;base64,xxxx
      const m = obj.data.match(/^data:image\/(\w+);base64,(.+)$/);
      if (!m) return sendJSON(res, 400, { ok: false, error: '图片格式不支持' });
      // 验证扩展名白名单（禁止 SVG，防止 XSS）
      const allowedExt = ['png', 'jpg', 'jpeg', 'gif', 'webp'];
      const ext = m[1].toLowerCase();
      if (!allowedExt.includes(ext)) return sendJSON(res, 400, { ok: false, error: '图片类型不支持: ' + ext });
      const safeExt = ext === 'jpeg' ? 'jpg' : ext;
      const buf = Buffer.from(m[2], 'base64');
      if (buf.length > 2 * 1024 * 1024) return sendJSON(res, 400, { ok: false, error: '图片过大（限 2MB）' });
      // 验证图片魔数（magic bytes），防止伪装扩展名；超短 buffer 也拒绝（不能跳过校验）
      const magicBytes = {
        png: [0x89, 0x50, 0x4E, 0x47],
        jpg: [0xFF, 0xD8, 0xFF],
        gif: [0x47, 0x49, 0x46, 0x38],
        webp: [0x52, 0x49, 0x46, 0x46]
      };
      const expectedMagic = magicBytes[safeExt];
      if (!expectedMagic || buf.length < expectedMagic.length) {
        return sendJSON(res, 400, { ok: false, error: '图片内容验证失败（文件过短）' });
      }
      const actualMagic = buf.slice(0, expectedMagic.length);
      if (!actualMagic.equals(Buffer.from(expectedMagic))) {
        console.warn('[SECURITY] 上传文件魔数不匹配: 期望 ' + safeExt + ', 实际内容不符');
        return sendJSON(res, 400, { ok: false, error: '图片内容验证失败' });
      }
      // webp 需进一步校验 RIFF 头后的 WEBP 标识（RIFF 也用于 WAV/AVI 等）
      if (safeExt === 'webp' && (buf.length < 12 || buf.slice(8, 12).toString('ascii') !== 'WEBP')) {
        console.warn('[SECURITY] 上传文件非 WEBP（RIFF 容器内容不符）');
        return sendJSON(res, 400, { ok: false, error: '图片内容验证失败' });
      }
      const uploadsDir = path.join(PUBLIC_DIR, 'uploads');
      try {
        if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
        const fname = 'avatar.' + safeExt;
        fs.writeFileSync(path.join(uploadsDir, fname), buf);
        console.log('[UPLOAD] 头像已更新: ' + fname);
        return sendJSON(res, 200, { ok: true, path: '/uploads/' + fname });
      } catch (e) {
        // 写盘失败是服务端故障 → 500，且不回传路径（C14）
        console.error('[UPLOAD] 写入失败: ' + e.message);
        return sendJSON(res, 500, { ok: false, error: '上传失败，请稍后重试' });
      }
    } catch (e) {
      // JSON.parse 失败等客户端问题 → 400，固定文案（C14）
      console.warn('[UPLOAD] 请求数据无法解析: ' + e.message);
      return sendJSON(res, 400, { ok: false, error: '上传失败' });
    }
  }

  // 面试题库 API
  if (p === '/api/interview' && req.method === 'GET') {
    // 公开 API：返回面试题库（纯题目，无敏感信息）
    try {
      const iv = JSON.parse(fs.readFileSync(INTERVIEW_FILE, 'utf8'));
      return sendJSON(res, 200, iv);
    } catch (e) {
      // 文件不存在时返回空结构
      return sendJSON(res, 200, { categories: [] });
    }
  }

  if (p === '/api/interview/save' && req.method === 'POST') {
    if (!getSession(req)) return sendJSON(res, 401, { ok: false, error: '未登录' });
    let body;
    try { body = await readBody(req); }
    catch (e) { return sendBodyTooLarge(req, res, e.message); }
    try {
      const data = JSON.parse(body);
      const validationError = validateInterviewData(data);
      if (validationError) {
        console.warn('[SECURITY] 面试题库校验失败: ' + validationError);
        return sendJSON(res, 400, { ok: false, error: '数据校验失败: ' + validationError });
      }
      try {
        const tmp = INTERVIEW_FILE + '.tmp';
        fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
        fs.renameSync(tmp, INTERVIEW_FILE);
      } catch (e) {
        // 写盘失败是服务端故障 → 500，不回传路径（C14）
        console.error('[INTERVIEW] 写入失败: ' + e.message);
        return sendJSON(res, 500, { ok: false, error: '保存失败，请稍后重试' });
      }
      console.log('[INTERVIEW] 面试题库已更新 by session');
      return sendJSON(res, 200, { ok: true });
    } catch (e) {
      // JSON.parse 失败等客户端问题 → 400，固定文案（C14）
      console.warn('[INTERVIEW] 请求数据无法解析: ' + e.message);
      return sendJSON(res, 400, { ok: false, error: '数据格式错误' });
    }
  }

  // 访问统计 API（需登录；C5）：未登录 401，已登录返回四版本 累计 / 今日 / 近 7 天 / 近 30 天
  // 注意：必须放在下方 /api/* 405 兜底之前，否则会被统一 405 吞掉
  if (p === '/api/stats' && req.method === 'GET') {
    if (!getSession(req)) return sendJSON(res, 401, { ok: false, error: '未登录' });
    try {
      // label 取 resume.json 的 versions[key].label；读取失败回退版本键本身，不让 API 500
      const labels = {};
      try {
        const data = loadData();
        for (const key of VERSIONS) {
          const v = data && data.versions ? data.versions[key] : null;
          labels[key] = (v && typeof v.label === 'string' && v.label) ? v.label : key;
        }
      } catch (e) {
        console.warn('[STATS] 读取版本名称失败，回退版本键: ' + e.message);
        for (const key of VERSIONS) labels[key] = key;
      }
      const todayKey = dateKeyBeijing();
      const pages = [];
      for (const key of VERSIONS) {
        const days = (statsCache.pages[key] && statsCache.pages[key].days) || {};
        let total = 0;
        for (const dk in days) {
          const n = Number(days[dk]);
          if (isFinite(n) && n > 0) total += n;
        }
        let last7 = 0;
        for (let i = 0; i < 7; i++) last7 += Number(days[dateKeyBeijing(i)]) || 0;
        let last30 = 0;
        for (let i = 0; i < 30; i++) last30 += Number(days[dateKeyBeijing(i)]) || 0;
        pages.push({ key: key, label: labels[key], total: total, today: Number(days[todayKey]) || 0, last7: last7, last30: last30 });
      }
      // 按 total 降序；total 相等时按 VERSIONS 固定顺序 ai / fullstack / erp / pm（C5）
      pages.sort(function (a, b) {
        if (b.total !== a.total) return b.total - a.total;
        return VERSIONS.indexOf(a.key) - VERSIONS.indexOf(b.key);
      });
      return sendJSON(res, 200, { ok: true, data: { pages: pages, generatedAt: new Date().toISOString() } });
    } catch (e) {
      console.error('[STATS] 读取统计失败: ' + e.message); // 不回传文件路径 / 堆栈给客户端（C5）
      return sendJSON(res, 500, { ok: false, error: '读取统计失败' });
    }
  }

  // 数据源信息 API（需登录；C11）：路径 / 字节大小 / 最后更新时间 / 结构统计 / 备份状态
  // 注意：必须放在下方 /api/* 405 兜底之前，否则会被统一 405 吞掉
  if (p === '/api/source-info' && req.method === 'GET') {
    if (!getSession(req)) return sendJSON(res, 401, { ok: false, error: '未登录' });
    try {
      const st = fs.statSync(DATA_FILE);
      const data = loadData();
      // 备份状态读取失败不阻塞：按 0 份 / 无最近备份返回
      let backups = { count: 0, latest: '' };
      try {
        const files = listBackupFiles();
        backups = { count: files.length, latest: files.length ? files[0].mtime : '' };
      } catch (e) {
        console.warn('[BACKUP] 读取备份状态失败: ' + e.message);
      }
      return sendJSON(res, 200, {
        ok: true,
        data: {
          path: 'data/resume.json', // 只回相对路径，不泄露服务器绝对路径（C14）
          size: st.size,
          mtime: st.mtime.toISOString(),
          stats: resumeStructureStats(data),
          backups: backups
        }
      });
    } catch (e) {
      console.error('[SOURCE] 读取数据源信息失败: ' + e.message); // 不回传路径 / 堆栈（C14）
      return sendJSON(res, 500, { ok: false, error: '读取数据源信息失败' });
    }
  }

  // 备份列表 API（需登录；C9）：只列 data/backups/ 下白名单文件名，按 mtime 倒序，最多 10 条
  if (p === '/api/backups' && req.method === 'GET') {
    if (!getSession(req)) return sendJSON(res, 401, { ok: false, error: '未登录' });
    try {
      ensureBackupDir();
      const files = listBackupFiles().slice(0, BACKUP_KEEP);
      const list = files.map(function (f) { return { name: f.name, size: f.size, mtime: f.mtime }; });
      return sendJSON(res, 200, { ok: true, data: list });
    } catch (e) {
      console.error('[BACKUP] 读取备份列表失败: ' + e.message); // 不回传路径（C14）
      return sendJSON(res, 500, { ok: false, error: '读取备份列表失败' });
    }
  }

  // 备份回滚 API（需登录；C9）：先备份当前版，再用选中备份覆盖 data/resume.json（tmp + rename 原子写）
  if (p === '/api/restore' && req.method === 'POST') {
    if (!getSession(req)) return sendJSON(res, 401, { ok: false, error: '未登录' });
    let body;
    try { body = await readBody(req); }
    catch (e) { return sendBodyTooLarge(req, res, e.message); }
    let name;
    try { name = JSON.parse(body || '{}').name; }
    catch (e) { return sendJSON(res, 400, { ok: false, error: '请求格式错误' }); }
    // 白名单：只允许 data/backups/ 下 resume-YYYYMMDD-HHmmss.json（C9 / C14，杜绝路径穿越）
    if (typeof name !== 'string' || !BACKUP_NAME_RE.test(name)) {
      console.warn('[RESTORE] 拒绝非法备份文件名');
      return sendJSON(res, 400, { ok: false, error: '非法备份文件名' });
    }
    const src = path.join(BACKUP_DIR, name);
    if (!fs.existsSync(src)) return sendJSON(res, 404, { ok: false, error: '备份不存在' });
    try {
      const content = fs.readFileSync(src, 'utf8');
      // 备份内容必须仍是合法 JSON，损坏则中止并保留原数据（C9 失败行为：500）
      const backupData = JSON.parse(content);
      // C6：回滚前复跑结构校验（与保存同一套 validateResumeData）。
      // 顺序要求：校验必须在「备份当前版」与「写 data/resume.json」之前，
      // 结构非法时直接 400 + 固定文案，既不生成新备份也不改动线上数据。
      const restoreValidationError = validateResumeData(backupData);
      if (restoreValidationError) {
        console.warn('[SECURITY] 备份结构非法，拒绝回滚'); // 不回传校验细节 / 路径（C14）
        return sendJSON(res, 400, { ok: false, error: '备份数据结构非法' });
      }
      const backupName = backupCurrentData(); // 回滚前先备份当前版（C9）
      const tmp = DATA_FILE + '.tmp';
      fs.writeFileSync(tmp, content, 'utf8');
      fs.renameSync(tmp, DATA_FILE); // 原子写
      console.log('[RESTORE] 已回滚到备份 ' + name + (backupName ? '（回滚前已备份为 ' + backupName + '）' : '（无旧数据可备份）'));
      return sendJSON(res, 200, { ok: true });
    } catch (e) {
      console.error('[RESTORE] 回滚失败: ' + e.message); // 不回传路径 / 堆栈（C14）
      return sendJSON(res, 500, { ok: false, error: '回滚失败' });
    }
  }

  // C10：未匹配的 /api/* 路径或方法统一返回 JSON 405（不再 text 404）
  if (p.startsWith('/api/')) return sendJSON(res, 405, { ok: false, error: 'Method Not Allowed' });

  // 页面路由
  if (p === '/') { res.writeHead(302, { Location: '/' + DEFAULT_VERSION }); return res.end(); }
  if (['/it', '/test'].includes(p)) { res.writeHead(302, { Location: '/' + DEFAULT_VERSION }); return res.end(); }
  if (VERSIONS.includes(p.slice(1))) return servePublicPage(res, p.slice(1), req.headers['user-agent'], req.method);
  if (p === '/admin') {
    const html = fs.readFileSync(path.join(PUBLIC_DIR, 'admin.html'), 'utf8');
    const h = Object.assign({}, SECURITY_HEADERS, {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': "default-src 'self' 'unsafe-inline'; img-src 'self' data:;"
    });
    res.writeHead(200, h);
    return res.end(html);
  }

  // 静态文件（Cache-Control: no-cache 确保浏览器每次验证，避免打印 CSS 改动不生效）
  const fp = safeStatic(p);
  if (fp) {
    const h = Object.assign({}, SECURITY_HEADERS, {
      'Content-Type': MIME[path.extname(fp)] || 'application/octet-stream',
      'Cache-Control': 'no-cache'
    });
    res.writeHead(200, h);
    return res.end(fs.readFileSync(fp));
  }

  res.writeHead(404, Object.assign({}, SECURITY_HEADERS, { 'Content-Type': 'text/plain; charset=utf-8' }));
  res.end('404 Not Found');
}

server.listen(PORT, HOST, function () {
  console.log('Resume server running at http://' + HOST + ':' + PORT);
  console.log('Default: /' + DEFAULT_VERSION + '   Admin: /admin');
  console.log('Password: (set via ADMIN_PASSWORD env)');
  console.log('[SECURITY] 建议通过反向代理（如 Cloudflare Tunnel）暴露服务，不要直接对外');
});
