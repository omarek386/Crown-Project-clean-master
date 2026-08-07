# START HERE — Zero to Working Demo

Follow this file top to bottom. Do not skip ahead. Each part assumes the one
before it worked.

**Read this first:** the single biggest risk is not the blockchain code. It is
that you try to build a new feature inside a project you have never successfully
run. Part 1 exists to remove that risk. Do not start Part 4 until Part 1 works.

**Files you'll be using:**
- `START_HERE.md` ← you are here. The order of operations.
- `CROWN_AGENTIC_PAYMENTS_PLAN.md` — the technical spec. Claude Code reads this.
- `CODE_ALIGNMENT_REVIEW.md` — why the spec looks the way it does.
- `SPECKIT_RUNBOOK.md` — optional, only if you use Spec Kit. Skip on first pass.

---

# PART 0 — Install the tools (~30 min)

Do these on your machine once. Windows commands shown; you're on Windows.

### 0.1 Node.js 22
Download the LTS installer from https://nodejs.org and run it. Then verify:

```powershell
node -v      # must print v18.x or higher — v22 recommended
npm -v
```

### 0.2 MySQL 8
Download **MySQL Community Server** from https://dev.mysql.com/downloads/mysql/

During install:
- Choose "Developer Default" or "Server only"
- Set a root password and **write it down** — you'll need it in Part 1
- Leave the port at `3306`

Verify:
```powershell
mysql --version
```
If `mysql` isn't recognised, add `C:\Program Files\MySQL\MySQL Server 8.0\bin`
to your PATH, then open a new terminal.

### 0.3 Git
https://git-scm.com/downloads — accept all defaults.

```powershell
git --version
```

### 0.4 Claude Code
```powershell
npm install -g @anthropic-ai/claude-code
claude --version
```

### 0.5 A code editor
VS Code, from https://code.visualstudio.com — you'll want it to read files that
Claude Code writes.

**Checkpoint:** all five commands above print a version number. If any of them
errors, fix that before continuing.

---

# PART 1 — Get Crown running locally, unchanged (~1 hour)

This part adds no new code. The goal is to see the existing app work in your
browser. If you cannot do this, nothing later will work.

### 1.1 Open a terminal in the project

```powershell
cd D:\Codes\freelance\Crown-Project-clean-master
```

### 1.2 Create a safety branch

Everything you do from now on happens on a branch, so `main` stays clean.

```powershell
git status
git checkout -b feat/agentic-payments
```

If `git status` says "not a git repository", run `git init` first, then
`git add -A`, then `git commit -m "baseline"`, then create the branch.

### 1.3 Create the local database

```powershell
mysql -u root -p
```
Enter the root password from step 0.2. At the `mysql>` prompt:

```sql
CREATE DATABASE crown_services_dev CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
EXIT;
```

> The name **must** end in `_dev`. The code has a check at `db.ts:2749` that
> enables development-only behaviour when `DB_NAME` contains `_dev`.

### 1.4 Create `backend\.env`

Create a new file at `D:\Codes\freelance\Crown-Project-clean-master\backend\.env`
with this content. Replace `YOUR_MYSQL_ROOT_PASSWORD` and `YOUR_GEMINI_KEY`.

```bash
# Database — local MySQL
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=YOUR_MYSQL_ROOT_PASSWORD
DB_NAME=crown_services_dev
DB_SSL=false

# Server
PORT=5001
NODE_ENV=development
JWT_SECRET=any_long_random_string_you_invent_here_min_32_chars
CORS_ORIGIN=http://localhost:3000

# Gemini — get a free key at https://aistudio.google.com/apikey
GEMINI_API_KEY=YOUR_GEMINI_KEY
GEMINI_USE_VERTEXAI=false
GEMINI_MODEL=gemini-2.5-flash
```

> `GEMINI_USE_VERTEXAI=false` matters. The code defaults to Vertex AI, which
> needs a Google Cloud project. Setting it to `false` uses the simple API key
> from AI Studio instead.

### 1.5 Create the frontend env file

Create `D:\Codes\freelance\Crown-Project-clean-master\.env.local`:

```bash
NEXT_PUBLIC_API_URL=http://localhost:5001
```

### 1.6 Install dependencies

Two separate installs — the project is a monorepo.

```powershell
cd D:\Codes\freelance\Crown-Project-clean-master
npm install

cd backend
npm install

cd ..
```

This takes several minutes. Warnings are normal; errors are not.

### 1.7 Start it

```powershell
npm run dev:all
```

This starts the backend and the frontend together. Watch the output for:

```
DB CONNECTING TO: localhost
[db] mode: ip | DB_NAME: crown_services_dev
```

The backend creates all its tables automatically on first boot. That takes
30–60 seconds. Wait for it to settle.

### 1.8 Open the app

Go to http://localhost:3000 in your browser.

Register a new account. Choose the **Gold** package if asked — it unlocks the
most features. This creates your first shop.

### 1.9 Put data in it

You need products, suppliers, and sales history for the agent to work with.
Through the UI:

1. **Products** — add at least 5. Set `min_stock_level` around 10 and
   `stock_quantity` below it for two or three of them so they show as low stock.
2. **Suppliers** — add at least 3, under Purchases or Admin.
3. **Sales** — make several sales through the POS screen. The agent reads sales
   history to size orders, so without this it has nothing to reason about.

Then check the low-stock alert on the dashboard actually lists your products.

### 1.10 Confirm the AI assistant works

Open the floating assistant and ask it "what products are low in stock?"

If it answers, your Gemini key and the function-calling loop both work. **This is
the most important checkpoint in Part 1** — the new agent uses the same SDK and
the same loop pattern.

If it fails, fix it now. Common causes: wrong `GEMINI_API_KEY`, or
`GEMINI_USE_VERTEXAI` not set to `false`.

---

## ✅ CHECKPOINT 1

Do not continue until **all** of these are true:

- [ ] `npm run dev:all` runs with no crash
- [ ] http://localhost:3000 loads and you can log in
- [ ] You created a shop with products, suppliers, and some sales
- [ ] The dashboard shows low-stock products
- [ ] The AI assistant answers a question about your inventory

If you're stuck here, that is the thing to solve — not the payment feature. Paste
the exact error into Claude Code and ask it to diagnose.

---

# PART 2 — Things only you can do (~45 min)

Claude Code cannot do these. They involve creating accounts and holding secrets.

### 2.1 Circle account and API key

1. Go to https://console.circle.com/ and sign up.
2. Switch the console to **Testnet** (there's a toggle — make sure it is not Mainnet).
3. Create an API key. It looks like `TEST_API_KEY:abc123...:def456...`
4. Copy it somewhere safe for now.

### 2.2 Register the Entity Secret

This is a 32-byte key that controls every wallet you create. Circle never stores
it in plaintext. **If you lose it, the wallets are gone permanently.**

1. Follow https://developers.circle.com/wallets/dev-controlled/register-entity-secret
   exactly. It walks you through generating it and registering it.
2. **Download the recovery file** when prompted.
3. Move that recovery file somewhere outside the project folder — your Documents
   folder or a password manager. Never inside `D:\Codes\...`.

> Do not ask Claude Code to do this step. Circle's own guidance says the
> developer must generate and register it personally. Claude Code will read it
> from `.env` later, and that is all it needs.

### 2.3 Add the Circle keys to your env

Open `backend\.env` and append:

```bash
# --- Circle (testnet) ---
CIRCLE_API_KEY=paste_your_testnet_api_key_here
CIRCLE_ENTITY_SECRET=paste_your_entity_secret_here
CIRCLE_BLOCKCHAIN=BASE-SEPOLIA
CIRCLE_ACCOUNT_TYPE=SCA
CIRCLE_WALLET_SET_ID=

# --- Agent safety ---
AGENT_ENABLED=true
AGENT_NETWORK_MODE=TESTNET
AGENT_MAX_TURNS=25
AGENT_CRON=0 */6 * * *
EXPLORER_BASE_URL=https://sepolia.basescan.org/tx/
```

Leave `CIRCLE_WALLET_SET_ID` empty. You'll fill it in Session 3.

### 2.4 Make sure `.env` is ignored by git

```powershell
cd D:\Codes\freelance\Crown-Project-clean-master
git check-ignore backend/.env
```

If it prints `backend/.env`, you're safe. If it prints nothing, add these lines
to `.gitignore` before doing anything else:

```
backend/.env
.env.local
*-recovery-file.json
*.pem
```

### 2.5 Copy the plan files into the project

Claude Code needs to be able to read them.

```powershell
cd D:\Codes\freelance\Crown-Project-clean-master
mkdir docs\agent
```

Then copy `CROWN_AGENTIC_PAYMENTS_PLAN.md` and `CODE_ALIGNMENT_REVIEW.md` into
`docs\agent\`.

---

## ✅ CHECKPOINT 2

- [ ] Circle console is in **Testnet** mode
- [ ] API key and entity secret are in `backend\.env`
- [ ] Recovery file is stored **outside** the project folder
- [ ] `git check-ignore backend/.env` prints the path
- [ ] Both plan files are in `docs\agent\`

---

# PART 3 — Set up Claude Code (~10 min)

### 3.1 Start Claude Code in the project

```powershell
cd D:\Codes\freelance\Crown-Project-clean-master
claude
```

### 3.2 Install Circle's official plugin

Circle publishes skills written specifically so coding agents get their API
right. This saves hours of debugging invented method names. Inside Claude Code:

```
/plugin marketplace add circlefin/skills
/plugin install circle-skills@circle
```

### 3.3 Add Circle's MCP server

```
/mcp add circle https://api.circle.com/v1/codegen/mcp
```

This gives Claude Code live SDK signatures and contract addresses instead of
remembered ones.

### 3.4 Give Claude Code its ground rules

Paste this once at the start of every session:

```
Read docs/agent/reference-plan.md and docs/agent/code-alignment.md before writing
any code. They were written against this exact codebase.

Standing rules for this entire project:
- Testnet only. Never write a mainnet code path.
- Never print, log, or commit CIRCLE_API_KEY or CIRCLE_ENTITY_SECRET.
- Never generate or register the entity secret. I did that myself.
- Every SQL query filters on shop_id. It comes from req.user, never from a
  request body and never from the LLM.
- Do not modify backend/aiTools.ts. Do not add payment tools to
  CROWN_TOOL_DECLARATIONS.
- Do not refactor backend/api.ts. Only add route mounting and scheduler
  registration, at the points given in the plan.
- All foreign key columns are INT to match this codebase. branch_id is
  BIGINT UNSIGNED.
- After each change, run `cd backend && npm run build` and fix any TypeScript
  errors before telling me you are done.

Confirm you have read both documents and understood these rules before starting.
```

---

# PART 4 — Build it, one session at a time (Aug 6 → Aug 12)

Seven sessions. **Do one per sitting.** Commit after each. If a session goes
wrong you lose an hour, not a week.

Before each session, paste the ground rules from 3.4 again.

---

### SESSION 1 — Database tables (Aug 6, ~2 hours)

```
Implement section 6 of docs/agent/reference-plan.md: the database schema.

Create backend/agent/db/schema.ts exporting an async function
ensureAgentTables(). Follow the exact style of ensurePurchaseTables() in
backend/db.ts — idempotent CREATE TABLE IF NOT EXISTS, ENGINE=InnoDB
DEFAULT CHARSET=utf8mb4. Read that function first and match it.

Create all nine tables from section 6, with shop_id on every one and INT
foreign keys.

Then wire ensureAgentTables() into the same boot sequence where the other
ensure functions are called, and write the identical SQL to
backend/migrations/009_agent_payments.sql as documentation.

Do not create any other files yet. When done, tell me how to verify the tables
were created.
```

**Verify it yourself:**
```powershell
npm run dev:all
```
Then in another terminal:
```powershell
mysql -u root -p crown_services_dev -e "SHOW TABLES LIKE 'agent_%';"
```
You should see nine tables. Then:
```powershell
git add -A
git commit -m "agent: database schema"
```

---

### SESSION 2 — Seed data (Aug 6, ~1 hour)

```
Create backend/agent/db/seed.ts — a script I run manually with
`npx ts-node backend/agent/db/seed.ts --shop=1`.

It must:
1. Insert one row into agent_policies for that shop with the values from
   section 6 of the plan (500 per transaction, 2000 daily, 10000 monthly,
   escalate above 300, cooldown 24h, 3 per run, 10 per day).
2. Insert agent_supplier_products rows linking every existing supplier in that
   shop to every low-stock product, with plausible unit prices and lead times.
3. Insert agent_supplier_wallets rows with placeholder testnet addresses,
   marked is_verified = 1.

Print a summary of what it created. Make it safe to run twice.
```

Run it, then check:
```powershell
mysql -u root -p crown_services_dev -e "SELECT * FROM agent_policies;"
```
Commit.

---

### SESSION 3 — The wallet, and your first real transaction (Aug 7, ~3 hours)

**This is the milestone that de-risks the entire project.** If a real
transaction hash appears on a block explorer, everything after this is ordinary
application code.

```
Implement section 7 of the plan: the Circle wallet layer.

Before writing code, use the circle MCP server and the circle-skills plugin to
verify the current SDK method signatures. If anything in the plan does not match
the live SDK, correct it and tell me what changed.

Create:
- backend/agent/wallet/circleClient.ts — SDK singleton that throws on load if
  AGENT_NETWORK_MODE is not TESTNET
- backend/agent/wallet/walletService.ts — createAgentWallet, getBalance,
  estimateFee, sendUsdc, pollTransaction
- scripts/bootstrap-agent-wallet.ts — creates the wallet set and one wallet for
  a shop, saves to agent_wallets, prints the address

Install @circle-fin/developer-controlled-wallets and uuid in backend/.
```

Then, yourself:

```powershell
cd D:\Codes\freelance\Crown-Project-clean-master
npx ts-node scripts/bootstrap-agent-wallet.ts --shop=1
```

Copy the wallet address it prints. Go to https://faucet.circle.com/, choose
**Base Sepolia**, paste the address, request USDC. Wait about a minute.

Now the actual test:

```
Write scripts/test-transfer.ts — a standalone script that reads the agent wallet
for shop 1, prints its USDC balance, sends 0.01 USDC to an address I pass as an
argument, polls until a terminal state, and prints the transaction hash and the
block explorer URL.
```

Run it, sending to a second wallet you create, or any Base Sepolia address.
Open the explorer link.

## 🎯 If you see a transaction on the explorer, the hard part is over.

Commit.

---

### SESSION 4 — The policy engine (Aug 8, ~4 hours)

```
Implement section 8 of the plan: the policy engine and all eight rules.

Install vitest as a dev dependency in backend/ and add test scripts scoped to
backend/agent only — do not let it pick up any legacy files.

The engine must be a pure module: no LLM calls, no network calls, no side
effects. It evaluates every rule even after the first failure, and returns a
structured RuleResult per rule with rule name, passed, observed, limit, and a
human-readable reason.

Write a passing test and a failing test for each of the eight rules. Include a
test proving that a run for shop 1 cannot see shop 2's data.

No LLM integration and no payment execution in this session.
```

Verify:
```powershell
cd backend
npm run test
```
All green before you commit.

---

### SESSION 5 — The agent tools (Aug 9, ~4 hours)

```
Implement section 9 of the plan: the agent's tools.

Create backend/agent/tools/agentToolDeclarations.ts with a SEPARATE declaration
array. Follow the exact style of backend/aiTools.ts — import { Type } from
'@google/genai', const T = Type, then T.OBJECT / T.STRING / T.INTEGER.

Create backend/agent/tools/agentToolHandlers.ts with the seven handlers and an
AgentToolContext mirroring the existing ToolContext shape.

Create backend/agent/audit/auditLogger.ts. Every handler writes an
agent_decisions row before returning.

Critical: execute_usdc_payment must call the policy engine itself, server-side,
immediately before the transfer — even though check_payment_policy was already
called. Never trust what the model claims. Put a comment explaining this.

Do not touch backend/aiTools.ts.
```

Commit.

---

### SESSION 6 — The orchestrator (Aug 10, ~3 hours)

```
Implement section 10 of the plan: the orchestrator and scheduler.

Read the existing Gemini function-calling loop at backend/api.ts lines 4033 to
4110 first. It already handles this SDK's awkward two-location function-call
extraction. Reuse that logic — do not rewrite it.

Use our own config: temperature 0, maxOutputTokens 4096, turn limit from
AGENT_MAX_TURNS.

Create backend/agent/agentOrchestrator.ts and backend/agent/agentScheduler.ts.
```

Then, to run it once by hand:

```
Write scripts/run-agent-once.ts so I can trigger a full agent run for shop 1
from the terminal and watch the decisions print as they happen.
```

```powershell
npx ts-node scripts/run-agent-once.ts --shop=1
```

Watch it work. Then check the audit trail:
```powershell
mysql -u root -p crown_services_dev -e "SELECT step_no, step_type, summary FROM agent_decisions ORDER BY id DESC LIMIT 20;"
```

Commit.

---

### SESSION 7 — API and UI (Aug 11–12, ~6 hours across two sittings)

```
Implement sections 11 and 12 of the plan.

First: backend/agent/routes.ts exporting createAgentRouter(), with all endpoints
from section 11. shopId comes from req.user, never from the request body. Then
add exactly the three lines to backend/api.ts described in section 5 — route
import, app.use('/api/agent', ...) before the 404 handler, and
startAgentScheduler() next to the existing cron job at line 17556.

Then: app/agent/page.tsx following section 12. Use the existing shadcn
components and app/api-config.ts. Support Arabic and English like the rest of
the app.
```

Verify `/api/chat` still works — the existing assistant must be unaffected.

Commit.

---

# PART 5 — Test it (Aug 13)

### 5.1 Run everything

```powershell
cd D:\Codes\freelance\Crown-Project-clean-master
npm run dev:all
```

Open http://localhost:3000/agent

### 5.2 Set up the four demo scenarios

Ask Claude Code:

```
Write scripts/seed-demo-scenarios.ts that adjusts my data so a single agent run
produces all four outcomes from section 13 of the plan: a completed payment
around 180 USDC, an escalation around 420 USDC, a hard denial around 750 USDC,
and a daily cap denial. Make it repeatable so I can reset between takes.
```

### 5.3 The checklist

Run through section 16 of the plan. The ones that matter most:

- [ ] `cd backend && npm run build` compiles with no TypeScript errors
- [ ] `cd backend && npm run test` all green
- [ ] Trigger the same run twice → **no duplicate payment**
- [ ] Set `AGENT_ENABLED=false`, restart, trigger → run aborts, wallet untouched
- [ ] A run for shop 1 never touches shop 2's data
- [ ] The existing AI assistant still works and cannot reach the payment tools
- [ ] Every explorer link in the UI actually opens
- [ ] A full run finishes in under 90 seconds

### 5.4 Test the double-payment guard properly

This is the one people get wrong. Trigger a run, and while it is still running,
trigger it again. The second one must not produce a second transfer for the same
purchase order. If it does, the idempotency key is not being enforced — tell
Claude Code and fix it before recording anything.

---

# PART 6 — When something breaks

| Symptom | Cause | Fix |
|---|---|---|
| `ER_ACCESS_DENIED` on boot | Wrong MySQL password | Check `DB_PASSWORD` in `backend\.env` |
| `ECONNREFUSED 3306` | MySQL isn't running | Start the MySQL service in Windows Services |
| `ER_FK_INCOMPATIBLE_COLUMNS` | A `BIGINT` slipped into a foreign key | Tell Claude Code: "all FK columns must be INT to match this codebase" |
| Frontend loads, API calls 404 | Wrong API URL | `.env.local` must have `NEXT_PUBLIC_API_URL=http://localhost:5001` and backend `PORT=5001` |
| AI assistant fails | Vertex AI path | Set `GEMINI_USE_VERTEXAI=false` in `backend\.env` |
| `Refusing to load: AGENT_NETWORK_MODE` | Guard working correctly | Set `AGENT_NETWORK_MODE=TESTNET` |
| Transfer stuck in `SENT` | Testnet congestion | Wait. If it stays stuck, call `accelerateTransaction` |
| `insufficient funds` | Wallet empty | Top up at https://faucet.circle.com/ |
| Claude Code invents a Circle method | Working from memory | "Use the circle MCP server to verify the actual signature" |

### The general recovery move

If a session leaves things broken:

```powershell
git stash          # park the mess
git status         # confirm you're back to your last commit
```

Then start a fresh Claude Code session and give it a smaller piece of the task.
Large asks fail in confusing ways; small asks fail obviously.

---

# The schedule at a glance

| Day | What |
|---|---|
| **Aug 5** | Part 0, Part 1, Part 2, Part 3 — tools, run the app, Circle account |
| **Aug 6** | Sessions 1 and 2 — tables and seed data |
| **Aug 7** | Session 3 — **first real transaction hash** |
| **Aug 8** | Session 4 — policy engine and tests |
| **Aug 9** | Session 5 — agent tools |
| **Aug 10** | Session 6 — orchestrator, first full autonomous run |
| **Aug 11–12** | Session 7 — API and UI |
| **Aug 13** | Part 5 — demo scenarios and testing |
| **Aug 14** | Record the video, write the submission |
| **Aug 15** | Buffer, then submit |
| Aug 16–17 | Do not touch the code |

**If 7 August ends without a transaction hash, tell me.** That is the signal to
cut scope, and there is still time to do it well.
