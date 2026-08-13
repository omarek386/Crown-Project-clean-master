# Crown Autonomous Purchasing Agent — Implementation Plan

**Target:** Circle $50K Agentic Economy Prize (Build with Gemini XPRIZE)
**Deadline:** 17 August 2026
**Stack:** Node.js + Express, MySQL, Gemini API (function calling)
**Network:** Testnet only. No mainnet, no real funds, at any point.

> This document is the single source of truth to hand to Claude Code.
> Read it top to bottom before writing any code. Sections marked
> **[OMAR ONLY]** cannot be automated — a human must do them.

---

## 0. What we are building, in one paragraph

Crown ERP already knows when stock is low. Today a human sees the alert, picks a
supplier, creates a PO, and clicks Pay. We are removing the human from that loop
— but only inside a hard-coded policy envelope. The agent detects the shortage,
sizes the order from sales velocity, picks an allowlisted supplier, creates the
PO, submits it to a deterministic Policy Engine, and — only if every rule passes
— executes a real USDC transfer on testnet via Circle's Developer-Controlled
Wallets API. Every step, including the model's reasoning, is written to an
immutable audit log with the on-chain transaction hash.

**The thing that wins the prize is not the payment. It is the policy envelope and
the audit trail.** Anyone can call a transfer API. Circle is judging whether you
understand how to make an autonomous spender *safe*.

---

## 1. [OMAR ONLY] Prerequisites — do these first, before any code

These take ~45 minutes and block everything else. Do them today.

### 1.1 Circle developer account
1. Sign up at https://console.circle.com/
2. Create a **Testnet** API key. Format is `PREFIX:ID:SECRET`.
3. Copy it into `.env` as `CIRCLE_API_KEY`. Never commit it.

### 1.2 Register the Entity Secret
The Entity Secret is a 32-byte key that controls every wallet you create. Circle
never stores it in plaintext — if you lose it, the wallets are gone.

1. Follow https://developers.circle.com/wallets/dev-controlled/register-entity-secret
2. Generate the secret, register it, and **download the recovery file**.
3. Store the recovery file **outside the repo**. Not in `/backend`, not anywhere
   git can see. Put it in your password manager or an encrypted folder.
4. Put the secret in `.env` as `CIRCLE_ENTITY_SECRET`.

> **Do not let Claude Code generate or register this for you.** Circle's own
> guidance says the developer must do it personally. Claude Code can read the
> value from `.env` and use it, nothing more.

### 1.3 Install Circle's official Claude Code plugin
Circle publishes LLM-optimised skills specifically so coding agents get their API
right. This will save you hours of hallucinated method names.

```
/plugin marketplace add circlefin/skills
/plugin install circle-skills@circle
```

Also add their MCP server for live SDK signatures and contract addresses — add to
your Claude Code MCP config:

```json
{ "mcpServers": { "circle": { "url": "https://api.circle.com/v1/codegen/mcp" } } }
```

### 1.4 Get testnet USDC
- Faucet: https://faucet.circle.com/
- You will fund the agent wallet after it is created (Day 1, step 6).
- Request the max the faucet allows. You will burn through it during testing.

### 1.5 Gemini API key
You almost certainly already have this for the existing assistant. Confirm the
key has function-calling enabled and note the model name you're using
(`gemini-2.5-pro` or `gemini-2.5-flash` — flash is fine and cheaper for the loop).

---

## 2. Network and account-type decision

**Primary choice: Base Sepolia + SCA account + Circle Gas Station.**

| Why | Detail |
|---|---|
| SCA (Smart Contract Account) | ERC-4337, works with Gas Station |
| Gas Station | Circle sponsors the gas — the wallet needs **only USDC**, no ETH |
| Base Sepolia | L2, cheap, fast confirmations, explorer judges recognise |

Without Gas Station you would need to keep the wallet topped up with Sepolia ETH
from a third-party faucet, which is a flaky dependency 12 days before a deadline.

**Fallback if Gas Station gives you trouble: Arc Testnet + EOA.** On Arc the gas
asset *is* USDC, so funding the wallet with USDC alone covers gas. Blockchain
identifier `ARC-TESTNET`. This is a ~15-minute switch — keep the chain ID in an
env var so you can flip it:

```
CIRCLE_BLOCKCHAIN=BASE-SEPOLIA   # or ARC-TESTNET
CIRCLE_ACCOUNT_TYPE=SCA          # or EOA
```

**Never hardcode the USDC contract address.** Fetch it from the wallet balance
endpoint at runtime (see §6.2) or from
https://developers.circle.com/stablecoins/usdc-contract-addresses.md

---

## 3. Environment variables

Add to `.env` (and `.env.example` with empty values, committed):

```bash
# --- Circle ---
CIRCLE_API_KEY=
CIRCLE_ENTITY_SECRET=
CIRCLE_BLOCKCHAIN=BASE-SEPOLIA
CIRCLE_ACCOUNT_TYPE=SCA
CIRCLE_WALLET_SET_ID=          # filled after Day 1 bootstrap script
CIRCLE_AGENT_WALLET_ID=        # filled after Day 1 bootstrap script
CIRCLE_WEBHOOK_SECRET=         # optional, if you wire webhooks

# --- Agent safety ---
AGENT_ENABLED=true             # global kill switch
AGENT_NETWORK_MODE=TESTNET     # app refuses to boot if this is not TESTNET
AGENT_MAX_PAYMENTS_PER_RUN=3   # circuit breaker
AGENT_MAX_PAYMENTS_PER_DAY=10  # circuit breaker

# --- Explorer ---
EXPLORER_BASE_URL=https://sepolia.basescan.org/tx/
```

Update `.gitignore`:
```
.env
.env.local
*.pem
*-recovery-file.json
```

---

## 4. Module layout

Add to the existing Express app. Do **not** restructure what already works.

```
/src
  /agent
    /wallet
      circleClient.js          # SDK singleton
      walletService.js         # create wallet, balances, transfer, poll
    /policy
      policyEngine.js          # deterministic rule evaluation
      rules/
        index.js               # rule registry
        agentEnabled.js
        supplierAllowlist.js
        perTransactionCap.js
        dailySpendCap.js
        stockJustification.js
        duplicateOrderCooldown.js
        circuitBreaker.js
        humanApprovalThreshold.js
    /tools
      geminiTools.js           # function declarations for Gemini
      toolHandlers.js          # server-side implementations
    /audit
      auditLogger.js           # writes agent_runs / agent_decisions
    agentOrchestrator.js       # the autonomous loop
    agentScheduler.js          # node-cron trigger
  /routes
    agent.routes.js            # REST endpoints for dashboard + manual trigger
/migrations
  20260805_01_agent_tables.sql
/scripts
  bootstrap-wallet.js          # one-time: create wallet set + agent wallet
  seed-supplier-wallets.js     # one-time: give test suppliers testnet addresses
```

---

## 5. Database schema (MySQL)

Write as a migration file. Assumes existing tables `products`, `suppliers`,
`purchase_orders`. Adjust FK column names to match what Crown actually has —
**read the existing schema before writing this**.

```sql
-- 5.1 The agent's own wallet
CREATE TABLE agent_wallets (
  id                BIGINT AUTO_INCREMENT PRIMARY KEY,
  circle_wallet_id  VARCHAR(64)  NOT NULL UNIQUE,
  wallet_set_id     VARCHAR(64)  NOT NULL,
  address           VARCHAR(128) NOT NULL,
  blockchain        VARCHAR(32)  NOT NULL,
  account_type      ENUM('EOA','SCA') NOT NULL,
  network_mode      ENUM('TESTNET','MAINNET') NOT NULL DEFAULT 'TESTNET',
  is_active         TINYINT(1)   NOT NULL DEFAULT 1,
  created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 5.2 Supplier payout addresses (testnet)
CREATE TABLE supplier_wallets (
  id            BIGINT AUTO_INCREMENT PRIMARY KEY,
  supplier_id   BIGINT NOT NULL,
  address       VARCHAR(128) NOT NULL,
  blockchain    VARCHAR(32)  NOT NULL,
  is_verified   TINYINT(1)   NOT NULL DEFAULT 0,
  verified_at   TIMESTAMP NULL,
  verified_by   BIGINT NULL,
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_supplier_chain (supplier_id, blockchain),
  FOREIGN KEY (supplier_id) REFERENCES suppliers(id)
);

-- 5.3 The policy envelope — this is the centrepiece
CREATE TABLE agent_policies (
  id                        BIGINT AUTO_INCREMENT PRIMARY KEY,
  name                      VARCHAR(128) NOT NULL,
  is_active                 TINYINT(1)   NOT NULL DEFAULT 1,
  per_transaction_cap_usdc  DECIMAL(20,6) NOT NULL,
  daily_cap_usdc            DECIMAL(20,6) NOT NULL,
  monthly_cap_usdc          DECIMAL(20,6) NOT NULL,
  human_approval_above_usdc DECIMAL(20,6) NOT NULL,
  allowed_supplier_ids      JSON NOT NULL,       -- [] means "all verified"
  allowed_product_ids       JSON NULL,
  reorder_cooldown_hours    INT NOT NULL DEFAULT 24,
  max_payments_per_run      INT NOT NULL DEFAULT 3,
  max_payments_per_day      INT NOT NULL DEFAULT 10,
  active_hours_start        TINYINT NULL,        -- e.g. 8  (0-23, NULL = always)
  active_hours_end          TINYINT NULL,        -- e.g. 20
  created_at                TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at                TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 5.4 One autonomous cycle
CREATE TABLE agent_runs (
  id             BIGINT AUTO_INCREMENT PRIMARY KEY,
  trigger_type   ENUM('SCHEDULED','MANUAL','WEBHOOK') NOT NULL,
  triggered_by   BIGINT NULL,
  status         ENUM('RUNNING','COMPLETED','FAILED','ABORTED') NOT NULL DEFAULT 'RUNNING',
  policy_id      BIGINT NOT NULL,
  items_scanned  INT DEFAULT 0,
  pos_created    INT DEFAULT 0,
  payments_made  INT DEFAULT 0,
  escalations    INT DEFAULT 0,
  total_spent_usdc DECIMAL(20,6) DEFAULT 0,
  error_message  TEXT NULL,
  started_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  finished_at    TIMESTAMP NULL,
  FOREIGN KEY (policy_id) REFERENCES agent_policies(id)
);

-- 5.5 Step-by-step reasoning log — this is what judges will read
CREATE TABLE agent_decisions (
  id            BIGINT AUTO_INCREMENT PRIMARY KEY,
  run_id        BIGINT NOT NULL,
  step_no       INT NOT NULL,
  step_type     ENUM('SCAN','ANALYZE','SELECT_SUPPLIER','CREATE_PO',
                     'POLICY_CHECK','PAYMENT','ESCALATE','ERROR') NOT NULL,
  summary       VARCHAR(512) NOT NULL,
  reasoning     TEXT NULL,          -- the model's own explanation
  input_json    JSON NULL,
  output_json   JSON NULL,
  duration_ms   INT NULL,
  created_at    TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP(3),
  FOREIGN KEY (run_id) REFERENCES agent_runs(id),
  INDEX idx_run_step (run_id, step_no)
);

-- 5.6 Every policy evaluation, pass or fail
CREATE TABLE agent_policy_checks (
  id              BIGINT AUTO_INCREMENT PRIMARY KEY,
  run_id          BIGINT NOT NULL,
  purchase_order_id BIGINT NULL,
  policy_id       BIGINT NOT NULL,
  decision        ENUM('ALLOW','DENY','ESCALATE') NOT NULL,
  amount_usdc     DECIMAL(20,6) NOT NULL,
  rule_results    JSON NOT NULL,   -- [{rule, passed, reason, observed, limit}]
  denied_by_rule  VARCHAR(64) NULL,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (run_id) REFERENCES agent_runs(id)
);

-- 5.7 The payments themselves
CREATE TABLE agent_payments (
  id                    BIGINT AUTO_INCREMENT PRIMARY KEY,
  run_id                BIGINT NOT NULL,
  purchase_order_id     BIGINT NOT NULL,
  supplier_id           BIGINT NOT NULL,
  policy_check_id       BIGINT NOT NULL,
  idempotency_key       CHAR(36) NOT NULL UNIQUE,   -- prevents double-pay
  amount_usdc           DECIMAL(20,6) NOT NULL,
  source_address        VARCHAR(128) NOT NULL,
  destination_address   VARCHAR(128) NOT NULL,
  token_address         VARCHAR(128) NOT NULL,
  blockchain            VARCHAR(32)  NOT NULL,
  circle_transaction_id VARCHAR(64)  NULL,
  tx_hash               VARCHAR(128) NULL,
  explorer_url          VARCHAR(512) NULL,
  state                 VARCHAR(32)  NOT NULL DEFAULT 'INITIATED',
  failure_reason        TEXT NULL,
  created_at            TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  settled_at            TIMESTAMP NULL,
  FOREIGN KEY (run_id) REFERENCES agent_runs(id),
  FOREIGN KEY (policy_check_id) REFERENCES agent_policy_checks(id),
  INDEX idx_state (state),
  INDEX idx_created (created_at)
);

-- 5.8 Human escalations
CREATE TABLE agent_escalations (
  id              BIGINT AUTO_INCREMENT PRIMARY KEY,
  run_id          BIGINT NOT NULL,
  purchase_order_id BIGINT NULL,
  reason          VARCHAR(512) NOT NULL,
  triggering_rule VARCHAR(64) NULL,
  amount_usdc     DECIMAL(20,6) NULL,
  status          ENUM('PENDING','APPROVED','REJECTED','EXPIRED') DEFAULT 'PENDING',
  resolved_by     BIGINT NULL,
  resolved_at     TIMESTAMP NULL,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

**Seed one policy row** with deliberately demo-friendly numbers:

```sql
INSERT INTO agent_policies
(name, per_transaction_cap_usdc, daily_cap_usdc, monthly_cap_usdc,
 human_approval_above_usdc, allowed_supplier_ids, reorder_cooldown_hours,
 max_payments_per_run, max_payments_per_day)
VALUES
('Default Procurement Policy', 500.000000, 2000.000000, 10000.000000,
 300.000000, '[]', 24, 3, 10);
```

---

## 6. Circle integration layer

### 6.1 `circleClient.js`

```js
import { initiateDeveloperControlledWalletsClient } from '@circle-fin/developer-controlled-wallets';

if (process.env.AGENT_NETWORK_MODE !== 'TESTNET') {
  throw new Error('Refusing to boot: AGENT_NETWORK_MODE must be TESTNET');
}

export const circle = initiateDeveloperControlledWalletsClient({
  apiKey: process.env.CIRCLE_API_KEY,
  entitySecret: process.env.CIRCLE_ENTITY_SECRET,
});
```

Install: `npm install @circle-fin/developer-controlled-wallets uuid node-cron`

### 6.2 `walletService.js` — required functions

```js
createAgentWallet()          // createWalletSet + createWallets, persist to agent_wallets
getBalance(walletId)         // getWalletTokenBalance -> find USDC, return {amount, tokenAddress}
estimateFee(params)          // estimateTransferFee
sendUsdc({ walletId, destinationAddress, amount, tokenAddress, idempotencyKey })
pollTransaction(txId, { timeoutMs = 180000, intervalMs = 3000 })
```

Notes Claude Code must respect:
- `getWallet` / `getWallets` **never** return balances. Use `getWalletTokenBalance`.
- Amounts are strings in human units: `amounts: ["12.50"]`, not wei.
- Every mutating call takes a UUID v4 `idempotencyKey`.
- Fee config: `fee: { type: 'level', config: { feeLevel: 'MEDIUM' } }`
- Terminal states: `COMPLETE`, `FAILED`, `DENIED`, `CANCELLED`.
  Happy path: `INITIATED → CLEARED → QUEUED → SENT → CONFIRMED → COMPLETE`.
- Persist `circle_transaction_id` to `agent_payments` **before** the first poll,
  so a crash mid-flight leaves a recoverable record.

### 6.3 `bootstrap-wallet.js`
One-time script. Creates the wallet set and one agent wallet, prints the IDs and
address, inserts into `agent_wallets`. You then paste the IDs into `.env` and
fund the address from https://faucet.circle.com/.

---

## 7. The Policy Engine — the most important module

### Design rules
- **Pure and deterministic.** No LLM involvement. Same input → same output, always.
- **Fail closed.** Any error, missing data, or unknown state → `DENY`.
- **Every rule returns a structured result**, not a boolean:

```js
{ rule: 'perTransactionCap', passed: false,
  observed: 750.00, limit: 500.00,
  reason: 'Order total 750.00 USDC exceeds per-transaction cap of 500.00 USDC' }
```

- Run **all** rules even after the first failure. The judges want to see the full
  evaluation table, not a short-circuit.

### `evaluate(context) → { decision, ruleResults, deniedByRule }`

`decision` is `ALLOW` | `DENY` | `ESCALATE`.

### The eight rules

| # | Rule | Denies when |
|---|---|---|
| 1 | `agentEnabled` | `AGENT_ENABLED=false` or policy `is_active=0` |
| 2 | `supplierAllowlist` | supplier not in `allowed_supplier_ids`, or has no `is_verified` wallet on the target chain |
| 3 | `perTransactionCap` | `amount > per_transaction_cap_usdc` |
| 4 | `dailySpendCap` | `todaySpent + amount > daily_cap_usdc` (sum `agent_payments` where state ∈ COMPLETE/SENT/CONFIRMED and `created_at` ≥ today) |
| 5 | `stockJustification` | current stock ≥ min_stock (i.e. the reorder isn't actually justified — catches hallucinated orders) |
| 6 | `duplicateOrderCooldown` | a paid PO exists for the same product within `reorder_cooldown_hours` — **this is your anti-runaway-loop guard** |
| 7 | `circuitBreaker` | payments this run ≥ `max_payments_per_run`, or today ≥ `max_payments_per_day` |
| 8 | `humanApprovalThreshold` | `amount > human_approval_above_usdc` → returns `ESCALATE`, not `DENY` |

Rule 8 is what makes the demo interesting: the agent doesn't just refuse, it
routes to a human. That distinction is worth explaining out loud in the video.

### Non-negotiable invariant
`executePayment()` **must call `policyEngine.evaluate()` itself**, server-side,
immediately before the transfer — even though the agent already called the
`check_payment_policy` tool. Never trust the model's claim that policy passed.
The LLM proposes; the engine disposes. Write this as a comment in the code so a
reviewer sees you thought about it.

---

## 8. Gemini function-calling tools

Declare these in `geminiTools.js`. Implementations in `toolHandlers.js` — every
handler writes an `agent_decisions` row before returning.

| Tool | Params | Returns |
|---|---|---|
| `get_low_stock_items` | — | `[{product_id, name, current_stock, min_stock, deficit}]` |
| `get_sales_velocity` | `product_id`, `days` | `{units_per_day, trend, recommended_qty}` |
| `get_approved_suppliers` | `product_id` | `[{supplier_id, name, unit_price, currency, lead_time_days, has_verified_wallet}]` |
| `create_purchase_order` | `product_id`, `supplier_id`, `quantity` | `{po_id, subtotal, tax, total, currency, total_usdc}` |
| `check_payment_policy` | `po_id` | `{decision, rule_results, denied_by_rule}` |
| `execute_usdc_payment` | `po_id` | `{payment_id, tx_hash, explorer_url, state}` |
| `escalate_to_human` | `po_id`, `reason` | `{escalation_id, status}` |

### System prompt for the agent

```
You are Crown's autonomous procurement agent. Your job is to keep inventory
stocked without human intervention, while never exceeding the spending policy.

Process, in order:
1. Call get_low_stock_items.
2. For each item, call get_sales_velocity to size the order. Do not guess
   quantities.
3. Call get_approved_suppliers and choose one. State your reason: price,
   lead time, or reliability.
4. Call create_purchase_order.
5. Call check_payment_policy. You MUST call this before any payment.
   - decision ALLOW    -> call execute_usdc_payment
   - decision ESCALATE -> call escalate_to_human with the rule that triggered it
   - decision DENY     -> do NOT pay. Explain which rule blocked it and stop
                          working on this item.
6. Move to the next item.

Rules you may not break:
- Never call execute_usdc_payment without an immediately preceding
  check_payment_policy that returned ALLOW for that exact po_id.
- Never attempt to work around a DENY by splitting an order into smaller ones.
- Before each tool call, state in one sentence what you are doing and why.
  That sentence is recorded in the audit log.
```

Set `temperature: 0` for this agent. You want reproducible demo runs.

---

## 9. Orchestrator and scheduler

`agentOrchestrator.js`:
1. Open an `agent_runs` row (`RUNNING`).
2. Check global kill switch. If off, close the run as `ABORTED`.
3. Load the active policy.
4. Run the Gemini function-calling loop, max ~25 turns to bound cost.
5. On any unhandled exception: mark run `FAILED`, log to `agent_decisions` as
   `ERROR`, **never** leave a payment record dangling without a state.
6. Close the run, roll up counters.

`agentScheduler.js`: `node-cron`, every 6 hours. Gate on `AGENT_ENABLED`.
Add `POST /api/agent/run` for manual triggering — you will use this constantly
while filming the demo.

---

## 10. REST endpoints

```
POST   /api/agent/run                 trigger a run manually
GET    /api/agent/runs                paginated run list
GET    /api/agent/runs/:id            run + full decision timeline
GET    /api/agent/payments            payments with tx hashes + explorer links
GET    /api/agent/policy              current policy
PUT    /api/agent/policy              update caps (admin only)
POST   /api/agent/kill-switch         { enabled: boolean }
GET    /api/agent/wallet/balance      live USDC balance
GET    /api/agent/escalations         pending escalations
POST   /api/agent/escalations/:id/approve
POST   /api/agent/escalations/:id/reject
```

Protect everything with the existing Crown auth middleware. The policy and
kill-switch endpoints must be admin-only.

---

## 11. Agent Log UI

One page. Judges will look at this for about ninety seconds, so it must read
instantly.

**Top bar:** wallet address (truncated, copyable) · live USDC balance ·
network badge reading `BASE SEPOLIA · TESTNET` · kill switch toggle ·
"Run Agent Now" button.

**Timeline:** vertical, one card per `agent_decisions` row — icon by step_type,
the model's reasoning sentence, elapsed ms, expandable JSON payload.

**Policy check card:** render `rule_results` as a table with a green tick or red
cross per rule, showing observed vs limit. This is the single most persuasive
element in the whole build. Make it look good.

**Payment card:** amount, supplier, state, and the tx hash as a clickable link to
the block explorer. The judges *will* click it, so verify the link resolves.

---

## 12. Demo scenarios — build the data to produce all four

Seed your test data so a single run produces all of these. This is the script for
your video.

1. **Happy path.** Product below min stock, order total 180 USDC, everything
   passes → payment executes → tx hash on explorer.
2. **Escalation.** Order total 420 USDC — under the 500 cap but over the 300
   human-approval threshold → agent escalates instead of paying, and says why.
3. **Hard denial.** Order total 750 USDC → `perTransactionCap` fails → agent
   refuses, explains the rule, moves on. Then show the agent *not* splitting it
   into two 375 orders.
4. **Daily cap exhaustion.** After a couple of payments, the next one trips
   `dailySpendCap` → denied.

Scenario 3 is the money shot. Most submissions will show only scenario 1.

---

## 13. Day-by-day plan (5 → 15 August, 2 days buffer)

| Day | Work |
|---|---|
| **Aug 5** | [OMAR] §1 prerequisites. Install Circle plugin + MCP. `npm install` deps. |
| **Aug 6** | Migrations. Seed policy + supplier wallets. `bootstrap-wallet.js`. Fund from faucet. |
| **Aug 7** | `walletService.js` end to end. **Milestone: one manual USDC transfer from a script, with a real tx hash.** If this works, everything else is application code. |
| **Aug 8** | Policy Engine + all 8 rules + unit tests. No LLM yet. |
| **Aug 9** | Gemini tool declarations + handlers. Audit logger. |
| **Aug 10** | Orchestrator loop. First full autonomous run against test data. |
| **Aug 11** | REST endpoints + escalation approve/reject flow. |
| **Aug 12** | Agent Log UI. |
| **Aug 13** | Seed the four demo scenarios. Run each repeatedly until deterministic. |
| **Aug 14** | Record the demo video. Write the submission text. |
| **Aug 15** | Buffer. Submit. |
| Aug 16–17 | Do not touch the code. |

Optional stretch, only if Day 13 finishes early: **x402 agent-to-service payment**
— the agent pays a paywalled API in USDC to fetch supplier pricing. This is
exactly the pattern Circle showcases, so it scores well, but it is a bonus, not a
requirement. See https://developers.circle.com/gateway/nanopayments/concepts/x402.md

---

## 14. Hard rules for Claude Code

Paste this section verbatim into your Claude Code session.

1. **Testnet only.** If any code path could target mainnet, refuse and flag it.
   The app must throw on boot if `AGENT_NETWORK_MODE !== 'TESTNET'`.
2. **Never** hardcode, log, or commit `CIRCLE_API_KEY` or `CIRCLE_ENTITY_SECRET`.
   Redact them in error output.
3. **Never** generate or register the entity secret. That is Omar's job.
4. `executePayment` re-runs the policy engine server-side. The LLM's verdict is
   advisory only.
5. Every payment carries a unique UUID v4 `idempotencyKey`, stored `UNIQUE` in
   the DB. Retries reuse the same key — they must never create a second transfer.
6. The policy engine fails closed on any error.
7. Never `DELETE` or `UPDATE` rows in `agent_decisions` or `agent_policy_checks`.
   Append only. It is an audit log.
8. Do not refactor existing Crown modules. Add alongside them.
9. Persist `circle_transaction_id` before polling starts.
10. Never use `getWallet`/`getWallets` to read balances.

---

## 15. Test checklist before recording

- [ ] Wallet address funded, balance visible in the UI
- [ ] Manual transfer script produces a tx hash that resolves on the explorer
- [ ] All 8 policy rules have a passing and a failing unit test
- [ ] Duplicate-run test: trigger the same run twice → **no double payment**
- [ ] Kill switch off → run aborts without touching the wallet
- [ ] Escalation appears in the UI and can be approved/rejected
- [ ] Failed transaction (send to an invalid address) is handled, not crashed
- [ ] Full run completes in under 90 seconds — long enough to narrate, short
      enough to film in one take
- [ ] Every explorer link in the UI opens correctly

---

## 16. Submission notes

Lead with the policy envelope, not the payment. Suggested framing:

> Crown's procurement agent operates a real USDC wallet under a deterministic
> policy engine. It detects shortages, sizes orders from sales data, selects
> suppliers, and settles payment on-chain with no human in the loop — and it
> refuses, with a cited rule, when an order falls outside its mandate. Every
> decision is recorded in an append-only audit log with the on-chain hash.

Include in the video, in this order: the happy-path payment with the explorer
link, then the denial with the rule table on screen, then the escalation. Say the
words "the agent cannot exceed its mandate" out loud. That is what Circle is
buying.

---

## Sources

- [Circle Developer Platform index (llms.txt)](https://developers.circle.com/llms.txt)
- [Circle Skills for AI agents (GitHub)](https://github.com/circlefin/skills)
- [Dev-Controlled Wallets skill](https://github.com/circlefin/skills/blob/master/plugins/circle/skills/use-developer-controlled-wallets/SKILL.md)
- [Quickstart: Create a Dev-Controlled Wallet](https://developers.circle.com/wallets/dev-controlled/create-your-first-wallet.md)
- [Autonomous Payments with Circle Wallets, USDC & x402](https://www.circle.com/blog/autonomous-payments-using-circle-wallets-usdc-and-x402)
- [Build with Gemini XPRIZE (Devpost)](https://xprize.devpost.com/)
