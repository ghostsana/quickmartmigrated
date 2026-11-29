'use strict';
const { orders, products } = require('../db');
const productModel = require('../models/products');
async function lowStockReport(threshold) {
  return (await productModel.lowStock(threshold)).map(p => ({
    id: p.id, name: p.name, stock: p.stock, needed: threshold - p.stock
  }));
}
async function salesReport() {
  const result = await orders.query({ where: { status: 'placed' } });
  const placed = result.docs;
  const byCategory = {};
  let totalRevenue = 0;
  for (const order of placed) {
    totalRevenue += order.total;
    for (const line of order.items) {
      const p = await products.getById(line.productId);
      const category = p ? p.category : 'unknown';
      byCategory[category] = (byCategory[category] || 0) + line.unitPrice * line.qty;
    }
  }
  Object.keys(byCategory).forEach(k => { byCategory[k] = Math.round(byCategory[k] * 100) / 100; });
  return { orderCount: placed.length, totalRevenue: Math.round(totalRevenue * 100) / 100, byCategory };
}
module.exports = { lowStockReport, salesReport };
