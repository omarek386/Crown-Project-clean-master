# Spec Kit Runbook — Crown Autonomous Purchasing Agent

Companion to `CROWN_AGENTIC_PAYMENTS_PLAN.md`. That file is the **reference
document**; this file is the **operating procedure**. Every fenced block below is
meant to be copy-pasted into Claude Code as-is, in order.

---

## 0. What Spec Kit is, in 30 seconds

GitHub's Spec Kit is a toolkit for Spec-Driven Development. Instead of prompting
your agent ad-hoc, you produce a chain of markdown artifacts — constitution →
spec → plan → tasks → implementation — where each one feeds the next. It installs
a `specify` CLI plus a set of `/speckit.*` slash commands into your agent.

The reason it matters for *this* project specifically: you are building a system
that spends money autonomously, alone, in 12 days. Spec Kit's value here is that
the **constitution** becomes a set of safety rules the agent re-reads at every
phase, and `/speckit.analyze` catches gaps between spec and tasks before you
implement. That is worth the ~90 minutes of setup overhead.

---

## 1. Install

Requires Python 3.11+, Git, and [uv](https://docs.astral.sh/uv/).

```bash
# 1. Install uv if you don't have it (Windows PowerShell)
powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"

# 2. Check the latest release tag first at
#    https://github.com/github/spec-kit/releases
uv tool install specify-cli --from git+https://github.com/github/spec-kit.git@vX.Y.Z

# 3. Verify
specify self check
```

## 2. Initialise inside the existing Crown repo

Crown is **brownfield** — an existing Express app. Do not create a new project.

```bash
cd path/to/crown-services
git checkout -b feat/agentic-payments      # branch BEFORE initialising
specify init . --force --integration claude
```

`--force` merges into a non-empty directory. `--integration claude` installs the
slash commands into `.claude/commands/`.

Then copy the reference plan into the repo so Spec Kit can read it:

```bash
mkdir -p docs/agent
cp CROWN_AGENTIC_PAYMENTS_PLAN.md docs/agent/reference-plan.md
```

Open Claude Code in the repo. You should see `/speckit.constitution`,
`/speckit.specify`, `/speckit.plan`, `/speckit.tasks`, `/speckit.implement`.
If you don't, the init didn't take — rerun step 2.

---

## 3. Phase 1 — `/speckit.constitution`

This writes `.specify/memory/constitution.md`, which every later phase must obey.
For a system that moves money, this is the highest-leverage prompt in the whole
workflow. Be strict here.

```
/speckit.constitution Create the governing principles for an autonomous payment
feature inside an existing Node.js/Express ERP called Crown Services.

NON-NEGOTIABLE SAFETY PRINCIPLES:
1. TESTNET ONLY. No code path may target a mainnet blockchain or move real funds.
   The application must refuse to start if the network mode is not TESTNET.
2. SECRETS ARE NEVER IN CODE. API keys and entity secrets live only in
   environment variables, are never logged, never committed, and are redacted
   from all error output.
3. DETERMINISTIC AUTHORITY. Spending decisions are made by a pure, deterministic
   policy engine — never by an LLM. The LLM may propose an action; only the
   policy engine may authorise it. Any payment function must re-evaluate policy
   server-side immediately before execution, regardless of what the LLM claims.
4. FAIL CLOSED. Any error, timeout, missing data, or unknown state in the policy
   path results in denial, never in approval.
5. EXACTLY ONCE. Every payment carries a unique idempotency key enforced by a
   UNIQUE database constraint. Retries must never produce a second transfer.
6. APPEND-ONLY AUDIT. Decision logs and policy check records are never updated
   or deleted. Every autonomous action is traceable to its inputs, its reasoning,
   and its on-chain transaction hash.
7. HUMAN OVERRIDE. A global kill switch halts all autonomous spending
   immediately, and is checked before every payment.

ENGINEERING PRINCIPLES:
8. BROWNFIELD RESPECT. This is an additive feature. Do not refactor, rename, or
   restructure existing Crown modules. New code lives in its own directory and
   integrates through the existing service layer.
9. TEST THE RULES. Every policy rule requires both a passing and a failing unit
   test before it is considered done.
10. DELIVERABLE DEADLINE. This feature ships by 15 August 2026. When a choice
    exists between a simpler approach that demonstrably works and a more general
    one that might, choose the simpler one and record the trade-off.

GOVERNANCE: Any task, plan, or implementation that conflicts with principles 1-7
must be rejected outright and flagged to the developer, not worked around.
```

> After it writes the file, **read it yourself**. If any of the seven safety
> principles came out vague, fix them by hand. This file is your seatbelt.

---

## 4. Phase 2 — `/speckit.specify`

**Rule: the what and the why. No tech stack, no table names, no SDK names.**
Resist the urge to paste the reference plan here — that is the *how*, and it
belongs in `/speckit.plan`. Mixing them produces a muddy spec.

```
/speckit.specify Build an autonomous procurement agent inside Crown Services, our
ERP. Today, when stock runs low, a human must notice the alert, choose a
supplier, create a purchase order, and manually authorise payment. This feature
removes the human from that loop for routine, low-value restocking, while keeping
them firmly in control of the boundaries.

WHY: Routine restocking is repetitive, delay-prone, and consumes staff attention
that should go to exceptions. An agent that can complete the cycle end to end —
including settling payment — turns procurement from a queue of pending approvals
into a background process. But an agent that can spend money without limits is a
liability, so the mandate must be explicit, enforced, and auditable.

USER STORY 1 (Priority P1) — Autonomous restock detection and ordering.
As a business owner, I want the agent to detect products below their minimum
stock level, size the reorder from recent sales velocity rather than guessing,
choose an approved supplier with a stated reason, and create a purchase order —
so that restocking happens without me watching the dashboard.

USER STORY 2 (Priority P1) — Enforced spending mandate.
As a business owner, I want every proposed payment evaluated against a spending
policy I control — per-transaction cap, daily cap, monthly cap, approved supplier
list, reorder cooldown, and a maximum number of payments per run and per day — so
that the agent physically cannot exceed the authority I granted it. When a rule
blocks a payment, I want to see exactly which rule, what value it observed, and
what limit it compared against. The agent must not attempt to circumvent a
denial, including by splitting an order into smaller ones.

USER STORY 3 (Priority P1) — Autonomous settlement.
As a business owner, I want the agent to settle an approved purchase order by
transferring stablecoin to the supplier's verified payout address with no human
approval step, and to record the resulting transaction identifier so I can verify
the payment independently on a public ledger.

USER STORY 4 (Priority P1) — Full decision transparency.
As a business owner, I want an append-only log of every step the agent took —
what it observed, what it decided, why, how long it took, and the resulting
transaction reference — presented as a readable timeline, so I can audit any
autonomous action after the fact.

USER STORY 5 (Priority P2) — Escalation instead of refusal.
As a business owner, I want orders that exceed a defined approval threshold — but
that are otherwise legitimate — routed to me for a decision rather than simply
rejected, so that the agent degrades gracefully at the edge of its mandate
instead of stalling.

USER STORY 6 (Priority P2) — Operational control.
As a business owner, I want a single control that immediately halts all
autonomous spending, and an admin interface to adjust the policy limits, so I can
intervene without a code deployment.

SUCCESS CRITERIA:
- A single agent run can produce all four outcomes: a completed payment, an
  escalation, a hard denial with a cited rule, and a denial caused by cumulative
  daily spend.
- Triggering the same run twice never results in a duplicate payment.
- With the kill switch off, a run completes without touching the payment system.
- Every payment in the log links to an independently verifiable ledger record.
- A full run finishes in under 90 seconds.

EXPLICITLY OUT OF SCOPE: real money, production networks, multi-currency
settlement, supplier onboarding flows, and any change to existing Crown
inventory, supplier, or purchase order modules beyond reading from them.
```

This creates a branch (e.g. `001-autonomous-procurement-agent`) and
`specs/001-.../spec.md`.

---

## 5. Phase 3 — `/speckit.clarify`

Run it. It will ask you sequential questions and record the answers in the spec.

```
/speckit.clarify
```

**Answers to have ready** — these come from decisions already made in the
reference plan, so you can answer fast and consistently:

| Likely question | Your answer |
|---|---|
| Which blockchain network? | Base Sepolia testnet, with Arc Testnet as documented fallback |
| Which stablecoin? | USDC |
| Who custodies the wallet keys? | The application, via Circle developer-controlled wallets |
| What triggers a run? | Scheduled every 6 hours, plus a manual admin trigger |
| What are the default limits? | 500 per transaction, 2000 daily, 10000 monthly, escalate above 300, 3 payments per run, 10 per day |
| Reorder cooldown? | 24 hours per product |
| Who may change the policy? | Admin role only |
| What happens to a failed transfer? | Recorded with failure reason; no retry without a new idempotency key and a fresh policy evaluation |
| Multi-currency? | Out of scope — convert PO total to USDC at order time and store both |
| Does the agent need supplier approval before paying? | No. Suppliers are pre-verified with a verified payout address; unverified suppliers are ineligible |

After it finishes, ask it to self-check:

```
Read the Review & Acceptance Checklist in the spec and tick each item that the
spec genuinely satisfies. Leave unticked anything it does not. Do not tick
items optimistically — list what is still missing.
```

---

## 6. Phase 4 — `/speckit.plan`

Now the tech stack. This is where the reference plan finally comes in.

```
/speckit.plan Implement this inside the existing Crown Services codebase:
Node.js + Express backend, MySQL database, Gemini API with function calling for
the agent loop.

IMPORTANT: read docs/agent/reference-plan.md in full before producing the plan.
It contains the agreed MySQL schema, the Circle SDK integration details, the
eight policy rules, the Gemini tool declarations, and the module layout. Treat it
as binding on technical decisions unless it conflicts with the constitution, in
which case the constitution wins and you must flag the conflict to me.

Key technical constraints:
- Payments use Circle developer-controlled wallets via the
  @circle-fin/developer-controlled-wallets Node SDK. Do not write raw web3 code
  and do not use ethers or viem for the transfer path.
- Account type SCA on Base Sepolia with Circle Gas Station so the wallet needs
  only USDC and no native gas token. Keep the chain and account type in
  environment variables so switching to Arc Testnet with EOA is a config change.
- Never hardcode the USDC contract address. Resolve the token address at runtime
  from the wallet balance endpoint.
- Balances come from getWalletTokenBalance. getWallet and getWallets never return
  balance data.
- Transfers are asynchronous. Persist the Circle transaction id before polling
  begins, then poll to a terminal state of COMPLETE, FAILED, DENIED, or CANCELLED.
- The policy engine is a pure module with no LLM calls, no network calls, and no
  side effects. It returns a structured result per rule — rule name, passed,
  observed value, limit, and a human-readable reason — and evaluates every rule
  even after the first failure, so the full evaluation table can be displayed.
- Gemini runs at temperature 0 with a bounded turn limit.
- New code lives under src/agent/. Do not modify existing Crown modules; read
  from them through their existing service interfaces.

Before writing the plan, use the Circle skills plugin and the Circle MCP server
to verify current SDK method signatures rather than relying on memory. If any
method name in the reference plan does not match the live SDK, correct it in the
plan and tell me what changed.
```

Then audit the plan before moving on:

```
Audit the implementation plan and its detail files against
.specify/memory/constitution.md. For each of the seven safety principles, point
to the specific place in the plan that enforces it. If a principle is not
enforced anywhere, say so plainly rather than assuming it is implied. Also flag
anything over-engineered for a 10-day build.
```

---

## 7. Phase 5 — `/speckit.checklist`

Cheap and worth it for a money-moving feature.

```
/speckit.checklist Generate a security and correctness checklist for the
autonomous payment path specifically: secret handling, idempotency, testnet
enforcement, fail-closed behaviour, kill switch coverage, audit log
immutability, and the server-side policy re-evaluation before transfer.
```

---

## 8. Phase 6 — `/speckit.tasks`

```
/speckit.tasks
```

Produces `tasks.md` grouped by user story with dependency ordering and `[P]`
parallel markers. Then reorder for your reality:

```
Reorder the tasks so that the earliest possible milestone is a standalone script
that sends one USDC transfer on testnet and prints a transaction hash, before any
LLM or policy code exists. That single result de-risks the whole build, so it
must come first. Also confirm every policy rule has both a passing and a failing
test task.
```

---

## 9. Phase 7 — `/speckit.analyze`

Do not skip this one. It cross-checks constitution, spec, plan, and tasks for
gaps and contradictions — which is exactly the failure mode of a solo build under
time pressure.

```
/speckit.analyze
```

Fix whatever it reports before implementing.

---

## 10. Phase 8 — `/speckit.implement`, one story at a time

**Do not run a bare `/speckit.implement` and walk away.** It will attempt the
entire feature in one pass, and the part that touches money is the part you least
want unattended. Scope each invocation:

```
/speckit.implement Implement only User Story 1 (autonomous restock detection and
ordering) plus its database migrations. Stop before any payment or policy code.
Report what you completed and what you deliberately left out.
```

Then, in order, each as its own invocation:

```
/speckit.implement Implement only the policy engine and its eight rules, with
unit tests. No LLM integration, no payment execution.
```
```
/speckit.implement Implement only the Circle wallet service and the bootstrap
script. Verify against the live SDK signatures before writing the code.
```
```
/speckit.implement Implement only the Gemini tool declarations, tool handlers,
and the audit logger.
```
```
/speckit.implement Implement only the orchestrator loop and the scheduler.
```
```
/speckit.implement Implement only the REST endpoints and the escalation
approve/reject flow.
```
```
/speckit.implement Implement only the Agent Log UI.
```

Commit after each one. Run the tests after each one. If a step goes sideways you
lose an hour, not the week.

---

## 11. Mapping to the 12-day schedule

| Day | Spec Kit phase |
|---|---|
| Aug 5 | [OMAR] Circle prerequisites. Install Spec Kit. `specify init .` Phases 1–3 (constitution, specify, clarify). |
| Aug 6 | Phases 4–7 (plan, checklist, tasks, analyze). Migrations implemented. |
| Aug 7 | Wallet service + bootstrap. **Milestone: one real tx hash.** |
| Aug 8 | Policy engine + tests. |
| Aug 9 | Gemini tools + audit logger. |
| Aug 10 | Orchestrator. First full autonomous run. |
| Aug 11 | REST + escalation flow. |
| Aug 12 | Agent Log UI. |
| Aug 13 | Seed the four demo scenarios. Repeat until deterministic. |
| Aug 14 | Record demo. Write submission. |
| Aug 15 | Buffer. Submit. |

Phases 1–7 cost you roughly one day. You get it back on Day 10 when the
orchestrator has an unambiguous contract to build against.

---

## 12. Two honest caveats

**Spec Kit assumes greenfield.** In a brownfield repo it will occasionally
propose structures that duplicate what Crown already has. Whenever you see that,
push back explicitly — the constitution's principle 8 gives you the language:
*"This violates principle 8. Read the existing module and integrate with it."*

**The `/speckit.*` workflow adds a day of overhead.** If Day 7 arrives and you do
not yet have a working transaction hash, abandon the remaining ceremony and
implement straight from `CROWN_AGENTIC_PAYMENTS_PLAN.md`. A shipped demo with a
messy commit history beats an immaculate spec with nothing running. The artifacts
are a means, not the deliverable.

---

## Sources

- [github/spec-kit](https://github.com/github/spec-kit)
- [Spec Kit documentation](https://github.github.io/spec-kit/)
- [Slash commands reference](https://deepwiki.com/github/spec-kit/5-slash-commands-reference)
- [Spec-Driven Development with GitHub Spec Kit — Microsoft Developer Blog](https://developer.microsoft.com/blog/spec-driven-development-spec-kit/)
