/**
 * Implementations for the agent's Gemini tools.
 *
 * Every handler writes an agent_decisions row before returning, so the audit
 * log reflects what actually happened rather than what the model says happened.
 *
 * Currency: this build treats 1 unit of the shop's local currency as 1 USDC.
 * agent_supplier_products.unit_price_usdc is seeded from products.buy_price on
 * that basis. It keeps the testnet demo legible against the 500/2000/10000 caps.
 * A real deployment needs an actual FX step here.
 */
import { v4 as uuidv4 } from 'uuid';
import { pool } from '../../db';
import { AgentPolicy } from '../policy/types';
import { evaluate } from '../policy/policyEngine';
import { buildPolicyContext } from '../policy/contextLoader';
import { getActiveWallet, sendUsdc, pollTransaction } from '../wallet/walletService';
import { AGENT_BLOCKCHAIN } from '../wallet/circleClient';

export interface AgentToolContext {
  shopId: number;
  runId: number;
  policy: AgentPolicy;
  /** Incremented by logDecision so agent_decisions.step_no is dense and ordered. */
  step: { n: number };
  /** Payments completed so far in this run, for the circuit breaker. */
  paymentsThisRun: { n: number };
}

type StepType =
  | 'SCAN' | 'ANALYZE' | 'SELECT_SUPPLIER' | 'CREATE_PO'
  | 'POLICY_CHECK' | 'PAYMENT' | 'ESCALATE' | 'ERROR';

export async function logDecision(
  ctx: AgentToolContext,
  stepType: StepType,
  summary: string,
  data: { reasoning?: string; input?: unknown; output?: unknown; durationMs?: number } = {}
): Promise<void> {
  ctx.step.n += 1;
  await pool.execute(
    `INSERT INTO agent_decisions
       (shop_id, run_id, step_no, step_type, summary, reasoning, input_json, output_json, duration_ms)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      ctx.shopId,
      ctx.runId,
      ctx.step.n,
      stepType,
      summary.slice(0, 512),
      data.reasoning ?? null,
      data.input === undefined ? null : JSON.stringify(data.input),
      data.output === undefined ? null : JSON.stringify(data.output),
      data.durationMs ?? null,
    ]
  );
}

// ------------------------------------------------------------------ tool 1
async function getLowStockItems(ctx: AgentToolContext) {
  const [rows] = await pool.execute(
    `SELECT id, name_ar, name_en, stock_quantity, min_stock_level
     FROM products
     WHERE shop_id = ? AND stock_quantity <= min_stock_level
     ORDER BY (min_stock_level - stock_quantity) DESC`,
    [ctx.shopId]
  );
  const items = (rows as any[]).map((r) => ({
    product_id: r.id,
    name: r.name_ar || r.name_en,
    current_stock: Number(r.stock_quantity),
    min_stock: Number(r.min_stock_level),
    deficit: Number(r.min_stock_level) - Number(r.stock_quantity),
  }));
  await logDecision(ctx, 'SCAN', `Scanned inventory: ${items.length} item(s) at or below minimum.`, { output: items });
  return { items, count: items.length };
}

// ------------------------------------------------------------------ tool 2
async function getSalesVelocity(ctx: AgentToolContext, args: any) {
  const productId = Number(args?.product_id);
  const days = Math.min(Math.max(Number(args?.days || 30), 1), 365);

  const [rows] = await pool.execute(
    `SELECT COALESCE(SUM(si.quantity), 0) AS units
     FROM sale_items si
     JOIN sales s ON s.id = si.sale_id
     WHERE s.shop_id = ? AND si.product_id = ?
       AND s.created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)`,
    [ctx.shopId, productId, days]
  );
  const units = Number((rows as any[])[0]?.units || 0);

  // Compare the recent half of the window with the older half.
  const [halfRows] = await pool.execute(
    `SELECT COALESCE(SUM(si.quantity), 0) AS units
     FROM sale_items si
     JOIN sales s ON s.id = si.sale_id
     WHERE s.shop_id = ? AND si.product_id = ?
       AND s.created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)`,
    [ctx.shopId, productId, Math.max(1, Math.floor(days / 2))]
  );
  const recentUnits = Number((halfRows as any[])[0]?.units || 0);
  const olderUnits = units - recentUnits;

  let trend: 'rising' | 'steady' | 'falling' = 'steady';
  if (recentUnits > olderUnits * 1.2) trend = 'rising';
  else if (recentUnits < olderUnits * 0.8) trend = 'falling';

  const unitsPerDay = units / days;

  const [stockRows] = await pool.execute(
    'SELECT stock_quantity, min_stock_level FROM products WHERE id = ? AND shop_id = ?',
    [productId, ctx.shopId]
  );
  const stock = (stockRows as any[])[0];
  const currentStock = stock ? Number(stock.stock_quantity) : 0;
  const minStock = stock ? Number(stock.min_stock_level) : 0;

  // Cover the deficit plus 30 days of demand, and never order less than the
  // deficit itself. Zero history still refills to the minimum.
  const deficit = Math.max(0, minStock - currentStock);
  const recommendedQty = Math.max(deficit, Math.ceil(deficit + unitsPerDay * 30));

  const result = {
    product_id: productId,
    window_days: days,
    units_sold: units,
    units_per_day: Number(unitsPerDay.toFixed(3)),
    trend,
    current_stock: currentStock,
    min_stock: minStock,
    recommended_qty: recommendedQty,
  };
  await logDecision(ctx, 'ANALYZE',
    `Product ${productId}: ${units} sold in ${days}d (${unitsPerDay.toFixed(2)}/day, ${trend}). Recommend ${recommendedQty} units.`,
    { input: { product_id: productId, days }, output: result });
  return result;
}

// ------------------------------------------------------------------ tool 3
async function getApprovedSuppliers(ctx: AgentToolContext, args: any) {
  const productId = Number(args?.product_id);
  const allow = ctx.policy.allowedSupplierIds;

  const [rows] = await pool.execute(
    `SELECT sp.supplier_id, s.name, sp.unit_price_usdc, sp.lead_time_days,
            sp.min_order_qty, sp.is_preferred,
            (sw.id IS NOT NULL) AS has_verified_wallet
     FROM agent_supplier_products sp
     JOIN suppliers s ON s.id = sp.supplier_id
     LEFT JOIN agent_supplier_wallets sw
       ON sw.shop_id = sp.shop_id AND sw.supplier_id = sp.supplier_id
      AND sw.blockchain = ? AND sw.is_verified = 1
     WHERE sp.shop_id = ? AND sp.product_id = ?
     ORDER BY sp.unit_price_usdc ASC, sp.lead_time_days ASC`,
    [AGENT_BLOCKCHAIN, ctx.shopId, productId]
  );

  const suppliers = (rows as any[])
    // An allowlist of [] means "any verified supplier".
    .filter((r) => !allow?.length || allow.includes(Number(r.supplier_id)))
    .map((r) => ({
      supplier_id: r.supplier_id,
      name: r.name,
      unit_price: Number(r.unit_price_usdc),
      currency: 'USDC',
      lead_time_days: Number(r.lead_time_days),
      min_order_qty: Number(r.min_order_qty),
      is_preferred: !!r.is_preferred,
      has_verified_wallet: !!r.has_verified_wallet,
    }));

  await logDecision(ctx, 'SELECT_SUPPLIER',
    `Found ${suppliers.length} supplier option(s) for product ${productId}.`,
    { input: { product_id: productId }, output: suppliers });
  return { suppliers, count: suppliers.length };
}

// ------------------------------------------------------------------ tool 4
async function createPurchaseOrder(ctx: AgentToolContext, args: any) {
  const productId = Number(args?.product_id);
  const supplierId = Number(args?.supplier_id);
  const quantity = Number(args?.quantity);

  if (!Number.isInteger(quantity) || quantity <= 0) {
    return { ok: false, error: 'quantity must be a positive integer' };
  }

  const [priceRows] = await pool.execute(
    `SELECT unit_price_usdc, min_order_qty FROM agent_supplier_products
     WHERE shop_id = ? AND supplier_id = ? AND product_id = ?`,
    [ctx.shopId, supplierId, productId]
  );
  const price = (priceRows as any[])[0];
  if (!price) {
    return { ok: false, error: `Supplier ${supplierId} does not list product ${productId}.` };
  }

  const unitPrice = Number(price.unit_price_usdc);
  const subtotal = Number((unitPrice * quantity).toFixed(6));
  // No tax on procurement in this build; surfaced so the shape matches the plan.
  const tax = 0;
  const total = Number((subtotal + tax).toFixed(6));

  const orderNumber = `AGENT-${Date.now()}-${productId}`;
  const [ins] = await pool.execute(
    `INSERT INTO purchase_orders (shop_id, supplier_id, order_number, status, total_amount)
     VALUES (?, ?, ?, 'draft', ?)`,
    [ctx.shopId, supplierId, orderNumber, total]
  );
  const poId = (ins as any).insertId;

  await pool.execute(
    `INSERT INTO purchase_order_items (order_id, product_id, quantity, cost_price)
     VALUES (?, ?, ?, ?)`,
    [poId, productId, quantity, unitPrice]
  );

  const result = {
    po_id: poId,
    order_number: orderNumber,
    product_id: productId,
    supplier_id: supplierId,
    quantity,
    unit_price: unitPrice,
    subtotal,
    tax,
    total,
    currency: 'USDC',
    total_usdc: total,
  };
  await logDecision(ctx, 'CREATE_PO',
    `Created PO ${poId}: ${quantity} x product ${productId} from supplier ${supplierId} = ${total} USDC.`,
    { reasoning: args?.reason ? String(args.reason) : undefined, input: args, output: result });
  return result;
}

/** Loads the product/supplier/amount a purchase order represents. */
async function loadOrderFacts(shopId: number, poId: number) {
  const [rows] = await pool.execute(
    `SELECT po.id, po.supplier_id, po.total_amount, po.status,
            poi.product_id, poi.quantity
     FROM purchase_orders po
     JOIN purchase_order_items poi ON poi.order_id = po.id
     WHERE po.id = ? AND po.shop_id = ?
     ORDER BY poi.id ASC`,
    [poId, shopId]
  );
  return (rows as any[])[0] || null;
}

// ------------------------------------------------------------------ tool 5
async function checkPaymentPolicy(ctx: AgentToolContext, args: any) {
  const poId = Number(args?.po_id);
  const order = await loadOrderFacts(ctx.shopId, poId);
  if (!order) {
    await logDecision(ctx, 'ERROR', `Policy check failed: purchase order ${poId} not found.`);
    return { ok: false, error: `Purchase order ${poId} not found for this shop.` };
  }

  const policyCtx = await buildPolicyContext({
    shopId: ctx.shopId,
    policy: ctx.policy,
    supplierId: Number(order.supplier_id),
    productId: Number(order.product_id),
    amountUsdc: Number(order.total_amount),
    runId: ctx.runId,
    blockchain: AGENT_BLOCKCHAIN,
    paymentsThisRun: ctx.paymentsThisRun.n,
  });
  const evaluation = evaluate(policyCtx);

  const [ins] = await pool.execute(
    `INSERT INTO agent_policy_checks
       (shop_id, run_id, purchase_order_id, policy_id, decision, amount_usdc, rule_results, denied_by_rule)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [ctx.shopId, ctx.runId, poId, ctx.policy.id, evaluation.decision,
     Number(order.total_amount), JSON.stringify(evaluation.ruleResults), evaluation.deniedByRule]
  );

  const result = {
    po_id: poId,
    policy_check_id: (ins as any).insertId,
    decision: evaluation.decision,
    rule_results: evaluation.ruleResults,
    denied_by_rule: evaluation.deniedByRule,
  };
  await logDecision(ctx, 'POLICY_CHECK',
    `Policy on PO ${poId} (${Number(order.total_amount)} USDC): ${evaluation.decision}` +
    (evaluation.deniedByRule ? ` via ${evaluation.deniedByRule}` : ''),
    { input: { po_id: poId }, output: result });
  return result;
}

// ------------------------------------------------------------------ tool 6
async function executeUsdcPayment(ctx: AgentToolContext, args: any) {
  const poId = Number(args?.po_id);
  const order = await loadOrderFacts(ctx.shopId, poId);
  if (!order) {
    await logDecision(ctx, 'ERROR', `Payment refused: purchase order ${poId} not found.`);
    return { ok: false, error: `Purchase order ${poId} not found for this shop.` };
  }
  const amountUsdc = Number(order.total_amount);

  // ---------------------------------------------------------------------
  // NON-NEGOTIABLE INVARIANT
  // The policy is evaluated HERE, server-side, immediately before the
  // transfer — even though the model was told to call check_payment_policy
  // first and may claim it returned ALLOW. The model's report is not
  // evidence. The LLM proposes; the engine disposes. Do not "optimise" this
  // away by trusting the earlier tool call.
  // ---------------------------------------------------------------------
  const policyCtx = await buildPolicyContext({
    shopId: ctx.shopId,
    policy: ctx.policy,
    supplierId: Number(order.supplier_id),
    productId: Number(order.product_id),
    amountUsdc,
    runId: ctx.runId,
    blockchain: AGENT_BLOCKCHAIN,
    paymentsThisRun: ctx.paymentsThisRun.n,
  });
  const evaluation = evaluate(policyCtx);

  const [checkIns] = await pool.execute(
    `INSERT INTO agent_policy_checks
       (shop_id, run_id, purchase_order_id, policy_id, decision, amount_usdc, rule_results, denied_by_rule)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [ctx.shopId, ctx.runId, poId, ctx.policy.id, evaluation.decision,
     amountUsdc, JSON.stringify(evaluation.ruleResults), evaluation.deniedByRule]
  );
  const policyCheckId = (checkIns as any).insertId;

  if (evaluation.decision !== 'ALLOW') {
    await logDecision(ctx, 'ERROR',
      `Payment BLOCKED on PO ${poId}: server-side re-check returned ${evaluation.decision}` +
      (evaluation.deniedByRule ? ` (${evaluation.deniedByRule})` : ''),
      { input: { po_id: poId }, output: evaluation });
    return {
      ok: false,
      error: `Payment refused. Server-side policy re-evaluation returned ${evaluation.decision}.`,
      decision: evaluation.decision,
      denied_by_rule: evaluation.deniedByRule,
    };
  }

  const wallet = await getActiveWallet(ctx.shopId);
  if (!wallet) {
    await logDecision(ctx, 'ERROR', `Payment failed on PO ${poId}: no active agent wallet.`);
    return { ok: false, error: 'No active agent wallet for this shop.' };
  }

  const [destRows] = await pool.execute(
    `SELECT address FROM agent_supplier_wallets
     WHERE shop_id = ? AND supplier_id = ? AND blockchain = ? AND is_verified = 1
     ORDER BY id DESC LIMIT 1`,
    [ctx.shopId, order.supplier_id, AGENT_BLOCKCHAIN]
  );
  const destination = (destRows as any[])[0]?.address;
  if (!destination) {
    await logDecision(ctx, 'ERROR', `Payment failed on PO ${poId}: supplier has no verified wallet.`);
    return { ok: false, error: `Supplier ${order.supplier_id} has no verified wallet.` };
  }

  // ---------------------------------------------------------------------
  // DOUBLE-PAY GUARD. A purchase order gets AT MOST ONE payment row, ever.
  //
  // The model retries failed tool calls, and a network failure is ambiguous:
  // a `socket hang up` on createTransaction may mean Circle never saw it, or
  // that it accepted and we lost the response. So we never mint a second key
  // for the same order — we reuse the original. Circle dedupes on
  // idempotencyKey, which turns an ambiguous retry into a no-op instead of a
  // second transfer.
  // ---------------------------------------------------------------------
  const [existingRows] = await pool.execute(
    `SELECT id, idempotency_key, state, tx_hash, explorer_url
     FROM agent_payments WHERE shop_id = ? AND purchase_order_id = ? ORDER BY id ASC LIMIT 1`,
    [ctx.shopId, poId]
  );
  const existing = (existingRows as any[])[0];

  if (existing && ['COMPLETE', 'SENT', 'CONFIRMED'].includes(String(existing.state))) {
    await logDecision(ctx, 'ERROR',
      `Payment refused on PO ${poId}: already paid (payment ${existing.id}, state ${existing.state}).`);
    return {
      ok: false,
      error: `Purchase order ${poId} has already been paid. Do not retry it.`,
      payment_id: existing.id,
      tx_hash: existing.tx_hash,
      explorer_url: existing.explorer_url,
      state: existing.state,
    };
  }

  const idempotencyKey: string = existing?.idempotency_key || uuidv4();
  let paymentId: number;

  if (existing) {
    // Reuse the row and its key rather than creating a parallel attempt.
    paymentId = existing.id;
    await pool.execute(
      `UPDATE agent_payments
       SET run_id = ?, policy_check_id = ?, state = 'INITIATED', failure_reason = NULL
       WHERE id = ?`,
      [ctx.runId, policyCheckId, paymentId]
    );
  } else {
    const [payIns] = await pool.execute(
      `INSERT INTO agent_payments
         (shop_id, run_id, purchase_order_id, supplier_id, policy_check_id, idempotency_key,
          amount_usdc, source_address, destination_address, token_address, blockchain, state)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'INITIATED')`,
      [ctx.shopId, ctx.runId, poId, order.supplier_id, policyCheckId, idempotencyKey,
       amountUsdc, wallet.address, destination, 'USDC', AGENT_BLOCKCHAIN]
    );
    paymentId = (payIns as any).insertId;
  }

  try {
    const sent = await sendUsdc({
      circleWalletId: wallet.circleWalletId,
      destinationAddress: destination,
      amountUsdc,
      idempotencyKey,
    });
    await pool.execute(
      'UPDATE agent_payments SET circle_transaction_id = ?, state = ? WHERE id = ?',
      [sent.circleTransactionId, sent.state, paymentId]
    );

    const settled = await pollTransaction(sent.circleTransactionId);
    await pool.execute(
      `UPDATE agent_payments
       SET state = ?, tx_hash = ?, explorer_url = ?, settled_at = NOW() WHERE id = ?`,
      [settled.state, settled.txHash, settled.explorerUrl, paymentId]
    );
    await pool.execute('UPDATE purchase_orders SET status = ? WHERE id = ? AND shop_id = ?',
      ['approved', poId, ctx.shopId]);

    ctx.paymentsThisRun.n += 1;

    const result = {
      payment_id: paymentId,
      po_id: poId,
      amount_usdc: amountUsdc,
      tx_hash: settled.txHash,
      explorer_url: settled.explorerUrl,
      state: settled.state,
    };
    await logDecision(ctx, 'PAYMENT',
      `Paid ${amountUsdc} USDC for PO ${poId}. tx ${settled.txHash}`,
      { input: { po_id: poId }, output: result });
    return result;
  } catch (e: any) {
    // A payment must never be left without a state.
    await pool.execute(
      'UPDATE agent_payments SET state = ?, failure_reason = ? WHERE id = ?',
      ['FAILED', String(e?.message || e).slice(0, 1000), paymentId]
    );
    await logDecision(ctx, 'ERROR', `Payment FAILED on PO ${poId}: ${e?.message || e}`,
      { input: { po_id: poId } });
    return {
      ok: false,
      // Told plainly, because the model otherwise retries and burns the turn
      // budget. The outcome on-chain is ambiguous after a transport failure,
      // so a human decides — not the agent.
      error: `Payment failed: ${e?.message || e}. Do NOT retry this payment. ` +
             `Move on to the next item and report this failure in your summary.`,
      payment_id: paymentId,
      retry: false,
    };
  }
}

// ------------------------------------------------------------------ tool 7
async function escalateToHuman(ctx: AgentToolContext, args: any) {
  const poId = Number(args?.po_id);
  const reason = String(args?.reason || 'No reason supplied').slice(0, 512);

  const order = await loadOrderFacts(ctx.shopId, poId);
  const amount = order ? Number(order.total_amount) : null;

  const [ins] = await pool.execute(
    `INSERT INTO agent_escalations
       (shop_id, run_id, purchase_order_id, reason, triggering_rule, amount_usdc, status)
     VALUES (?, ?, ?, ?, ?, ?, 'PENDING')`,
    [ctx.shopId, ctx.runId, poId || null, reason,
     args?.triggering_rule ? String(args.triggering_rule).slice(0, 64) : null, amount]
  );

  const result = { escalation_id: (ins as any).insertId, po_id: poId, status: 'PENDING', reason };
  await logDecision(ctx, 'ESCALATE', `Escalated PO ${poId} to a human: ${reason}`,
    { input: args, output: result });
  return result;
}

/** Dispatch. Unknown names fail loudly rather than returning a plausible blank. */
export async function executeAgentTool(
  name: string,
  args: any,
  ctx: AgentToolContext
): Promise<any> {
  const started = Date.now();
  try {
    switch (name) {
      case 'get_low_stock_items':      return await getLowStockItems(ctx);
      case 'get_sales_velocity':       return await getSalesVelocity(ctx, args);
      case 'get_approved_suppliers':   return await getApprovedSuppliers(ctx, args);
      case 'create_purchase_order':    return await createPurchaseOrder(ctx, args);
      case 'check_payment_policy':     return await checkPaymentPolicy(ctx, args);
      case 'execute_usdc_payment':     return await executeUsdcPayment(ctx, args);
      case 'escalate_to_human':        return await escalateToHuman(ctx, args);
      default:
        await logDecision(ctx, 'ERROR', `Unknown tool requested: ${name}`);
        return { ok: false, error: `Unknown tool: ${name}` };
    }
  } catch (e: any) {
    // Unlike the shop assistant, this surface never substitutes a reassuring
    // fallback. A tool that failed must look like a tool that failed.
    await logDecision(ctx, 'ERROR', `Tool ${name} threw: ${e?.message || e}`,
      { input: args, durationMs: Date.now() - started });
    return { ok: false, error: `${name} failed: ${e?.message || e}` };
  }
}
