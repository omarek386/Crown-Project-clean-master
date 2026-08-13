/**
 * Dumps what the agent actually did — runs, payments, escalations, and the
 * step-by-step decisions of the most recent run.
 *
 *   npx ts-node backend/scripts/inspect-agent-runs.ts
 *   npx ts-node backend/scripts/inspect-agent-runs.ts --run=4
 *
 * Read-only. Exists because "what went wrong" is a database question, and
 * reading it from the log means trusting what the model said it did rather
 * than what was recorded.
 */
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

import { pool } from '../db';

async function main() {
  const arg = process.argv.find((a) => a.startsWith('--run='));

  const [runs]: any = await pool.query(
    `SELECT id, trigger_type, status, items_scanned, pos_created, payments_made, escalations,
            total_spent_usdc, LEFT(COALESCE(error_message,''),100) AS err
     FROM agent_runs ORDER BY id`
  );
  console.log('=== agent_runs ===');
  for (const r of runs) {
    console.log(
      `#${r.id} ${String(r.trigger_type).padEnd(9)} ${String(r.status).padEnd(9)} ` +
      `scanned=${r.items_scanned} pos=${r.pos_created} paid=${r.payments_made} ` +
      `esc=${r.escalations} spent=${r.total_spent_usdc}  ${r.err}`
    );
  }

  const [pay]: any = await pool.query(
    `SELECT id, run_id, purchase_order_id, amount_usdc, state, tx_hash,
            LEFT(COALESCE(failure_reason,''),80) AS fail
     FROM agent_payments ORDER BY id`
  );
  console.log('\n=== agent_payments ===');
  for (const p of pay) {
    console.log(
      `#${p.id} run=${p.run_id} po=${p.purchase_order_id} ${String(p.amount_usdc).padStart(8)} ` +
      `${String(p.state).padEnd(10)} ${p.tx_hash || '-'} ${p.fail}`
    );
  }

  const [esc]: any = await pool.query(
    `SELECT id, run_id, amount_usdc, status, LEFT(COALESCE(reason,''),70) AS reason
     FROM agent_escalations ORDER BY id`
  );
  console.log('\n=== agent_escalations ===');
  for (const e of esc) {
    console.log(`#${e.id} run=${e.run_id} ${e.amount_usdc} ${e.status} ${e.reason}`);
  }

  const runId = arg ? Number(arg.split('=')[1]) : (runs.length ? runs[runs.length - 1].id : 0);
  const [dec]: any = await pool.query(
    `SELECT step_no, step_type, LEFT(COALESCE(reasoning,''),70) AS why
     FROM agent_decisions WHERE run_id = ? ORDER BY step_no`,
    [runId]
  );
  console.log(`\n=== decisions for run ${runId} (${dec.length} steps) ===`);
  for (const d of dec) {
    console.log(`  ${String(d.step_no).padStart(2)} ${String(d.step_type).padEnd(18)} ${d.why}`);
  }

  const [pol]: any = await pool.query(
    `SELECT per_transaction_cap_usdc, daily_cap_usdc, human_approval_above_usdc,
            max_payments_per_run, max_payments_per_day, is_active FROM agent_policies`
  );
  console.log('\n=== policy ===');
  console.log(' ', JSON.stringify(pol[0]));

  const [spent]: any = await pool.query(
    `SELECT COALESCE(SUM(amount_usdc),0) AS s FROM agent_payments
     WHERE state IN ('COMPLETE','SENT','CONFIRMED') AND DATE(created_at) = CURDATE()`
  );
  console.log(`  spent today: ${spent[0].s}`);
}

main()
  .then(() => process.exit(0))
  .catch((e) => { console.error('ERR', e?.message || e); process.exit(1); });
