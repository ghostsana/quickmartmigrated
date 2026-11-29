'use strict';
const customerModel = require('../models/customers');
const orderModel = require('../models/orders');
const { HttpError, json } = require('../utils/http');
module.exports = function (router) {
  router.get('/api/customers', async function (req) {
    return { items: await customerModel.list(req.query.search) };
  });
  router.post('/api/customers', async function (req, res) {
    json(res, 201, await customerModel.create(req.body));
  });
  router.get('/api/customers/:id', async function (req) {
    const c = await customerModel.getById(req.params.id);
    if (!c) throw new HttpError(404, 'Customer not found');
    return c;
  });
  router.get('/api/customers/:id/orders', async function (req) {
    const c = await customerModel.getById(req.params.id);
    if (!c) throw new HttpError(404, 'Customer not found');
    return { items: await orderModel.listForCustomer(c.id) };
  });
};
