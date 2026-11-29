'use strict';
// stashdb 1.4.0 - tiny in-memory document store (synchronous API)

function typeOk(expected, value) {
  if (expected === 'number') return typeof value === 'number' && !Number.isNaN(value);
  if (expected === 'string') return typeof value === 'string';
  if (expected === 'boolean') return typeof value === 'boolean';
  if (expected === 'array') return Array.isArray(value);
  return true;
}

function clone(doc) {
  return doc ? JSON.parse(JSON.stringify(doc)) : doc;
}

function createStore(options) {
  options = options || {};
  const name = options.name || 'store';
  const schema = options.schema || {};
  const maxItems = options.maxItems || Infinity;
  const docs = new Map();
  const listeners = { change: [] };
  let nextId = 1;

  function validate(doc, partial) {
    const keys = Object.keys(schema);
    for (const key of keys) {
      if (partial && !(key in doc)) continue;
      if (!(key in doc) || doc[key] === undefined || doc[key] === null) {
        throw new Error('Validation failed: ' + key + ' is required');
      }
      if (!typeOk(schema[key], doc[key])) {
        throw new Error('Validation failed: ' + key + ' must be ' + schema[key]);
      }
    }
  }

  function emit(type, doc) {
    listeners.change.forEach(function (fn) { fn(type, clone(doc)); });
  }

  function matches(doc, filter) {
    if (typeof filter === 'function') return !!filter(doc);
    return Object.keys(filter || {}).every(function (k) { return doc[k] === filter[k]; });
  }

  const store = {
    name: name,

    // returns the new numeric id
    add: function (data) {
      validate(data, false);
      if (docs.size >= maxItems) throw new Error('Store "' + name + '" is full');
      const id = nextId++;
      const doc = Object.assign({}, clone(data), { id: id });
      docs.set(id, doc);
      emit('add', doc);
      return id;
    },

    // returns the document or null
    get: function (id) {
      return clone(docs.get(Number(id)) || null);
    },

    // returns an array. `filter` is an equality object OR a predicate function.
    // opts: { sortBy, order: 'asc'|'desc', skip, limit }
    find: function (filter, opts) {
      opts = opts || {};
      let out = Array.from(docs.values()).filter(function (d) { return matches(d, filter); });
      if (opts.sortBy) {
        const dir = opts.order === 'desc' ? -1 : 1;
        out.sort(function (a, b) {
          if (a[opts.sortBy] < b[opts.sortBy]) return -1 * dir;
          if (a[opts.sortBy] > b[opts.sortBy]) return 1 * dir;
          return 0;
        });
      }
      if (opts.skip) out = out.slice(opts.skip);
      if (opts.limit !== undefined) out = out.slice(0, opts.limit);
      return out.map(clone);
    },

    all: function () {
      return store.find({});
    },

    // returns a number
    count: function (filter) {
      return store.find(filter || {}).length;
    },

    // returns the updated document, or null when the id does not exist
    update: function (id, changes) {
      const existing = docs.get(Number(id));
      if (!existing) return null;
      validate(changes, true);
      const doc = Object.assign({}, existing, clone(changes), { id: existing.id });
      docs.set(existing.id, doc);
      emit('update', doc);
      return clone(doc);
    },

    // returns true when something was removed, false otherwise
    remove: function (id) {
      const existing = docs.get(Number(id));
      if (!existing) return false;
      docs.delete(existing.id);
      emit('remove', existing);
      return true;
    },

    // handler(type, doc) where type is 'add' | 'update' | 'remove'
    on: function (event, handler) {
      if (event !== 'change') throw new Error('Unknown event: ' + event);
      listeners.change.push(handler);
    }
  };

  return store;
}

module.exports = { createStore: createStore };
