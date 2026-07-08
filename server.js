const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const SESSIONS = new Map();

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

const DATA_FILES = ['competitions', 'events', 'courses', 'gallery', 'registrations', 'contacts', 'admin'];

function readJSON(file) {
  try { return JSON.parse(fs.readFileSync(path.join(DATA_DIR, file + '.json'), 'utf8')); }
  catch { return file === 'admin' ? null : []; }
}

function writeJSON(file, data) {
  fs.writeFileSync(path.join(DATA_DIR, file + '.json'), JSON.stringify(data, null, 2), 'utf8');
}

function parseBody(req) {
  return new Promise((resolve) => {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try { resolve(JSON.parse(body)); }
      catch { resolve({}); }
    });
  });
}

function serveFile(res, filePath) {
  const ext = path.extname(filePath);
  fs.readFile(filePath, (err, data) => {
    if (err) {
      fs.readFile(path.join(__dirname, 'index.html'), (e2, d2) => {
        if (e2) { res.writeHead(500); res.end('500 Error'); return; }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(d2);
      });
      return;
    }
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(data);
  });
}

function getSession(req) {
  const cookie = req.headers.cookie || '';
  const match = cookie.match(/session=([^;]+)/);
  if (!match) return null;
  return SESSIONS.get(match[1]) || null;
}

function jsonResponse(res, code, data) {
  res.writeHead(code, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') { res.writeHead(200); res.end(); return; }

  const url = new URL(req.url, `http://${req.headers.host}`);
  let pathname = url.pathname;

  // --- Admin Login ---
  if (pathname === '/api/admin/login' && req.method === 'POST') {
    const body = await parseBody(req);
    const admin = readJSON('admin');
    const hash = crypto.createHash('sha256').update(body.password || '').digest('hex');
    if (admin && admin.password === hash) {
      const token = crypto.randomBytes(24).toString('hex');
      SESSIONS.set(token, { createdAt: Date.now() });
      res.writeHead(200, {
        'Content-Type': 'application/json',
        'Set-Cookie': `session=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=86400`
      });
      res.end(JSON.stringify({ success: true }));
    } else {
      jsonResponse(res, 401, { error: 'كلمة المرور غير صحيحة' });
    }
    return;
  }

  if (pathname === '/api/admin/check') {
    const session = getSession(req);
    jsonResponse(res, session ? 200 : 401, { authenticated: !!session });
    return;
  }

  if (pathname === '/api/admin/logout') {
    const cookie = req.headers.cookie || '';
    const match = cookie.match(/session=([^;]+)/);
    if (match) SESSIONS.delete(match[1]);
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Set-Cookie': 'session=; Path=/; HttpOnly; Max-Age=0'
    });
    res.end(JSON.stringify({ success: true }));
    return;
  }

  if (pathname === '/api/admin/change-password' && req.method === 'POST') {
    const session = getSession(req);
    if (!session) { jsonResponse(res, 401, { error: 'غير مصرح' }); return; }
    const body = await parseBody(req);
    const admin = readJSON('admin');
    const oldHash = crypto.createHash('sha256').update(body.oldPassword || '').digest('hex');
    if (admin && admin.password !== oldHash) {
      jsonResponse(res, 400, { error: 'كلمة المرور القديمة غير صحيحة' });
      return;
    }
    const newHash = crypto.createHash('sha256').update(body.newPassword || '').digest('hex');
    writeJSON('admin', { password: newHash });
    jsonResponse(res, 200, { success: true });
    return;
  }

  // --- CRUD APIs ---
  const dataMatch = pathname.match(/^\/api\/data\/(competitions|events|courses|gallery)(?:\/(\d+))?$/);
  if (dataMatch) {
    const type = dataMatch[1];
    const id = dataMatch[2] ? parseInt(dataMatch[2]) : null;

    // GET - public
    if (req.method === 'GET') {
      let items = readJSON(type);
      if (id !== null) {
        const item = items.find(i => i.id === id);
        if (!item) { jsonResponse(res, 404, { error: 'غير موجود' }); return; }
        jsonResponse(res, 200, item);
      } else {
        jsonResponse(res, 200, items);
      }
      return;
    }

    // POST, PUT, DELETE - require auth
    const session = getSession(req);
    if (!session) { jsonResponse(res, 401, { error: 'غير مصرح. الرجاء تسجيل الدخول' }); return; }

    if (req.method === 'POST') {
      const body = await parseBody(req);
      let items = readJSON(type);
      const newId = items.length > 0 ? Math.max(...items.map(i => i.id)) + 1 : 1;
      const newItem = { id: newId, ...body };
      items.push(newItem);
      writeJSON(type, items);
      jsonResponse(res, 201, newItem);
      return;
    }

    if (req.method === 'PUT' && id !== null) {
      const body = await parseBody(req);
      let items = readJSON(type);
      const idx = items.findIndex(i => i.id === id);
      if (idx === -1) { jsonResponse(res, 404, { error: 'غير موجود' }); return; }
      items[idx] = { ...items[idx], ...body, id };
      writeJSON(type, items);
      jsonResponse(res, 200, items[idx]);
      return;
    }

    if (req.method === 'DELETE' && id !== null) {
      let items = readJSON(type);
      const idx = items.findIndex(i => i.id === id);
      if (idx === -1) { jsonResponse(res, 404, { error: 'غير موجود' }); return; }
      items.splice(idx, 1);
      writeJSON(type, items);
      jsonResponse(res, 200, { success: true });
      return;
    }
  }

  // --- Existing API routes ---
  if (pathname === '/api/register' && req.method === 'POST') {
    const body = await parseBody(req);
    const { name, email, phone, event } = body;
    if (!name || !email || !phone || !event) {
      jsonResponse(res, 400, { error: 'جميع الحقول مطلوبة' });
      return;
    }
    const data = readJSON('registrations');
    data.push({ id: Date.now(), name, email, phone, event, createdAt: new Date().toISOString() });
    writeJSON('registrations', data);
    jsonResponse(res, 200, { message: 'تم التسجيل بنجاح' });
    return;
  }

  if (pathname === '/api/contact' && req.method === 'POST') {
    const body = await parseBody(req);
    const { name, email, subject, message } = body;
    if (!name || !email || !message) {
      jsonResponse(res, 400, { error: 'الاسم والبريد والرسالة مطلوبة' });
      return;
    }
    const data = readJSON('contacts');
    data.push({ id: Date.now(), name, email, subject: subject || '', message, createdAt: new Date().toISOString() });
    writeJSON('contacts', data);
    jsonResponse(res, 200, { message: 'تم استلام رسالتك' });
    return;
  }

  if (pathname === '/api/stats') {
    const session = getSession(req);
    if (!session) { jsonResponse(res, 401, { error: 'غير مصرح' }); return; }
    const registrations = readJSON('registrations');
    const contacts = readJSON('contacts');
    const competitions = readJSON('competitions');
    const events = readJSON('events');
    const courses = readJSON('courses');
    const gallery = readJSON('gallery');
    jsonResponse(res, 200, {
      totalRegistrations: registrations.length,
      totalContacts: contacts.length,
      totalCompetitions: competitions.length,
      totalEvents: events.length,
      totalCourses: courses.length,
      totalGallery: gallery.length,
      recentRegistrations: registrations.slice(-5).reverse(),
      recentContacts: contacts.slice(-5).reverse()
    });
    return;
  }

  // Serve static files
  if (pathname === '/') pathname = '/index.html';
  const filePath = path.join(__dirname, pathname);
  serveFile(res, filePath);
});

server.listen(PORT, () => {
  console.log(`🚀 موقع إحياء يعمل على: http://localhost:${PORT}`);
});
