const path = require('node:path');
const express = require('express');
const session = require('cookie-session');

const shop = require('./routes/shop');
const { money } = require('./lib/cart');

// التواريخ في الداتابيز UTC، وبنعرضها بتوقيت القاهرة
const dateFmt = new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Africa/Cairo',
});
function formatDate(sqliteDate) {
  if (!sqliteDate) return '';
  const iso = String(sqliteDate).replace(' ', 'T') + 'Z';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? sqliteDate : dateFmt.format(d);
}

const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// على Vercel السيرفر بيقعد ورا proxy، وده اللي بيخلي الكوكيز تشتغل صح
app.set('trust proxy', 1);

app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// السلة والكوبون في كوكي موقّع، مش في ذاكرة السيرفر:
// على Vercel كل request ممكن تروح نسخة تانية، فالذاكرة مش مضمونة.
app.use(session({
  name: 'dokkan.sid',
  keys: [process.env.SESSION_SECRET || 'dev-secret-change-me'],
  httpOnly: true,
  sameSite: 'lax',
  secure: Boolean(process.env.VERCEL),
  maxAge: 7 * 24 * 60 * 60 * 1000,
}));

// رقم السلة في الهيدر + دالة تنسيق الفلوس لكل الصفحات
app.use((req, res, next) => {
  const cart = req.session.cart || [];
  res.locals.cartCount = cart.reduce((n, i) => n + i.qty, 0);
  res.locals.money = money;
  res.locals.formatDate = formatDate;
  next();
});

app.use('/', shop);

app.use((req, res) => res.status(404).render('404', { title: 'الصفحة مش موجودة' }));

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).render('error', { title: 'خطأ' });
});

// Vercel بيلقط الـapp من غير ما نشغل listener
module.exports = app;

// محليًا بس: node server.js
if (require.main === module) {
  const port = process.env.PORT || 3000;
  app.listen(port, () => console.log('http://localhost:' + port));
}
