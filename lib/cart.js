const db = require('../db');

// كل الأسعار بالقروش. العرض بس هو اللي بيقسم على 100.
function money(piasters) {
  return (piasters / 100).toFixed(2);
}

// السلة في الـsession فيها id وكمية بس.
// السعر والمخزون بنجيبهم من الداتابيز كل مرة عشان العميل يشوف السعر الصح.
function hydrate(cart) {
  if (!cart || cart.length === 0) return { items: [], subtotal: 0, count: 0 };

  const ids = cart.map(i => i.productId);
  const marks = ids.map(() => '?').join(',');
  const rows = db
    .prepare(`SELECT id, name, slug, price, stock, image FROM products
              WHERE id IN (${marks}) AND is_active = 1`)
    .all(...ids);

  const items = cart
    .map(line => {
      const p = rows.find(r => r.id === line.productId);
      if (!p) return null;                       // المنتج اتشال من المتجر
      return { ...p, qty: line.qty, lineTotal: p.price * line.qty };
    })
    .filter(Boolean);

  const subtotal = items.reduce((sum, i) => sum + i.lineTotal, 0);
  const count = items.reduce((n, i) => n + i.qty, 0);

  return { items, subtotal, count };
}

module.exports = { money, hydrate };
