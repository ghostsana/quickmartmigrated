'use strict';
const config = require('../config');

function money(amount) {
  return config.CURRENCY + ' ' + Number(amount).toFixed(2);
}

function toInt(value, fallback) {
  const n = parseInt(value, 10);
  return Number.isNaN(n) ? fallback : n;
}

function toNumber(value) {
  if (value === undefined || value === '') return undefined;
  const n = Number(value);
  return Number.isNaN(n) ? undefined : n;
}

function clamp(n, min, max) {
  return Math.min(Math.max(n, min), max);
}

module.exports = { money: money, toInt: toInt, toNumber: toNumber, clamp: clamp };
