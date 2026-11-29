'use strict';
const log = [];
function attach(stores) {
  Object.keys(stores).forEach(function (key) {
    const store = stores[key];
    if (!store || typeof store.subscribe !== 'function') return;
    store.subscribe('change', function (event) {
      const types = { insert: 'add', patch: 'update', delete: 'remove' };
      log.unshift({ store: store.name, type: types[event.action], id: event.doc._id, at: new Date().toISOString() });
      if (log.length > 50) log.pop();
    });
  });
}
function recent(n) { return log.slice(0, n || 20); }
module.exports = { attach, recent };
