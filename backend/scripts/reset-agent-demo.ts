/**
 * Clears the agent's run history so the demo can be rehearsed from a clean slate.
 *
 *   npx ts-node backend/scripts/reset-agent-demo.ts --shop=2            # dry run
 *   npx ts-node backend/scripts/reset-agent-demo.ts --shop=2 --yes      # do it
 *
 * Why this is needed: the policy engine derives BOTH the daily spend total and
 * the per-product reorder cooldown from `agent_payments`. After one rehearsal
 * the day's spend is already banked and the ordered products are inside their
 * 24h cooldown, so a second run denies almost everything for reasons that have
 * nothing to do with the scenario being demonstrated.
 *
 * DESTRUCTIVE, and deliberately narrow:
 *   - deletes agent run history for ONE shop (runs, decisions, policy checks,
 *     payments, escalations)
 *   - deletes ONLY the purchase orders the agent created, identified by the
 *     `AGENT-` order_number prefix that toolHandlers.ts writes
 *   - never touches products, suppliers, sales, the policy, the supplier
 *     catalogue, or any purchase order a human made
 *
 * It does NOT and cannot refund spent USDC — those transfers are final on
 * chain. It only clears Crown's record of them. Real transaction hashes are
 * printed before deletion so they are not lost from the session.
 *
 * Requires --yes to write anything. Without it, prints what it would delete.
 */
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

import { pool } from '../db';

async function main() {
  const shopArg = process.argv.find((a) => a.startsWith('--shop='));
  const shopId = shopArg ? Number(shopArg.split('=')[1]) : NaN;
  const confirmed = process.argv.includes('--yes');

  if (!Number.isInteger(shopId) || shopId <= 0) {
    console.error('Usage: npx ts-node backend/scripts/reset-agent-demo.ts --shop=<id> [--yes]');
    process.exit(1);
  }
  if (String(process.env.AGENT_NETWORK_MODE || '').toUpperCase() !== 'TESTNET') {
    console.error('Refusing to run: AGENT_NETWORK_MODE is not TESTNET.');
    process.exit(1);
  }

  const counts: Array<[string, number]> = [];
  const count = async (label: string, sql: string, params: any[]) => {
    const [rows]: any = await pool.execute(sql, params);
    counts.push([label, Number(rows[0]?.cnt || 0)]);
  };

  await count('agent_runs', 'SELECT COUNT(*) cnt FROM agent_runs WHERE shop_id = ?', [shopId]);
  await count('agent_decisions', 'SELECT COUNT(*) cnt FROM agent_decisions WHERE shop_id = ?', [shopId]);
  await count('agent_payments', 'SELECT COUNT(*) cnt FROM agent_payments WHERE shop_id = ?', [shopId]);
  await count('agent_escalations', 'SELECT COUNT(*) cnt FROM agent_escalations WHERE shop_id = ?', [shopId]);
  await count(
    'purchase_orders (AGENT- only)',
    "SELECT COUNT(*) cnt FROM purchase_orders WHERE shop_id = ? AND order_number LIKE 'AGENT-%'",
    [shopId]
  );

  console.log(`Shop ${shopId} — rows that will be deleted:`);
  for (const [label, n] of counts) console.log(`  ${label.padEnd(30)} ${n}`);

  // Surface the on-chain record before erasing Crown's copy of it.
  const [paid]: any = await pool.execute(
    `SELECT amount_usdc, tx_hash FROM agent_payments
     WHERE shop_id = ? AND tx_hash IS NOT NULL ORDER BY id`,
    [shopId]
  );
  if (paid.length) {
    console.log('\nReal transactions being forgotten by Crown (they remain on chain):');
    for (const p of paid) console.log(`  ${String(p.amount_usdc).padStart(10)}  ${p.tx_hash}`);
    const total = paid.reduce((a: number, p: any) => a + Number(p.amount_usdc), 0);
    console.log(`  spent, not recoverable: ${total.toFixed(6)} USDC`);
  }

  if (!confirmed) {
    console.log('\nDry run. Re-run with --yes to delete.');
    return;
  }

  // Children before parents. The real FK graph (from information_schema):
  //   agent_payments.policy_check_id -> agent_policy_checks.id
  //   agent_payments.run_id          -> agent_runs.id
  //   agent_escalations.run_id       -> agent_runs.id
  //   agent_decisions.run_id         -> agent_runs.id
  //   agent_policy_checks.run_id     -> agent_runs.id
  // So payments must go first — they are the only table pointing at
  // policy_checks — and agent_runs last. agent_policy_checks keys off run_id,
  // NOT decision_id.
  await pool.execute('DELETE FROM agent_payments WHERE shop_id = ?', [shopId]);
  await pool.execute('DELETE FROM agent_escalations WHERE shop_id = ?', [shopId]);
  await pool.execute('DELETE FROM agent_decisions WHERE shop_id = ?', [shopId]);
  await pool.execute('DELETE FROM agent_policy_checks WHERE shop_id = ?', [shopId]);
  await pool.execute('DELETE FROM agent_runs WHERE shop_id = ?', [shopId]);

  await pool.execute(
    `DELETE poi FROM purchase_order_items poi
     JOIN purchase_orders po ON po.id = poi.order_id
     WHERE po.shop_id = ? AND po.order_number LIKE 'AGENT-%'`,
    [shopId]
  );
  const [poDel]: any = await pool.execute(
    "DELETE FROM purchase_orders WHERE shop_id = ? AND order_number LIKE 'AGENT-%'",
    [shopId]
  );

  console.log(`\nDeleted. Agent purchase orders removed: ${poDel.affectedRows}`);
  console.log('Re-seed the scenarios before the next run:');
  console.log(`  npx ts-node agent/db/seed.ts --shop=${shopId}`);
}

main()
  .then(() => process.exit(0))
  .catch((e) => { console.error('ERR', e?.message || e); process.exit(1); });
