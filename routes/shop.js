const express = require('express');
const db = require('../db');
const cart = require('../lib/cart');
const validate = require('../lib/validate');

const router = express.Router();
const { money } = cart;

const STATUS_LABEL = {
  new: 'جديد',
  confirmed: 'مؤكد',
  shipped: 'في الطريق',
  done: 'تم التسليم',
  canceled: 'ملغي',
};

// ---------- كوبون ----------
// بيرجّع الخصم بالقروش + الكوبون نفسه + رسالة خطأ لو فيه مشكلة
function applyCoupon(code, subtotal) {
  if (!code) return { discount: 0, coupon: null, error: null };

  const c = db
    .prepare('SELECT * FROM coupons WHERE code = ? AND is_active = 1')
    .get(String(code).trim().toUpperCase());

  if (!c) return { discount: 0, coupon: null, error: 'الكوبون مش موجود' };

  if (subtotal < c.min_total) {
    return {
      discount: 0,
      coupon: null,
      error: `الكوبون بيبدأ من ${money(c.min_total)} ج.م`,
    };
  }

  const discount =
    c.type === 'percent'
      ? Math.round((subtotal * c.value) / 100)
      : Math.min(c.value, subtotal); // الخصم عمره ما يزيد عن قيمة الطلب

  return { discount, coupon: c, error: null };
}

// ---------- الرئيسية والبحث ----------
router.get('/', (req, res) => {
  const q = (req.query.q || '').trim();
  const cat = (req.query.cat || '').trim();

  let sql = `SELECT p.*, c.slug AS cat_slug, c.name AS cat_name
             FROM products p JOIN categories c ON c.id = p.category_id
             WHERE p.is_active = 1`;
  const params = [];
  if (q) { sql += ' AND p.name LIKE ?'; params.push('%' + q + '%'); }
  if (cat) { sql += ' AND c.slug = ?'; params.push(cat); }
  sql += ' ORDER BY p.id ASC';

  res.render('home', {
    title: 'الرئيسية',
    q,
    activeCat: cat,
    categories: db.prepare('SELECT * FROM categories ORDER BY id').all(),
    products: db.prepare(sql).all(...params),
  });
});

// ---------- صفحة المنتج ----------
router.get('/p/:slug', (req, res, next) => {
  const product = db
    .prepare('SELECT * FROM products WHERE slug = ? AND is_active = 1')
    .get(req.params.slug);

  if (!product) return next(); // يروح لصفحة 404

  const category = db
    .prepare('SELECT * FROM categories WHERE id = ?')
    .get(product.category_id);

  res.render('product', { title: product.name, product, category });
});

// ---------- السلة ----------
router.post('/cart/add', (req, res) => {
  const productId = Number(req.body.productId);
  const qty = Math.max(1, Number(req.body.qty) || 1);

  const product = db
    .prepare('SELECT id, stock FROM products WHERE id = ? AND is_active = 1')
    .get(productId);
  if (!product) return res.redirect('/');

  req.session.cart = req.session.cart || [];
  const line = req.session.cart.find(i => i.productId === productId);
  const wanted = (line ? line.qty : 0) + qty;

  // عمرنا ما نضيف أكتر من المخزون
  if (wanted > product.stock) return res.redirect('/cart?err=stock');

  if (line) line.qty = wanted;
  else req.session.cart.push({ productId, qty });

  res.redirect('/cart');
});

router.get('/cart', (req, res) => {
  const { items, subtotal } = cart.hydrate(req.session.cart);
  const { discount, coupon, error } = applyCoupon(req.session.coupon, subtotal);

  res.render('cart', {
    title: 'السلة',
    items,
    subtotal,
    discount,
    coupon,
    total: subtotal - discount,
    err: req.query.err === 'stock' ? 'الكمية أكبر من المخزون المتاح' : null,
    couponError: req.query.couponErr || error,
  });
});

router.post('/cart/update', (req, res) => {
  const productId = Number(req.body.productId);
  const qty = Math.max(0, Number(req.body.qty) || 0);

  req.session.cart = (req.session.cart || [])
    .map(i => (i.productId === productId ? { ...i, qty } : i))
    .filter(i => i.qty > 0); // كمية صفر = شيل السطر

  res.redirect('/cart');
});

router.post('/cart/remove', (req, res) => {
  const productId = Number(req.body.productId);
  req.session.cart = (req.session.cart || []).filter(i => i.productId !== productId);
  res.redirect('/cart');
});

router.post('/cart/coupon', (req, res) => {
  const code = String(req.body.code || '').trim();

  if (!code) {
    req.session.coupon = null;
    return res.redirect('/cart');
  }

  const { subtotal } = cart.hydrate(req.session.cart);
  const { coupon, error } = applyCoupon(code, subtotal);

  req.session.coupon = coupon ? coupon.code : null;
  res.redirect('/cart' + (error ? '?couponErr=' + encodeURIComponent(error) : ''));
});

router.post('/cart/coupon/remove', (req, res) => {
  req.session.coupon = null;
  res.redirect('/cart');
});

// ---------- Checkout ----------
router.get('/checkout', (req, res) => {
  const { items, subtotal } = cart.hydrate(req.session.cart);
  if (!items.length) return res.redirect('/cart');

  const { discount, error } = applyCoupon(req.session.coupon, subtotal);

  res.render('checkout', {
    title: 'إتمام الطلب',
    items,
    subtotal,
    discount,
    total: subtotal - discount,
    couponError: error,
    data: {},
    errors: {},
    stockError: null,
    cities: validate.CITY_LIST,
  });
});

router.post('/checkout', (req, res) => {
  const { items, subtotal } = cart.hydrate(req.session.cart);
  if (!items.length) return res.redirect('/cart');

  const data = {
    customer_name: String(req.body.customer_name || '').trim(),
    phone: String(req.body.phone || '').trim(),
    address: String(req.body.address || '').trim(),
    city: String(req.body.city || '').trim(),
    notes: String(req.body.notes || '').trim(),
  };

  const errors = validate.checkout(data);
  const { discount } = applyCoupon(req.session.coupon, subtotal);
  const total = subtotal - discount;

  if (Object.keys(errors).length > 0) {
    // 422: الفورم اتقرا بس مش مقبول
    return res.status(422).render('checkout', {
      title: 'إتمام الطلب',
      items, subtotal, discount, total,
      data, errors,
      couponError: null,
      stockError: null,
      cities: validate.CITY_LIST,
    });
  }

  // أهم خطوة: كل حاجة جوه transaction واحدة — يا كله ينجح يا كله يترجع
  const placeOrder = db.transaction(() => {
    const orderNo = 'DK-' + Date.now().toString(36).toUpperCase();

    const info = db.prepare(`
      INSERT INTO orders (order_no, customer_name, phone, address, city, notes,
                          subtotal, discount, total, coupon_code)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(orderNo, data.customer_name, data.phone, data.address, data.city,
          data.notes, subtotal, discount, total, req.session.coupon || null);

    const addItem = db.prepare(`
      INSERT INTO order_items (order_id, product_id, product_name, price, qty)
      VALUES (?, ?, ?, ?, ?)`);

    // الشرط جوه SQL نفسه: لو المخزون مش كفاية، صفر صفوف بتتعدل
    const takeStock = db.prepare(
      'UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?');

    for (const it of items) {
      addItem.run(info.lastInsertRowid, it.id, it.name, it.price, it.qty);

      const r = takeStock.run(it.qty, it.id, it.qty);
      if (r.changes === 0) throw new Error('OUT_OF_STOCK:' + it.name);
    }

    return orderNo;
  });

  try {
    const orderNo = placeOrder();
    req.session.cart = [];
    req.session.coupon = null;
    return res.redirect('/success/' + orderNo);
  } catch (e) {
    if (String(e.message).startsWith('OUT_OF_STOCK')) {
      return res.status(409).render('checkout', {
        title: 'إتمام الطلب',
        items, subtotal, discount, total,
        data, errors: {},
        couponError: null,
        stockError: 'منتج خلص من المخزون في نفس اللحظة. عدّل السلة وجرب تاني.',
        cities: validate.CITY_LIST,
      });
    }
    throw e; // أي حاجة تانية تروح لمعالج الأخطاء
  }
});

// ---------- النجاح والتتبع ----------
router.get('/success/:orderNo', (req, res, next) => {
  const order = db
    .prepare('SELECT * FROM orders WHERE order_no = ?')
    .get(req.params.orderNo);
  if (!order) return next();

  const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(order.id);

  res.render('success', {
    title: 'تم الطلب',
    order,
    items,
    statusLabel: STATUS_LABEL[order.status] || order.status,
  });
});

router.get('/track', (req, res) => {
  const orderNo = String(req.query.order_no || '').trim().toUpperCase();
  const phone = String(req.query.phone || '').trim();

  let order = null;
  let items = [];
  let searched = false;

  if (orderNo && phone) {
    searched = true;
    order = db
      .prepare('SELECT * FROM orders WHERE order_no = ? AND phone = ?')
      .get(orderNo, phone);
    if (order) {
      items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(order.id);
    }
  }

  res.render('track', {
    title: 'تتبع طلب',
    order,
    items,
    orderNo,
    phone,
    searched,
    statusLabel: order ? STATUS_LABEL[order.status] || order.status : null,
  });
});

module.exports = router;
