'use strict';
const orderModel = require('../models/orders');
const { HttpError, json } = require('../utils/http');
const { toInt } = require('../utils/format');
module.exports = function (router) {
  router.get('/api/orders', async function (req) {
    return { items: await orderModel.list({
      status: req.query.status, customerId: toInt(req.query.customerId, undefined)
    }) };
  });
  router.get('/api/orders/:id', async function (req) {
    const o = await orderModel.getById(req.params.id);
    if (!o) throw new HttpError(404, 'Order not found');
    return o;
  });
  router.post('/api/orders', async function (req, res) {
    json(res, 201, await orderModel.create(req.body));
  });
  router.post('/api/orders/:id/cancel', async function (req) {
    return await orderModel.cancel(req.params.id);
  });
};
