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
