'use strict';
// Local stand-in for the documentation server. Run: npm run docs  ->  http://localhost:4000
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.DOCS_PORT ? Number(process.env.DOCS_PORT) : 4000;

http.createServer(function (req, res) {
  const url = new URL(req.url, 'http://localhost');
  const name = url.pathname === '/' ? 'index.md' : path.basename(url.pathname);
  const file = path.join(__dirname, name);

  if (!name.endsWith('.md') || !fs.existsSync(file)) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    return res.end('Not found');
  }
  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(fs.readFileSync(file, 'utf8'));
}).listen(PORT, function () {
  console.log('stashdb docs at http://localhost:' + PORT);
});
