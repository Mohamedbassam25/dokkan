// npm run seed — بيمسح كل حاجة ويحط بيانات تجريبية من أول وجديد (للتطوير بس)
const db = require('./db');

db.exec(`
  DELETE FROM order_items;
  DELETE FROM orders;
  DELETE FROM products;
  DELETE FROM categories;
  DELETE FROM coupons;
`);

const addCat = db.prepare('INSERT INTO categories (name, slug) VALUES (?, ?)');
const coffee = addCat.run('قهوة', 'coffee').lastInsertRowid;
const care = addCat.run('عناية', 'care').lastInsertRowid;

const addProduct = db.prepare(`
  INSERT INTO products (category_id, name, slug, description, price, stock, image)
  VALUES (?, ?, ?, ?, ?, ?, ?)`);

// الأسعار بالقروش: 18000 = 180.00 ج.م
addProduct.run(coffee, 'بن برازيلي 250 جم', 'brazil-250',
  'تحميص وسط، مناسب للفلتر والفرنش برس. نوتة بندق وشوكولاتة بالحليب، وحموضة خفيفة.',
  18000, 25, 'coffee-1.svg');

addProduct.run(coffee, 'بن كولومبي 250 جم', 'colombia-250',
  'تحميص غامق، نوتة شوكولاتة داكنة وكراميل. مناسب للإسبريسو واللبن.',
  21000, 12, 'coffee-2.svg');

addProduct.run(coffee, 'بن إثيوبي 250 جم', 'ethiopia-250',
  'تحميص فاتح، حموضة فاكهية وياسمين. الأفضل للـV60 والكيمكس.',
  24000, 8, 'coffee-3.svg');

addProduct.run(care, 'زيت جوز هند 200 مل', 'coconut-oil',
  'زيت بكر معصور على البارد، من غير ريحة قوية. للشعر والبشرة.',
  9500, 40, 'care-1.svg');

addProduct.run(care, 'صابون زيت زيتون 120 جم', 'olive-soap',
  'صابونة بزيت زيتون مصري 100٪، من غير عطور صناعية.',
  6000, 0, 'care-2.svg');

addProduct.run(care, 'زبدة شيا خام 100 جم', 'shea-butter',
  'زبدة شيا غير مكررة، مرطبة للبشرة الجافة والشفايف.',
  13000, 18, 'care-3.svg');

const addCoupon = db.prepare(
  'INSERT INTO coupons (code, type, value, min_total) VALUES (?, ?, ?, ?)');
addCoupon.run('WELCOME10', 'percent', 10, 15000); // 10٪ على طلبات من 150 ج.م
addCoupon.run('SAVE25', 'fixed', 2500, 20000);    // 25 ج.م على طلبات من 200 ج.م

// أوردر تجريبي جاهز عشان صفحة التتبع تبان بشيء حقيقي
const demo = db.prepare(`
  INSERT INTO orders (order_no, customer_name, phone, address, city, notes,
                      subtotal, discount, total, coupon_code, status)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
).run('DK-DEMO1', 'عميل تجريبي', '01000000000', 'شارع تجريبي 12، الدور التاني، شقة 5',
      'القاهرة', '', 39000, 0, 39000, null, 'new');

const demoItems = db.prepare(`
  INSERT INTO order_items (order_id, product_id, product_name, price, qty)
  VALUES (?, ?, ?, ?, ?)`);
demoItems.run(demo.lastInsertRowid, 1, 'بن برازيلي 250 جم', 18000, 1);
demoItems.run(demo.lastInsertRowid, 2, 'بن كولومبي 250 جم', 21000, 1);

console.log('seed ok — 2 أقسام، 6 منتجات، 2 كوبون، وأوردر تجريبي DK-DEMO1 / 01000000000');
