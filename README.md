**[العربية](README.ar.md)** · English

# Dokkan — دكان
 **Live demo:** https://dokkan-usmn.vercel.app/
A small Arabic (RTL) storefront for coffee and personal-care products. Customers browse the catalog, add items to a session cart, apply a coupon, and place a cash-on-delivery order without creating an account. Afterwards they can track the order with the order number and the phone number they ordered with.

Built with Node.js, Express, EJS, SQLite (better-sqlite3), express-session and hand-written CSS. No front-end framework, no build step.

---

## Requirements

- Node.js 20 or newer

## Getting started

```bash
npm install
npm run seed
npm run dev
```

Open `http://localhost:3000`.

A seeded database ships in `data/shop.db`, so the store opens with products even if `npm run seed` is skipped.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Starts the server with nodemon and reloads on file changes |
| `npm start` | Starts the server with plain node (used in production) |
| `npm run seed` | Drops all rows and recreates the demo catalog, coupons and demo order |

`npm run seed` deletes existing orders. That is intended for development.

## Routes

| Route | Description |
| --- | --- |
| `GET /` | Home page: categories, product grid, search by name |
| `GET /p/:slug` | Product page: image, description, price, stock, add-to-cart form |
| `GET /cart` | Cart with quantity update, remove, coupon form and totals |
| `POST /cart/add` | Adds a product to the session cart, capped at available stock |
| `POST /cart/update` | Changes a line quantity (0 removes the line) |
| `POST /cart/remove` | Removes a line |
| `POST /cart/coupon` | Applies a coupon code to the session |
| `POST /cart/coupon/remove` | Removes the applied coupon |
| `GET /checkout` | Checkout form and order summary |
| `POST /checkout` | Validates the customer data and creates the order in one transaction |
| `GET /success/:orderNo` | Order confirmation page with the order number |
| `GET /track` | Order tracking by order number plus phone number |

Status codes: `422` for invalid form data, `409` when a product sold out between adding to the cart and checkout, `404` for unknown routes or products, `500` for unexpected errors (rendered as a plain error page, no stack trace).

## Project structure

```
dokkan/
├─ server.js          Express setup: view engine, static files, session, cart badge, 404 and error handlers
├─ db.js              Single SQLite connection, applies db/schema.sql on start
├─ seed.js            Creates the demo categories, products, coupons and one demo order
├─ db/
│   └─ schema.sql     Table definitions: categories, products, coupons, orders, order_items
├─ lib/
│   ├─ cart.js        Prices the session cart from the database and formats money
│   └─ validate.js    Customer validation rules and the governorate list
├─ routes/
│   └─ shop.js        All store routes, coupon logic and order creation
├─ views/
│   ├─ partials/      Shared head and footer
│   ├─ home.ejs       Home page
│   ├─ product.ejs    Product page
│   ├─ cart.ejs       Cart page
│   ├─ checkout.ejs   Checkout form
│   ├─ success.ejs    Order confirmation
│   ├─ track.ejs      Order tracking
│   ├─ 404.ejs        Not-found page
│   └─ error.ejs      Error page
└─ public/
    ├─ css/style.css  Hand-written stylesheet
    ├─ fonts/         Cairo variable font, served locally
    └─ img/           Product illustrations as SVG, plus a placeholder
```

## Order creation

Everything happens inside a single SQLite transaction: the order row is inserted, each line is copied into `order_items`, and stock is decremented. If any step throws, the whole transaction rolls back, so there is never an order without its stock movement or stock movement without an order.

Stock is decremented with the guard inside the statement itself:

```sql
UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?
```

If the condition does not hold, no row changes, the code throws, and the transaction rolls back. Two customers checking out the last unit at the same moment cannot both succeed — the database decides, not the application code.

Two details behind the schema:

- **Prices are integers in piasters** (`18000` = 180.00 EGP). Floating-point addition in JavaScript produces values like `0.30000000000000004`; storing integer minor units avoids that. Division by 100 happens only at display time.
- **The sale price is copied onto `order_items`** so that changing a product price later does not rewrite the history of past orders.

## Coupons

| Code | Discount | Minimum order |
| --- | --- | --- |
| `WELCOME10` | 10% | 150 EGP |
| `SAVE25` | 25 EGP fixed | 200 EGP |

Handled cases: unknown code, order below the minimum (the message states the minimum), and a fixed discount larger than the order total (capped at the subtotal, so a total can never go negative).

## Demo data

The seed creates two categories and six products (three coffees, three care products), the two coupons above, and one order for the tracking page:

- Order number: `DK-DEMO1`
- Phone: `01000000000`

## Deliberate limits

- **No online payment.** Cash on delivery only, which keeps the project free of payment-provider accounts and webhooks.
- **No customer accounts.** The cart lives in the session; tracking is protected by the order number plus phone number instead of a login.
- **No admin panel.** Products are edited in `seed.js`.
- **No image uploads.** Product images are static SVG files in `public/img`.

## Screenshots

The `screenshots/` folder contains the store at 390px and 360px widths, the product page, the cart with a coupon applied, a checkout validation error, the order confirmation, the tracking page, the 404 page, an empty cart and an out-of-stock product.

## Deployment

The app runs on any Node host (for example Render):

- Build command: `npm install`
- Start command: `npm start`
- Environment variable: `SESSION_SECRET` set to a long random value

SQLite on a free host does not persist between deploys, so run the seed as part of the start command (`npm run seed && npm start`). Every deploy then begins with clean demo data.
