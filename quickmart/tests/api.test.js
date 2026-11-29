'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
let server;
let base;

async function api(method, url, body) {
  const res = await fetch(base + url, {
    method: method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch (e) { data = text; }
  return { status: res.status, body: data };
}

function keys(obj) {
  return Object.keys(obj).sort();
}

function sourceFiles(dir) {
  let out = [];
  fs.readdirSync(dir, { withFileTypes: true }).forEach(function (e) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out = out.concat(sourceFiles(p));
    else if (p.endsWith('.js')) out.push(p);
  });
  return out;
}

before(async function () {
  const { startServer } = require('../src/app');
  const info = await startServer(0);
  server = info.server;
  base = info.url;
});

after(function () {
  if (server) server.close();
});

// ---------------------------------------------------------------- migration

test('app uses stashdb 2.x', function () {
  const pkg = JSON.parse(fs.readFileSync(require.resolve('stashdb/package.json'), 'utf8'));
  assert.match(pkg.version, /^2\./);
});

test('package.json depends on stashdb 2.x', function () {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert.match(pkg.dependencies.stashdb, /2\.0\.0/);
});

test('no stashdb 1.x calls are left in the source', function () {
  const files = sourceFiles(path.join(ROOT, 'src')).concat(sourceFiles(path.join(ROOT, 'seed')));
  files.forEach(function (f) {
    const src = fs.readFileSync(f, 'utf8');
    assert.ok(!/createStore/.test(src), 'createStore still used in ' + path.relative(ROOT, f));
    assert.ok(!/\.on\(\s*['"]change['"]/.test(src), "store.on('change') still used in " + path.relative(ROOT, f));
  });
});

// ------------------------------------------------------------------ startup

test('activity log is empty after startup', async function () {
  const r = await api('GET', '/api/activity');
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { items: [] });
});

test('GET / serves the front-end', async function () {
  const r = await api('GET', '/');
  assert.equal(r.status, 200);
  assert.ok(String(r.body).includes('QuickMart'));
});

test('unknown static file is 404', async function () {
  const r = await api('GET', '/nope.js');
  assert.equal(r.status, 404);
});

// ----------------------------------------------------------------- products

test('GET /api/products returns the first page', async function () {
  const r = await api('GET', '/api/products');
  assert.equal(r.status, 200);
  assert.equal(r.body.page, 1);
  assert.equal(r.body.pageSize, 5);
  assert.equal(r.body.total, 12);
  assert.equal(r.body.items.length, 5);
  assert.deepEqual(r.body.items.map(function (p) { return p.id; }), [1, 2, 3, 4, 5]);
  assert.deepEqual(keys(r.body.items[0]), ['category', 'id', 'name', 'price', 'stock']);
});

test('product list filters by category', async function () {
  const r = await api('GET', '/api/products?category=electronics');
  assert.equal(r.body.total, 3);
  assert.ok(r.body.items.every(function (p) { return p.category === 'electronics'; }));
});

test('product list filters by price range and sorts', async function () {
  const r = await api('GET', '/api/products?minPrice=300&maxPrice=500&sort=price');
  assert.equal(r.body.total, 4);
  assert.deepEqual(r.body.items.map(function (p) { return p.price; }), [310, 330, 350, 450]);
});

test('product list: descending sort and paging', async function () {
  const r = await api('GET', '/api/products?sort=price&order=desc&page=2');
  assert.equal(r.body.page, 2);
  assert.equal(r.body.total, 12);
  assert.equal(r.body.items[0].name, 'Green Tea 100 bags');
  assert.equal(r.body.items.length, 5);
});

test('product list: page size is capped and bad sort falls back to id', async function () {
  const r = await api('GET', '/api/products?pageSize=500&sort=nonsense');
  assert.equal(r.body.pageSize, 20);
  assert.equal(r.body.items.length, 12);
  assert.equal(r.body.items[0].id, 1);
});

test('GET /api/products/:id', async function () {
  const r = await api('GET', '/api/products/3');
  assert.equal(r.status, 200);
  assert.equal(r.body.name, 'Green Tea 100 bags');
  assert.deepEqual(keys(r.body), ['category', 'id', 'name', 'price', 'stock']);
  assert.equal(typeof r.body.id, 'number');
});

test('GET unknown product is 404', async function () {
  const r = await api('GET', '/api/products/999');
  assert.equal(r.status, 404);
  assert.deepEqual(r.body, { error: 'Product not found' });
});

test('POST /api/products creates a product', async function () {
  const r = await api('POST', '/api/products', { name: 'Stapler', price: 275, stock: 9, category: 'stationery' });
  assert.equal(r.status, 201);
  assert.deepEqual(r.body, { id: 13, name: 'Stapler', price: 275, stock: 9, category: 'stationery' });
});

test('POST /api/products ignores unknown fields', async function () {
  const r = await api('POST', '/api/products', { name: 'Tape', price: 60, stock: 20, category: 'stationery', secret: 'x' });
  assert.equal(r.status, 201);
  assert.deepEqual(keys(r.body), ['category', 'id', 'name', 'price', 'stock']);
  const del = await api('DELETE', '/api/products/' + r.body.id);
  assert.equal(del.status, 200);
});

test('POST /api/products validates input', async function () {
  const wrongType = await api('POST', '/api/products', { name: 'X', price: 'cheap', stock: 1, category: 'c' });
  assert.equal(wrongType.status, 400);
  assert.match(wrongType.body.error, /^Validation failed/);
  assert.match(wrongType.body.error, /price/);

  const missing = await api('POST', '/api/products', { price: 1, stock: 1, category: 'c' });
  assert.equal(missing.status, 400);
  assert.match(missing.body.error, /name/);

  const negative = await api('POST', '/api/products', { name: 'X', price: -5, stock: 1, category: 'c' });
  assert.equal(negative.status, 400);
  assert.match(negative.body.error, /price/);
});

test('PUT /api/products/:id updates fields', async function () {
  const r = await api('PUT', '/api/products/13', { price: 299 });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { id: 13, name: 'Stapler', price: 299, stock: 9, category: 'stationery' });
});

test('PUT validates and 404s', async function () {
  const bad = await api('PUT', '/api/products/13', { stock: 'many' });
  assert.equal(bad.status, 400);
  assert.match(bad.body.error, /stock/);

  const neg = await api('PUT', '/api/products/13', { stock: -1 });
  assert.equal(neg.status, 400);

  const missing = await api('PUT', '/api/products/999', { price: 1 });
  assert.equal(missing.status, 404);
  assert.deepEqual(missing.body, { error: 'Product not found' });
});

test('DELETE /api/products/:id', async function () {
  const r = await api('DELETE', '/api/products/13');
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { deleted: true });

  const again = await api('DELETE', '/api/products/13');
  assert.equal(again.status, 404);

  const get = await api('GET', '/api/products/13');
  assert.equal(get.status, 404);
});

// ---------------------------------------------------------------- customers

test('GET /api/customers', async function () {
  const r = await api('GET', '/api/customers');
  assert.equal(r.status, 200);
  assert.equal(r.body.items.length, 3);
  assert.deepEqual(keys(r.body.items[0]), ['email', 'id', 'name']);
});

test('customer search matches name or email, sorted by name', async function () {
  const r = await api('GET', '/api/customers?search=EXAMPLE');
  assert.deepEqual(r.body.items.map(function (c) { return c.name; }), ['Ayesha Khan', 'Bilal Ahmed', 'Sara Malik']);

  const one = await api('GET', '/api/customers?search=sara');
  assert.equal(one.body.items.length, 1);
  assert.equal(one.body.items[0].id, 3);
});

test('POST /api/customers creates and normalises email', async function () {
  const r = await api('POST', '/api/customers', { name: 'Zain Ali', email: '  Zain@Example.com ' });
  assert.equal(r.status, 201);
  assert.deepEqual(r.body, { id: 4, name: 'Zain Ali', email: 'zain@example.com' });
});

test('customer validation and duplicates', async function () {
  const dup = await api('POST', '/api/customers', { name: 'Other', email: 'ZAIN@example.com' });
  assert.equal(dup.status, 409);
  assert.deepEqual(dup.body, { error: 'A customer with this email already exists' });

  const bad = await api('POST', '/api/customers', { name: 'Nope', email: 'not-an-email' });
  assert.equal(bad.status, 400);
  assert.match(bad.body.error, /email/);

  const missing = await api('POST', '/api/customers', { email: 'a@b.com' });
  assert.equal(missing.status, 400);
  assert.match(missing.body.error, /name/);
});

test('GET /api/customers/:id', async function () {
  const r = await api('GET', '/api/customers/4');
  assert.equal(r.status, 200);
  assert.equal(r.body.name, 'Zain Ali');

  const missing = await api('GET', '/api/customers/99');
  assert.equal(missing.status, 404);
  assert.deepEqual(missing.body, { error: 'Customer not found' });
});

// ------------------------------------------------------------------- orders

test('GET /api/orders is newest first', async function () {
  const r = await api('GET', '/api/orders');
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.items.map(function (o) { return o.id; }), [2, 1]);
  assert.deepEqual(keys(r.body.items[0]), ['customerId', 'id', 'items', 'status', 'total']);
});

test('orders can be filtered', async function () {
  const byCustomer = await api('GET', '/api/orders?customerId=1');
  assert.deepEqual(byCustomer.body.items.map(function (o) { return o.id; }), [1]);

  const byStatus = await api('GET', '/api/orders?status=cancelled');
  assert.deepEqual(byStatus.body.items, []);
});

test('POST /api/orders places an order and reduces stock', async function () {
  const r = await api('POST', '/api/orders', { customerId: 1, items: [{ productId: 4, qty: 2 }] });
  assert.equal(r.status, 201);
  assert.equal(r.body.id, 3);
  assert.equal(r.body.status, 'placed');
  assert.equal(r.body.total, 360);
  assert.deepEqual(r.body.items, [{ productId: 4, name: 'Notebook A4', qty: 2, unitPrice: 180 }]);

  const p = await api('GET', '/api/products/4');
  assert.equal(p.body.stock, 115);
});

test('order rejects insufficient stock without changing anything', async function () {
  const r = await api('POST', '/api/orders', { customerId: 1, items: [{ productId: 7, qty: 1 }, { productId: 9, qty: 5 }] });
  assert.equal(r.status, 409);
  assert.deepEqual(r.body, { error: 'Insufficient stock for Power Bank 10000mAh' });

  const usb = await api('GET', '/api/products/7');
  assert.equal(usb.body.stock, 30);
  const pb = await api('GET', '/api/products/9');
  assert.equal(pb.body.stock, 2);
});

test('order input validation', async function () {
  const noCustomer = await api('POST', '/api/orders', { customerId: 99, items: [{ productId: 1, qty: 1 }] });
  assert.equal(noCustomer.status, 404);
  assert.deepEqual(noCustomer.body, { error: 'Customer not found' });

  const noProduct = await api('POST', '/api/orders', { customerId: 1, items: [{ productId: 99, qty: 1 }] });
  assert.equal(noProduct.status, 404);
  assert.deepEqual(noProduct.body, { error: 'Product 99 not found' });

  const badQty = await api('POST', '/api/orders', { customerId: 1, items: [{ productId: 1, qty: 0 }] });
  assert.equal(badQty.status, 400);

  const empty = await api('POST', '/api/orders', { customerId: 1, items: [] });
  assert.equal(empty.status, 400);
  assert.match(empty.body.error, /items/);
});

test('cancelling an order restores stock', async function () {
  const r = await api('POST', '/api/orders/3/cancel');
  assert.equal(r.status, 200);
  assert.equal(r.body.status, 'cancelled');

  const p = await api('GET', '/api/products/4');
  assert.equal(p.body.stock, 117);

  const again = await api('POST', '/api/orders/3/cancel');
  assert.equal(again.status, 409);
  assert.deepEqual(again.body, { error: 'Only placed orders can be cancelled' });

  const missing = await api('POST', '/api/orders/999/cancel');
  assert.equal(missing.status, 404);
  assert.deepEqual(missing.body, { error: 'Order not found' });
});

test('GET /api/orders/:id', async function () {
  const r = await api('GET', '/api/orders/3');
  assert.equal(r.status, 200);
  assert.equal(r.body.status, 'cancelled');

  const missing = await api('GET', '/api/orders/999');
  assert.equal(missing.status, 404);
});

test('GET /api/customers/:id/orders', async function () {
  const r = await api('GET', '/api/customers/1/orders');
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.items.map(function (o) { return o.id; }), [1, 3]);

  const missing = await api('GET', '/api/customers/99/orders');
  assert.equal(missing.status, 404);
});

// ------------------------------------------------------------------ reports

test('low-stock report (default threshold)', async function () {
  const r = await api('GET', '/api/reports/low-stock');
  assert.equal(r.status, 200);
  assert.equal(r.body.threshold, 5);
  assert.deepEqual(r.body.items, [
    { id: 3, name: 'Green Tea 100 bags', stock: 2, needed: 3 },
    { id: 9, name: 'Power Bank 10000mAh', stock: 2, needed: 3 },
    { id: 6, name: 'Highlighter Set', stock: 4, needed: 1 }
  ]);
});

test('low-stock report (custom threshold)', async function () {
  const r = await api('GET', '/api/reports/low-stock?threshold=10');
  assert.equal(r.body.threshold, 10);
  assert.deepEqual(r.body.items.map(function (i) { return i.id; }), [3, 9, 6, 12]);
});

test('sales report ignores cancelled orders', async function () {
  const placed = await api('POST', '/api/orders', { customerId: 3, items: [{ productId: 7, qty: 2 }] });
  assert.equal(placed.status, 201);
  assert.equal(placed.body.id, 4);

  const r = await api('GET', '/api/reports/sales');
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, {
    orderCount: 3,
    totalRevenue: 4660,
    byCategory: { grocery: 3420, stationery: 540, electronics: 700 }
  });
});

// ----------------------------------------------------------------- activity

test('activity log reports add / update / remove', async function () {
  const created = await api('POST', '/api/products', { name: 'Marker', price: 90, stock: 10, category: 'stationery' });
  let r = await api('GET', '/api/activity');
  assert.equal(r.body.items[0].store, 'products');
  assert.equal(r.body.items[0].type, 'add');
  assert.equal(r.body.items[0].id, created.body.id);
  assert.equal(typeof r.body.items[0].at, 'string');

  await api('PUT', '/api/products/' + created.body.id, { stock: 11 });
  r = await api('GET', '/api/activity');
  assert.equal(r.body.items[0].type, 'update');
  assert.equal(r.body.items[0].id, created.body.id);

  await api('DELETE', '/api/products/' + created.body.id);
  r = await api('GET', '/api/activity');
  assert.equal(r.body.items[0].type, 'remove');
  assert.equal(r.body.items[0].id, created.body.id);
  assert.deepEqual(keys(r.body.items[0]), ['at', 'id', 'store', 'type']);
});

test('activity log records orders and customers and caps at 20', async function () {
  await api('POST', '/api/customers', { name: 'Hina Raza', email: 'hina@example.com' });
  const r = await api('GET', '/api/activity');
  assert.equal(r.body.items[0].store, 'customers');
  assert.equal(r.body.items[0].type, 'add');
  assert.ok(r.body.items.length <= 20);
  r.body.items.forEach(function (i) {
    assert.ok(['add', 'update', 'remove'].indexOf(i.type) !== -1);
  });
});

// --------------------------------------------------------------- store limit

test('product limit returns 409', async function () {
  const current = (await api('GET', '/api/products?pageSize=1')).body.total;
  const room = 200 - current;
  for (let i = 0; i < room; i++) {
    const ok = await api('POST', '/api/products', { name: 'Bulk ' + i, price: 1, stock: 1, category: 'bulk' });
    assert.equal(ok.status, 201);
  }
  const over = await api('POST', '/api/products', { name: 'Too many', price: 1, stock: 1, category: 'bulk' });
  assert.equal(over.status, 409);
  assert.deepEqual(over.body, { error: 'Limit reached' });
});
