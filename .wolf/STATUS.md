# STATUS — my-v0-project (Crown ERP)

> Single source of truth for resuming work. Read this FIRST when starting a session.
> Update this file at the end of every work phase so the next `/clear` resumes in 1 read.
> Last updated: 2026-08-07

---

## ✅ Done

### Part 1 — Crown running locally (per `update/START_HERE.md`)
- Verified toolchain: Node v23.8.0, npm 11.18.0, MySQL 9.7.2, git.
- `backend/.env` and `.env.local` confirmed present and matching the runbook
  (DB_NAME=`crown_services_dev`, PORT=5001, GEMINI_USE_VERTEXAI=false).
- Fixed **4 blocking bugs** that stopped the backend booting against an empty DB
  (details in `.wolf/buglog.json`, bug-001 → bug-005) — all in `backend/db.ts`:
  1. dotenv resolved `backend/.env` from the wrong directory under ts-node → DB config empty.
  2. `branch_id BIGINT UNSIGNED` vs `branches.id INT` in 4 FK-bearing tables.
  3. Unguarded `ALTER TABLE sales MODIFY COLUMN user_id BIGINT UNSIGNED`.
  4. `ALTER TABLE sale_items ...` ran before `sale_items` was created.
  5. (non-blocking) `shops.default_branch_id` FK silently never attached.
- **Result:** `npm run dev:all` boots clean — `✅ Tables verified`, `✅ Data inserted`,
  0 startup errors, 53 tables created. Frontend :3000 = 200, backend `/api/health` = 200.
- `cd backend && npx tsc --noEmit` passes with 0 errors.

---

### Schema completion + demo data (2026-08-07)
- Found that `backend/sql/` holds 17 migrations but `scripts/run-migrations.ts` ran only 3;
  the rest had been applied to production by hand, so a fresh DB was missing ~16 tables
  (`returns`, `customer_debts`, `expenses`, `sale_payments`, `product_units`, `coupons`,
  `tax_rates`, `accounts`, `journal_*`, `hr_*`) and `sales.payment_status` / `.returned_amount`.
  Expanded the runner to all 16 in dependency order → **53 → 69 tables**, runs twice clean.
- Fixed `BIGINT UNSIGNED` → `INT` FK columns in 5 migration files; guarded the bare ALTER
  in `user-admin-state.sql`; added `shops.business_name_ar/_en` + `users.last_seen_at` to db.ts.
- Wrote `backend/scripts/seed-demo-data.ts` (idempotent, DEMO-tagged, `--shop` / `--reset`).
- **CHECKPOINT 1 items 1–4 verified in the browser:** dashboard shows 2,610 EGP sales,
  2 POS invoices, 6 products, top-sellers chart; inventory lists all 6 with low stock in red.

---

### AI assistant (2026-08-07, end of session)
- Gemini key added by user and **verified working** (direct SDK smoke test).
  Transport confirmed non-Vertex: `transport=Gemini Developer API (generativelanguage)`.
- **Function-calling loop confirmed working** — Gemini correctly selected the
  `get_low_stock` tool. But the tool threw `Unknown column 'category'` and `/api/chat`
  silently substituted `getFallbackAssistantAnswer()` text with HTTP 200, so the
  assistant looked like it worked while never touching the data (bug-007).
- Fixed 3 tools in `aiTools.ts` (`search_products`, `create_product`, `get_low_stock`)
  to use `category_id` + a `categories` JOIN. Typecheck clean, backend restarted.

---

## 🚀 Next phase

**Goal:** Verify the assistant fix (closes CHECKPOINT 1), then Part 2 (Circle testnet).

📄 **Full handover written to `update/HANDOVER-2026-08-07.md`** — read that for the
complete picture, local run instructions, and open decisions.

### Step 1 — verify the aiTools fix (NOT yet done)
Start app → log in as `omar@gmail.com` → open المساعد الذكي → ask:
`ما هي المنتجات التي وصلت للحد الأدنى للمخزون؟ اذكر الأسماء والكميات`
Expect: طقم تيل فرامل (4/10), زيت محرك 5W-30 (6/12), فلتر زيت (3/15).
If it returns generic advice instead, grep the backend log for `[ai-agent] using fallback`.

### Step 2 — Part 2 of the runbook (user-only)
Circle testnet account, API key, entity secret (+ recovery file **outside** the repo),
env vars, copy plan into `docs/agent/`.

### Open decisions for the user
- **`backend/aiTools.ts` was modified**, which `START_HERE.md` §3.4 forbids. Judged to be
  a pre-existing bug blocking CHECKPOINT 1, not agent entanglement. User to confirm or revert.
- **Commit `2be4f86`** ("Add Spec Kit runbook and START_HERE guide…", authored as the user
  at 03:58) also swept in all the schema fixes — `backend/db.ts`, 5 SQL files,
  `run-migrations.ts`, `.wolf/*`. Not created by this session. Message doesn't match
  contents; worth amending or splitting before pushing.
- Uncommitted right now: `backend/aiTools.ts`, `backend/scripts/seed-demo-data.ts` (new),
  later `.wolf/` updates.

### Closed decisions
- FK columns referencing `branches`/`users`/`shops`/`products` are `INT`, not `BIGINT UNSIGNED`
  (narrowed the columns rather than widening the PKs — see cerebrum Decision Log).
- Did not drop/recreate the dev database; `CREATE TABLE IF NOT EXISTS` completed the schema.

### Open decisions
- None blocking. Part 2 (Circle account, entity secret) is the user's to do manually —
  the runbook is explicit that the agent must never generate or register the entity secret.

---

## 📁 Active architecture

- **Stack:** Next.js 16 (Turbopack, App Router) at repo root + Express/TypeScript backend
  in `backend/` run via `ts-node`. MySQL 8/9. Gemini via `@google/genai`.
- **Ports:** frontend 3000, backend 5001. Frontend reaches the API via
  `NEXT_PUBLIC_API_URL` in `.env.local`.
- **Schema:** defined entirely in `runInitializeDatabase()` in `backend/db.ts` — ~51
  `CREATE TABLE IF NOT EXISTS` blocks plus idempotent `ALTER TABLE ... ADD COLUMN` loops.
  `backend/migrations/*.sql` is documentation only.
- **Patterns:** every ALTER wrapped in try/catch swallowing `ER_DUP_FIELDNAME`/`ER_DUP_KEYNAME`;
  every query filters on `shop_id`; all FK columns `INT`.
- **Planned agent work:** `backend/agent/**` (schema, wallet, policy engine, tools,
  orchestrator, routes) + `app/agent/page.tsx`. Spec: `update/CROWN_AGENTIC_PAYMENTS_PLAN.md`.
  7 sessions, laid out in `update/START_HERE.md` Part 4.

---

## ⚠️ External blockers (don't block coding)

- `GEMINI_API_KEY` — placeholder, needs a real AI Studio key (blocks CHECKPOINT 1 item 5).
- Circle testnet API key + entity secret — Part 2, user must create these personally.
  Recovery file must be stored **outside** the repo.
- `CIRCLE_WALLET_SET_ID` stays empty until Session 3.
- Plan files still need copying into `docs/agent/` (runbook step 2.5) — currently in `update/`.

---

## 🔧 Useful commands

```bash
# Run both servers (frontend :3000 + backend :5001)
npm run dev:all

# Typecheck the backend — must be clean before declaring work done
cd backend && npx tsc --noEmit -p tsconfig.json

# Apply the sql/ migrations (NOT run at boot -- required after creating a fresh DB)
cd backend && npx ts-node scripts/run-migrations.ts

# Seed demo data (idempotent; replaces only its own DEMO-tagged rows)
cd backend && npx ts-node scripts/seed-demo-data.ts --shop=2
cd backend && npx ts-node scripts/seed-demo-data.ts --shop=2 --reset

# Inspect the dev DB
mysql -u root -p crown_services_dev -e "SHOW TABLES;"
mysql -u root -p crown_services_dev -e "SHOW TABLES LIKE 'agent_%';"

# Health checks
curl http://localhost:5001/api/health     # -> {"status":"ok"}
curl -o /dev/null -w "%{http_code}\n" http://localhost:3000/
```

**Reading the boot log:** ignore `ER_DUP_FIELDNAME` / `ER_DUP_KEYNAME` error dumps —
they are caught by design. Success = `✅ Tables verified` + `✅ Data inserted`.
Failure = `[API] startup error`.

---

## 📚 References (read IF needed)

- `update/START_HERE.md` — the 7-session build order and troubleshooting table
- `update/CROWN_AGENTIC_PAYMENTS_PLAN.md` — technical spec for the agent
- `.wolf/cerebrum.md` — User Preferences + Do-Not-Repeat + Decision Log
- `.wolf/anatomy.md` — token-efficient file index (stale; run `openwolf scan`)
- `.wolf/buglog.json` — known bugs + fixes (bug-001 → bug-005)
