#!/usr/bin/env npx ts-node
/**
 * Seed demo data (products, suppliers, sales) for local development.
 *
 * Usage: cd backend && npx ts-node scripts/seed-demo-data.ts --shop=2
 *        cd backend && npx ts-node scripts/seed-demo-data.ts --shop=2 --reset
 *
 * Safe to run repeatedly: every row it creates is tagged with a DEMO_ marker
 * (product SKU prefix / supplier name suffix / sale invoice_number prefix), and the
 * script deletes its own previous rows before inserting. It never touches rows it
 * did not create, so anything you add through the UI is left alone.
 *
 * --reset removes the demo rows and exits without re-inserting.
 *
 * This exists because a fresh database has no products/suppliers/sales, and the
 * dashboard low-stock alert plus the AI assistant need something to reason about.
 */
import * as dotenv from 'dotenv';
import * as path from 'path';
import mysql from 'mysql2/promise';

dotenv.config({ path: path.join(__dirname, '../.env') });

const MARKER = 'DEMO';

type Product = {
  sku: string;
  name_en: string;
  name_ar: string;
  buy_price: number;
  sell_price: number;
  stock_quantity: number;
  min_stock_level: number;
};

// Three of these sit below min_stock_level on purpose so the low-stock alert has
// something to show and the agent has a reason to reorder.
const PRODUCTS: Product[] = [
  { sku: `${MARKER}-BRK-001`, name_en: 'Brake Pad Set',      name_ar: 'طقم تيل فرامل',   buy_price: 180, sell_price: 260, stock_quantity: 4,  min_stock_level: 10 },
  { sku: `${MARKER}-OIL-002`, name_en: 'Engine Oil 5W-30 4L', name_ar: 'زيت محرك 5W-30',  buy_price: 220, sell_price: 310, stock_quantity: 6,  min_stock_level: 12 },
  { sku: `${MARKER}-FLT-003`, name_en: 'Oil Filter',          name_ar: 'فلتر زيت',        buy_price: 45,  sell_price: 75,  stock_quantity: 3,  min_stock_level: 15 },
  { sku: `${MARKER}-BAT-004`, name_en: 'Car Battery 70Ah',    name_ar: 'بطارية 70 أمبير', buy_price: 1400, sell_price: 1850, stock_quantity: 25, min_stock_level: 8 },
  { sku: `${MARKER}-SPK-005`, name_en: 'Spark Plug',          name_ar: 'بوجيه',           buy_price: 55,  sell_price: 90,  stock_quantity: 60, min_stock_level: 20 },
  { sku: `${MARKER}-WPR-006`, name_en: 'Wiper Blade Pair',    name_ar: 'زوج مساحات',      buy_price: 95,  sell_price: 150, stock_quantity: 40, min_stock_level: 10 },
];

const SUPPLIERS = [
  { name: `Nile Auto Parts (${MARKER})`,   phone: '+20 100 111 2222', email: 'sales@nileautoparts.example' },
  { name: `Delta Lubricants (${MARKER})`,  phone: '+20 100 333 4444', email: 'orders@deltalub.example' },
  { name: `Cairo Battery Co. (${MARKER})`, phone: '+20 100 555 6666', email: 'info@cairobattery.example' },
];

function arg(name: string): string | undefined {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.split('=')[1] : undefined;
}

async function main() {
  const shopId = Number(arg('shop') || 0);
  const reset = process.argv.includes('--reset');
  if (!shopId) {
    console.error('Usage: npx ts-node scripts/seed-demo-data.ts --shop=<id> [--reset]');
    process.exit(1);
  }

  const dbName = process.env.DB_NAME || 'crown_services_dev';
  if (!dbName.endsWith('_dev')) {
    console.error(`Refusing to seed demo data into non-dev database "${dbName}".`);
    process.exit(1);
  }

  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: dbName,
    ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
  });

  try {
    const [shopRows] = await conn.execute<any[]>('SELECT id FROM shops WHERE id = ?', [shopId]);
    if (!shopRows.length) {
      console.error(`Shop ${shopId} does not exist. Register in the app first.`);
      process.exit(1);
    }

    const [branchRows] = await conn.execute<any[]>(
      'SELECT id FROM branches WHERE shop_id = ? ORDER BY id LIMIT 1', [shopId]);
    const branchId: number | null = branchRows.length ? branchRows[0].id : null;

    const [userRows] = await conn.execute<any[]>(
      'SELECT id FROM users WHERE shop_id = ? ORDER BY id LIMIT 1', [shopId]);
    const userId: number | null = userRows.length ? userRows[0].id : null;

    // ---- clean up this script's previous rows (never anything else) ----
    const [oldSales] = await conn.execute<any[]>(
      'SELECT id FROM sales WHERE shop_id = ? AND invoice_number LIKE ?', [shopId, `${MARKER}-%`]);
    if (oldSales.length) {
      const ids = oldSales.map((r) => r.id);
      await conn.query('DELETE FROM sale_items WHERE sale_id IN (?)', [ids]);
      await conn.query('DELETE FROM sales WHERE id IN (?)', [ids]);
    }
    const [oldProducts] = await conn.execute<any[]>(
      'SELECT id FROM products WHERE shop_id = ? AND sku LIKE ?', [shopId, `${MARKER}-%`]);
    if (oldProducts.length) {
      const ids = oldProducts.map((r) => r.id);
      await conn.query('DELETE FROM branch_inventory WHERE product_id IN (?)', [ids]);
      await conn.query('DELETE FROM products WHERE id IN (?)', [ids]);
    }
    await conn.execute('DELETE FROM suppliers WHERE shop_id = ? AND name LIKE ?', [shopId, `%(${MARKER})`]);
    console.log(`[seed] cleared ${oldSales.length} demo sales, ${oldProducts.length} demo products`);

    if (reset) {
      console.log('[seed] --reset given; demo rows removed, nothing re-inserted.');
      return;
    }

    // ---- suppliers ----
    for (const s of SUPPLIERS) {
      await conn.execute(
        'INSERT INTO suppliers (name, phone, email, shop_id, branch_id) VALUES (?, ?, ?, ?, ?)',
        [s.name, s.phone, s.email, shopId, branchId]);
    }
    console.log(`[seed] inserted ${SUPPLIERS.length} suppliers`);

    // ---- products ----
    const productIds: number[] = [];
    for (const p of PRODUCTS) {
      const [res] = await conn.execute<any>(
        `INSERT INTO products
           (name_en, name_ar, sku, buy_price, sell_price, stock_quantity, min_stock_level, shop_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [p.name_en, p.name_ar, p.sku, p.buy_price, p.sell_price, p.stock_quantity, p.min_stock_level, shopId]);
      productIds.push(res.insertId);
      if (branchId !== null) {
        await conn.execute(
          `INSERT INTO branch_inventory (shop_id, branch_id, product_id, quantity)
           VALUES (?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE quantity = VALUES(quantity)`,
          [shopId, branchId, res.insertId, p.stock_quantity]);
      }
    }
    const lowStock = PRODUCTS.filter((p) => p.stock_quantity < p.min_stock_level);
    console.log(`[seed] inserted ${PRODUCTS.length} products (${lowStock.length} below min_stock_level)`);

    // ---- sales spread over the last 30 days ----
    // Sizes vary per line so the agent has a non-trivial demand history to read.
    const SALE_PLAN: Array<{ daysAgo: number; lines: Array<[number, number]> }> = [
      { daysAgo: 28, lines: [[0, 2], [2, 3]] },
      { daysAgo: 24, lines: [[1, 1], [4, 4]] },
      { daysAgo: 20, lines: [[2, 5]] },
      { daysAgo: 16, lines: [[0, 1], [1, 2], [5, 1]] },
      { daysAgo: 12, lines: [[3, 1]] },
      { daysAgo: 9,  lines: [[2, 4], [4, 2]] },
      { daysAgo: 6,  lines: [[0, 3]] },
      { daysAgo: 3,  lines: [[1, 2], [2, 2]] },
      { daysAgo: 1,  lines: [[5, 2], [4, 3]] },
      // The dashboard defaults to "today only" when no date range is picked, so keep a
      // couple of same-day sales or it opens showing all zeros.
      { daysAgo: 0,  lines: [[0, 2], [4, 1]] },
      { daysAgo: 0,  lines: [[3, 1], [5, 1]] },
    ];

    let saleNo = 0;
    for (const plan of SALE_PLAN) {
      saleNo += 1;
      const invoice = `${MARKER}-${String(saleNo).padStart(4, '0')}`;
      const total = plan.lines.reduce(
        (sum, [idx, qty]) => sum + PRODUCTS[idx].sell_price * qty, 0);

      const [res] = await conn.execute<any>(
        `INSERT INTO sales
           (shop_id, user_id, invoice_number, customer_name, total_amount, payment_method,
            subtotal, grand_total, source, payment_status, created_at, branch_id)
         VALUES (?, ?, ?, ?, ?, 'cash', ?, ?, 'pos', 'paid',
                 DATE_SUB(NOW(), INTERVAL ? DAY), ?)`,
        [shopId, userId, invoice, `Demo Customer ${saleNo}`, total, total, total,
         plan.daysAgo, branchId]);
      const saleId = res.insertId;

      for (const [idx, qty] of plan.lines) {
        const p = PRODUCTS[idx];
        await conn.execute(
          `INSERT INTO sale_items
             (sale_id, product_id, quantity, unit_price, total_price,
              product_name_ar, product_name_en, product_sku, branch_id)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [saleId, productIds[idx], qty, p.sell_price, p.sell_price * qty,
           p.name_ar, p.name_en, p.sku, branchId]);
      }
    }
    console.log(`[seed] inserted ${SALE_PLAN.length} sales with line items`);

    console.log('\n[seed] Summary for shop ' + shopId + ':');
    for (const t of ['products', 'suppliers', 'sales']) {
      const [r] = await conn.execute<any[]>(
        `SELECT COUNT(*) n FROM \`${t}\` WHERE shop_id = ?`, [shopId]);
      console.log(`  ${t.padEnd(12)} ${r[0].n}`);
    }
    console.log('  low stock   ' + lowStock.length + ' -> ' +
      lowStock.map((p) => `${p.name_en} (${p.stock_quantity}/${p.min_stock_level})`).join(', '));
    console.log('\n[seed] Done. Re-run any time; it replaces only its own DEMO rows.');
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error('[seed] Error:', err.message);
  process.exit(1);
});
