/**
 * Autonomous purchasing agent — database schema.
 *
 * Mirrors the style of ensurePurchaseTables() in backend/db.ts: idempotent
 * CREATE TABLE IF NOT EXISTS, InnoDB/utf8mb4, one try/catch around the lot.
 *
 * Type conventions (these differ from the draft in docs/agent, on purpose):
 *  - The agent's own primary keys are BIGINT, as the plan specifies.
 *  - References BETWEEN agent tables are BIGINT and carry real FOREIGN KEY
 *    constraints. This is a payments module; a payment row orphaned from its
 *    run or its policy check is a correctness bug worth failing loudly on.
 *  - References OUT to Crown tables (shop_id, supplier_id, product_id, user
 *    ids, purchase_order_id) are INT with an index and NO constraint. Every
 *    Crown primary key is INT, and the surrounding code (ensurePurchaseTables,
 *    ensureStockTransferTables) deliberately indexes rather than constrains
 *    across module boundaries.
 *
 * Every table carries shop_id. It always comes from req.user, never from a
 * request body and never from the model.
 */
import { pool } from '../../db';

export async function ensureAgentTables(): Promise<void> {
  try {
    // ---- 1. The agent's own custodial wallet (one active per shop) ----
    await pool.execute(`
      CREATE TABLE IF NOT EXISTS agent_wallets (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        shop_id INT NOT NULL,
        circle_wallet_id VARCHAR(64) NOT NULL UNIQUE,
        wallet_set_id VARCHAR(64) NOT NULL,
        address VARCHAR(128) NOT NULL,
        blockchain VARCHAR(32) NOT NULL,
        account_type ENUM('EOA','SCA') NOT NULL DEFAULT 'SCA',
        network_mode ENUM('TESTNET','MAINNET') NOT NULL DEFAULT 'TESTNET',
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_aw_shop (shop_id),
        INDEX idx_aw_active (shop_id, is_active)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // ---- 2. Supplier payout addresses (testnet) ----
    await pool.execute(`
      CREATE TABLE IF NOT EXISTS agent_supplier_wallets (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        shop_id INT NOT NULL,
        supplier_id INT NOT NULL,
        address VARCHAR(128) NOT NULL,
        blockchain VARCHAR(32) NOT NULL,
        is_verified TINYINT(1) NOT NULL DEFAULT 0,
        verified_at TIMESTAMP NULL,
        verified_by INT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uq_asw_supplier_chain (shop_id, supplier_id, blockchain),
        INDEX idx_asw_shop (shop_id),
        INDEX idx_asw_supplier (supplier_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // ---- 3. What each supplier sells, at what price and lead time ----
    // Not in the plan's schema section, but Session 2 seeds it and the
    // SELECT_SUPPLIER step needs somewhere to read prices from.
    await pool.execute(`
      CREATE TABLE IF NOT EXISTS agent_supplier_products (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        shop_id INT NOT NULL,
        supplier_id INT NOT NULL,
        product_id INT NOT NULL,
        unit_price_usdc DECIMAL(20,6) NOT NULL,
        lead_time_days INT NOT NULL DEFAULT 7,
        min_order_qty INT NOT NULL DEFAULT 1,
        is_preferred TINYINT(1) NOT NULL DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uq_asp_shop_supplier_product (shop_id, supplier_id, product_id),
        INDEX idx_asp_shop (shop_id),
        INDEX idx_asp_product (shop_id, product_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // ---- 4. The policy envelope — the centrepiece ----
    await pool.execute(`
      CREATE TABLE IF NOT EXISTS agent_policies (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        shop_id INT NOT NULL,
        name VARCHAR(128) NOT NULL,
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        per_transaction_cap_usdc DECIMAL(20,6) NOT NULL,
        daily_cap_usdc DECIMAL(20,6) NOT NULL,
        monthly_cap_usdc DECIMAL(20,6) NOT NULL,
        human_approval_above_usdc DECIMAL(20,6) NOT NULL,
        allowed_supplier_ids JSON NOT NULL,
        allowed_product_ids JSON NULL,
        reorder_cooldown_hours INT NOT NULL DEFAULT 24,
        max_payments_per_run INT NOT NULL DEFAULT 3,
        max_payments_per_day INT NOT NULL DEFAULT 10,
        active_hours_start TINYINT NULL,
        active_hours_end TINYINT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_ap_shop (shop_id),
        INDEX idx_ap_active (shop_id, is_active)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // ---- 5. One autonomous cycle ----
    await pool.execute(`
      CREATE TABLE IF NOT EXISTS agent_runs (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        shop_id INT NOT NULL,
        trigger_type ENUM('SCHEDULED','MANUAL','WEBHOOK') NOT NULL,
        triggered_by INT NULL,
        status ENUM('RUNNING','COMPLETED','FAILED','ABORTED') NOT NULL DEFAULT 'RUNNING',
        policy_id BIGINT NOT NULL,
        items_scanned INT NOT NULL DEFAULT 0,
        pos_created INT NOT NULL DEFAULT 0,
        payments_made INT NOT NULL DEFAULT 0,
        escalations INT NOT NULL DEFAULT 0,
        total_spent_usdc DECIMAL(20,6) NOT NULL DEFAULT 0,
        error_message TEXT NULL,
        -- The agent's own closing summary. Without it, a run that ends early
        -- for a reason the counters do not capture is unexplainable after the
        -- fact — the model's stated reason was previously discarded.
        final_message TEXT NULL,
        started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        finished_at TIMESTAMP NULL,
        INDEX idx_ar_shop (shop_id),
        INDEX idx_ar_status (shop_id, status),
        INDEX idx_ar_started (started_at),
        CONSTRAINT fk_agent_runs_policy FOREIGN KEY (policy_id) REFERENCES agent_policies(id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // ---- 6. Step-by-step reasoning log ----
    await pool.execute(`
      CREATE TABLE IF NOT EXISTS agent_decisions (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        shop_id INT NOT NULL,
        run_id BIGINT NOT NULL,
        step_no INT NOT NULL,
        step_type ENUM('SCAN','ANALYZE','SELECT_SUPPLIER','CREATE_PO',
                       'POLICY_CHECK','PAYMENT','ESCALATE','ERROR') NOT NULL,
        summary VARCHAR(512) NOT NULL,
        reasoning TEXT NULL,
        input_json JSON NULL,
        output_json JSON NULL,
        duration_ms INT NULL,
        created_at TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP(3),
        INDEX idx_ad_shop (shop_id),
        INDEX idx_ad_run_step (run_id, step_no),
        CONSTRAINT fk_agent_decisions_run FOREIGN KEY (run_id) REFERENCES agent_runs(id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // ---- 7. Every policy evaluation, pass or fail ----
    await pool.execute(`
      CREATE TABLE IF NOT EXISTS agent_policy_checks (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        shop_id INT NOT NULL,
        run_id BIGINT NOT NULL,
        purchase_order_id INT NULL,
        policy_id BIGINT NOT NULL,
        decision ENUM('ALLOW','DENY','ESCALATE') NOT NULL,
        amount_usdc DECIMAL(20,6) NOT NULL,
        rule_results JSON NOT NULL,
        denied_by_rule VARCHAR(64) NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_apc_shop (shop_id),
        INDEX idx_apc_run (run_id),
        INDEX idx_apc_po (purchase_order_id),
        CONSTRAINT fk_agent_policy_checks_run FOREIGN KEY (run_id) REFERENCES agent_runs(id),
        CONSTRAINT fk_agent_policy_checks_policy FOREIGN KEY (policy_id) REFERENCES agent_policies(id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // ---- 8. The payments themselves ----
    // idempotency_key is UNIQUE and is what stops a retry becoming a double-pay.
    await pool.execute(`
      CREATE TABLE IF NOT EXISTS agent_payments (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        shop_id INT NOT NULL,
        run_id BIGINT NOT NULL,
        purchase_order_id INT NOT NULL,
        supplier_id INT NOT NULL,
        policy_check_id BIGINT NOT NULL,
        idempotency_key CHAR(36) NOT NULL UNIQUE,
        amount_usdc DECIMAL(20,6) NOT NULL,
        source_address VARCHAR(128) NOT NULL,
        destination_address VARCHAR(128) NOT NULL,
        token_address VARCHAR(128) NOT NULL,
        blockchain VARCHAR(32) NOT NULL,
        circle_transaction_id VARCHAR(64) NULL,
        tx_hash VARCHAR(128) NULL,
        explorer_url VARCHAR(512) NULL,
        state VARCHAR(32) NOT NULL DEFAULT 'INITIATED',
        failure_reason TEXT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        settled_at TIMESTAMP NULL,
        INDEX idx_apay_shop (shop_id),
        INDEX idx_apay_state (state),
        INDEX idx_apay_created (created_at),
        INDEX idx_apay_supplier (supplier_id),
        CONSTRAINT fk_agent_payments_run FOREIGN KEY (run_id) REFERENCES agent_runs(id),
        CONSTRAINT fk_agent_payments_check FOREIGN KEY (policy_check_id) REFERENCES agent_policy_checks(id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // ---- 9. Human escalations ----
    await pool.execute(`
      CREATE TABLE IF NOT EXISTS agent_escalations (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        shop_id INT NOT NULL,
        run_id BIGINT NOT NULL,
        purchase_order_id INT NULL,
        reason VARCHAR(512) NOT NULL,
        triggering_rule VARCHAR(64) NULL,
        amount_usdc DECIMAL(20,6) NULL,
        status ENUM('PENDING','APPROVED','REJECTED','EXPIRED') NOT NULL DEFAULT 'PENDING',
        resolved_by INT NULL,
        resolved_at TIMESTAMP NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_aesc_shop (shop_id),
        INDEX idx_aesc_status (shop_id, status),
        CONSTRAINT fk_agent_escalations_run FOREIGN KEY (run_id) REFERENCES agent_runs(id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // ---- additive columns for tables that already exist ----
    // CREATE TABLE IF NOT EXISTS is a no-op once the table is there, so a new
    // column needs its own ALTER. House style: swallow ER_DUP_FIELDNAME.
    await pool
      .execute('ALTER TABLE agent_runs ADD COLUMN final_message TEXT NULL AFTER error_message')
      .catch((e: any) => {
        if (e?.code !== 'ER_DUP_FIELDNAME') throw e;
      });

    console.log('[db] Agent tables verified');
  } catch (e: any) {
    console.warn('[db] ensureAgentTables:', e?.message || e);
  }
}
