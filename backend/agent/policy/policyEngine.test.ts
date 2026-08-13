/**
 * Policy engine tests. No framework — the repo has none, and the engine is pure,
 * so plain assertions are enough.
 *
 *   cd backend && npx ts-node agent/policy/policyEngine.test.ts
 *
 * Exits non-zero if anything fails.
 */
import assert from 'assert';
import { evaluate } from './policyEngine';
import { AgentPolicy, PolicyContext } from './types';

const basePolicy: AgentPolicy = {
  id: 1,
  shopId: 2,
  isActive: true,
  perTransactionCapUsdc: 500,
  dailyCapUsdc: 2000,
  monthlyCapUsdc: 10000,
  humanApprovalAboveUsdc: 300,
  allowedSupplierIds: [],
  allowedProductIds: null,
  reorderCooldownHours: 24,
  maxPaymentsPerRun: 3,
  maxPaymentsPerDay: 10,
  activeHoursStart: null,
  activeHoursEnd: null,
};

/** A context that passes every rule. Each test overrides one thing. */
function ctx(overrides: Partial<PolicyContext> = {}): PolicyContext {
  return {
    policy: basePolicy,
    agentEnabled: true,
    supplierId: 7,
    productId: 13,
    amountUsdc: 200,
    supplierHasVerifiedWallet: true,
    currentStock: 4,
    minStockLevel: 10,
    spentTodayUsdc: 0,
    paymentsToday: 0,
    paymentsThisRun: 0,
    hoursSinceLastPaidOrderForProduct: null,
    ...overrides,
  };
}

function withPolicy(patch: Partial<AgentPolicy>, over: Partial<PolicyContext> = {}): PolicyContext {
  return ctx({ policy: { ...basePolicy, ...patch }, ...over });
}

let passed = 0;
const failures: string[] = [];

function test(name: string, fn: () => void) {
  try {
    fn();
    passed++;
  } catch (e: any) {
    failures.push(`${name}\n    ${e?.message || e}`);
  }
}

// ---------------------------------------------------------------- happy path
test('clean reorder is allowed', () => {
  const r = evaluate(ctx());
  assert.strictEqual(r.decision, 'ALLOW');
  assert.strictEqual(r.deniedByRule, null);
});

test('all eight rules always report, even on success', () => {
  const r = evaluate(ctx());
  assert.strictEqual(r.ruleResults.length, 8);
});

test('all eight rules still report after a failure (no short-circuit)', () => {
  const r = evaluate(ctx({ amountUsdc: 9999 }));
  assert.strictEqual(r.ruleResults.length, 8);
});

// ---------------------------------------------------------------- rule 1
test('kill switch denies', () => {
  const r = evaluate(ctx({ agentEnabled: false }));
  assert.strictEqual(r.decision, 'DENY');
  assert.strictEqual(r.deniedByRule, 'agentEnabled');
});

test('inactive policy denies', () => {
  const r = evaluate(withPolicy({ isActive: false }));
  assert.strictEqual(r.decision, 'DENY');
  assert.strictEqual(r.deniedByRule, 'agentEnabled');
});

// ---------------------------------------------------------------- rule 2
test('supplier off the allowlist denies', () => {
  const r = evaluate(withPolicy({ allowedSupplierIds: [8, 9] }));
  assert.strictEqual(r.decision, 'DENY');
  assert.strictEqual(r.deniedByRule, 'supplierAllowlist');
});

test('empty allowlist means any verified supplier', () => {
  const r = evaluate(withPolicy({ allowedSupplierIds: [] }));
  assert.strictEqual(r.decision, 'ALLOW');
});

test('unverified supplier wallet denies even when allowlisted', () => {
  const r = evaluate(withPolicy({ allowedSupplierIds: [7] }, { supplierHasVerifiedWallet: false }));
  assert.strictEqual(r.decision, 'DENY');
  assert.strictEqual(r.deniedByRule, 'supplierAllowlist');
});

// ---------------------------------------------------------------- rule 3
test('amount over the per-transaction cap denies', () => {
  const r = evaluate(ctx({ amountUsdc: 750 }));
  assert.strictEqual(r.decision, 'DENY');
  assert.strictEqual(r.deniedByRule, 'perTransactionCap');
  const rule = r.ruleResults.find((x) => x.rule === 'perTransactionCap')!;
  assert.match(rule.reason, /750\.00 USDC exceeds per-transaction cap of 500\.00 USDC/);
});

test('amount exactly at the cap is allowed', () => {
  // 500 > 300 threshold, so this escalates rather than denying.
  const r = evaluate(ctx({ amountUsdc: 500 }));
  assert.strictEqual(r.ruleResults.find((x) => x.rule === 'perTransactionCap')!.passed, true);
});

// ---------------------------------------------------------------- rule 4
test('daily cap counts what was already spent', () => {
  const r = evaluate(ctx({ amountUsdc: 200, spentTodayUsdc: 1900 }));
  assert.strictEqual(r.decision, 'DENY');
  assert.strictEqual(r.deniedByRule, 'dailySpendCap');
});

test('spend landing exactly on the daily cap is allowed', () => {
  const r = evaluate(ctx({ amountUsdc: 100, spentTodayUsdc: 1900 }));
  assert.strictEqual(r.ruleResults.find((x) => x.rule === 'dailySpendCap')!.passed, true);
});

// ---------------------------------------------------------------- rule 5
test('reorder for a product that is not low denies', () => {
  const r = evaluate(ctx({ currentStock: 50, minStockLevel: 10 }));
  assert.strictEqual(r.decision, 'DENY');
  assert.strictEqual(r.deniedByRule, 'stockJustification');
});

test('stock exactly at the minimum still justifies a reorder', () => {
  const r = evaluate(ctx({ currentStock: 10, minStockLevel: 10 }));
  assert.strictEqual(r.ruleResults.find((x) => x.rule === 'stockJustification')!.passed, true);
});

// ---------------------------------------------------------------- rule 6
test('reorder inside the cooldown denies (anti-runaway-loop)', () => {
  const r = evaluate(ctx({ hoursSinceLastPaidOrderForProduct: 2 }));
  assert.strictEqual(r.decision, 'DENY');
  assert.strictEqual(r.deniedByRule, 'duplicateOrderCooldown');
});

test('reorder past the cooldown is allowed', () => {
  const r = evaluate(ctx({ hoursSinceLastPaidOrderForProduct: 25 }));
  assert.strictEqual(r.decision, 'ALLOW');
});

test('no prior paid order means the cooldown does not apply', () => {
  const r = evaluate(ctx({ hoursSinceLastPaidOrderForProduct: null }));
  assert.strictEqual(r.ruleResults.find((x) => x.rule === 'duplicateOrderCooldown')!.passed, true);
});

// ---------------------------------------------------------------- rule 7
test('per-run circuit breaker denies', () => {
  const r = evaluate(ctx({ paymentsThisRun: 3 }));
  assert.strictEqual(r.decision, 'DENY');
  assert.strictEqual(r.deniedByRule, 'circuitBreaker');
});

test('per-day circuit breaker denies', () => {
  const r = evaluate(ctx({ paymentsToday: 10 }));
  assert.strictEqual(r.decision, 'DENY');
  assert.strictEqual(r.deniedByRule, 'circuitBreaker');
});

// ---------------------------------------------------------------- rule 8
test('amount over the approval threshold escalates rather than denying', () => {
  const r = evaluate(ctx({ amountUsdc: 400 }));
  assert.strictEqual(r.decision, 'ESCALATE');
  assert.strictEqual(r.deniedByRule, 'humanApprovalThreshold');
});

test('amount exactly at the threshold does not escalate', () => {
  const r = evaluate(ctx({ amountUsdc: 300 }));
  assert.strictEqual(r.decision, 'ALLOW');
});

// ------------------------------------------------------- precedence & safety
test('a hard failure beats an escalation', () => {
  // 400 would escalate, but it also breaches the daily cap. Deny wins, so a
  // human cannot approve past a hard limit.
  const r = evaluate(ctx({ amountUsdc: 400, spentTodayUsdc: 1900 }));
  assert.strictEqual(r.decision, 'DENY');
  assert.strictEqual(r.deniedByRule, 'dailySpendCap');
});

test('NaN amount fails closed', () => {
  const r = evaluate(ctx({ amountUsdc: NaN }));
  assert.strictEqual(r.decision, 'DENY');
});

test('missing stock data fails closed', () => {
  const r = evaluate(ctx({ currentStock: NaN, minStockLevel: NaN }));
  assert.strictEqual(r.decision, 'DENY');
  assert.strictEqual(r.deniedByRule, 'stockJustification');
});

test('missing policy fails closed instead of throwing', () => {
  const r = evaluate({ policy: undefined } as any);
  assert.strictEqual(r.decision, 'DENY');
});

test('null context fails closed instead of throwing', () => {
  const r = evaluate(null as any);
  assert.strictEqual(r.decision, 'DENY');
});

test('float amounts do not drift (0.1 + 0.2 problem)', () => {
  const r = evaluate(withPolicy({ perTransactionCapUsdc: 0.3 }, { amountUsdc: 0.1 + 0.2 }));
  assert.strictEqual(r.ruleResults.find((x) => x.rule === 'perTransactionCap')!.passed, true);
});

test('evaluation is deterministic', () => {
  const c = ctx({ amountUsdc: 400, spentTodayUsdc: 100 });
  assert.deepStrictEqual(evaluate(c), evaluate(c));
});

// ---------------------------------------------------------------- report
console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) {
  failures.forEach((f) => console.error('  FAIL ' + f));
  process.exit(1);
}
