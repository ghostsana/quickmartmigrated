'use strict';
const { products, customers, orders } = require('../src/db');
const PRODUCTS = [
  { name: 'Basmati Rice 5kg', price: 1450, stock: 40, category: 'grocery' },
  { name: 'Cooking Oil 3L', price: 1890, stock: 25, category: 'grocery' },
  { name: 'Green Tea 100 bags', price: 520, stock: 3, category: 'grocery' },
  { name: 'Notebook A4', price: 180, stock: 120, category: 'stationery' },
  { name: 'Gel Pen Pack', price: 240, stock: 60, category: 'stationery' },
  { name: 'Highlighter Set', price: 330, stock: 4, category: 'stationery' },
  { name: 'USB Cable 1m', price: 350, stock: 30, category: 'electronics' },
  { name: 'Earphones', price: 990, stock: 15, category: 'electronics' },
  { name: 'Power Bank 10000mAh', price: 3200, stock: 2, category: 'electronics' },
  { name: 'Dish Soap 750ml', price: 310, stock: 50, category: 'household' },
  { name: 'Laundry Powder 2kg', price: 870, stock: 18, category: 'household' },
  { name: 'Floor Cleaner 1L', price: 450, stock: 5, category: 'household' }
];
const CUSTOMERS = [
  { name: 'Ayesha Khan', email: 'ayesha@example.com' },
  { name: 'Bilal Ahmed', email: 'bilal@example.com' },
  { name: 'Sara Malik', email: 'sara@example.com' }
];
async function seed() {
  for (const p of PRODUCTS) await products.insert(p);
  for (const c of CUSTOMERS) await customers.insert(c);
  const rice = await products.getById(1);
  const notebook = await products.getById(4);
  await orders.insert({
    customerId: 1,
    items: [
      { productId: rice._id, name: rice.name, qty: 2, unitPrice: rice.price },
      { productId: notebook._id, name: notebook.name, qty: 3, unitPrice: notebook.price }
    ],
    total: 2 * rice.price + 3 * notebook.price, status: 'placed'
  });
  await products.patch(rice._id, { stock: rice.stock - 2 });
  await products.patch(notebook._id, { stock: notebook.stock - 3 });
  const tea = await products.getById(3);
  await orders.insert({
    customerId: 2,
    items: [{ productId: tea._id, name: tea.name, qty: 1, unitPrice: tea.price }],
    total: tea.price, status: 'placed'
  });
  await products.patch(tea._id, { stock: tea.stock - 1 });
}
module.exports = seed;
