'use strict';
const { orders, customers, products } = require('../db');
const productModel = require('./products');
const { HttpError } = require('../utils/http');
const { publicDoc } = require('../utils/doc');
async function list(opts) {
  const where = {};
  if (opts.status) where.status = opts.status;
  if (opts.customerId !== undefined) where.customerId = opts.customerId;
  const result = await orders.query({ where, orderBy: [{ field: '_id', direction: 'desc' }] });
  return result.docs.map(publicDoc);
}
async function getById(id) { return publicDoc(await orders.getById(id)); }
async function listForCustomer(customerId) {
  const result = await orders.query({ where: { customerId }, orderBy: [{ field: '_id', direction: 'asc' }] });
  return result.docs.map(publicDoc);
}
async function create(data) {
  const customer = await customers.getById(data.customerId);
  if (!customer) throw new HttpError(404, 'Customer not found');
  if (!Array.isArray(data.items) || data.items.length === 0)
    throw new HttpError(400, 'Validation failed: items must be a non-empty array');
  const lines = [];
  let total = 0;
  for (const item of data.items) {
    const qty = item.qty;
    if (!Number.isInteger(qty) || qty < 1)
      throw new HttpError(400, 'Validation failed: qty must be a whole number >= 1');
    const p = await products.getById(item.productId);
    if (!p) throw new HttpError(404, 'Product ' + item.productId + ' not found');
    if (p.stock < qty) throw new HttpError(409, 'Insufficient stock for ' + p.name);
    lines.push({ productId: p._id, name: p.name, qty, unitPrice: p.price });
    total += p.price * qty;
  }
  for (const line of lines) await productModel.adjustStock(line.productId, -line.qty);
  return publicDoc(await orders.insert({
    customerId: customer._id, items: lines,
    total: Math.round(total * 100) / 100, status: 'placed'
  }));
}
async function cancel(id) {
  const order = await orders.getById(id);
  if (!order) throw new HttpError(404, 'Order not found');
  if (order.status !== 'placed') throw new HttpError(409, 'Only placed orders can be cancelled');
  for (const line of order.items) await productModel.adjustStock(line.productId, line.qty);
  return publicDoc(await orders.patch(id, { status: 'cancelled' }));
}
module.exports = { list, getById, listForCustomer, create, cancel };
