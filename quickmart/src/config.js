'use strict';

module.exports = {
  PORT: process.env.PORT ? Number(process.env.PORT) : 3000,
  MAX_PRODUCTS: 200,
  LOW_STOCK_DEFAULT: 5,
  PAGE_SIZE_DEFAULT: 5,
  PAGE_SIZE_MAX: 20,
  CURRENCY: 'PKR'
};
