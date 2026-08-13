# Memory

> Chronological action log. Hooks and AI append to this file automatically.
> Old sessions are consolidated by the daemon weekly.

## Session: 2026-08-07 03:06

| Time | Action | File(s) | Outcome | ~Tokens |
|------|--------|---------|---------|--------|
| 03:20 | Read update/START_HERE.md + STATUS.md; verified toolchain (Node 23.8, MySQL 9.7) and env files | update/START_HERE.md, backend/.env, .env.local | ok — GEMINI_API_KEY found to be placeholder | ~6k |
| 03:30 | Fixed dotenv backend-dir resolution (ts-node vs dist) | backend/db.ts:5 | DB config now loads; bug-001 | ~3k |
| 03:40 | Narrowed 4 branch_id FK columns BIGINT UNSIGNED -> INT | backend/db.ts (user_branch_assignments, branch_inventory, warehouses, payments) | ER_FK_INCOMPATIBLE_COLUMNS cleared; bug-002 | ~5k |
| 03:50 | Fixed unguarded ALTER sales MODIFY user_id -> INT + try/catch | backend/db.ts:1626 | init advanced 4 -> 12 tables; bug-003 | ~3k |
| 04:00 | Moved sale_items unit-column ALTERs after CREATE TABLE sale_items | backend/db.ts:1782, 1954 | init completed, 53 tables; bug-004 | ~4k |
| 04:05 | shops.default_branch_id BIGINT UNSIGNED -> INT so its FK actually attaches | backend/db.ts:1459 | silent FK failure fixed; bug-005 | ~2k |
| 04:10 | Verified full boot: Tables verified + Data inserted, 0 startup errors, :3000 and :5001 both 200, tsc --noEmit clean | — | Part 1 infra green | ~4k |
| 04:15 | Logged 5 bugs, updated cerebrum (learnings/do-not-repeat/decisions) and STATUS.md | .wolf/buglog.json, .wolf/cerebrum.md, .wolf/STATUS.md | handoff ready | ~5k |
| 04:30 | Fixed shops.business_name_ar/_en + users.last_seen_at missing on fresh DB | backend/db.ts | inventory page error cleared; bug-006 | ~6k |
| 04:45 | Discovered backend/sql has 17 migrations but run-migrations.ts ran only 3 | backend/scripts/run-migrations.ts | root cause of dashboard errors | ~8k |
| 04:55 | Expanded MIGRATIONS to all 16 schema files in dependency order; fixed BIGINT->INT FKs in 5 sql files; guarded bare ALTER in user-admin-state.sql | backend/sql/*.sql, run-migrations.ts | 53 -> 69 tables, runs twice clean | ~12k |
| 05:10 | Wrote idempotent seed script (DEMO-tagged rows, --shop, --reset) | backend/scripts/seed-demo-data.ts | 6 products (3 low), 3 suppliers, 11 sales | ~7k |
| 05:20 | Verified dashboard + inventory in browser: 2,610 EGP sales, top-sellers chart, low stock red | — | CHECKPOINT 1 items 1-4 pass | ~5k |
| 05:40 | Assistant tested: Gemini key valid, function-calling loop OK, but get_low_stock threw Unknown column 'category' -> silent fallback | backend/aiTools.ts | bug-007 found | ~9k |
| 05:50 | Fixed 3 aiTools handlers to use category_id + categories JOIN; typecheck clean | backend/aiTools.ts | fix applied, NOT yet verified in UI | ~6k |
| 06:00 | Wrote session handover doc + updated STATUS/buglog/cerebrum | update/HANDOVER-2026-08-07.md, .wolf/* | session closed | ~8k |
| 17:37 | Fixed bug-008: LIMIT ? numeric param rejected by MySQL 9 (String(limit)) | backend/aiTools.ts, backend/api.ts | 6 sites fixed, tsc clean | ~9k |
| 17:37 | Verified AI assistant end-to-end in browser — real low-stock data, 0 fallbacks | (browser) | CHECKPOINT 1 CLOSED | ~6k |
| 17:37 | Logged bug-008, 2 Do-Not-Repeat entries, updated STATUS | .wolf/buglog.json, cerebrum.md, STATUS.md | done | ~2k |
| 18:10 | Part 2 scaffolding: gitignore recovery-file, docs/agent/, .env Circle+agent block | .gitignore, docs/agent/, backend/.env | 2.4+2.5 done; 2.1-2.3 user-only | ~4k |
| 18:20 | Session 1: ensureAgentTables() 9 tables + generated 009 migration + boot wiring | backend/agent/db/schema.ts, backend/migrations/009_agent_payments.sql, api.ts | 9 tables + 7 FKs verified | ~14k |
| 18:20 | Session 2: idempotent agent seed (policy, catalogue, placeholder wallets) | backend/agent/db/seed.ts | shop 2 seeded, runs twice clean | ~9k |
| 18:30 | Session 3: Circle wallet layer (client+service+bootstrap), SDK 10.8.0 signatures verified | backend/agent/wallet/*, backend/scripts/bootstrap-agent-wallet.ts | tsc clean, 3 guards tested; blocked on entity secret | ~18k |
| 18:45 | Registered Circle entity secret via own https path (SDK helper hangs up); wallet live | backend/scripts/register-entity-secret.ts, backend/.env | secret never printed; wallet 0x05d2..bbf2 created | ~12k |
| 18:54 | Session 4: policy engine (8 rules, pure) + context loader + 28 tests | backend/agent/policy/* | 28/28 pass, smoke-tested on live shop 2 | ~16k |
| 19:12 | Session 5: 7 Gemini agent tools + handlers; payment invariant enforced + tested | backend/agent/tools/* | tsc clean, smoke-tested, rogue payment blocked | ~19k |
| 19:31 | Retuned demo scenarios to plan §12; 10 products, SKU-keyed, self-verifying | backend/agent/db/seed.ts | all 4 scenarios reproduce; 3-run sim 1980/2000 | ~14k |
| 19:55 | Session 6: orchestrator + cron scheduler + 3 routes; live run exposed double-pay bug | backend/agent/orchestrator/*, backend/agent/routes/*, api.ts | fixed + tested; test data cleaned | ~22k |
| 20:10 | Session 7: 11 REST endpoints (plan §10) + Agent Log UI page | backend/agent/routes/agentRoutes.ts, app/agent/page.tsx | both tsc clean; /agent 200; needs login to view | ~24k |
| 15:37 | Verified funding still absent: scanned 5 testnets for agent wallet, all 0; Circle API confirms 1 wallet (BASE-SEPOLIA, addr matches); API faucet /v1/faucet/drips still 403 on rotated key; estimateFee reverts only on ERC20 balance | .wolf/memory.md | blocked on user web faucet | ~4k |
| 15:53 | Scaled all USDC amounts by 1/100 (DEMO_SCALE) after faucet gave only 20 USDC vs the plan-s 1980 needed; re-seeded, all 10 scenarios match, 28 policy tests pass | backend/agent/db/seed.ts | tsc clean; blocked on Base Sepolia gas ETH (wallet has 0) | ~12k |
| 16:32 | Proved gas is sponsored by Circle Gas Station (I had wrongly told user to get ETH): 0.000001 USDC self-transfer CONFIRMED, gasUsed 306993, wallet ETH still 0 | backend/scripts/check-gas-sponsorship.ts | first real tx hash 0xf524e5f1...; entity secret + transfer path verified end to end | ~14k |
| 16:34 | SDK transport suspicion disproved: 10/10 SDK + 10/10 raw https; corrected the cerebrum entry. walletService needs no port | backend/scripts/check-sdk-transport.ts | payment path stays on the SDK | ~6k |
| 13:48 | Wrote docs/agent/DEMO_RUNBOOK.md (recording guide); fixed invented walletFunded rule -> humanApprovalThreshold; refreshed STATUS.md next-phase to reality (runs 4/5/6, 1/1000 scale, new scripts) | docs/agent/DEMO_RUNBOOK.md, .wolf/STATUS.md | doc verified against live policyEngine rule names | ~18k |
| 14:05 | Inspected agent history — run 9 hit the target (COMPLETED pos=6 paid=3 esc=1 spent=0.78); prompt + turn fixes confirmed working | .wolf/STATUS.md | 3 runs found, all trigger SCHEDULED | ~3k |
| 14:12 | Reset + reseed for a clean recording take; seeder reported 2 MISMATCH scenarios | backend/agent/db/seed.ts | drift found | ~4k |
| 14:25 | Root-caused the drift: units_sold_30d is a rolling window the seeder read but never wrote, so the demo decayed on a timer | backend/agent/db/seed.ts | bug-012 | ~6k |
| 14:32 | Added ensureSalesHistory() — derives target units30, clears its own DEMO-SEED- invoices, tops up the shortfall; all 10 scenarios now match on any date | backend/agent/db/seed.ts | fixed | ~5k |
| 14:40 | Found the cron had fired 3 unattended runs spending 1.26 USDC; moved AGENT_CRON to 0 4 * * * so it cannot land mid-recording | backend/.env | bug-013 | ~4k |
| 14:48 | Cleared orphaned node processes holding 3000/5001 after a restart put the frontend on 3001 | — | bug-014 | ~2k |
| 14:52 | Servers up clean: 3000/5001, scheduler registered at 0 4 * * *, /agent 200, API 401 | — | ready to record | ~2k |
| 15:00 | Updated DEMO_RUNBOOK.md §3/§4/§8 with the sales-history fix, the cron hazard, and 3 new troubleshooting rows | docs/agent/DEMO_RUNBOOK.md | updated | ~4k |
| 15:20 | Run 10 (MANUAL) — COMPLETED scanned=10 pos=6 paid=3 esc=1 spent=0.78, exactly to script | — | verified | ~3k |
| 15:24 | Verified all 3 hashes on Base Sepolia: status=success, blocks 45383086/102/117, gasUsed ~155k, 0 ETH held | — | on-chain confirmed | ~2k |
| 15:45 | Wrote docs/agent/SUBMISSION.md — judge-facing companion doc: problem, safety argument, 8 rules, architecture, scaling rationale, verified hashes, Q&A, honest limitations | docs/agent/SUBMISSION.md | created | ~9k |
| 15:48 | Fixed runbook rule-order table to match RULES in policyEngine.ts:222, and pos=5 -> pos=6 | docs/agent/DEMO_RUNBOOK.md | corrected | ~2k |

## Session: 2026-08-13 11:01

| Time | Action | File(s) | Outcome | ~Tokens |
|------|--------|---------|---------|--------|
| 11:05 | Redacted leaked Gemini API key + Cloud SQL root password from summary doc; repo confirmed PUBLIC, key needs revocation | IMPLEMENTATION_SUMMARY.md, .wolf/buglog.json | secret removed from HEAD, still live in commit b0b9ca8 | ~12k |
