import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname);
const ROOT_PREFIX = ROOT_DIR.endsWith(path.sep) ? ROOT_DIR : ROOT_DIR + path.sep;
const DATA_DIR = path.join(ROOT_DIR, 'data');
const LEADS_FILE = path.join(DATA_DIR, 'leads.json');
const PORT = Number(process.env.PORT) || 3000;
const MAX_BODY_BYTES = 64 * 1024;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};

const COMPRESSIBLE_EXTS = new Set(['.html', '.css', '.js', '.mjs', '.json', '.xml', '.txt', '.svg']);
const BLOCKED_TOP_LEVEL = new Set(['data', 'server.mjs', 'package.json', 'package-lock.json', '.vscode', '.git']);

let writeQueue = Promise.resolve();

function setSecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  setSecurityHeaders(res);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('Request payload too large.'), { statusCode: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8').trim();
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(Object.assign(new Error('Invalid JSON payload.'), { statusCode: 400 }));
      }
    });
    req.on('error', reject);
  });
}

function cleanText(value, maxLen = 300) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function normalizeIndianPhone(value) {
  const digits = cleanText(String(value || ''), 30).replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits;
}

function isValidIndianPhone(digits) {
  return /^[6-9]\d{9}$/.test(digits);
}

function makeRefId(prefix) {
  const num = crypto.randomInt(10000, 99999);
  return `${prefix}-${num}`;
}

function appendLead(kind, record) {
  const task = writeQueue.then(async () => {
    await fs.promises.mkdir(DATA_DIR, { recursive: true });
    let store = { bookings: [], inquiries: [] };
    try {
      const existing = await fs.promises.readFile(LEADS_FILE, 'utf8');
      const parsed = JSON.parse(existing);
      if (parsed && Array.isArray(parsed.bookings) && Array.isArray(parsed.inquiries)) {
        store = parsed;
      }
    } catch {
      // File doesn't exist yet or is empty; start fresh
    }
    store[kind].push(record);
    const tmpFile = `${LEADS_FILE}.tmp`;
    await fs.promises.writeFile(tmpFile, JSON.stringify(store, null, 2), 'utf8');
    await fs.promises.rename(tmpFile, LEADS_FILE);
  });
  writeQueue = task.catch(() => {});
  return task;
}

function isBlockedPath(safePath) {
  const rel = path.relative(ROOT_DIR, safePath);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) return true;
  const firstSegment = rel.split(path.sep)[0].toLowerCase();
  if (firstSegment.startsWith('.')) return true;
  return BLOCKED_TOP_LEVEL.has(firstSegment);
}

async function handleApi(req, res, urlPath) {
  if (req.method === 'GET' && urlPath === '/api/health') {
    sendJson(res, 200, { ok: true, status: 'up' });
    return;
  }

  if (req.method === 'POST' && urlPath === '/api/bookings') {
    try {
      const body = await readJsonBody(req);
      const name = cleanText(body.name, 120);
      const area = cleanText(body.area, 120);
      const address = cleanText(body.address, 360);
      const phoneDigits = normalizeIndianPhone(body.phone);
      const service = cleanText(body.service, 100);
      const property = cleanText(body.property, 80);
      const date = cleanText(body.date, 20);
      const slot = cleanText(body.slot, 80);
      const estimate = cleanText(body.estimate, 60);
      const addons = Array.isArray(body.addons)
        ? body.addons.map((a) => cleanText(a, 60)).filter(Boolean).slice(0, 8)
        : [];
      const notes = cleanText(body.notes, 500);

      if (name.length < 2) {
        sendJson(res, 400, { ok: false, error: 'Please enter your full name.' });
        return;
      }
      if (!isValidIndianPhone(phoneDigits)) {
        sendJson(res, 400, { ok: false, error: 'Please enter a valid 10-digit Indian mobile number.' });
        return;
      }
      if (area.length < 2 || address.length < 5) {
        sendJson(res, 400, { ok: false, error: 'Please enter your locality/area and complete address.' });
        return;
      }
      if (!service || !date) {
        sendJson(res, 400, { ok: false, error: 'Please select a service and preferred date.' });
        return;
      }

      const refId = makeRefId('PE');
      const booking = {
        refId,
        service,
        property: property || 'Not specified',
        addons,
        estimate: estimate || 'Custom Quote',
        date,
        slot: slot || 'Flexible',
        name,
        area,
        address,
        phone: `+91 ${phoneDigits.slice(0, 5)} ${phoneDigits.slice(5)}`,
        notes,
        createdAt: new Date().toISOString(),
      };

      await appendLead('bookings', booking);
      sendJson(res, 201, { ok: true, refId, booking });
    } catch (err) {
      sendJson(res, err.statusCode || 500, { ok: false, error: err.message || 'Could not save booking.' });
    }
    return;
  }

  if (req.method === 'POST' && urlPath === '/api/contact') {
    try {
      const body = await readJsonBody(req);
      const name = cleanText(body.name, 120);
      const phoneDigits = normalizeIndianPhone(body.phone);
      const service = cleanText(body.service, 100);
      const area = cleanText(body.area, 120);
      const message = cleanText(body.message, 800);

      if (name.length < 2) {
        sendJson(res, 400, { ok: false, error: 'Please enter your full name.' });
        return;
      }
      if (!isValidIndianPhone(phoneDigits)) {
        sendJson(res, 400, { ok: false, error: 'Please enter a valid 10-digit Indian mobile number.' });
        return;
      }

      const refId = makeRefId('INQ');
      const inquiry = {
        refId,
        name,
        phone: `+91 ${phoneDigits.slice(0, 5)} ${phoneDigits.slice(5)}`,
        service: service || 'General Inquiry',
        area: area || 'Ahmedabad',
        message,
        createdAt: new Date().toISOString(),
      };

      await appendLead('inquiries', inquiry);
      sendJson(res, 201, { ok: true, refId, inquiry });
    } catch (err) {
      sendJson(res, err.statusCode || 500, { ok: false, error: err.message || 'Could not save inquiry.' });
    }
    return;
  }

  sendJson(res, 404, { ok: false, error: 'API endpoint not found.' });
}

function serveStatic(req, res, urlPath) {
  let decodedPath = urlPath;
  try {
    decodedPath = decodeURIComponent(urlPath);
  } catch {
    setSecurityHeaders(res);
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }

  if (decodedPath === '/favicon.ico') {
    const fav = path.join(ROOT_DIR, 'assets', 'images', 'logo-monogram.png');
    if (fs.existsSync(fav)) {
      setSecurityHeaders(res);
      res.writeHead(200, {
        'Content-Type': 'image/png',
        'Cache-Control': 'public, max-age=86400',
      });
      fs.createReadStream(fav).pipe(res);
      return;
    }
    res.writeHead(204);
    res.end();
    return;
  }

  const targetRel = decodedPath === '/' ? 'index.html' : decodedPath.replace(/^[/\\]+/, '');
  const safePath = path.resolve(ROOT_DIR, targetRel);

  if (safePath !== ROOT_DIR && !safePath.startsWith(ROOT_PREFIX)) {
    setSecurityHeaders(res);
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  if (decodedPath !== '/' && isBlockedPath(safePath)) {
    setSecurityHeaders(res);
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
    return;
  }

  const tryServeFile = (candidatePath, allowHtmlFallback) => {
    fs.stat(candidatePath, (err, stats) => {
      if (err || !stats.isFile()) {
        if (allowHtmlFallback && !path.extname(candidatePath)) {
          tryServeFile(`${candidatePath}.html`, false);
          return;
        }
        setSecurityHeaders(res);
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not Found');
        return;
      }

      const ext = path.extname(candidatePath).toLowerCase();
      const contentType = MIME_TYPES[ext] || 'application/octet-stream';
      const acceptEncoding = String(req.headers['accept-encoding'] || '');
      const shouldGzip = COMPRESSIBLE_EXTS.has(ext) && acceptEncoding.includes('gzip');

      setSecurityHeaders(res);
      const headers = {
        'Content-Type': contentType,
        'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=86400',
        Vary: 'Accept-Encoding',
      };

      if (shouldGzip) {
        headers['Content-Encoding'] = 'gzip';
        res.writeHead(200, headers);
        fs.createReadStream(candidatePath).pipe(zlib.createGzip()).pipe(res);
        return;
      }

      headers['Content-Length'] = stats.size;
      res.writeHead(200, headers);
      fs.createReadStream(candidatePath).pipe(res);
    });
  };

  tryServeFile(safePath, true);
}

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  if (urlPath.startsWith('/api/')) {
    handleApi(req, res, urlPath);
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    setSecurityHeaders(res);
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Method Not Allowed');
    return;
  }

  serveStatic(req, res, urlPath);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Pristine Elite Deep Cleaning running at http://localhost:${PORT}`);
});
