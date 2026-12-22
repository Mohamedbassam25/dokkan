// npm run seed — بيمسح كل حاجة ويحط بيانات تجريبية من أول وجديد (للتطوير بس)
const db = require('./db');
const seed = require('./db/seed-data');

db.exec(`
  DELETE FROM order_items;
  DELETE FROM orders;
  DELETE FROM products;
  DELETE FROM categories;
  DELETE FROM coupons;
`);

seed(db);

console.log('seed ok — 2 أقسام، 6 منتجات، 2 كوبون، وأوردر تجريبي DK-DEMO1 / 01000000000');
