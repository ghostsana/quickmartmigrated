'use strict';
const { json, readBody } = require('./utils/http');
const { handleError } = require('./utils/errors');

class Router {
  constructor() {
    this.routes = [];
  }

  add(method, path, handler) {
    const keys = [];
    const pattern = new RegExp('^' + path.replace(/:([a-zA-Z]+)/g, function (_, k) {
      keys.push(k);
      return '([^/]+)';
    }) + '/?$');
    this.routes.push({ method: method, pattern: pattern, keys: keys, handler: handler });
  }

  get(p, h) { this.add('GET', p, h); }
  post(p, h) { this.add('POST', p, h); }
  put(p, h) { this.add('PUT', p, h); }
  delete(p, h) { this.add('DELETE', p, h); }

  // returns false when no route matched
  async handle(req, res) {
    const url = new URL(req.url, 'http://localhost');
    for (const route of this.routes) {
      if (route.method !== req.method) continue;
      const m = route.pattern.exec(url.pathname);
      if (!m) continue;
      req.params = {};
      route.keys.forEach(function (k, i) { req.params[k] = decodeURIComponent(m[i + 1]); });
      req.query = Object.fromEntries(url.searchParams.entries());
      try {
        if (req.method === 'POST' || req.method === 'PUT') req.body = await readBody(req);
        const result = await route.handler(req, res);
        if (result !== undefined && !res.writableEnded) json(res, 200, result);
      } catch (err) {
        handleError(res, err);
      }
      return true;
    }
    return false;
  }
}

module.exports = { Router: Router };
