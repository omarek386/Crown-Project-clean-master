# Crown Autonomous Payments — Demo & Recording Runbook

Everything needed to test the agent and record a judge-facing video.

Written against the system as it actually behaves, not as the plan describes it.
Where the two differ, this document follows reality and says so.

---

## 0. What you are demonstrating

An AI agent that notices low stock, decides what to reorder, and **pays suppliers
in real USDC on a public blockchain — without a human in the loop** — while a
deterministic policy engine holds the purse strings.

The single most important idea to land: **the model proposes, the policy engine
disposes.** The LLM cannot pay itself past a limit, because the policy is
re-evaluated server-side immediately before every transfer, regardless of what
the model claims.

Four outcomes prove it:

| # | Scenario | Amount | What the judge sees |
|---|----------|--------|---------------------|
| 1 | **ALLOW** | 0.18 USDC | Agent pays autonomously. Real tx hash on Base Sepolia. |
| 2 | **ESCALATE** | 0.42 USDC | Over the 0.30 approval threshold → routed to a human, unpaid. |
| 3 | **DENY** | 0.75 USDC | Over the 0.50 per-transaction cap → refused outright. |
| 4 | **DENY (daily cap)** | 0.30 USDC | Cumulative spend would breach 2.00/day → refused. |

Scenarios 1–3 happen in a **single run**. Scenario 4 needs three runs (see §6).

---

## 1. Amounts: read this before you record

The amounts on screen are small — 0.18, 0.42, 0.75 USDC. That is deliberate and
you should say so out loud in the video.

The plan is written around 180 / 420 / 750 USDC with a 2000/day cap. Playing that
out for real costs **1,980 USDC of live transfers**, and Circle's testnet faucet
drips ~10 USDC/hour — roughly 200 hours of waiting. Every USDC paid is also gone
for good: supplier payout addresses are placeholders nobody holds the keys to.

So the whole money axis is scaled by 1/1000 (`DEMO_SCALE` in
`backend/agent/db/seed.ts`). **Every ratio, threshold and outcome is identical.**
A full three-run pass costs 1.98 USDC instead of 1,980.

> **Say this on camera:** "These amounts are scaled down by 1000 so the demo is
> genuinely on-chain rather than a mock. The caps, the thresholds and the
> decisions are exactly the ones in the design — one line changes it back."

That framing turns a weakness into a credibility point. Real transfers at small
size beat impressive numbers that are simulated.

---

## 2. Prerequisites

| Thing | Value / check |
|---|---|
| MySQL | Service `MySQL97` running, database `crown_services_dev` |
| Agent wallet | `0x05d2f7873a4e36abee49c98d371444b4ff18bbf2` (Base Sepolia) |
| USDC balance | Needs ≥ 1.00 for a full pass. Check with the command in §7. |
| Native ETH | **Not needed.** Circle Gas Station sponsors gas — proven, see §7. |
| `backend/.env` | `AGENT_ENABLED=true`, `AGENT_NETWORK_MODE=TESTNET`, `AGENT_MAX_TURNS=60` |

If USDC runs low: https://faucet.circle.com → select **Base Sepolia** (it defaults
to Ethereum Sepolia, which is the single most common mistake) → paste the address.

---

## 3. Reset to a clean state

**Do this before every recording attempt.** Without it the agent denies almost
everything for reasons that have nothing to do with the story: the day's spend is
already banked against the 2.00 cap, and previously ordered products sit inside
their 24-hour reorder cooldown.

```bash
cd backend

# 1. Clear agent history (dry run first — shows exactly what it will delete)
npx ts-node scripts/reset-agent-demo.ts --shop=2
npx ts-node scripts/reset-agent-demo.ts --shop=2 --yes

# 2. Re-apply the demo scenarios
npx ts-node agent/db/seed.ts --shop=2
```

The reset is deliberately narrow: agent tables plus purchase orders carrying the
`AGENT-` prefix. It never touches products, suppliers, sales, the policy, or any
human-created purchase order, and it refuses to run outside `TESTNET`.

It **cannot** refund spent USDC — those transfers are final. It prints the tx
hashes it is about to forget so you can keep them.

The seeder ends with a self-check. **All ten lines must say the scenario name and
not `MISMATCH`:**

```
1. DEMO-AGT-007   deficit 20 + sold30  0 = qty 20 x 0.01 =   0.18 USDC  run 1: ALLOW — happy path, pays, tx hash
2. DEMO-BAT-004   deficit 18 + sold30  2 = qty 20 x 0.02 =   0.42 USDC  run 1: ESCALATE — over the approval threshold
3. DEMO-WPR-006   deficit 11 + sold30  4 = qty 15 x 0.05 =   0.75 USDC  run 1: DENY perTransactionCap — the money shot
...
  All scenarios match their target amounts.

Caps: 0.5/tx, 2/day, 10/month; escalate above 0.3.
```

If any line says `MISMATCH`, stop — the numbers on camera will not match the
script.

The seeder now tops up sales history itself, so this should not happen. Half of
every target amount comes from `units_sold_30d`, which the seeder originally only
read: as the 30-day window slid forward, old sales dropped out and scenarios
drifted (four days after a clean seed, `DEMO-FLT-003` and `DEMO-BRK-001` had both
fallen short). It now inserts the shortfall as a `DEMO-SEED-` invoice dated seven
days ago and clears those invoices at the start of the next run, so re-seeding is
idempotent and the demo plays the same on any date. Genuine sales are never
deleted — if real history *exceeds* a target, you still get a `MISMATCH`, which is
the honest answer, since a sold unit cannot be un-sold.

---

## 4. Start the app

```bash
# from the repo root
npm run dev:all
```

Wait for **both**:

```
✓ Ready in ~45s          →  http://localhost:3000
listening 5001
[db] Agent tables verified
[agent-scheduler] registered with cron "0 4 * * *".
```

> **Important:** the backend is `ts-node` with no watch mode. Any change to
> `.env` or to agent code requires a full restart — otherwise you are testing
> stale code. A restart also invalidates your browser session, so log in again.

> **The scheduler is live and it will run the agent on its own.** `AGENT_CRON`
> was `0 */6 * * *`, and it fired three unattended runs that spent 1.26 USDC
> before anyone noticed — every run in the table above with trigger `SCHEDULED`
> was the cron, not a human. Mid-recording that is fatal: the tick consumes the
> seeded scenarios, banks spend against the daily cap, and starts the 24-hour
> reorder cooldowns, so your take denies everything for reasons the story does
> not explain. It is now `0 4 * * *` — still genuinely scheduled and autonomous,
> which is the point being demonstrated, but outside any plausible recording
> window. If you narrate the schedule, say "daily", not "every six hours".
>
> If a take does go wrong for no visible reason, check the trigger column:
> `npx ts-node scripts/inspect-agent-runs.ts`.

Health check (should be `200` and `401`):

```bash
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/agent
curl -s -o /dev/null -w "%{http_code}\n" "http://localhost:5001/api/agent/runs?shopId=2"
```

`401` on the API is correct — the agent endpoints require authentication.

---

## 5. The recording — run 1

Log in, go to **`/agent`**.

### Beat 1 — establish that this is real (~20s)

Show the header: the wallet address with its copy button, the **live** USDC
balance, and the `BASE SEPOLIA · TESTNET` badge.

> "This is a real wallet on a public testnet. The balance is fetched live from
> Circle, not hardcoded."

### Beat 2 — hand over control (~10s)

Point at **Run Agent Now**. Emphasise that nothing after this click is scripted:
the model chooses the products, the quantities and the suppliers.

Click it. The run takes **30–90 seconds** — each payment waits for on-chain
confirmation. Do not cut this; the waiting is evidence.

### Beat 3 — narrate the timeline as it fills

The steps appear in order, colour-coded by type:

```
SCAN            10 low-stock items found
ANALYZE         sales velocity → recommended_qty = deficit + units_sold_30d
SELECT_SUPPLIER "Nile Auto Parts offers the lowest price and shortest lead time"
CREATE_PO       purchase order created in the ERP
POLICY_CHECK    ALLOW
PAYMENT         0.18 USDC  →  tx hash
```

> "It didn't guess the quantity — it pulled 30-day sales velocity. It didn't pick
> a supplier at random — it gave a reason, and that reason is in the audit log."

### Beat 4 — the escalation

Item 2 at 0.42 exceeds the 0.30 approval threshold.

> "The agent could have paid this. The policy says a human decides above 0.30, so
> it stopped and raised it."

Scroll to the **escalation panel** — it is sitting there, PENDING, with the rule
that triggered it.

### Beat 5 — the money shot

Item 3 at 0.75 exceeds the 0.50 per-transaction cap. **Expand the policy-check
table.** This is the most persuasive thing on screen and deserves the most time.

All eight rules are shown, each with observed value against its limit, and a
tick / escalate / cross:

```
agentEnabled            ✓  AGENT_ENABLED=true, policy.is_active=true
supplierAllowlist       ✓  supplier allowed, verified wallet on chain
perTransactionCap       ✗  observed 0.75   limit 0.50   ← blocked here
dailySpendCap           ✓  projected 0.93, limit 2.00
stockJustification      ✓  stock 4 below minimum 15
duplicateOrderCooldown  ✓  no prior paid order
circuitBreaker          ✓  run=1/3, today=1/10
humanApprovalThreshold  ⚑  0.75 above 0.30 — would escalate
```

(That is the engine's real evaluation order, `RULES` in `policyEngine.ts:222`.)

Note this item trips *two* rules — it is both over the per-transaction cap and
over the approval threshold. The result is **DENY, not ESCALATE**, and that
precedence is deliberate:

> A hard cap beats an escalation. Routing it to a human would let a person
> approve past a limit the policy defines as absolute.

> "Every rule runs, every time — even after one fails — so the audit log shows
> the complete picture, not just the first objection. And this check runs again
> server-side immediately before the transfer. If the model lied and called the
> payment tool anyway, the engine would still refuse."

### Beat 6 — on-chain proof

Click the explorer link on the paid item. It opens Base Sepolia's block explorer
at the real transaction.

> "Not a mock. A public blockchain, a real USDC transfer, from an AI agent that
> decided to make it."

**Expected end state for run 1:**

```
COMPLETED   scanned=10  pos=6  paid=3  escalated=1  spent=0.78
```

Six purchase orders, not five: the agent creates the sixth and *then* the policy
check denies it on `circuitBreaker`. That is the correct order — a PO is a draft
document, and drafting one costs nothing. Money only moves after the check
passes. Worth saying out loud if a judge notices the count.

The agent stops on its own once the third payment trips the per-run circuit
breaker — further items cannot be paid, so continuing would only repeat denials.

---

## 6. Scenario 4 — the daily cap (optional, needs 2 more runs)

Scenario 4 cannot appear in run 1: the per-run limit is 3 payments, so a single
run can spend at most 0.90 against a 2.00 daily cap.

Click **Run Agent Now** twice more. Cumulative spend walks to 1.98, and the final
item is denied on `dailySpendCap`: `1.98 + 0.30 > 2.00`.

**Be aware of the noise:** runs 2 and 3 re-scan the same ten products, because a
purchase order does not raise stock until goods are received. Items already paid
are denied on `duplicateOrderCooldown` and the escalated item may be raised again.
That is honest behaviour, but it is visually repetitive.

**Recommendation:** record run 1 as the main take. If you want scenario 4, record
runs 2 and 3 separately and cut to just the final denial, or narrate the cooldown
denials as a feature — the agent refusing to double-order is a real safety
property worth showing.

---

## 7. Verification commands

Useful to have run *before* recording so you can state facts confidently, and to
show a judge who asks for proof outside the UI.

**Wallet balances, straight from the chain — not from Circle's index:**

```bash
cd backend && node -e "
const https=require('https');
const A='0x05d2f7873a4e36abee49c98d371444b4ff18bbf2';
const U='0x036CbD53842c5426634e7929541eC2318f3dCF7e';
const rpc=(m,p)=>new Promise((res,rej)=>{const b=JSON.stringify({jsonrpc:'2.0',id:1,method:m,params:p});
const r=https.request({host:'sepolia.base.org',path:'/',method:'POST',headers:{'content-type':'application/json','content-length':Buffer.byteLength(b)}},x=>{let d='';x.on('data',c=>d+=c);x.on('end',()=>res(JSON.parse(d).result))});r.on('error',rej);r.write(b);r.end();});
(async()=>{
 const e=await rpc('eth_getBalance',[A,'latest']);
 const u=await rpc('eth_call',[{to:U,data:'0x70a08231'+A.slice(2).padStart(64,'0')},'latest']);
 console.log('ETH :',Number(BigInt(e))/1e18);
 console.log('USDC:',Number(BigInt(u))/1e6);
})();"
```

**What the agent actually did (reads the database, not the log):**

```bash
cd backend && npx ts-node scripts/inspect-agent-runs.ts
cd backend && npx ts-node scripts/inspect-agent-runs.ts --run=6
```

**Confirm gas is sponsored** (sends 0.000001 USDC to the wallet itself, so
nothing is lost):

```bash
cd backend && npx ts-node scripts/check-gas-sponsorship.ts
```

Proven result: transaction confirmed, `gasUsed 306993`, wallet ETH balance still
`0`. Circle's Gas Station settles it. This is worth knowing because
`estimateFee` quotes a network fee in ETH and looks alarming — it reports what
the network charges, not who pays.

---

## 8. Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Run ends `FAILED`, "stopped at the N-turn limit" | Turn budget too low. Each item costs ~5 turns; 10 items need ~50. | `AGENT_MAX_TURNS=60` in `backend/.env`, then **restart the backend**. |
| `paid=0`, everything denied | Daily spend already banked, or products in cooldown. | Run the reset in §3. |
| Agent stops after 2–3 items | Prompt ambiguity between "stop this item" and "stop the cycle". | Already fixed. If it recurs, check `AGENT_SYSTEM_PROMPT` in `agent/tools/geminiTools.ts`. |
| Changes to `.env` or agent code have no effect | `ts-node` has no watch mode. | Full restart of `npm run dev:all`. |
| `Run Agent Now` returns 401 | Session invalidated by the restart. | Log in again. |
| Faucet USDC never arrives | Faucet defaulted to Ethereum Sepolia. | Re-request with **Base Sepolia** selected. |
| Payment shows `UNKNOWN` | Run ended before the transfer settled. | Not a double-spend risk — one payment row exists per PO, and retries reuse its idempotency key. Check the hash on the explorer. |
| A run you did not start appears in the list | The cron fired. Trigger column says `SCHEDULED`. | See §4. `AGENT_CRON` is now `0 4 * * *`; reset and re-seed before recording. |
| Seeder reports `MISMATCH` on a scenario | Real sales history exceeds the scenario's target, so the top-up cannot correct it downward. | Lower that scenario's `stock` in `DEMO_SCENARIOS`, or record the amount the seeder actually prints. |
| Frontend starts on port 3001 | A previous `npm run dev:all` did not release 3000. | Kill the orphan, then restart: `Get-NetTCPConnection -LocalPort 3000 -State Listen`, `Stop-Process -Id <pid> -Force`. Check 5001 too. |

Known noise in the backend log, all pre-existing and unrelated to the agent:
`ER_DUP_FIELDNAME` / `ER_DUP_KEYNAME` (idempotent ALTERs, by design),
`only_full_group_by` and `bi_agg.branch_stock` errors from dashboard queries.
Judge backend health by `startup error` count and `✅ Tables verified`, not by
the presence of error objects.

---

## 9. Questions a judge will ask

**"Could the AI just pay itself anything?"**
No. `execute_usdc_payment` re-evaluates the full policy server-side immediately
before the transfer, ignoring whatever the model claims a previous check returned.
The engine is pure and deterministic — no I/O, integer micro-USDC comparisons,
fail-closed. The model can request; only the engine releases.

**"What if it pays twice?"**
One `agent_payments` row exists per purchase order, ever. A retry reuses that row
and its idempotency key, so Circle deduplicates it. A PO that is already paid is
refused with the existing hash.

**"What if the LLM goes haywire?"**
Three independent brakes: per-transaction cap, daily and monthly caps, and a
circuit breaker limiting payments per run and per day. Plus a kill switch that
deactivates the policy — and because rule 1 requires both the policy and
`AGENT_ENABLED`, the environment flag stays outside HTTP control entirely.

The eight rules, all of which run on every check even after one fails:
`agentEnabled`, `supplierAllowlist`, `perTransactionCap`, `dailySpendCap`,
`humanApprovalThreshold`, `stockJustification`, `duplicateOrderCooldown`,
`circuitBreaker`.

**"Is this really on-chain?"**
Yes — click the explorer link. Base Sepolia, real USDC contract
`0x036CbD53842c5426634e7929541eC2318f3dCF7e`, real confirmations.

**"Why so small?"**
See §1. Scaled 1/1000 so it is genuinely on-chain rather than simulated.

---

## 10. Pre-flight checklist

- [ ] MySQL running
- [ ] USDC balance ≥ 1.00 (§7)
- [ ] Reset + reseed done, all ten scenarios report match (§3)
- [ ] `npm run dev:all` up, backend restarted since the last code/env change
- [ ] Logged in, `/agent` loads, balance shows in the header
- [ ] Explorer link opens correctly (test with an earlier hash)
- [ ] Screen recorder capturing the browser at readable resolution
- [ ] You can explain the 1/1000 scaling in one sentence
