/**
 * Seeds the agent's policy, supplier catalogue and supplier payout wallets.
 *
 *   npx ts-node backend/agent/db/seed.ts --shop=2
 *   npx ts-node backend/agent/db/seed.ts --shop=2 --reset
 *
 * Safe to run twice: every write is an upsert keyed on the table's own unique
 * key, so re-running updates in place rather than duplicating.
 *
 * TESTNET ONLY. The supplier addresses written here are deterministic
 * placeholders derived from the supplier id — nobody holds their keys. They
 * exist so the policy engine and the payment path have something to point at
 * during a testnet demo. Before this system ever touches real value, every row
 * in agent_supplier_wallets must be replaced with an address the supplier
 * actually controls, and re-verified by a human.
 */
import dotenv from 'dotenv';
import path from 'path';
import crypto from 'crypto';

dotenv.config({ path: path.resolve(__dirname, '..', '..', '.env') });

import { pool } from '../../db';

const BLOCKCHAIN = process.env.CIRCLE_BLOCKCHAIN || 'BASE-SEPOLIA';

/**
 * Everything denominated in USDC is scaled down from the plan's figures.
 *
 * The plan (§5, §12) is written around caps of 500/2000/10000 and payments of
 * 180-750. Playing that out for real costs 1,980 USDC of transfers, and Circle's
 * testnet faucet drips ~10 USDC/hour — about 200 hours of dripping. Scaling the
 * whole money axis keeps every ratio, every threshold crossing and every scenario
 * outcome identical while making the demo affordable.
 *
 * 1/1000 rather than 1/100 because paid USDC does not come back: supplier payout
 * addresses are placeholders nobody holds the keys to, so each full three-run
 * pass is spent for good. At 1/100 a pass cost 19.80 and one rehearsal drained
 * the wallet; at 1/1000 it costs 1.98, which leaves room to rehearse.
 *
 * The demo is therefore genuinely on-chain rather than approximately on-chain.
 * Set DEMO_SCALE back to 1 to restore the plan's literal numbers.
 */
const DEMO_SCALE = 0.001;

/** Rounds to the 6 decimals USDC actually has, so 0.09 does not become 0.09000000000000001. */
const usdc = (n: number) => Number((n * DEMO_SCALE).toFixed(6));

// Matches the demo-friendly numbers in docs/agent/reference-plan.md §5, scaled.
const POLICY = {
  name: 'Default Procurement Policy',
  per_transaction_cap_usdc: usdc(500),
  daily_cap_usdc: usdc(2000),
  monthly_cap_usdc: usdc(10000),
  human_approval_above_usdc: usdc(300),
  allowed_supplier_ids: '[]', // [] means "any verified supplier"
  reorder_cooldown_hours: 24,
  max_payments_per_run: 3,
  max_payments_per_day: 10,
};

/**
 * Demo scenario tuning (plan §12). A single agent run must produce all four
 * outcomes, so stock levels and prices are engineered rather than plausible.
 *
 * The agent sizes orders as recommended_qty = deficit + units_sold_30d, where
 * deficit = min_stock_level - stock_quantity. So target = recommended x price,
 * and the numbers below are chosen to hit the plan's amounts exactly.
 *
 * Scan order is deficit DESC, so the three narrative items are given the three
 * largest deficits. That matters: after 3 payments the per-run circuit breaker
 * trips and would otherwise mask the ESCALATE and DENY scenarios behind it.
 *
 * Assumes the agent picks the cheapest supplier — it is sorted first, flagged
 * is_preferred, and has the shortest lead time, so all three signals agree.
 */
interface Scenario {
  sku: string;
  stock: number;
  min: number;
  /** Price at the PREFERRED (rank 0) supplier. Others scale up by rank. */
  unitPrice: number;
  expectedQty: number;
  expectedTotal: number;
  outcome: string;
  /** Only for the product this seeder has to create. */
  create?: { nameAr: string; nameEn: string; sellPrice: number };
  /**
   * Crown's own buy_price for a product this seeder creates, in the shop's
   * currency. Deliberately NOT scaled — DEMO_SCALE applies to the USDC payment
   * rail, not to the ERP catalogue, which must keep plausible retail figures.
   */
  erpBuyPrice?: number;
}

// Anything the agent pays automatically must sit at or below the approval
// threshold, so the filler orders are 300 exactly — the largest auto-payable
// amount, which reaches the daily cap in the fewest payments (7).
//
// The comments below quote the plan's unscaled figures because that is the
// arithmetic being reasoned about. What is stored, paid and compared is those
// figures times DEMO_SCALE: 180 becomes 0.18, the 2000 daily cap becomes 2.00.
const DEMO_SCENARIOS: Scenario[] = [
  // ---- the three narrative scenarios, given the three largest deficits so
  // ---- they are scanned first and cannot be masked by the circuit breaker
  // deficit 20, units30 0  -> qty 20 x 9.00 = 180
  { sku: 'DEMO-AGT-007', stock: 0, min: 20, unitPrice: usdc(9.0), expectedQty: 20, expectedTotal: usdc(180),
    outcome: 'run 1: ALLOW — happy path, pays, tx hash',
    create: { nameAr: 'فلتر هواء', nameEn: 'Air Filter', sellPrice: 130 }, erpBuyPrice: 90 },
  // deficit 18, units30 2  -> qty 20 x 21.00 = 420
  { sku: 'DEMO-BAT-004', stock: 2, min: 20, unitPrice: usdc(21.0), expectedQty: 20, expectedTotal: usdc(420),
    outcome: 'run 1: ESCALATE — over the approval threshold, under the per-tx cap' },
  // deficit 11, units30 4  -> qty 15 x 50.00 = 750
  { sku: 'DEMO-WPR-006', stock: 4, min: 15, unitPrice: usdc(50.0), expectedQty: 15, expectedTotal: usdc(750),
    outcome: 'run 1: DENY perTransactionCap — the money shot' },

  // ---- fillers: 300 each, accumulating toward the daily cap ----
  // deficit 10, units30 10 -> qty 20 x 15.00 = 300
  { sku: 'DEMO-SPK-005', stock: 10, min: 20, unitPrice: usdc(15.0), expectedQty: 20, expectedTotal: usdc(300),
    outcome: 'run 1: ALLOW (running total 0.48)' },
  // deficit 8,  units30 0  -> qty 8 x 37.50 = 300
  { sku: 'DEMO-AGT-008', stock: 0, min: 8, unitPrice: usdc(37.5), expectedQty: 8, expectedTotal: usdc(300),
    outcome: 'run 1: ALLOW (running total 0.78) — per-run circuit breaker trips after this',
    create: { nameAr: 'طقم فلاتر', nameEn: 'Filter Kit', sellPrice: 520 }, erpBuyPrice: 375 },
  // deficit 6,  units30 0  -> qty 6 x 50.00 = 300
  { sku: 'DEMO-AGT-009', stock: 0, min: 6, unitPrice: usdc(50.0), expectedQty: 6, expectedTotal: usdc(300),
    outcome: 'run 2: ALLOW (running total 1.08)',
    create: { nameAr: 'سير مروحة', nameEn: 'Fan Belt', sellPrice: 700 }, erpBuyPrice: 500 },
  // deficit 5,  units30 15 -> qty 20 x 15.00 = 300
  { sku: 'DEMO-FLT-003', stock: 10, min: 15, unitPrice: usdc(15.0), expectedQty: 20, expectedTotal: usdc(300),
    outcome: 'run 2: ALLOW (running total 1.38)' },
  // deficit 4,  units30 6  -> qty 10 x 30.00 = 300
  { sku: 'DEMO-OIL-002', stock: 8, min: 12, unitPrice: usdc(30.0), expectedQty: 10, expectedTotal: usdc(300),
    outcome: 'run 2: ALLOW (running total 1.68) — circuit breaker trips after this' },
  // deficit 3,  units30 0  -> qty 3 x 100.00 = 300
  { sku: 'DEMO-AGT-010', stock: 0, min: 3, unitPrice: usdc(100.0), expectedQty: 3, expectedTotal: usdc(300),
    outcome: 'run 3: ALLOW (running total 1.98 — the daily cap is 2.00)',
    create: { nameAr: 'طلمبة مياه', nameEn: 'Water Pump', sellPrice: 1400 }, erpBuyPrice: 1000 },
  // deficit 2,  units30 8  -> qty 10 x 30.00 = 300
  { sku: 'DEMO-BRK-001', stock: 8, min: 10, unitPrice: usdc(30.0), expectedQty: 10, expectedTotal: usdc(300),
    outcome: 'run 3: DENY dailySpendCap — 1.98 + 0.30 > 2.00' },
];

/** Deterministic placeholder address, so re-runs don't churn the table. */
function placeholderAddress(supplierId: number): string {
  const h = crypto.createHash('sha256').update(`crown-testnet-supplier-${supplierId}`).digest('hex');
  return '0x' + h.slice(0, 40);
}

/** Spread lead times and margins so suppliers are actually distinguishable. */
function supplierTerms(supplierId: number, buyPrice: number, rank: number) {
  // rank 0 is the cheapest/fastest; each subsequent supplier is a bit worse.
  const priceMultiplier = 1 + rank * 0.08;
  const leadTimeDays = 3 + rank * 4;
  return {
    // buyPrice is a Crown catalogue price; the column is USDC, so it crosses the
    // same DEMO_SCALE boundary the scenario prices do. Without this, a product
    // that becomes low-stock outside DEMO_SCENARIOS would be priced 100x over
    // the caps and denied for the wrong reason.
    unit_price_usdc: usdc(buyPrice * priceMultiplier),
    lead_time_days: leadTimeDays,
    min_order_qty: 5 + rank * 5,
    is_preferred: rank === 0 ? 1 : 0,
  };
}

/**
 * Guarantees each scenario's 30-day sales figure.
 *
 * recommended_qty = deficit + units_sold_30d, so half of every target amount
 * comes from sales history — which this seeder did not own and which decays as
 * the 30-day window slides forward. Four days after a clean seed, DEMO-FLT-003
 * had lost 3 of its 15 units and DEMO-BRK-001 2 of its 8, and both scenarios
 * missed their targets. Topping the history up makes the demo reproducible on
 * any date instead of only in the week it was written.
 *
 * The target is derived, not declared: units30 = expectedQty - deficit, and
 * deficit = min - stock, both already fixed per scenario.
 *
 * Top-ups are written as DEMO-SEED- invoices and removed at the start of the
 * next run, so re-seeding does not stack them. Genuine sales are never deleted:
 * if real history already exceeds a target, the verification table reports the
 * drift, which is the honest outcome — a sold unit cannot be un-sold.
 */
async function ensureSalesHistory(shopId: number): Promise<void> {
  // Children first: sale_items has an FK onto sales.
  await pool.execute(
    `DELETE si FROM sale_items si JOIN sales s ON s.id = si.sale_id
     WHERE s.shop_id = ? AND s.invoice_number LIKE 'DEMO-SEED-%'`,
    [shopId]
  );
  await pool.execute(
    `DELETE FROM sales WHERE shop_id = ? AND invoice_number LIKE 'DEMO-SEED-%'`,
    [shopId]
  );

  let added = 0;
  for (const s of DEMO_SCENARIOS) {
    const target = s.expectedQty - (s.min - s.stock);
    if (target <= 0) continue;

    const [rows] = await pool.execute(
      `SELECT p.id, p.sell_price,
              COALESCE((SELECT SUM(si.quantity) FROM sale_items si
                        JOIN sales s2 ON s2.id = si.sale_id
                        WHERE s2.shop_id = p.shop_id AND si.product_id = p.id
                          AND s2.created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)), 0) AS units30
       FROM products p
       WHERE p.shop_id = ? AND p.sku = ? AND p.is_deleted = 0`,
      [shopId, s.sku]
    );
    const row = (rows as any[])[0];
    if (!row) continue;

    const shortfall = target - Number(row.units30);
    if (shortfall <= 0) continue;

    // Dated inside the window but not today, so it reads as history rather than
    // something that appeared the moment the demo started.
    const unitPrice = Number(row.sell_price) || 1;
    const [saleIns] = await pool.execute(
      `INSERT INTO sales (shop_id, invoice_number, customer_name, total_amount,
                          payment_method, created_at)
       VALUES (?, ?, 'Demo sales history', ?, 'cash', DATE_SUB(NOW(), INTERVAL 7 DAY))`,
      [shopId, `DEMO-SEED-${s.sku}`, Number((unitPrice * shortfall).toFixed(2))]
    );
    await pool.execute(
      `INSERT INTO sale_items (sale_id, product_id, quantity, unit_price, total_price)
       VALUES (?, ?, ?, ?, ?)`,
      [(saleIns as any).insertId, row.id, shortfall, unitPrice,
       Number((unitPrice * shortfall).toFixed(2))]
    );
    added++;
    console.log(`  history: ${s.sku} +${shortfall} units (target ${target} sold in 30d)`);
  }

  if (!added) console.log('  history: already matches every target, nothing added.');
}

/**
 * Applies DEMO_SCENARIOS, then recomputes the expected order from LIVE data and
 * reports any mismatch. Self-verifying: if sales history shifts under it, the
 * table shows the drift instead of the demo silently breaking on camera.
 */
async function applyDemoScenarios(shopId: number): Promise<void> {
  console.log('\nApplying demo scenarios (plan §12)...');

  for (const s of DEMO_SCENARIOS) {
    const [existing] = await pool.execute(
      'SELECT id FROM products WHERE shop_id = ? AND sku = ? AND is_deleted = 0',
      [shopId, s.sku]
    );
    if (!(existing as any[]).length) {
      if (!s.create) {
        console.warn(`  ! ${s.sku} not found and this seeder does not create it — skipping.`);
        continue;
      }
      await pool.execute(
        `INSERT INTO products (shop_id, sku, name_ar, name_en, buy_price, sell_price,
                               stock_quantity, min_stock_level)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [shopId, s.sku, s.create.nameAr, s.create.nameEn, s.erpBuyPrice ?? s.unitPrice,
         s.create.sellPrice, s.stock, s.min]
      );
      console.log(`  + created ${s.sku} (${s.create.nameAr})`);
    } else {
      await pool.execute(
        'UPDATE products SET stock_quantity = ?, min_stock_level = ? WHERE shop_id = ? AND sku = ?',
        [s.stock, s.min, shopId, s.sku]
      );
    }
  }

  // Re-price the catalogue: preferred supplier gets the exact target price, the
  // others stay proportionally worse so supplier choice remains a real decision.
  for (const s of DEMO_SCENARIOS) {
    const [prodRows] = await pool.execute(
      'SELECT id FROM products WHERE shop_id = ? AND sku = ? AND is_deleted = 0',
      [shopId, s.sku]
    );
    const productId = (prodRows as any[])[0]?.id;
    if (!productId) continue;

    const [supRows] = await pool.execute(
      'SELECT id FROM suppliers WHERE shop_id = ? ORDER BY id',
      [shopId]
    );
    (supRows as any[]).forEach(() => { /* rank derived below */ });

    for (let rank = 0; rank < (supRows as any[]).length; rank++) {
      const supplierId = (supRows as any[])[rank].id;
      const price = Number((s.unitPrice * (1 + rank * 0.08)).toFixed(6));
      await pool.execute(
        `INSERT INTO agent_supplier_products
           (shop_id, supplier_id, product_id, unit_price_usdc, lead_time_days, min_order_qty, is_preferred)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           unit_price_usdc = VALUES(unit_price_usdc),
           lead_time_days  = VALUES(lead_time_days),
           min_order_qty   = VALUES(min_order_qty),
           is_preferred    = VALUES(is_preferred)`,
        [shopId, supplierId, productId, price, 3 + rank * 4, 1, rank === 0 ? 1 : 0]
      );
    }
  }

  await ensureSalesHistory(shopId);

  // Verify against live data.
  const [check] = await pool.execute(
    `SELECT p.sku, p.stock_quantity, p.min_stock_level,
            (p.min_stock_level - p.stock_quantity) AS deficit,
            COALESCE((SELECT SUM(si.quantity) FROM sale_items si
                      JOIN sales s2 ON s2.id = si.sale_id
                      WHERE s2.shop_id = p.shop_id AND si.product_id = p.id
                        AND s2.created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)), 0) AS units30,
            (SELECT MIN(unit_price_usdc) FROM agent_supplier_products asp
             WHERE asp.shop_id = p.shop_id AND asp.product_id = p.id) AS best_price
     FROM products p
     WHERE p.shop_id = ? AND p.stock_quantity <= p.min_stock_level AND p.is_deleted = 0
     ORDER BY deficit DESC`,
    [shopId]
  );

  console.log('\nScan order (deficit DESC) and predicted outcome:');
  let drift = 0;
  (check as any[]).forEach((r, i) => {
    const qty = Number(r.deficit) + Number(r.units30);
    const total = Number((qty * Number(r.best_price)).toFixed(6));
    const s = DEMO_SCENARIOS.find((x) => x.sku === r.sku);
    const ok = s ? qty === s.expectedQty && Math.abs(total - s.expectedTotal) < 0.000001 : false;
    if (s && !ok) drift++;
    const note = s ? (ok ? s.outcome : `MISMATCH — expected ${s.expectedQty} x = ${s.expectedTotal}`) : 'not a scenario product';
    console.log(
      `  ${i + 1}. ${r.sku.padEnd(14)} deficit ${String(r.deficit).padStart(2)} + sold30 ${String(r.units30).padStart(2)}` +
      ` = qty ${String(qty).padStart(2)} x ${Number(r.best_price).toFixed(2)} = ${String(total).padStart(6)} USDC  ${note}`
    );
  });

  if (drift) {
    console.warn(`\n  ${drift} scenario(s) do not match their target. The demo will not play as scripted.`);
  } else {
    console.log('\n  All scenarios match their target amounts.');
  }
}

async function main() {
  const shopArg = process.argv.find((a) => a.startsWith('--shop='));
  const shopId = Number(shopArg?.split('=')[1]);
  const reset = process.argv.includes('--reset');

  if (!Number.isInteger(shopId) || shopId <= 0) {
    console.error('Usage: npx ts-node backend/agent/db/seed.ts --shop=<id> [--reset]');
    process.exit(1);
  }

  const mode = String(process.env.AGENT_NETWORK_MODE || '').toUpperCase();
  if (mode !== 'TESTNET') {
    console.error(`Refusing to seed: AGENT_NETWORK_MODE is "${mode || '(unset)'}", expected TESTNET.`);
    console.error('These are placeholder addresses. Seeding them outside testnet would be dangerous.');
    process.exit(1);
  }

  const dbName = process.env.DB_NAME || '';
  console.log(`Seeding agent data into ${dbName} for shop ${shopId} (${BLOCKCHAIN})`);

  if (reset) {
    // Only the catalogue and wallets. Policies are left alone: runs reference
    // them by FK, and deleting a policy would orphan the audit trail.
    const [w] = await pool.execute('DELETE FROM agent_supplier_wallets WHERE shop_id = ?', [shopId]);
    const [p] = await pool.execute('DELETE FROM agent_supplier_products WHERE shop_id = ?', [shopId]);
    console.log(`  --reset: removed ${(w as any).affectedRows} wallets, ${(p as any).affectedRows} catalogue rows`);
  }

  // ---- 1. The policy ----
  const [existingPolicy] = await pool.execute(
    'SELECT id FROM agent_policies WHERE shop_id = ? AND name = ?',
    [shopId, POLICY.name]
  );
  let policyId: number;
  if ((existingPolicy as any[]).length) {
    policyId = (existingPolicy as any[])[0].id;
    await pool.execute(
      `UPDATE agent_policies SET is_active = 1, per_transaction_cap_usdc = ?, daily_cap_usdc = ?,
         monthly_cap_usdc = ?, human_approval_above_usdc = ?, allowed_supplier_ids = ?,
         reorder_cooldown_hours = ?, max_payments_per_run = ?, max_payments_per_day = ?
       WHERE id = ?`,
      [POLICY.per_transaction_cap_usdc, POLICY.daily_cap_usdc, POLICY.monthly_cap_usdc,
       POLICY.human_approval_above_usdc, POLICY.allowed_supplier_ids, POLICY.reorder_cooldown_hours,
       POLICY.max_payments_per_run, POLICY.max_payments_per_day, policyId]
    );
    console.log(`  policy: updated #${policyId} "${POLICY.name}"`);
  } else {
    const [ins] = await pool.execute(
      `INSERT INTO agent_policies
         (shop_id, name, is_active, per_transaction_cap_usdc, daily_cap_usdc, monthly_cap_usdc,
          human_approval_above_usdc, allowed_supplier_ids, reorder_cooldown_hours,
          max_payments_per_run, max_payments_per_day)
       VALUES (?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [shopId, POLICY.name, POLICY.per_transaction_cap_usdc, POLICY.daily_cap_usdc,
       POLICY.monthly_cap_usdc, POLICY.human_approval_above_usdc, POLICY.allowed_supplier_ids,
       POLICY.reorder_cooldown_hours, POLICY.max_payments_per_run, POLICY.max_payments_per_day]
    );
    policyId = (ins as any).insertId;
    console.log(`  policy: created #${policyId} "${POLICY.name}"`);
  }

  // ---- 2. Supplier catalogue ----
  const [suppliers] = await pool.execute(
    'SELECT id, name FROM suppliers WHERE shop_id = ? ORDER BY id',
    [shopId]
  );
  const [lowStock] = await pool.execute(
    `SELECT id, name_ar, name_en, buy_price, stock_quantity, min_stock_level
     FROM products WHERE shop_id = ? AND stock_quantity <= min_stock_level ORDER BY id`,
    [shopId]
  );

  const supplierRows = suppliers as any[];
  const productRows = lowStock as any[];

  if (!supplierRows.length || !productRows.length) {
    console.warn(`  catalogue: skipped — ${supplierRows.length} suppliers, ${productRows.length} low-stock products.`);
    console.warn('  Seed demo data first: npx ts-node scripts/seed-demo-data.ts --shop=' + shopId);
  }

  for (const product of productRows) {
    const buyPrice = Number(product.buy_price || 0);
    for (let rank = 0; rank < supplierRows.length; rank++) {
      const supplier = supplierRows[rank];
      const terms = supplierTerms(supplier.id, buyPrice, rank);
      await pool.execute(
        `INSERT INTO agent_supplier_products
           (shop_id, supplier_id, product_id, unit_price_usdc, lead_time_days, min_order_qty, is_preferred)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           unit_price_usdc = VALUES(unit_price_usdc),
           lead_time_days  = VALUES(lead_time_days),
           min_order_qty   = VALUES(min_order_qty),
           is_preferred    = VALUES(is_preferred)`,
        [shopId, supplier.id, product.id, terms.unit_price_usdc, terms.lead_time_days,
         terms.min_order_qty, terms.is_preferred]
      );
    }
  }

  // ---- 3. Supplier payout wallets ----
  for (const supplier of supplierRows) {
    await pool.execute(
      `INSERT INTO agent_supplier_wallets
         (shop_id, supplier_id, address, blockchain, is_verified, verified_at)
       VALUES (?, ?, ?, ?, 1, NOW())
       ON DUPLICATE KEY UPDATE
         address = VALUES(address), is_verified = 1, verified_at = NOW()`,
      [shopId, supplier.id, placeholderAddress(supplier.id), BLOCKCHAIN]
    );
  }

  // ---- 4. Demo scenario tuning (plan §12) ----
  if (!process.argv.includes('--no-scenarios')) {
    await applyDemoScenarios(shopId);
  }

  // ---- Summary ----
  const [[polCount]] = await pool.execute('SELECT COUNT(*) c FROM agent_policies WHERE shop_id = ?', [shopId]) as any;
  const [[catCount]] = await pool.execute('SELECT COUNT(*) c FROM agent_supplier_products WHERE shop_id = ?', [shopId]) as any;
  const [[walCount]] = await pool.execute('SELECT COUNT(*) c FROM agent_supplier_wallets WHERE shop_id = ?', [shopId]) as any;

  console.log('\nSummary for shop ' + shopId + ':');
  console.log(`  agent_policies            ${polCount.c}`);
  // Recount: applyDemoScenarios changes which products are low-stock.
  const [[lowCount]] = await pool.execute(
    'SELECT COUNT(*) c FROM products WHERE shop_id = ? AND stock_quantity <= min_stock_level AND is_deleted = 0',
    [shopId]
  ) as any;
  console.log(`  agent_supplier_products   ${catCount.c}  (${supplierRows.length} suppliers x ${lowCount.c} low-stock products)`);
  console.log(`  agent_supplier_wallets    ${walCount.c}  (placeholder testnet addresses)`);
  console.log('\nCaps: ' + POLICY.per_transaction_cap_usdc + '/tx, ' + POLICY.daily_cap_usdc + '/day, '
    + POLICY.monthly_cap_usdc + '/month; escalate above ' + POLICY.human_approval_above_usdc + '.');

  await pool.end();
}

main().catch(async (e) => {
  console.error('Seed failed:', e?.message || e);
  try { await pool.end(); } catch { /* already closed */ }
  process.exit(1);
});
