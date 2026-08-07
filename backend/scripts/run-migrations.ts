#!/usr/bin/env npx ts-node
/**
 * Run production-safe migrations.
 * Usage: cd backend && npx ts-node scripts/run-migrations.ts
 * Requires: DB_* env vars (from .env or environment)
 */
import * as dotenv from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';
import mysql from 'mysql2/promise';

dotenv.config({ path: path.join(__dirname, '../.env') });

// Every schema migration in sql/, in dependency order (a file that ALTERs a table must
// come after the file that CREATEs it). All of these are idempotent -- they guard with
// information_schema or CREATE TABLE IF NOT EXISTS -- so re-running is safe.
//
// This list used to hold only 3 files; the rest had been applied to production by hand,
// which left a freshly created database missing the returns / debts / expenses tables and
// the sales.payment_status + sales.returned_amount columns that the dashboard queries.
//
// seed_license_codes.sql is deliberately excluded: it is seed data, not schema, and it is
// the one file here that is NOT idempotent.
const MIGRATIONS = [
  // base: sale_items, licenses, shop_subscriptions, shops/users/products columns
  'production-safe-migrations.sql',
  // creates returns, return_items, customer_debts, customer_debt_items,
  // customer_debt_payments, expenses
  'production-safe-migrations-returns-debts-expenses.sql',
  'production-safe-migrations-returns-print-count.sql',
  'production-safe-migrations-expenses-updated-by.sql',
  // workflow adds customer_debts.paid_at, which paid-fields inserts columns AFTER --
  // each file's header comment declares its own prerequisite; keep this order.
  'production-safe-migrations-on-account-workflow.sql',
  'production-safe-migrations-on-account-paid-fields.sql',
  // adds sales.payment_status / sales.returned_amount, creates sale_payments
  'production-safe-migrations-on-account-returns.sql',
  'production-safe-migrations-on-account-returns-integration.sql',
  'production-safe-migrations-debts-convert-returns.sql',
  // creates product_units, product_barcodes
  'production-safe-migrations-units.sql',
  'production-safe-migrations-units-pricing-barcodes-shop.sql',
  'production-safe-migrations-sale-items-discount.sql',
  'production-safe-migrations-discounts-coupons.sql',
  // creates accounts, journal_entries, journal_lines, tax_rates, accounting_payments
  'production-safe-migrations-tax-accounting.sql',
  'production-safe-migrations-user-admin-state.sql',
  // creates hr_employees, hr_attendance, hr_payroll, ...
  'hr-module-migration.sql',
];

async function main() {
  const dbName = process.env.DB_NAME || 'crown_services_dev';
  const config: mysql.ConnectionOptions = {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: dbName,
    multipleStatements: true,
    ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
  };

  console.log('[migrations] Connecting to', config.host, 'database', dbName);
  const conn = await mysql.createConnection(config);

  try {
    for (const file of MIGRATIONS) {
      const filePath = path.join(__dirname, '../sql', file);
      if (!fs.existsSync(filePath)) {
        console.warn('[migrations] Skip (not found):', file);
        continue;
      }
      const sql = fs.readFileSync(filePath, 'utf8');
      console.log('[migrations] Running:', file);
      await conn.query(sql);
      console.log('[migrations] OK:', file);
    }
    console.log('[migrations] All done.');
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error('[migrations] Error:', err.message);
  process.exit(1);
});
