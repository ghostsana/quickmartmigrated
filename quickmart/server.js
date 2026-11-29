'use strict';
const { startServer } = require('./src/app');
const config = require('./src/config');

startServer(config.PORT).then(function (info) {
  console.log('QuickMart running at ' + info.url);
}).catch(function (err) {
  console.error('Failed to start:', err);
  process.exit(1);
});
