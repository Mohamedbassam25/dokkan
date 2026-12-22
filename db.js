const path = require('node:path');
const fs = require('node:fs');
const Database = require('better-sqlite3');

// على Vercel مفيش قرص دائم: أي ملف بنكتبه بيتمسح مع أول restart.
// فقاعدة البيانات بتشتغل في الذاكرة وبتتزرع من جديد كل مرة النسخة تصحى.
// محليًا بنسيب data/shop.db زي ما هو.
const onVercel = Boolean(process.env.VERCEL);

let dbPath;
if (onVercel) {
  dbPath = ':memory:';
} else {
  dbPath = path.join(__dirname, 'data', 'shop.db');
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
}

const db = new Database(dbPath);
if (!onVercel) db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// الجداول موجودة بالفعل؟ CREATE TABLE IF NOT EXISTS آمنة تتكرر كل مرة
db.exec(fs.readFileSync(path.join(__dirname, 'db', 'schema.sql'), 'utf8'));

// قاعدة البيانات فاضية؟ نزرع بيانات العرض
const { count } = db.prepare('SELECT COUNT(*) AS count FROM products').get();
if (count === 0) require('./db/seed-data')(db);

module.exports = db;
