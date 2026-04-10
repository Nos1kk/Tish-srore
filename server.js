/* =====================================================
   TISH STORE — Server v2
   Express + file-based persistence
   ===================================================== */

const express = require('express');
const fs = require('fs');
const path = require('path');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 80;
const DATA_DIR = process.env.DATA_DIR || path.join('/data');

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Middleware
app.use(cors());
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Content-Security-Policy', 
    "default-src 'self'; " +
    "script-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com https://apis.google.com; " +
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://fonts.gstatic.com https://accounts.google.com; " +
    "font-src 'self' https://fonts.gstatic.com; " +
    "img-src 'self' data: blob: https://*.googleusercontent.com; " +
    "connect-src 'self' https://accounts.google.com https://oauth2.googleapis.com; " +
    "frame-src https://accounts.google.com;"
  );

  // Rate limiting на уровне сервера
  next();
});

// Simple in-memory rate limiter
const _ipRequests = {};

app.use((req, res, next) => {
  const ip = req.ip || req.connection.remoteAddress || 'unknown';
  const now = Date.now();
  
  if (!_ipRequests[ip]) _ipRequests[ip] = [];
  // Убираем запросы старше минуты
  _ipRequests[ip] = _ipRequests[ip].filter(t => now - t < 60000);
  
  if (_ipRequests[ip].length > 200) { // 200 запросов в минуту
    return res.status(429).json({ 
      success: false, 
      error: 'Too many requests. Please slow down.' 
    });
  }
  
  _ipRequests[ip].push(now);
  next();
});

// Очистка памяти каждые 5 минут
setInterval(() => {
  const now = Date.now();
  Object.keys(_ipRequests).forEach(ip => {
    _ipRequests[ip] = _ipRequests[ip].filter(t => now - t < 60000);
    if (_ipRequests[ip].length === 0) delete _ipRequests[ip];
  });
}, 300000);

// Input sanitization middleware
app.use((req, res, next) => {
  if (req.body && typeof req.body === 'object') {
    // Проверяем размер тела запроса
    const bodyStr = JSON.stringify(req.body);
    if (bodyStr.length > 52428800) { // 50MB
      return res.status(413).json({ success: false, error: 'Request too large' });
    }
  }
  next();
});

app.use(express.json({ limit: '50mb' }));
app.use(express.static(__dirname));

// ═══════════════════════════════════════════════════════
// DATA PERSISTENCE HELPERS
// ═══════════════════════════════════════════════════════

function getDataFilePath(key) {
  // Sanitize key to prevent directory traversal
  const safeKey = key.replace(/[^a-zA-Z0-9_-]/g, '_');
  return path.join(DATA_DIR, safeKey + '.json');
}

function readData(key) {
  const filePath = getDataFilePath(key);
  try {
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, 'utf8');
      return JSON.parse(raw);
    }
  } catch (e) {
    console.error(`Error reading ${key}:`, e.message);
  }
  return null;
}

function writeData(key, value) {
  const filePath = getDataFilePath(key);
  try {
    fs.writeFileSync(filePath, JSON.stringify(value, null, 2), 'utf8');
    return true;
  } catch (e) {
    console.error(`Error writing ${key}:`, e.message);
    return false;
  }
}

function deleteData(key) {
  const filePath = getDataFilePath(key);
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
      return true;
    }
  } catch (e) {
    console.error(`Error deleting ${key}:`, e.message);
  }
  return false;
}

function listDataKeys() {
  try {
    return fs.readdirSync(DATA_DIR)
      .filter(f => f.endsWith('.json'))
      .map(f => f.replace('.json', ''));
  } catch (e) {
    return [];
  }
}

// ═══════════════════════════════════════════════════════
// API ROUTES
// ═══════════════════════════════════════════════════════

// GET single data key
app.get('/api/data/:key', (req, res) => {
  const key = req.params.key;
  const data = readData(key);
  
  if (data !== null) {
    res.json({ success: true, key, value: data });
  } else {
    res.json({ success: true, key, value: null });
  }
});

// POST (set) single data key
app.post('/api/data/:key', (req, res) => {
  const key = req.params.key;
  const { value } = req.body;
  
  if (value === undefined) {
    return res.status(400).json({ success: false, error: 'Missing value' });
  }
  
  const ok = writeData(key, value);
  res.json({ success: ok, key });
});

// DELETE single data key
app.delete('/api/data/:key', (req, res) => {
  const key = req.params.key;
  const ok = deleteData(key);
  res.json({ success: ok, key });
});

// GET all data keys
app.get('/api/data', (req, res) => {
  const keys = listDataKeys();
  res.json({ success: true, keys });
});

// ═══════════════════════════════════════════════════════
// BULK SYNC — client sends all data at once
// ═══════════════════════════════════════════════════════
app.post('/api/sync', (req, res) => {
  const { data } = req.body;
  
  if (!data || typeof data !== 'object') {
    return res.status(400).json({ success: false, error: 'Missing data object' });
  }
  
  let saved = 0;
  let errors = 0;
  
  Object.entries(data).forEach(([key, value]) => {
    if (writeData(key, value)) {
      saved++;
    } else {
      errors++;
    }
  });
  
  res.json({ success: true, saved, errors });
});

// GET bulk — return all data
app.get('/api/sync', (req, res) => {
  const keys = listDataKeys();
  const data = {};
  
  keys.forEach(key => {
    const value = readData(key);
    if (value !== null) {
      data[key] = value;
    }
  });
  
  res.json({ success: true, data });
});

// ═══════════════════════════════════════════════════════
// PROFILE-SPECIFIC ENDPOINTS
// ═══════════════════════════════════════════════════════

// Get profile
app.get('/api/profile', (req, res) => {
  const profile = readData('tish_profile');
  res.json({ success: true, profile: profile || {} });
});

// Update profile
app.post('/api/profile', (req, res) => {
  const { profile } = req.body;
  if (!profile) {
    return res.status(400).json({ success: false, error: 'Missing profile' });
  }
  
  writeData('tish_profile', profile);
  res.json({ success: true });
});

// ═══════════════════════════════════════════════════════
// REVIEWS ENDPOINTS
// ═══════════════════════════════════════════════════════

// Get all reviews
app.get('/api/reviews', (req, res) => {
  const profile = readData('tish_profile') || {};
  const reviews = profile.reviews || [];
  
  const status = req.query.status; // optional filter
  const filtered = status 
    ? reviews.filter(r => r.status === status)
    : reviews;
  
  res.json({ success: true, reviews: filtered, total: reviews.length });
});

// Update review status
app.post('/api/reviews/:id/status', (req, res) => {
  const reviewId = parseInt(req.params.id);
  const { status, rejectReason, rejectComment } = req.body;
  
  if (!['pending_moderation', 'approved', 'rejected'].includes(status)) {
    return res.status(400).json({ success: false, error: 'Invalid status' });
  }
  
  const profile = readData('tish_profile') || {};
  const review = (profile.reviews || []).find(r => r.id === reviewId);
  
  if (!review) {
    return res.status(404).json({ success: false, error: 'Review not found' });
  }
  
  review.status = status;
  if (status === 'rejected') {
    review.rejectReason = rejectReason || 'other';
    review.rejectComment = rejectComment || '';
  } else {
    delete review.rejectReason;
    delete review.rejectComment;
  }
  
  writeData('tish_profile', profile);
  
  // Also update review counts
  updateReviewCounts(profile);
  
  res.json({ success: true, review });
});

// Delete review
app.delete('/api/reviews/:id', (req, res) => {
  const reviewId = parseInt(req.params.id);
  
  const profile = readData('tish_profile') || {};
  const before = (profile.reviews || []).length;
  profile.reviews = (profile.reviews || []).filter(r => r.id !== reviewId);
  const after = profile.reviews.length;
  
  writeData('tish_profile', profile);
  
  // Update review counts
  updateReviewCounts(profile);
  
  res.json({ success: true, deleted: before !== after });
});

// Get review counts for products
app.get('/api/review-counts', (req, res) => {
  const counts = readData('tish_review_counts') || {};
  res.json({ success: true, counts });
});

function updateReviewCounts(profile) {
  const approvedReviews = (profile.reviews || []).filter(r =>
    !r.status || r.status === 'approved'
  );
  
  const counts = {};
  approvedReviews.forEach(r => {
    const keys = [
      String(r.productId || ''),
      String(r.product || ''),
      String(r.orderId || '')
    ].filter(k => k && k !== 'NaN' && k !== 'undefined');
    
    keys.forEach(key => {
      if (!counts[key]) counts[key] = { count: 0, totalRating: 0, ratings: [] };
      counts[key].count++;
      counts[key].totalRating += (r.rating || 5);
      counts[key].ratings.push(r.rating || 5);
    });
  });
  
  Object.values(counts).forEach(data => {
    data.avgRating = data.count > 0 ? (data.totalRating / data.count).toFixed(1) : '5.0';
  });
  
  writeData('tish_review_counts', counts);
  return counts;
}

// ═══════════════════════════════════════════════════════
// ORDERS ENDPOINTS
// ═══════════════════════════════════════════════════════

app.get('/api/orders', (req, res) => {
  const orders = readData('tish_orders') || [];
  res.json({ success: true, orders });
});

app.post('/api/orders', (req, res) => {
  const { orders } = req.body;
  if (!orders) {
    return res.status(400).json({ success: false, error: 'Missing orders' });
  }
  writeData('tish_orders', orders);
  res.json({ success: true });
});

app.post('/api/orders/:id/status', (req, res) => {
  const orderId = req.params.id;
  const { status } = req.body;
  
  const orders = readData('tish_orders') || [];
  const order = orders.find(o => o.id === orderId);
  
  if (!order) {
    return res.status(404).json({ success: false, error: 'Order not found' });
  }
  
  order.status = status;
  if (status === 'completed') {
    order.completedAt = new Date().toISOString();
  }
  if (status === 'prepaid') {
    order.prepaidAt = new Date().toISOString();
    order.chatId = order.chatId || 'chat_' + order.id;
  }
  
  writeData('tish_orders', orders);
  res.json({ success: true, order });
});

// ═══════════════════════════════════════════════════════
// CHAT ENDPOINTS
// ═══════════════════════════════════════════════════════

app.get('/api/chat/:chatId', (req, res) => {
  const chatId = req.params.chatId;
  const messages = readData('chat_' + chatId) || [];
  res.json({ success: true, chatId, messages });
});

app.post('/api/chat/:chatId', (req, res) => {
  const chatId = req.params.chatId;
  const { messages } = req.body;
  
  if (!messages) {
    return res.status(400).json({ success: false, error: 'Missing messages' });
  }
  
  writeData('chat_' + chatId, messages);
  res.json({ success: true, chatId });
});

// Send message to chat
app.post('/api/chat/:chatId/message', (req, res) => {
  const chatId = req.params.chatId;
  const message = req.body;
  
  if (!message) {
    return res.status(400).json({ success: false, error: 'Missing message' });
  }
  
  const messages = readData('chat_' + chatId) || [];
  message.id = message.id || Date.now();
  messages.push(message);
  
  writeData('chat_' + chatId, messages);
  res.json({ success: true, chatId, messageId: message.id });
});

// ═══════════════════════════════════════════════════════
// ADMIN ENDPOINTS
// ═══════════════════════════════════════════════════════

app.get('/api/admin/log', (req, res) => {
  const log = readData('tish_admin_log') || [];
  res.json({ success: true, log });
});

app.post('/api/admin/log', (req, res) => {
  const { action, details } = req.body;
  const log = readData('tish_admin_log') || [];
  
  log.unshift({
    id: Date.now(),
    action: action || 'Unknown',
    details: details || '',
    date: new Date().toISOString()
  });
  
  if (log.length > 200) log.length = 200;
  writeData('tish_admin_log', log);
  res.json({ success: true });
});

// Admin auth
app.post('/api/admin/auth', (req, res) => {
  const { password } = req.body;
  const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'tish2024';
  
  if (password === ADMIN_PASSWORD) {
    res.json({ success: true, token: 'admin-' + Date.now() });
  } else {
    res.status(401).json({ success: false, error: 'Invalid password' });
  }
});

// ═══════════════════════════════════════════════════════
// NFT ENDPOINTS
// ═══════════════════════════════════════════════════════

app.get('/api/nfts', (req, res) => {
  const nfts = readData('tish_admin_nfts') || [];
  res.json({ success: true, nfts });
});

app.post('/api/nfts', (req, res) => {
  const { nfts } = req.body;
  writeData('tish_admin_nfts', nfts || []);
  res.json({ success: true });
});

// ═══════════════════════════════════════════════════════
// HEALTH CHECK
// ═══════════════════════════════════════════════════════

app.get('/api/health', (req, res) => {
  const keys = listDataKeys();
  res.json({
    success: true,
    status: 'ok',
    timestamp: new Date().toISOString(),
    dataKeys: keys.length,
    uptime: process.uptime()
  });
});

// ═══════════════════════════════════════════════════════
// CATCH-ALL: Serve index.html for SPA routing
// ═══════════════════════════════════════════════════════

app.get('*', (req, res) => {
  const indexPath = path.join(__dirname, 'index.html');
  if (fs.existsSync(indexPath)) {
    res.sendFile(indexPath);
  } else {
    res.status(404).send('Not found');
  }
});

// ═══════════════════════════════════════════════════════
// ERROR HANDLING
// ═══════════════════════════════════════════════════════

app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(500).json({ success: false, error: 'Internal server error' });
});

// ═══════════════════════════════════════════════════════
// START
// ═══════════════════════════════════════════════════════

app.listen(PORT, () => {
  console.log(`
  ╔═══════════════════════════════════════════╗
  ║   TISH STORE Server v2                    ║
  ║   Running on http://localhost:${PORT}        ║
  ║   Data dir: ${DATA_DIR}                      
  ╚═══════════════════════════════════════════╝
  `);
});

module.exports = app;