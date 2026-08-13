/**
 * Builds a PolicyContext from the database.
 *
 * All the I/O lives here so that policyEngine.ts stays pure and testable. Every
 * query filters on shop_id, which comes from the caller's authenticated session
 * — never from a request body and never from the model.
 */
import { pool } from '../../db';
import { AgentPolicy, PolicyContext } from './types';

/** States that count as money actually committed. */
const SPENT_STATES = ['COMPLETE', 'SENT', 'CONFIRMED'];

function parseIdArray(raw: unknown): number[] {
  if (Array.isArray(raw)) return raw.map(Number).filter(Number.isFinite);
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.map(Number).filter(Number.isFinite) : [];
    } catch {
      return [];
    }
  }
  return [];
}

export async function loadActivePolicy(shopId: number): Promise<AgentPolicy | null> {
  const [rows] = await pool.execute(
    `SELECT * FROM agent_policies WHERE shop_id = ? AND is_active = 1 ORDER BY id DESC LIMIT 1`,
    [shopId]
  );
  const r = (rows as any[])[0];
  if (!r) return null;
  return {
    id: r.id,
    shopId: r.shop_id,
    isActive: !!r.is_active,
    perTransactionCapUsdc: Number(r.per_transaction_cap_usdc),
    dailyCapUsdc: Number(r.daily_cap_usdc),
    monthlyCapUsdc: Number(r.monthly_cap_usdc),
    humanApprovalAboveUsdc: Number(r.human_approval_above_usdc),
    allowedSupplierIds: parseIdArray(r.allowed_supplier_ids),
    allowedProductIds: r.allowed_product_ids ? parseIdArray(r.allowed_product_ids) : null,
    reorderCooldownHours: Number(r.reorder_cooldown_hours),
    maxPaymentsPerRun: Number(r.max_payments_per_run),
    maxPaymentsPerDay: Number(r.max_payments_per_day),
    activeHoursStart: r.active_hours_start === null ? null : Number(r.active_hours_start),
    activeHoursEnd: r.active_hours_end === null ? null : Number(r.active_hours_end),
  };
}

export async function buildPolicyContext(params: {
  shopId: number;
  policy: AgentPolicy;
  supplierId: number;
  productId: number;
  amountUsdc: number;
  runId: number | null;
  blockchain: string;
  paymentsThisRun?: number;
}): Promise<PolicyContext> {
  const { shopId, supplierId, productId, blockchain } = params;
  const inStates = SPENT_STATES.map(() => '?').join(',');

  const [
    [stockRows],
    [walletRows],
    [todayRows],
    [runRows],
    [cooldownRows],
  ] = await Promise.all([
    pool.execute(
      'SELECT stock_quantity, min_stock_level FROM products WHERE id = ? AND shop_id = ?',
      [productId, shopId]
    ),
    pool.execute(
      `SELECT 1 FROM agent_supplier_wallets
       WHERE shop_id = ? AND supplier_id = ? AND blockchain = ? AND is_verified = 1 LIMIT 1`,
      [shopId, supplierId, blockchain]
    ),
    pool.execute(
      `SELECT COALESCE(SUM(amount_usdc), 0) AS spent, COUNT(*) AS cnt
       FROM agent_payments
       WHERE shop_id = ? AND DATE(created_at) = CURRENT_DATE() AND state IN (${inStates})`,
      [shopId, ...SPENT_STATES]
    ),
    params.runId === null
      ? Promise.resolve([[{ cnt: 0 }]] as any)
      : pool.execute(
          `SELECT COUNT(*) AS cnt FROM agent_payments
           WHERE shop_id = ? AND run_id = ? AND state IN (${inStates})`,
          [shopId, params.runId, ...SPENT_STATES]
        ),
    pool.execute(
      `SELECT TIMESTAMPDIFF(MINUTE, MAX(ap.created_at), NOW()) / 60 AS hours
       FROM agent_payments ap
       JOIN purchase_order_items poi ON poi.order_id = ap.purchase_order_id
       WHERE ap.shop_id = ? AND poi.product_id = ? AND ap.state IN (${inStates})`,
      [shopId, productId, ...SPENT_STATES]
    ),
  ]);

  const stock = (stockRows as any[])[0];
  const today = (todayRows as any[])[0] || {};
  const run = (runRows as any[])[0] || {};
  const cooldownHours = (cooldownRows as any[])[0]?.hours;

  return {
    policy: params.policy,
    // Kill switch. Anything other than an explicit "true" is off.
    agentEnabled: String(process.env.AGENT_ENABLED || '').toLowerCase() === 'true',

    supplierId,
    productId,
    amountUsdc: Number(params.amountUsdc),

    supplierHasVerifiedWallet: (walletRows as any[]).length > 0,

    // A missing product yields NaN, which the engine treats as a hard DENY.
    currentStock: stock ? Number(stock.stock_quantity) : NaN,
    minStockLevel: stock ? Number(stock.min_stock_level) : NaN,

    spentTodayUsdc: Number(today.spent || 0),
    paymentsToday: Number(today.cnt || 0),
    paymentsThisRun: params.paymentsThisRun ?? Number(run.cnt || 0),

    hoursSinceLastPaidOrderForProduct:
      cooldownHours === null || cooldownHours === undefined ? null : Number(cooldownHours),
  };
}
