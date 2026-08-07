# Cerebrum

> OpenWolf's learning memory. Updated automatically as the AI learns from interactions.
> Do not edit manually unless correcting an error.
> Last updated: 2026-08-07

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

## Do-Not-Repeat

<!-- Mistakes made and corrected. Each entry prevents the same mistake recurring. -->
<!-- Format: [YYYY-MM-DD] Description of what went wrong and what to do instead. -->

- [2026-08-07] Do not add a FK column as `BIGINT UNSIGNED` when it references `branches.id` / `users.id` / `shops.id` / `products.id` — those PKs are `INT`, and MySQL throws `ER_FK_INCOMPATIBLE_COLUMNS`. When the constraint is added in a separate `ADD CONSTRAINT` whose catch swallows everything, the FK silently never gets created (bug-005).
- [2026-08-07] Do not put `ALTER TABLE X` earlier in `runInitializeDatabase()` than the `CREATE TABLE IF NOT EXISTS X` that defines X. It works on an existing DB and throws `ER_NO_SUCH_TABLE` on a fresh one. Add new columns next to the table's own CREATE block.
- [2026-08-07] Do not judge backend boot health from the presence of error objects in the log — `ER_DUP_FIELDNAME`/`ER_DUP_KEYNAME` are caught by design. Grep for `startup error` / `Tables verified` instead.
- [2026-08-07] Do not compute the backend dir as `path.resolve(__dirname, '..')`. That is only correct for the compiled `backend/dist/` layout; under `ts-node` `__dirname` is already `backend/`. Guard with `path.basename(__dirname) === 'dist'`.

## Decision Log

<!-- Significant technical decisions with rationale. Why X was chosen over Y. -->

- [2026-08-07] To fix the `branch_id` FK mismatches, narrowed the four FK-bearing columns to `INT` rather than widening `branches.id` to `BIGINT UNSIGNED`. Widening the PK would have forced a matching change on every other `branch_id` column and every table referencing it — far larger blast radius, and `db.ts:1575` already documented INT as the intent.
- [2026-08-07] Did not drop/recreate `crown_services_dev` to recover from the partial init. The four tables created before the abort (`branches`, `domains`, `shops`, `users`) were all empty and were not the ones being fixed, so `CREATE TABLE IF NOT EXISTS` completed the schema on the next boot without any destructive step.
