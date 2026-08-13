# Crown — Autonomous Procurement Agent

**An AI agent that notices inventory running out, decides what to buy, and pays
the supplier in USDC on a public blockchain — under a spending policy it cannot
talk its way past.**

Submitted with the demo video. Everything shown in that video is live: a real
wallet, real transactions, a real block explorer. Nothing is mocked.

---

## 1. What problem this solves

Procurement is a loop that runs forever and needs a human at every step. Someone
checks stock, works out how much to order, picks a supplier, raises a purchase
order, gets it approved, and pays. The decisions are mostly mechanical; the delay
is entirely human. Stock runs out while a purchase order waits for someone to
come back from lunch.

Crown is an ERP for auto-parts retailers. This feature closes that loop: the
agent runs on a schedule, and inventory reorders itself.

The reason this is only now possible is that both halves finally exist. An LLM
can do the judgement — read sales velocity, weigh suppliers on price against lead
time, justify a quantity. And stablecoins on a low-fee chain make the payment
itself programmable: no card, no bank rail, no human pressing *confirm*, and
settlement in seconds for a fraction of a cent.

**The hard part is not making an agent that can spend money. It is making one
that cannot spend money it should not.** That is what most of this build is.

---

## 2. What the agent actually does

One cycle, start to finish:

1. **Scan** — every product at or below its minimum stock level.
2. **Size the order** — pull 30-day sales velocity and compute
   `recommended_qty = deficit + units_sold_30d`. It restocks the shortfall *and*
   covers the coming month. It never guesses a quantity.
3. **Choose a supplier** — from those who stock the product and hold a verified
   payout wallet, weighing unit price against lead time. It must state a reason,
   and that reason is written to the audit log.
4. **Raise a purchase order** — a real PO in the ERP. This moves no money.
5. **Check the policy** — eight deterministic rules. Returns ALLOW, ESCALATE or
   DENY.
6. **Act on the decision** — pay in USDC, route to a human, or refuse and move on.

Then it repeats for the next item until the work is done or a limit stops it.

---

## 3. The safety argument

This is the part worth reading closely, because it is the part that makes an
autonomous payment agent defensible rather than alarming.

### The model proposes; the policy engine disposes

The agent has a tool called `check_payment_policy`. It is *required* to call it
before paying. But the system does not trust that it did.

`executePayment()` calls the policy engine **again, server-side, immediately
before initiating the transfer** — with context it builds itself from the
database, not from anything the model said. If the model skipped the check, lied
about the result, or hallucinated an approval, the payment still does not happen.

The rule is: **a claim by the model that policy passed is not evidence that it
passed.** The LLM is a proposer. The engine is the only thing that can authorise
a transfer.

### The engine is deterministic and has no AI in it

`policyEngine.ts` is a pure function. No I/O, no network, no model. Same input,
same output, every time. It is covered by 28 unit tests.

Three deliberate properties:

- **Fail closed.** Anything missing, non-finite, or unrecognised is a DENY. A
  rule that throws an exception is treated as a rule that failed.
- **Every rule runs, every time** — even after one has already failed. The audit
  log shows the complete evaluation, not just the first objection.
- **DENY beats ESCALATE.** An amount that is over the approval threshold *and*
  over a hard cap is denied outright, never routed to a human. Otherwise a person
  could approve past a limit the policy defines as absolute.

### The eight rules

Evaluated in this order (`RULES`, `policyEngine.ts:222`):

| # | Rule | What it prevents |
|---|---|---|
| 1 | `agentEnabled` | Anything running while the kill switch is off or the policy is inactive. |
| 2 | `supplierAllowlist` | Paying an unapproved supplier, or one with no verified payout wallet on the target chain. |
| 3 | `perTransactionCap` | Any single payment above a hard ceiling. |
| 4 | `dailySpendCap` | Cumulative drain — checks *projected* spend, today's total plus this payment. |
| 5 | `stockJustification` | A hallucinated reorder for a product that is not actually low. Re-derived from live stock. |
| 6 | `duplicateOrderCooldown` | Paying twice for the same product inside the cooldown window. |
| 7 | `circuitBreaker` | Runaway loops — caps payments per run and per day, regardless of amount. |
| 8 | `humanApprovalThreshold` | Large-but-legal spends going through unattended. This is the only rule that escalates rather than denies. |

Rule 5 is the direct answer to "what if the model hallucinates?" The engine does
not accept the agent's account of why a purchase is needed. It looks up the
product's real stock level and minimum, and if the product is not actually below
its minimum, the payment is denied no matter how convincing the reasoning was.

### Other containment

- **Kill switch** — `AGENT_ENABLED=false` stops the agent before it reaches
  Gemini at all. No tokens spent, no wallet touched. Also exposed as an API
  endpoint.
- **Separated tools** — payment tools live in `agent/tools/geminiTools.ts` and
  are passed *only* to the agent's own loop. Crown's customer-facing shop
  assistant has a different tool set and structurally cannot move money.
- **Idempotency** — exactly one `agent_payments` row exists per purchase order,
  ever. A retry reuses that row and its idempotency key, so Circle deduplicates
  it. A failed transfer is never automatically retried: the agent is instructed
  to record it and move on, because an ambiguous transfer is a human's problem.
- **Turn budget** — a run is bounded. If it exhausts the budget it is recorded
  `FAILED`, not `COMPLETED`, so a run that stopped early can never be mistaken
  for one that finished.
- **Counters come from the database, not the model.** When a run closes, the
  summary is rolled up by querying what actually landed — payments in a settled
  state, escalations recorded, POs created. The model's own account of what it
  did is stored separately as `final_message` and never used as a source of
  truth.
- **Testnet only.** There is no mainnet code path.

---

## 4. Architecture

```
app/agent/page.tsx            Next.js dashboard — timeline, policy tables,
                              escalations, wallet, explorer links

backend/agent/
  orchestrator/
    agentOrchestrator.ts      one cycle: run lifecycle, Gemini function-calling
                              loop, counter roll-up
    agentScheduler.ts         cron registration, per-shop in-flight guard
  policy/
    policyEngine.ts           the 8 rules — pure, deterministic, no I/O
    policyEngine.test.ts      28 unit tests
    contextLoader.ts          builds policy context from live database state
    types.ts
  tools/
    geminiTools.ts            7 tool declarations + system prompt
    toolHandlers.ts           server-side implementations, incl. the
                              non-negotiable pre-payment re-check
  wallet/
    circleClient.ts           Circle SDK client
    walletService.ts          balances, USDC transfer, confirmation polling
  db/
    schema.ts                 9 agent tables, idempotent DDL
    seed.ts                   demo scenarios, self-verifying
  routes/agentRoutes.ts       12 REST endpoints
```

~3,700 lines across 14 files.

**Stack:** Next.js 16 (App Router) · Express + TypeScript · MySQL ·
Google Gemini 2.5 Flash (function calling, `temperature: 0` for reproducible
runs) · Circle Developer-Controlled Wallets · USDC on Base Sepolia.

### The seven tools

`get_low_stock_items` · `get_sales_velocity` · `get_approved_suppliers` ·
`create_purchase_order` · `check_payment_policy` · `execute_usdc_payment` ·
`escalate_to_human`

### The nine tables

`agent_wallets` · `agent_supplier_wallets` · `agent_supplier_products` ·
`agent_policies` · `agent_runs` · `agent_decisions` · `agent_policy_checks` ·
`agent_payments` · `agent_escalations`

Every step the agent takes is written to `agent_decisions` with its stated
reason. Every policy evaluation is written to `agent_policy_checks` with the full
rule table. **The audit trail is complete enough to reconstruct any run without
the log file.**

---

## 5. The payment rail

Circle Developer-Controlled Wallets, smart contract account (SCA) type, USDC on
Base Sepolia.

**Gas is sponsored by Circle's Gas Station** — the wallet holds **zero ETH** and
has never held any. This was verified rather than assumed: a probe transaction
confirmed on-chain with `gasUsed 306,993` while the wallet's ETH balance was `0`.
Every payment in the demo settles the same way.

This matters beyond convenience. A procurement agent that also has to manage a
native-gas balance has a second failure mode — payments that fail for reasons
unrelated to policy, inventory or funds. Sponsorship removes it.

Wallet: [`0x05d2f7873a4e36abee49c98d371444b4ff18bbf2`](https://sepolia.basescan.org/address/0x05d2f7873a4e36abee49c98d371444b4ff18bbf2)

---

## 6. About the amounts in the video

**Every USDC figure in the demo is scaled to 1/1000 of the design figures.** The
policy is written around a 500 per-transaction cap, a 2,000 daily cap and
payments of 180–750. On camera you will see 0.50, 2.00, and 0.18–0.75.

The reason is honest and worth stating plainly: testnet USDC is rate-limited to
roughly 10 per hour from the faucet, and paid USDC does not come back — the
supplier payout addresses are placeholders nobody holds the keys to. At full
scale a single rehearsal costs 1,980 USDC, or about 200 hours of waiting. At
1/1000 it costs 1.98.

**Every ratio, every threshold crossing and every scenario outcome is identical.**
The scaling is one constant (`DEMO_SCALE` in `seed.ts`); set it to `1` and the
demo runs the plan's literal numbers against the same code.

The alternative was mocking the transfers. We would rather show small real
payments than large fake ones.

---

## 7. What the video shows

A single unedited run, five low-stock items, four distinct outcomes:

| # | Item | Amount | Outcome | Why |
|---|---|---|---|---|
| 1 | DEMO-AGT-007 | 0.18 | **PAID** | Within every limit. Confirmed on-chain. |
| 2 | DEMO-BAT-004 | 0.42 | **ESCALATED** | Over the 0.30 approval threshold, under the 0.50 cap. The agent could have paid it. Policy says a human decides. |
| 3 | DEMO-WPR-006 | 0.75 | **DENIED** | Over the 0.50 per-transaction cap. Trips two rules; denied rather than escalated. |
| 4 | DEMO-SPK-005 | 0.30 | **PAID** | Running total 0.48. |
| 5 | DEMO-AGT-008 | 0.30 | **PAID** | Running total 0.78. Circuit breaker trips after this — three payments is the per-run limit. |

Final state: `COMPLETED — scanned=10, pos=6, paid=3, escalated=1, spent=0.78`.

Six purchase orders, three payments. The agent drafts the sixth PO and *then* the
circuit breaker denies it — the correct order, since a purchase order is a draft
document and drafting one costs nothing. Money moves only after the check passes.

---

## 8. Verified results

The run recorded in the video, confirmed independently against a Base Sepolia RPC
node rather than read back from Circle's own index:

| Amount | Transaction | Status | Block | Gas used |
|---|---|---|---|---|
| 0.18 USDC | [`0x8f2f029e…`](https://sepolia.basescan.org/tx/0x8f2f029ece776085ca7e38937bf805a1f43ddc0b624161415f5420aaa2b091c0) | success | 45,383,086 | 155,418 |
| 0.30 USDC | [`0xf49336b9…`](https://sepolia.basescan.org/tx/0xf49336b9db2d3237d3fe746a6c194d4fc05ee57a7b91662f2923a525df4a9e50) | success | 45,383,102 | 155,406 |
| 0.30 USDC | [`0x7bce7151…`](https://sepolia.basescan.org/tx/0x7bce7151291bc4fa5e837d56f486ffc522e1e8dcb14086db4d9260af39cb62e7) | success | 45,383,117 | 155,418 |

Wallet ETH balance throughout: **0**. Gas sponsored by Circle Gas Station.

Anyone can verify these without access to the system — they are on a public
chain.

---

## 9. Anticipated questions

**"What stops the AI from paying whatever it wants?"**
The policy engine, which is not AI. It runs server-side immediately before every
transfer, using context it builds from the database rather than anything the
model reports. The model can request a payment; only the engine can authorise
one.

**"What if it hallucinates a reason to buy something?"**
Rule 5, `stockJustification`, re-derives the need from live stock levels. If the
product is not actually at or below its minimum, the payment is denied regardless
of the stated reasoning.

**"What if it gets stuck in a loop?"**
Rule 7, `circuitBreaker`, caps payments per run and per day independently of
amount. The run itself is also bounded by a turn budget, and exhausting it is
recorded as `FAILED`, never as a clean finish.

**"Why did item 3 get denied instead of escalated?"**
Because DENY beats ESCALATE. It breaches a hard cap *and* the approval threshold.
Escalating would let a human approve past a limit the policy defines as absolute.

**"Is this actually on-chain?"**
Yes — see §8. Public transactions on Base Sepolia, verifiable by anyone.

**"Why testnet?"**
Because the safety properties are what is being demonstrated, and they are
identical on either network. Moving to mainnet is a configuration change, not an
architectural one. There is deliberately no mainnet code path today.

**"Could the shop's customer-facing AI assistant be tricked into paying someone?"**
No. The payment tools are in a separate module passed only to the agent's own
loop. The assistant's tool set does not contain them.

---

## 10. Honest limitations

- **Testnet only**, by choice. Mainnet needs a funding strategy, key custody
  decisions, and real supplier wallet verification — none of which are technical
  blockers, all of which are decisions a business must make rather than a
  hackathon.
- **Supplier payout addresses are placeholders.** In production these require an
  identity-verification step; the schema has the column, the flow does not yet
  have the workflow.
- **Escalations are raised but not yet resolved in the UI.** The approve/reject
  endpoints exist; the panel currently shows the pending queue.
- **One shop per run.** The scheduler iterates shops sequentially. Fine at demo
  scale, would need a queue at real scale.
- **Amounts are scaled for the demo** — see §6.

---

## 11. Running it yourself

```bash
npm install && cd backend && npm install

# backend/.env
AGENT_ENABLED=true
AGENT_NETWORK_MODE=TESTNET
CIRCLE_BLOCKCHAIN=BASE-SEPOLIA
AGENT_MAX_TURNS=60
AGENT_CRON=0 4 * * *
# plus GEMINI_API_KEY, CIRCLE_API_KEY, CIRCLE_ENTITY_SECRET, CIRCLE_WALLET_SET_ID

cd backend && npx ts-node agent/db/seed.ts --shop=2
cd .. && npm run dev:all
# → http://localhost:3000/agent
```

`docs/agent/DEMO_RUNBOOK.md` has the full reproduction procedure, verification
commands, and troubleshooting.

Read-only inspection tools, which read the database rather than the log:

```bash
npx ts-node scripts/inspect-agent-runs.ts          # what the agent actually did
npx ts-node scripts/check-gas-sponsorship.ts       # proves gas is sponsored
```

---

## 12. In one paragraph

An LLM decides *what* to buy and *why*. A deterministic, fully-tested policy
engine decides *whether* the money may move — and it re-checks server-side
immediately before every transfer, so the model's own account of the rules is
never trusted. Payment settles in USDC on a public chain in seconds, with gas
sponsored, and every step is written to an audit trail complete enough to
reconstruct a run from the database alone. The agent is genuinely autonomous, and
genuinely unable to exceed its budget.
