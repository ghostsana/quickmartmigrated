'use strict';
let page = 1;

async function loadProducts() {
  const category = document.getElementById('category').value;
  const sort = document.getElementById('sort').value;
  const params = new URLSearchParams({ page: page, pageSize: 5, sort: sort });
  if (category) params.set('category', category);
  const res = await fetch('/api/products?' + params.toString());
  const data = await res.json();
  document.getElementById('page').textContent = data.page;
  document.getElementById('rows').innerHTML = data.items.map(function (p) {
    return '<tr><td>' + p.id + '</td><td>' + p.name + '</td><td>' + p.category +
      '</td><td>' + p.price + '</td><td' + (p.stock < 5 ? ' class="low"' : '') + '>' + p.stock + '</td></tr>';
  }).join('');
}

async function loadLowStock() {
  const res = await fetch('/api/reports/low-stock');
  const data = await res.json();
  document.getElementById('low').innerHTML = data.items.map(function (i) {
    return '<li>' + i.name + ' - ' + i.stock + ' left (need ' + i.needed + ' more)</li>';
  }).join('');
}

document.getElementById('category').addEventListener('change', function () { page = 1; loadProducts(); });
document.getElementById('sort').addEventListener('change', function () { page = 1; loadProducts(); });
document.getElementById('prev').addEventListener('click', function () { if (page > 1) { page--; loadProducts(); } });
document.getElementById('next').addEventListener('click', function () { page++; loadProducts(); });

loadProducts();
loadLowStock();
