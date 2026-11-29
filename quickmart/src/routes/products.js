'use strict';
const productModel = require('../models/products');
const { HttpError, json } = require('../utils/http');
const { toInt, toNumber } = require('../utils/format');
module.exports = function (router) {
  router.get('/api/products', async function (req) {
    const q = req.query;
    return await productModel.list({
      category: q.category, minPrice: toNumber(q.minPrice), maxPrice: toNumber(q.maxPrice),
      sort: q.sort, order: q.order, page: toInt(q.page, 1), pageSize: toInt(q.pageSize, undefined)
    });
  });
  router.get('/api/products/:id', async function (req) {
    const p = await productModel.getById(req.params.id);
    if (!p) throw new HttpError(404, 'Product not found');
    return p;
  });
  router.post('/api/products', async function (req, res) {
    const created = await productModel.create(req.body);
    json(res, 201, created);
  });
  router.put('/api/products/:id', async function (req) {
    const updated = await productModel.update(req.params.id, req.body);
    if (!updated) throw new HttpError(404, 'Product not found');
    return updated;
  });
  router.delete('/api/products/:id', async function (req, res) {
    const removed = await productModel.remove(req.params.id);
    if (!removed) throw new HttpError(404, 'Product not found');
    json(res, 200, { deleted: true });
  });
};
