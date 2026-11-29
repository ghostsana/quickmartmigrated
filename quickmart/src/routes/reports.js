'use strict';
const inventory = require('../services/inventory');
const activity = require('../services/activity');
const config = require('../config');
const { toInt } = require('../utils/format');
module.exports = function (router) {
  router.get('/api/reports/low-stock', async function (req) {
    const threshold = toInt(req.query.threshold, config.LOW_STOCK_DEFAULT);
    return { threshold, items: await inventory.lowStockReport(threshold) };
  });
  router.get('/api/reports/sales', async function () {
    return await inventory.salesReport();
  });
  router.get('/api/activity', function () {
    return { items: activity.recent(20) };
  });
};
