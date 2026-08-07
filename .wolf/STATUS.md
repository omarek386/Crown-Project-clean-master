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

## 🚀 Next phase

**Goal:** Finish Part 1 of the runbook (real data in the app + working AI assistant),
then start Part 2 (Circle testnet account) before any agent code is written.

### Acceptance criteria (runbook CHECKPOINT 1)
1. Register an account at http://localhost:3000 with the **Gold** package → creates first shop.
2. Add ≥5 products (set `min_stock_level` ~10 and `stock_quantity` below it for 2–3 of them),
   ≥3 suppliers, and several POS sales.
3. Dashboard low-stock alert lists those products.
4. Floating AI assistant answers "what products are low in stock?".

### Blocked on user
- **`GEMINI_API_KEY` in `backend/.env` is still the literal placeholder `YOUR_GEMINI_KEY`.**
  Criterion 4 cannot pass until a real key from https://aistudio.google.com/apikey is set.
  This is the runbook's most important checkpoint — the payment agent reuses the same SDK
  and function-calling loop.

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
