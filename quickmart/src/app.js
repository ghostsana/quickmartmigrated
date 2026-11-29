'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const db = require('./db');
const { Router } = require('./router');
const activity = require('./services/activity');
const seed = require('../seed/seed');
const { json } = require('./utils/http');
const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
function buildRouter() {
  const router = new Router();
  require('./routes/products')(router);
  require('./routes/customers')(router);
  require('./routes/orders')(router);
  require('./routes/reports')(router);
  return router;
}
function serveStatic(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const rel = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
  const file = path.join(PUBLIC_DIR, path.normalize(rel));
  if (file.indexOf(PUBLIC_DIR) !== 0 || !fs.existsSync(file) || fs.statSync(file).isDirectory())
    return json(res, 404, { error: 'Not found' });
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}
async function startServer(port) {
  await db.openAll();
  await seed();
  // Attach after seeding so the activity feed contains user actions, not startup data.
  activity.attach(db);
  const router = buildRouter();
  const server = http.createServer(async function (req, res) {
    const handled = await router.handle(req, res);
    if (!handled) serveStatic(req, res);
  });
  await new Promise(resolve => server.listen(port, '127.0.0.1', resolve));
  return { server, url: 'http://127.0.0.1:' + server.address().port };
}
module.exports = { startServer };
