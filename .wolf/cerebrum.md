# Cerebrum

> OpenWolf's learning memory. Updated automatically as the AI learns from interactions.
> Do not edit manually unless correcting an error.
> Last updated: 2026-08-08

## User Preferences

<!-- How the user likes things done. Code style, tools, patterns, communication. -->

## Key Learnings

- **Project:** my-v0-project
- **Description:** A comprehensive SaaS ERP system for auto parts and services management with multi-language support, RBAC, subscription management, and AI assistant.
- **Monorepo layout:** Next.js frontend at the repo root, Express + ts-node backend in `backend/`. Two separate `npm install`s. `npm run dev:all` runs both via `concurrently` (frontend :3000, backend :5001).
- **Env loading:** the backend reads `backend/.env`; the frontend reads `.env.local` (`NEXT_PUBLIC_API_URL=http://localhost:5001`). `db.ts` and `api.ts` each call `dotenv.config()` themselves. `db.ts` builds its MySQL pool config at *module scope*, so anything that loads env after importing `db.ts` is too late.
- **Schema is code, not migrations:** the whole schema lives in `runInitializeDatabase()` in `backend/db.ts` (~51 CREATE TABLE blocks plus a long tail of idempotent `ALTER TABLE ... ADD COLUMN` loops). `backend/migrations/*.sql` is documentation only. Boot takes ~60-90s on an empty DB.
- **Idempotency pattern:** every `ALTER` is wrapped in `try/catch` that swallows `ER_DUP_FIELDNAME` / `ER_DUP_KEYNAME`. Large volumes of those error objects in the boot log are normal noise, *not* failures. The real signals are `✅ Tables verified`, `✅ Data inserted`, and `[API] startup error`.
- **FK type rule:** `shops.id`, `users.id`, `products.id`, and `branches.id` are all `INT AUTO_INCREMENT`. Any column with a FOREIGN KEY to them must be `INT`. MySQL requires an exact type match. Note this contradicts the "branch_id is BIGINT UNSIGNED" line in `update/START_HERE.md` — INT wins for FK-bearing columns.
- **Schema comes from TWO places, and boot only covers one.** `runInitializeDatabase()` in `db.ts` creates the core ~53 tables. The other ~16 tables (`returns`, `return_items`, `customer_debts`, `customer_debt_items`, `customer_debt_payments`, `expenses`, `sale_payments`, `product_units`, `product_barcodes`, `coupons`, `tax_rates`, `accounts`, `journal_*`, `hr_*`) plus `sales.payment_status` / `sales.returned_amount` come **only** from `backend/sql/*.sql`, applied by `backend/scripts/run-migrations.ts`. Boot does not run them. After creating a fresh DB you must run `cd backend && npx ts-node scripts/run-migrations.ts` or the dashboard and inventory pages throw. Full local setup = boot once (creates core tables) → run migrations → restart.
- **Migration ordering is declared in the files themselves:** each `backend/sql/*.sql` header says "Run after <file>". Honour it — e.g. `on-account-workflow` must precede `on-account-paid-fields`, which does `ADD COLUMN ... AFTER paid_at`.
- **Fresh-DB fragility:** `runInitializeDatabase()` had never been run against an empty database. Three separate bugs (bug-002/003/004) aborted it. Existing deployments never hit them because their tables already existed. Expect more of this class if the schema is extended.
- **Seeded demos that read rolling-window data decay on a timer.** The agent sizes orders as `recommended_qty = deficit + units_sold_30d`. `backend/agent/db/seed.ts` owned stock (fixing `deficit`) but only *read* sales, so as the 30-day window slid, scenarios silently drifted out of spec — four days was enough to break two of ten. A seeder must own every input to the number it promises, or the demo only works the week it was written. `ensureSalesHistory()` now tops history up via disposable `DEMO-SEED-%` invoices.
- **The agent scheduler runs whether or not anyone is watching.** `startAgentScheduler()` registers on every backend boot when `AGENT_ENABLED=true` and `AGENT_NETWORK_MODE=TESTNET`. On testnet that spends real (if free-to-acquire) USDC unattended. `trigger_type` distinguishes them: the UI button sends `MANUAL`, the cron sends `SCHEDULED` — check that column before assuming a run was yours.
- **Stopping a background `npm run dev:all` does not free its ports.** The wrapper dies; the Next and ts-node children keep 3000 and 5001. Next then falls forward to 3001 and the restart *looks* fine while the old process still serves 3000 — and a stale ts-node backend serves stale code and stale env, which is the worse failure because it is invisible. Kill by port before restarting.

## Do-Not-Repeat

<!-- Mistakes made and corrected. Each entry prevents the same mistake recurring. -->
<!-- Format: [YYYY-MM-DD] Description of what went wrong and what to do instead. -->

- [2026-08-13] Never write a secret VALUE into a doc — only the variable NAME. `IMPLEMENTATION_SUMMARY.md` carried the real Gemini key and the Cloud SQL root password in plaintext, and shipped to a PUBLIC GitHub repo in commit `b0b9ca8`. The code was never wrong (everything reads `process.env.GEMINI_API_KEY`); the summary doc was. When writing setup/summary docs, reference `.env.example` and stop there. Redacting the file does NOT undo the exposure — anything committed must be revoked and rotated at the provider (bug-015).
- [2026-08-08] Do not conclude a Circle wallet needs native gas from `estimateFee`. It quotes the network fee regardless of who settles it, so a sponsored wallet returns the same numbers as an unsponsored one. Circle Gas Station sponsors SCA wallets on testnet by default — the agent wallet moved USDC with a 0 ETH balance (gasUsed 306,993, receipt success). A 403 on `/v1/w3s/paymaster/policies` means the sandbox key lacks the read scope, NOT that sponsorship is off. Test with `backend/scripts/check-gas-sponsorship.ts` instead of inferring (bug-011).
- [2026-08-08] Do not conclude the Circle SDK's transport is broken from a single `socket hang up`. This link to api.circle.com drops connections occasionally on BOTH the SDK and plain node:https (`ECONNRESET` seen on a raw call the same afternoon). Measured with `backend/scripts/check-sdk-transport.ts`: SDK 10/10 and https 10/10. The lesson is that any Circle call needs retry tolerance, not that one transport must replace the other — and retries on the payment path must reuse the stored idempotency key (see bug-010) so a hang-up after Circle accepted cannot pay twice. The one genuine SDK failure remains `registerEntitySecretCiphertext` (bug-009).
- [2026-08-08] When writing a raw Circle call that needs the entity secret, encrypt a FRESH ciphertext per request — RSA-OAEP/SHA-256 over the raw 32 bytes (`Buffer.from(hex,'hex')`), never the hex text. Circle rejects a replayed ciphertext.

- [2026-08-07] Do not add a FK column as `BIGINT UNSIGNED` when it references `branches.id` / `users.id` / `shops.id` / `products.id` — those PKs are `INT`, and MySQL throws `ER_FK_INCOMPATIBLE_COLUMNS`. When the constraint is added in a separate `ADD CONSTRAINT` whose catch swallows everything, the FK silently never gets created (bug-005).
- [2026-08-07] Do not put `ALTER TABLE X` earlier in `runInitializeDatabase()` than the `CREATE TABLE IF NOT EXISTS X` that defines X. It works on an existing DB and throws `ER_NO_SUCH_TABLE` on a fresh one. Add new columns next to the table's own CREATE block.
- [2026-08-07] Do not judge backend boot health from the presence of error objects in the log — `ER_DUP_FIELDNAME`/`ER_DUP_KEYNAME` are caught by design. Grep for `startup error` / `Tables verified` instead.
- [2026-08-07] Do not compute the backend dir as `path.resolve(__dirname, '..')`. That is only correct for the compiled `backend/dist/` layout; under `ts-node` `__dirname` is already `backend/`. Guard with `path.basename(__dirname) === 'dist'`.
- [2026-08-07] Do not bind a JS number to `LIMIT ?` in a `pool.execute()` — MySQL 9 + mysql2 3.17 throw `ER_WRONG_ARGUMENTS`. Bind `String(limit)` instead (keep it clamped). `pool.query()` works with a number because it interpolates client-side rather than preparing (bug-008).
- [2026-08-07] Do not assume one fixed error means the query now works. A `PREPARE`-time error (unknown column) hides every `EXECUTE`-time error behind it. After fixing a SQL error, actually run the query end to end before declaring it done.

- [2026-08-07] Do not trust the section numbers, table counts, or type claims in `update/START_HERE.md` — they drifted from the plan. It says "section 6 = schema" (the plan has schema at §5), "nine tables" (the plan lists eight), and "branch_id is BIGINT UNSIGNED" (every Crown PK is INT — see bug-002). Read the plan and the live schema, not the runbook's summary of them.

- [2026-08-07] Do not trust `docs/agent/reference-plan.md` §6 SDK method names. `estimateFee`, `sendUsdc`, `pollTransaction` and `createAgentWallet` do not exist in `@circle-fin/developer-controlled-wallets` v10.8.0. Read `node_modules/@circle-fin/developer-controlled-wallets/dist/types/developer-controlled-wallets.d.ts` for real signatures before writing against the SDK.

- [2026-08-12] Do not assume an unexplained agent run was started by a human. Runs 7/8/9 were all `SCHEDULED` — the cron, not the user, and it had quietly spent 1.26 USDC. Read `trigger_type` (`scripts/inspect-agent-runs.ts`) before diagnosing anything about a run's origin.

- [2026-08-12] Do not treat a seeder's own success message as proof the demo is intact. `seed.ts` printed "All scenarios match" when written and "2 scenario(s) do not match" four days later, from identical inputs, because it read a rolling 30-day sales window. Re-run the seeder and read its verification table immediately before recording — never rely on a remembered result.

## Decision Log

<!-- Significant technical decisions with rationale. Why X was chosen over Y. -->

- [2026-08-07] To fix the `branch_id` FK mismatches, narrowed the four FK-bearing columns to `INT` rather than widening `branches.id` to `BIGINT UNSIGNED`. Widening the PK would have forced a matching change on every other `branch_id` column and every table referencing it — far larger blast radius, and `db.ts:1575` already documented INT as the intent.
- [2026-08-07] Did not drop/recreate `crown_services_dev` to recover from the partial init. The four tables created before the abort (`branches`, `domains`, `shops`, `users`) were all empty and were not the ones being fixed, so `CREATE TABLE IF NOT EXISTS` completed the schema on the next boot without any destructive step.

- [2026-08-08] Scaled every USDC figure by 1/100 via `DEMO_SCALE` in `agent/db/seed.ts` (caps 5/20/100, escalate above 3; payments 1.80/4.20/7.50 and 3.00 fillers). The plan's literal numbers need 1,980 USDC of real transfers; Circle's testnet faucet drips ~10 USDC/hour, so that demo is ~200 hours away. Scaling preserves every ratio and threshold crossing, so all four §12 scenarios still play out identically — total real spend 19.80 against the 20 USDC funded. Chosen over dropping the daily-cap scenario (the only other fit) because a scenario cut is a visible hole, whereas a smaller unit is not. Reversible: set `DEMO_SCALE = 1`. User chose this over a /10 scale and over sourcing 2,000 test USDC.
- [2026-08-08] `DEMO_SCALE` applies to the USDC payment rail only, never to Crown's catalogue. Created demo products carry an unscaled `erpBuyPrice`, so the ERP keeps plausible retail figures while `agent_supplier_products.unit_price_usdc` holds the scaled one. Mixing the two unit systems in one column is what would make the demo incoherent.

- [2026-08-07] Policy engine precedence: a hard rule failure beats an escalation. An amount over `human_approval_above_usdc` that ALSO breaches a hard cap returns DENY, not ESCALATE — routing it to a human would let a person approve past a limit the policy defines as absolute. Escalation is only for amounts that are otherwise fully compliant.

- [2026-08-07] Plan §12 asks for all four demo scenarios in a single agent run, which its own policy numbers forbid: auto-paid orders must be <=300 (rule 8) and max_payments_per_run is 3, so one run spends at most 900 and can never reach the 2000 daily cap. Kept the policy numbers as specified and spread scenario 4 across runs. Do not "fix" this by quietly raising a cap — the numbers are the demo's credibility.

- [2026-08-12] Moved `AGENT_CRON` from `0 */6 * * *` to `0 4 * * *` rather than disabling the scheduler for the demo. Autonomy is the feature being judged, so the scheduler must stay visibly registered and genuinely firing; the only real requirement is that it not fire *during a recording*, since a tick consumes the seeded scenarios, banks spend against the daily cap and starts 24h cooldowns. A daily 4am schedule satisfies both. Narration must say "daily", not "every six hours".

- [2026-08-12] `ensureSalesHistory()` derives its target as `expectedQty - (min - stock)` instead of adding an `expectedUnits30` field to `Scenario`. Both values are already fixed per scenario, so a declared field would be a second source of truth that can disagree with `expectedQty` — the derivation cannot drift.

- [2026-08-12] The sales top-up only ever adds. Real sales are never deleted, so if genuine history exceeds a scenario's target the seeder still reports `MISMATCH`. Silently deleting sales to hit a demo number would corrupt the ERP's own data and hide a real conflict; an honest failure that stops the recording is the cheaper outcome.
