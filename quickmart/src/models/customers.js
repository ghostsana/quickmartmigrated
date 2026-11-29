'use strict';
const { customers } = require('../db');
const { HttpError } = require('../utils/http');
const { publicDoc } = require('../utils/doc');
async function list(search) {
  const result = await customers.query({ orderBy: [{ field: 'name', direction: 'asc' }] });
  return result.docs.filter(function (d) {
    return !search || d.name.toLowerCase().includes(search.toLowerCase()) ||
      d.email.toLowerCase().includes(search.toLowerCase());
  }).map(publicDoc);
}
async function getById(id) { return publicDoc(await customers.getById(id)); }
async function create(data) {
  const fields = { name: data.name, email: data.email };
  if (typeof fields.email === 'string' && fields.email.indexOf('@') === -1)
    throw new HttpError(400, 'Validation failed: email must be a valid address');
  if (typeof fields.email === 'string') {
    fields.email = fields.email.trim().toLowerCase();
    const existing = await customers.query({ where: { email: fields.email } });
    if (existing.total > 0) throw new HttpError(409, 'A customer with this email already exists');
  }
  try { return publicDoc(await customers.insert(fields)); }
  catch (err) {
    if (err && err.code === 'E_VALIDATION')
      throw new HttpError(400, 'Validation failed: ' + err.issues.map(x => x.field).join(', '));
    throw err;
  }
}
module.exports = { list, getById, create };
