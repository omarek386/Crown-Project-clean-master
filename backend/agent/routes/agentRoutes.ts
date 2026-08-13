/**
 * Agent HTTP surface.
 *
 * The agent modules are imported LAZILY, inside the handlers. circleClient.ts
 * throws at module load when the agent env is misconfigured — that guard is
 * deliberate, but a static import chain from api.ts would turn it into a
 * crash-on-boot for the entire ERP. Loading on demand keeps a broken agent
 * config to a 503 on /api/agent/* instead of taking the shop offline.
 *
 * shop_id always comes from req.user. It is never read from the body.
 */
import { Express, Response } from 'express';

type Deps = {
  authenticateToken: any;
  requireRole: (...roles: string[]) => any;
  getShopIdOrFail: (req: any, res: Response) => number | null;
};

export function mountAgentRoutes(app: Express, deps: Deps): void {
  const { authenticateToken, requireRole, getShopIdOrFail } = deps;

  /** POST /api/agent/run — manual trigger. Used constantly while filming. */
  app.post('/api/agent/run',
    authenticateToken,
    requireRole('super_admin', 'shop_owner'),
    async (req: any, res: Response) => {
      const shopId = getShopIdOrFail(req, res);
      if (shopId === null) return;
      try {
        const { runAgentCycle } = await import('../orchestrator/agentOrchestrator');
        const summary = await runAgentCycle({
          shopId,
          triggerType: 'MANUAL',
          triggeredBy: req.user?.id ?? null,
        });
        // ABORTED is a valid outcome (kill switch), not a server error.
        res.json({ ok: summary.status !== 'FAILED', ...summary });
      } catch (e: any) {
        console.error('[agent-routes] /run failed:', e?.message || e);
        res.status(503).json({ ok: false, error: e?.message || 'Agent unavailable' });
      }
    });

  /** GET /api/agent/status — config and wallet state, no secrets. */
  app.get('/api/agent/status',
    authenticateToken,
    requireRole('super_admin', 'shop_owner'),
    async (req: any, res: Response) => {
      const shopId = getShopIdOrFail(req, res);
      if (shopId === null) return;
      try {
        const { pool } = await import('../../db');
        const [walletRows] = await pool.execute(
          `SELECT address, blockchain, account_type, network_mode, is_active
           FROM agent_wallets WHERE shop_id = ? AND is_active = 1 ORDER BY id DESC LIMIT 1`,
          [shopId]
        );
        const [policyRows] = await pool.execute(
          `SELECT id, name, per_transaction_cap_usdc, daily_cap_usdc, monthly_cap_usdc,
                  human_approval_above_usdc, max_payments_per_run, max_payments_per_day
           FROM agent_policies WHERE shop_id = ? AND is_active = 1 ORDER BY id DESC LIMIT 1`,
          [shopId]
        );
        const [runRows] = await pool.execute(
          `SELECT id, status, trigger_type, items_scanned, pos_created, payments_made,
                  escalations, total_spent_usdc, started_at, finished_at
           FROM agent_runs WHERE shop_id = ? ORDER BY id DESC LIMIT 5`,
          [shopId]
        );
        res.json({
          ok: true,
          enabled: String(process.env.AGENT_ENABLED || '').toLowerCase() === 'true',
          networkMode: process.env.AGENT_NETWORK_MODE || null,
          blockchain: process.env.CIRCLE_BLOCKCHAIN || null,
          cron: process.env.AGENT_CRON || null,
          wallet: (walletRows as any[])[0] || null,
          policy: (policyRows as any[])[0] || null,
          recentRuns: runRows,
        });
      } catch (e: any) {
        res.status(500).json({ ok: false, error: e?.message || 'Failed to load agent status' });
      }
    });

  /** GET /api/agent/runs — paginated run list. */
  app.get('/api/agent/runs',
    authenticateToken,
    requireRole('super_admin', 'shop_owner'),
    async (req: any, res: Response) => {
      const shopId = getShopIdOrFail(req, res);
      if (shopId === null) return;
      const limit = Math.min(Math.max(parseInt(req.query.limit as string, 10) || 25, 1), 100);
      const offset = Math.max(parseInt(req.query.offset as string, 10) || 0, 0);
      try {
        const { pool } = await import('../../db');
        // String(): MySQL 9 rejects numeric LIMIT/OFFSET params under execute().
        const [rows] = await pool.execute(
          `SELECT id, trigger_type, status, items_scanned, pos_created, payments_made,
                  escalations, total_spent_usdc, error_message, started_at, finished_at
           FROM agent_runs WHERE shop_id = ? ORDER BY id DESC LIMIT ? OFFSET ?`,
          [shopId, String(limit), String(offset)]
        );
        const [[cnt]] = await pool.execute(
          'SELECT COUNT(*) AS c FROM agent_runs WHERE shop_id = ?', [shopId]
        ) as any;
        res.json({ ok: true, runs: rows, total: Number(cnt.c), limit, offset });
      } catch (e: any) {
        res.status(500).json({ ok: false, error: e?.message || 'Failed to load runs' });
      }
    });

  /** GET /api/agent/payments — payments with tx hashes and explorer links. */
  app.get('/api/agent/payments',
    authenticateToken,
    requireRole('super_admin', 'shop_owner'),
    async (req: any, res: Response) => {
      const shopId = getShopIdOrFail(req, res);
      if (shopId === null) return;
      const limit = Math.min(Math.max(parseInt(req.query.limit as string, 10) || 50, 1), 200);
      try {
        const { pool } = await import('../../db');
        const [rows] = await pool.execute(
          `SELECT ap.id, ap.run_id, ap.purchase_order_id, ap.supplier_id, s.name AS supplier_name,
                  ap.amount_usdc, ap.tx_hash, ap.explorer_url, ap.state, ap.failure_reason,
                  ap.destination_address, ap.created_at, ap.settled_at
           FROM agent_payments ap
           LEFT JOIN suppliers s ON s.id = ap.supplier_id
           WHERE ap.shop_id = ? ORDER BY ap.id DESC LIMIT ?`,
          [shopId, String(limit)]
        );
        res.json({ ok: true, payments: rows });
      } catch (e: any) {
        res.status(500).json({ ok: false, error: e?.message || 'Failed to load payments' });
      }
    });

  /** GET /api/agent/policy */
  app.get('/api/agent/policy',
    authenticateToken,
    requireRole('super_admin', 'shop_owner'),
    async (req: any, res: Response) => {
      const shopId = getShopIdOrFail(req, res);
      if (shopId === null) return;
      try {
        const { pool } = await import('../../db');
        const [rows] = await pool.execute(
          'SELECT * FROM agent_policies WHERE shop_id = ? AND is_active = 1 ORDER BY id DESC LIMIT 1',
          [shopId]
        );
        res.json({ ok: true, policy: (rows as any[])[0] || null });
      } catch (e: any) {
        res.status(500).json({ ok: false, error: e?.message || 'Failed to load policy' });
      }
    });

  /** PUT /api/agent/policy — caps are admin-only. */
  app.put('/api/agent/policy',
    authenticateToken,
    requireRole('super_admin', 'shop_owner'),
    async (req: any, res: Response) => {
      const shopId = getShopIdOrFail(req, res);
      if (shopId === null) return;
      // Whitelisted so a request body can never set shop_id or is_active.
      const NUMERIC = [
        'per_transaction_cap_usdc', 'daily_cap_usdc', 'monthly_cap_usdc',
        'human_approval_above_usdc', 'reorder_cooldown_hours',
        'max_payments_per_run', 'max_payments_per_day',
      ];
      const sets: string[] = [];
      const vals: any[] = [];
      for (const field of NUMERIC) {
        if (req.body?.[field] === undefined) continue;
        const n = Number(req.body[field]);
        if (!Number.isFinite(n) || n < 0) {
          return res.status(400).json({ ok: false, error: `${field} must be a non-negative number` });
        }
        sets.push(`${field} = ?`);
        vals.push(n);
      }
      if (!sets.length) return res.status(400).json({ ok: false, error: 'No updatable fields supplied' });
      try {
        const { pool } = await import('../../db');
        const [result] = await pool.execute(
          `UPDATE agent_policies SET ${sets.join(', ')} WHERE shop_id = ? AND is_active = 1`,
          [...vals, shopId]
        );
        if (!(result as any).affectedRows) {
          return res.status(404).json({ ok: false, error: 'No active policy for this shop' });
        }
        const [rows] = await pool.execute(
          'SELECT * FROM agent_policies WHERE shop_id = ? AND is_active = 1 ORDER BY id DESC LIMIT 1',
          [shopId]
        );
        res.json({ ok: true, policy: (rows as any[])[0] });
      } catch (e: any) {
        res.status(500).json({ ok: false, error: e?.message || 'Failed to update policy' });
      }
    });

  /**
   * POST /api/agent/kill-switch — flips the policy's is_active for this shop.
   *
   * This does NOT write AGENT_ENABLED: that is a process-level env var, and a
   * request must not be able to rewrite the server's environment. Rule 1 of the
   * policy engine requires BOTH to be true, so deactivating the policy stops
   * the agent for this shop while AGENT_ENABLED remains the operator's switch.
   */
  app.post('/api/agent/kill-switch',
    authenticateToken,
    requireRole('super_admin', 'shop_owner'),
    async (req: any, res: Response) => {
      const shopId = getShopIdOrFail(req, res);
      if (shopId === null) return;
      if (typeof req.body?.enabled !== 'boolean') {
        return res.status(400).json({ ok: false, error: 'enabled must be a boolean' });
      }
      try {
        const { pool } = await import('../../db');
        await pool.execute(
          'UPDATE agent_policies SET is_active = ? WHERE shop_id = ?',
          [req.body.enabled ? 1 : 0, shopId]
        );
        res.json({
          ok: true,
          enabled: req.body.enabled,
          processEnabled: String(process.env.AGENT_ENABLED || '').toLowerCase() === 'true',
          note: 'Policy activation only. AGENT_ENABLED is set on the server, not here.',
        });
      } catch (e: any) {
        res.status(500).json({ ok: false, error: e?.message || 'Failed to set kill switch' });
      }
    });

  /** GET /api/agent/wallet/balance — live from Circle. */
  app.get('/api/agent/wallet/balance',
    authenticateToken,
    requireRole('super_admin', 'shop_owner'),
    async (req: any, res: Response) => {
      const shopId = getShopIdOrFail(req, res);
      if (shopId === null) return;
      try {
        const { getActiveWallet, getBalance } = await import('../wallet/walletService');
        const wallet = await getActiveWallet(shopId);
        if (!wallet) return res.json({ ok: true, wallet: null, balances: [], usdc: 0 });
        const balances = await getBalance(wallet.circleWalletId);
        const usdc = balances.find((b) => (b.symbol || '').toUpperCase() === 'USDC')?.amount ?? 0;
        res.json({ ok: true, wallet, balances, usdc });
      } catch (e: any) {
        // Circle's transport is flaky; surface it rather than reporting zero,
        // which would look like an empty wallet.
        res.status(502).json({ ok: false, error: e?.message || 'Could not reach Circle' });
      }
    });

  /** GET /api/agent/escalations */
  app.get('/api/agent/escalations',
    authenticateToken,
    requireRole('super_admin', 'shop_owner'),
    async (req: any, res: Response) => {
      const shopId = getShopIdOrFail(req, res);
      if (shopId === null) return;
      const status = String(req.query.status || '').toUpperCase();
      const allowed = ['PENDING', 'APPROVED', 'REJECTED', 'EXPIRED'];
      try {
        const { pool } = await import('../../db');
        const where = allowed.includes(status) ? 'AND status = ?' : '';
        const params: any[] = allowed.includes(status) ? [shopId, status] : [shopId];
        const [rows] = await pool.execute(
          `SELECT id, run_id, purchase_order_id, reason, triggering_rule, amount_usdc,
                  status, resolved_by, resolved_at, created_at
           FROM agent_escalations WHERE shop_id = ? ${where} ORDER BY id DESC`,
          params
        );
        res.json({ ok: true, escalations: rows });
      } catch (e: any) {
        res.status(500).json({ ok: false, error: e?.message || 'Failed to load escalations' });
      }
    });

  /**
   * Resolve an escalation. Approving records the human decision; it does NOT
   * release a payment. Paying still goes through execute_usdc_payment, which
   * re-evaluates policy server-side — so approval can never move money past a
   * hard cap on its own.
   */
  const resolveEscalation = (decision: 'APPROVED' | 'REJECTED') =>
    async (req: any, res: Response) => {
      const shopId = getShopIdOrFail(req, res);
      if (shopId === null) return;
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ ok: false, error: 'Invalid escalation id' });
      }
      try {
        const { pool } = await import('../../db');
        const [result] = await pool.execute(
          `UPDATE agent_escalations SET status = ?, resolved_by = ?, resolved_at = NOW()
           WHERE id = ? AND shop_id = ? AND status = 'PENDING'`,
          [decision, req.user?.id ?? null, id, shopId]
        );
        if (!(result as any).affectedRows) {
          return res.status(404).json({ ok: false, error: 'No pending escalation with that id' });
        }
        res.json({ ok: true, id, status: decision });
      } catch (e: any) {
        res.status(500).json({ ok: false, error: e?.message || 'Failed to resolve escalation' });
      }
    };

  app.post('/api/agent/escalations/:id/approve',
    authenticateToken, requireRole('super_admin', 'shop_owner'), resolveEscalation('APPROVED'));
  app.post('/api/agent/escalations/:id/reject',
    authenticateToken, requireRole('super_admin', 'shop_owner'), resolveEscalation('REJECTED'));

  /** GET /api/agent/runs/:id — the full audit trail for one run. */
  app.get('/api/agent/runs/:id',
    authenticateToken,
    requireRole('super_admin', 'shop_owner'),
    async (req: any, res: Response) => {
      const shopId = getShopIdOrFail(req, res);
      if (shopId === null) return;
      const runId = Number(req.params.id);
      if (!Number.isInteger(runId) || runId <= 0) {
        return res.status(400).json({ ok: false, error: 'Invalid run id' });
      }
      try {
        const { pool } = await import('../../db');
        const [runRows] = await pool.execute(
          'SELECT * FROM agent_runs WHERE id = ? AND shop_id = ?', [runId, shopId]
        );
        const run = (runRows as any[])[0];
        if (!run) return res.status(404).json({ ok: false, error: 'Run not found' });

        const [decisions] = await pool.execute(
          `SELECT step_no, step_type, summary, reasoning, input_json, output_json, duration_ms, created_at
           FROM agent_decisions WHERE run_id = ? AND shop_id = ? ORDER BY step_no ASC`,
          [runId, shopId]
        );
        const [checks] = await pool.execute(
          `SELECT id, purchase_order_id, decision, amount_usdc, rule_results, denied_by_rule, created_at
           FROM agent_policy_checks WHERE run_id = ? AND shop_id = ? ORDER BY id ASC`,
          [runId, shopId]
        );
        const [payments] = await pool.execute(
          `SELECT id, purchase_order_id, supplier_id, amount_usdc, tx_hash, explorer_url,
                  state, failure_reason, created_at, settled_at
           FROM agent_payments WHERE run_id = ? AND shop_id = ? ORDER BY id ASC`,
          [runId, shopId]
        );
        const [escalations] = await pool.execute(
          `SELECT id, purchase_order_id, reason, triggering_rule, amount_usdc, status, created_at
           FROM agent_escalations WHERE run_id = ? AND shop_id = ? ORDER BY id ASC`,
          [runId, shopId]
        );
        res.json({ ok: true, run, decisions, policyChecks: checks, payments, escalations });
      } catch (e: any) {
        res.status(500).json({ ok: false, error: e?.message || 'Failed to load run' });
      }
    });
}
