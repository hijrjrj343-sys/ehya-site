const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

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

function readJSON(file) {
  try { return JSON.parse(fs.readFileSync(path.join(DATA_DIR, file), 'utf8')); }
  catch { return []; }
}
function writeJSON(file, data) {
  fs.writeFileSync(path.join(DATA_DIR, file), JSON.stringify(data, null, 2), 'utf8');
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
      // Fallback to index.html for SPA-like navigation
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

const server = http.createServer(async (req, res) => {
  // CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') { res.writeHead(200); res.end(); return; }

  const url = new URL(req.url, `http://${req.headers.host}`);
  let pathname = url.pathname;

  // API routes
  if (pathname === '/api/register' && req.method === 'POST') {
    const body = await parseBody(req);
    const { name, email, phone, event } = body;
    if (!name || !email || !phone || !event) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'جميع الحقول مطلوبة' }));
      return;
    }
    const data = readJSON('registrations.json');
    data.push({ id: Date.now(), name, email, phone, event, createdAt: new Date().toISOString() });
    writeJSON('registrations.json', data);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ message: 'تم التسجيل بنجاح' }));
    return;
  }

  if (pathname === '/api/contact' && req.method === 'POST') {
    const body = await parseBody(req);
    const { name, email, subject, message } = body;
    if (!name || !email || !message) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'الاسم والبريد والرسالة مطلوبة' }));
      return;
    }
    const data = readJSON('contacts.json');
    data.push({ id: Date.now(), name, email, subject: subject || '', message, createdAt: new Date().toISOString() });
    writeJSON('contacts.json', data);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ message: 'تم استلام رسالتك' }));
    return;
  }

  if (pathname === '/api/stats') {
    const registrations = readJSON('registrations.json');
    const contacts = readJSON('contacts.json');
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      totalRegistrations: registrations.length,
      totalContacts: contacts.length,
      recentRegistrations: registrations.slice(-5).reverse(),
      recentContacts: contacts.slice(-5).reverse()
    }));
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
