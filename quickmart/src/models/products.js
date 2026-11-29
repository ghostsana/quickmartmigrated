'use strict';
const { products } = require('../db');
const { HttpError } = require('../utils/http');
const { publicDoc } = require('../utils/doc');
const config = require('../config');
const SORTABLE = ['id', 'name', 'price', 'stock'];
function assertValidFields(data) {
  if ('name' in data && (typeof data.name !== 'string' || !data.name.trim()))
    throw new HttpError(400, 'Validation failed: name must be a non-empty string');
  if ('price' in data && (typeof data.price !== 'number' || data.price < 0))
    throw new HttpError(400, 'Validation failed: price must be a number >= 0');
  if ('stock' in data && (typeof data.stock !== 'number' || data.stock < 0 || !Number.isInteger(data.stock)))
    throw new HttpError(400, 'Validation failed: stock must be a whole number >= 0');
  if ('category' in data && typeof data.category !== 'string')
    throw new HttpError(400, 'Validation failed: category must be a string');
}
function pick(data) {
  const out = {};
  ['name', 'price', 'stock', 'category'].forEach(k => { if (data[k] !== undefined) out[k] = data[k]; });
  return out;
}
async function list(opts) {
  const sort = SORTABLE.indexOf(opts.sort) === -1 ? '_id' : (opts.sort === 'id' ? '_id' : opts.sort);
  const direction = opts.order === 'desc' ? 'desc' : 'asc';
  const page = Math.max(opts.page || 1, 1);
  const pageSize = Math.min(Math.max(opts.pageSize || config.PAGE_SIZE_DEFAULT, 1), config.PAGE_SIZE_MAX);
  const where = {};
  if (opts.category) where.category = opts.category;
  if (opts.minPrice !== undefined) where.price = Object.assign({}, where.price, { $gte: opts.minPrice });
  if (opts.maxPrice !== undefined) where.price = Object.assign({}, where.price, { $lte: opts.maxPrice });
  const result = await products.query({
    where, orderBy: [{ field: sort, direction }],
    offset: (page - 1) * pageSize, limit: pageSize
  });
  return { items: result.docs.map(publicDoc), page, pageSize, total: result.total };
}
async function getById(id) { return publicDoc(await products.getById(id)); }
async function create(data) {
  const fields = pick(data);
  assertValidFields(fields);
  return publicDoc(await products.insert(fields));
}
async function update(id, changes) {
  const fields = pick(changes);
  assertValidFields(fields);
  try { return publicDoc(await products.patch(id, fields)); }
  catch (err) { if (err && err.code === 'E_NOT_FOUND') return null; throw err; }
}
async function remove(id) { return (await products.delete(id)).deleted; }
async function adjustStock(id, delta) {
  const p = await products.getById(id);
  if (!p) return null;
  return publicDoc(await products.patch(id, { stock: p.stock + delta }));
}
async function lowStock(threshold) {
  const result = await products.query({
    where: { stock: { $lt: threshold } },
    orderBy: [{ field: 'stock', direction: 'asc' }, { field: '_id', direction: 'asc' }]
  });
  return result.docs.map(publicDoc);
}
module.exports = { list, getById, create, update, remove, adjustStock, lowStock };
