'use strict';
const { Stash } = require('stashdb');
const config = require('./config');
const products = new Stash('products', {
  schema: {
    name: { type: 'string', required: true },
    price: { type: 'number', required: true, min: 0 },
    stock: { type: 'number', required: true, min: 0 },
    category: { type: 'string', required: true }
  },
  limits: { maxDocs: config.MAX_PRODUCTS }
});
const customers = new Stash('customers', {
  schema: {
    name: { type: 'string', required: true },
    email: { type: 'string', required: true }
  }
});
const orders = new Stash('orders', {
  schema: {
    customerId: { type: 'number', required: true },
    items: { type: 'array', required: true },
    total: { type: 'number', required: true },
    status: { type: 'string', required: true }
  }
});
async function openAll() {
  await Promise.all([products.open(), customers.open(), orders.open()]);
}
module.exports = { products, customers, orders, openAll };
