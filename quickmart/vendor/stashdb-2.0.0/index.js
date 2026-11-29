'use strict';
// stashdb 2.0.0 - tiny in-memory document store (async API)

class StashError extends Error {
  constructor(message, code) {
    super(message);
    this.name = this.constructor.name;
    this.code = code;
  }
}

class ValidationError extends StashError {
  constructor(issues) {
    super('Document failed validation', 'E_VALIDATION');
    this.issues = issues; // [{ field, message }]
  }
}

class NotFoundError extends StashError {
  constructor(id) {
    super('No document with _id ' + id, 'E_NOT_FOUND');
    this.id = id;
  }
}

class StashNotOpenError extends StashError {
  constructor(name) {
    super('Stash "' + name + '" is not open. Call await stash.open() first.', 'E_NOT_OPEN');
  }
}

class LimitError extends StashError {
  constructor(name) {
    super('Stash "' + name + '" has reached limits.maxDocs', 'E_LIMIT');
  }
}

function clone(doc) {
  return doc ? JSON.parse(JSON.stringify(doc)) : doc;
}

function typeOk(expected, value) {
  if (expected === 'number') return typeof value === 'number' && !Number.isNaN(value);
  if (expected === 'string') return typeof value === 'string';
  if (expected === 'boolean') return typeof value === 'boolean';
  if (expected === 'array') return Array.isArray(value);
  return true;
}

const OPS = {
  $eq: (a, b) => a === b,
  $ne: (a, b) => a !== b,
  $gt: (a, b) => a > b,
  $gte: (a, b) => a >= b,
  $lt: (a, b) => a < b,
  $lte: (a, b) => a <= b,
  $in: (a, b) => Array.isArray(b) && b.includes(a)
};

function matches(doc, where) {
  return Object.keys(where || {}).every((field) => {
    const cond = where[field];
    const value = doc[field];
    if (cond !== null && typeof cond === 'object' && !Array.isArray(cond)) {
      return Object.keys(cond).every((op) => {
        if (!OPS[op]) throw new StashError('Unknown operator ' + op, 'E_QUERY');
        return OPS[op](value, cond[op]);
      });
    }
    return value === cond;
  });
}

class Stash {
  constructor(name, options) {
    if (typeof name !== 'string' || !name) {
      throw new StashError('Stash needs a name: new Stash(name, options)', 'E_CONFIG');
    }
    options = options || {};
    this.name = name;
    this._schema = options.schema || {};
    this._maxDocs = (options.limits && options.limits.maxDocs) || Infinity;
    this._docs = new Map();
    this._handlers = [];
    this._nextId = 1;
    this._open = false;
  }

  async open() {
    this._open = true;
    return this;
  }

  _assertOpen() {
    if (!this._open) throw new StashNotOpenError(this.name);
  }

  _validate(data, partial) {
    const issues = [];
    for (const field of Object.keys(this._schema)) {
      const rule = this._schema[field];
      if (partial && !(field in data)) continue;
      const value = data[field];
      if (value === undefined || value === null) {
        if (rule.required) issues.push({ field: field, message: field + ' is required' });
        continue;
      }
      if (!typeOk(rule.type, value)) {
        issues.push({ field: field, message: field + ' must be ' + rule.type });
        continue;
      }
      if (rule.type === 'number' && rule.min !== undefined && value < rule.min) {
        issues.push({ field: field, message: field + ' must be >= ' + rule.min });
      }
    }
    if (issues.length) throw new ValidationError(issues);
  }

  _emit(action, doc) {
    const event = { action: action, doc: clone(doc) };
    this._handlers.forEach((fn) => fn(event));
  }

  // resolves to the stored document (including _id, _createdAt, _updatedAt)
  async insert(data) {
    this._assertOpen();
    this._validate(data, false);
    if (this._docs.size >= this._maxDocs) throw new LimitError(this.name);
    const now = new Date().toISOString();
    const doc = Object.assign({}, clone(data), { _id: this._nextId++, _createdAt: now, _updatedAt: now });
    this._docs.set(doc._id, doc);
    this._emit('insert', doc);
    return clone(doc);
  }

  // resolves to the document or null
  async getById(id) {
    this._assertOpen();
    return clone(this._docs.get(Number(id)) || null);
  }

  // resolves to { docs, total }.  total ignores limit/offset.
  // query: { where, orderBy: [{ field, direction: 'asc'|'desc' }], limit, offset }
  async query(query) {
    this._assertOpen();
    query = query || {};
    let out = Array.from(this._docs.values()).filter((d) => matches(d, query.where));
    const total = out.length;
    (query.orderBy || []).slice().reverse().forEach((o) => {
      const dir = o.direction === 'desc' ? -1 : 1;
      out.sort((a, b) => (a[o.field] < b[o.field] ? -1 * dir : a[o.field] > b[o.field] ? 1 * dir : 0));
    });
    if (query.offset) out = out.slice(query.offset);
    if (query.limit !== undefined) out = out.slice(0, query.limit);
    return { docs: out.map(clone), total: total };
  }

  async count(where) {
    this._assertOpen();
    return Array.from(this._docs.values()).filter((d) => matches(d, where)).length;
  }

  // resolves to the updated document; rejects with NotFoundError when missing
  async patch(id, changes) {
    this._assertOpen();
    const existing = this._docs.get(Number(id));
    if (!existing) throw new NotFoundError(id);
    this._validate(changes, true);
    const doc = Object.assign({}, existing, clone(changes), {
      _id: existing._id,
      _createdAt: existing._createdAt,
      _updatedAt: new Date().toISOString()
    });
    this._docs.set(doc._id, doc);
    this._emit('patch', doc);
    return clone(doc);
  }

  // resolves to { deleted: boolean }
  async delete(id) {
    this._assertOpen();
    const existing = this._docs.get(Number(id));
    if (!existing) return { deleted: false };
    this._docs.delete(existing._id);
    this._emit('delete', existing);
    return { deleted: true };
  }

  // handler receives ONE argument: { action: 'insert'|'patch'|'delete', doc }
  // returns an unsubscribe function
  subscribe(event, handler) {
    if (event !== 'change') throw new StashError('Unknown event: ' + event, 'E_EVENT');
    this._handlers.push(handler);
    return () => {
      this._handlers = this._handlers.filter((h) => h !== handler);
    };
  }
}

module.exports = { Stash, ValidationError, NotFoundError, StashNotOpenError, LimitError, StashError };
