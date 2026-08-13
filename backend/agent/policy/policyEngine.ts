/**
 * The policy engine. Pure, deterministic, no I/O, no LLM.
 *
 * Design rules from docs/agent/reference-plan.md §7:
 *  - Same input always produces the same output.
 *  - Fail closed: anything missing, non-finite or unrecognised is a DENY.
 *  - Every rule returns a structured result, never a bare boolean.
 *  - ALL eight rules run even after the first failure, so the audit table shows
 *    the complete evaluation rather than stopping at the first problem.
 *
 * NON-NEGOTIABLE INVARIANT: executePayment() must call evaluate() itself,
 * server-side, immediately before initiating a transfer — even when the agent
 * has already called the check_payment_policy tool and reported a pass. The
 * model's claim that policy passed is not evidence that it did. The LLM
 * proposes; this engine disposes.
 */
import {
  Decision,
  PolicyContext,
  PolicyEvaluation,
  RuleName,
  RuleResult,
} from './types';

/** Money comparisons are done on integer micro-USDC to avoid float drift. */
const MICRO = 1_000_000;
const toMicro = (n: number): number => Math.round(n * MICRO);

/** Fail closed: a value we cannot reason about is not a value we accept. */
function isBadNumber(n: unknown): boolean {
  return typeof n !== 'number' || !Number.isFinite(n);
}

function rule(
  name: RuleName,
  passed: boolean,
  observed: RuleResult['observed'],
  limit: RuleResult['limit'],
  reason: string,
  escalates = false
): RuleResult {
  return { rule: name, passed, observed, limit, reason, escalates };
}

// ---------------------------------------------------------------- rule 1
function checkAgentEnabled(ctx: PolicyContext): RuleResult {
  const enabled = ctx.agentEnabled === true && ctx.policy.isActive === true;
  return rule(
    'agentEnabled',
    enabled,
    `AGENT_ENABLED=${ctx.agentEnabled}, policy.is_active=${ctx.policy.isActive}`,
    'both must be true',
    enabled
      ? 'Agent and policy are both active.'
      : 'Agent is disabled (AGENT_ENABLED=false or the policy is inactive).'
  );
}

// ---------------------------------------------------------------- rule 2
function checkSupplierAllowlist(ctx: PolicyContext): RuleResult {
  const allow = ctx.policy.allowedSupplierIds;
  // An empty allowlist means "any supplier with a verified wallet".
  const onList = !Array.isArray(allow) || allow.length === 0 || allow.includes(ctx.supplierId);
  const passed = onList && ctx.supplierHasVerifiedWallet === true;

  let reason: string;
  if (!onList) {
    reason = `Supplier ${ctx.supplierId} is not in the policy allowlist.`;
  } else if (!ctx.supplierHasVerifiedWallet) {
    reason = `Supplier ${ctx.supplierId} has no verified wallet on the target chain.`;
  } else {
    reason = `Supplier ${ctx.supplierId} is allowed and has a verified wallet.`;
  }

  return rule(
    'supplierAllowlist',
    passed,
    `supplier=${ctx.supplierId}, verifiedWallet=${ctx.supplierHasVerifiedWallet}`,
    Array.isArray(allow) && allow.length ? allow.join(',') : 'any verified supplier',
    reason
  );
}

// ---------------------------------------------------------------- rule 3
function checkPerTransactionCap(ctx: PolicyContext): RuleResult {
  const cap = ctx.policy.perTransactionCapUsdc;
  if (isBadNumber(ctx.amountUsdc) || isBadNumber(cap)) {
    return rule('perTransactionCap', false, ctx.amountUsdc ?? null, cap ?? null,
      'Amount or per-transaction cap is missing or not a number.');
  }
  const passed = toMicro(ctx.amountUsdc) <= toMicro(cap);
  return rule(
    'perTransactionCap',
    passed,
    ctx.amountUsdc,
    cap,
    passed
      ? `Order total ${ctx.amountUsdc.toFixed(2)} USDC is within the per-transaction cap of ${cap.toFixed(2)} USDC.`
      : `Order total ${ctx.amountUsdc.toFixed(2)} USDC exceeds per-transaction cap of ${cap.toFixed(2)} USDC.`
  );
}

// ---------------------------------------------------------------- rule 4
function checkDailySpendCap(ctx: PolicyContext): RuleResult {
  const cap = ctx.policy.dailyCapUsdc;
  if (isBadNumber(ctx.amountUsdc) || isBadNumber(ctx.spentTodayUsdc) || isBadNumber(cap)) {
    return rule('dailySpendCap', false, null, cap ?? null,
      'Daily spend or cap is missing or not a number.');
  }
  const projected = toMicro(ctx.spentTodayUsdc) + toMicro(ctx.amountUsdc);
  const passed = projected <= toMicro(cap);
  const projectedUsdc = projected / MICRO;
  return rule(
    'dailySpendCap',
    passed,
    projectedUsdc,
    cap,
    passed
      ? `Projected spend today ${projectedUsdc.toFixed(2)} USDC is within the daily cap of ${cap.toFixed(2)} USDC.`
      : `Projected spend today ${projectedUsdc.toFixed(2)} USDC (already ${ctx.spentTodayUsdc.toFixed(2)}) exceeds the daily cap of ${cap.toFixed(2)} USDC.`
  );
}

// ---------------------------------------------------------------- rule 5
function checkStockJustification(ctx: PolicyContext): RuleResult {
  if (isBadNumber(ctx.currentStock) || isBadNumber(ctx.minStockLevel)) {
    return rule('stockJustification', false, null, null,
      'Stock figures are missing, so the reorder cannot be justified.');
  }
  // Catches a hallucinated reorder for something that is not actually low.
  const passed = ctx.currentStock <= ctx.minStockLevel;
  return rule(
    'stockJustification',
    passed,
    ctx.currentStock,
    ctx.minStockLevel,
    passed
      ? `Stock ${ctx.currentStock} is at or below the minimum of ${ctx.minStockLevel}, so the reorder is justified.`
      : `Stock ${ctx.currentStock} is above the minimum of ${ctx.minStockLevel}; this reorder is not justified.`
  );
}

// ---------------------------------------------------------------- rule 6
function checkDuplicateOrderCooldown(ctx: PolicyContext): RuleResult {
  const cooldown = ctx.policy.reorderCooldownHours;
  const since = ctx.hoursSinceLastPaidOrderForProduct;

  // No prior paid order: nothing to collide with.
  if (since === null || since === undefined) {
    return rule('duplicateOrderCooldown', true, 'no prior paid order', cooldown,
      `No paid order for product ${ctx.productId} on record, so the cooldown does not apply.`);
  }
  if (isBadNumber(since) || isBadNumber(cooldown)) {
    return rule('duplicateOrderCooldown', false, since ?? null, cooldown ?? null,
      'Cooldown data is missing or not a number.');
  }
  const passed = since >= cooldown;
  return rule(
    'duplicateOrderCooldown',
    passed,
    since,
    cooldown,
    passed
      ? `Last paid order for product ${ctx.productId} was ${since.toFixed(1)}h ago, beyond the ${cooldown}h cooldown.`
      : `A paid order for product ${ctx.productId} was placed ${since.toFixed(1)}h ago, inside the ${cooldown}h cooldown.`
  );
}

// ---------------------------------------------------------------- rule 7
function checkCircuitBreaker(ctx: PolicyContext): RuleResult {
  const perRun = ctx.policy.maxPaymentsPerRun;
  const perDay = ctx.policy.maxPaymentsPerDay;
  if (isBadNumber(ctx.paymentsThisRun) || isBadNumber(ctx.paymentsToday)
      || isBadNumber(perRun) || isBadNumber(perDay)) {
    return rule('circuitBreaker', false, null, null,
      'Payment counters are missing or not numbers.');
  }
  const runTripped = ctx.paymentsThisRun >= perRun;
  const dayTripped = ctx.paymentsToday >= perDay;
  const passed = !runTripped && !dayTripped;

  let reason: string;
  if (runTripped) {
    reason = `Circuit breaker: ${ctx.paymentsThisRun} payments already made this run (limit ${perRun}).`;
  } else if (dayTripped) {
    reason = `Circuit breaker: ${ctx.paymentsToday} payments already made today (limit ${perDay}).`;
  } else {
    reason = `Payment counts are within limits (${ctx.paymentsThisRun}/${perRun} this run, ${ctx.paymentsToday}/${perDay} today).`;
  }

  return rule(
    'circuitBreaker',
    passed,
    `run=${ctx.paymentsThisRun}, today=${ctx.paymentsToday}`,
    `run<${perRun}, today<${perDay}`,
    reason
  );
}

// ---------------------------------------------------------------- rule 8
function checkHumanApprovalThreshold(ctx: PolicyContext): RuleResult {
  const threshold = ctx.policy.humanApprovalAboveUsdc;
  if (isBadNumber(ctx.amountUsdc) || isBadNumber(threshold)) {
    // Fail closed, and as a DENY rather than an escalation.
    return rule('humanApprovalThreshold', false, ctx.amountUsdc ?? null, threshold ?? null,
      'Amount or approval threshold is missing or not a number.');
  }
  const within = toMicro(ctx.amountUsdc) <= toMicro(threshold);
  return rule(
    'humanApprovalThreshold',
    within,
    ctx.amountUsdc,
    threshold,
    within
      ? `Amount ${ctx.amountUsdc.toFixed(2)} USDC is at or below the ${threshold.toFixed(2)} USDC approval threshold.`
      : `Amount ${ctx.amountUsdc.toFixed(2)} USDC exceeds the ${threshold.toFixed(2)} USDC threshold and needs human approval.`,
    /* escalates */ true
  );
}

/** Rules run in this order; the order is also the order shown in the audit table. */
const RULES: Array<(ctx: PolicyContext) => RuleResult> = [
  checkAgentEnabled,
  checkSupplierAllowlist,
  checkPerTransactionCap,
  checkDailySpendCap,
  checkStockJustification,
  checkDuplicateOrderCooldown,
  checkCircuitBreaker,
  checkHumanApprovalThreshold,
];

/**
 * Evaluates every rule and folds the results into one decision.
 *
 * Precedence: any hard failure is a DENY, and DENY beats ESCALATE. A payment
 * over the approval threshold that ALSO breaches the daily cap must be denied,
 * not routed to a human — otherwise a human could approve past a hard limit.
 */
export function evaluate(ctx: PolicyContext): PolicyEvaluation {
  let ruleResults: RuleResult[];

  try {
    if (!ctx || !ctx.policy) {
      throw new Error('Policy context or policy is missing');
    }
    ruleResults = RULES.map((fn) => {
      try {
        return fn(ctx);
      } catch (e: any) {
        // A rule that throws is a rule that did not pass.
        return rule(
          'agentEnabled', false, null, null,
          `Rule threw and was treated as a failure: ${e?.message || e}`
        );
      }
    });
  } catch (e: any) {
    // Fail closed on a malformed context.
    return {
      decision: 'DENY',
      ruleResults: [
        rule('agentEnabled', false, null, null,
          `Policy evaluation could not run: ${e?.message || e}`),
      ],
      deniedByRule: 'agentEnabled',
    };
  }

  const hardFailure = ruleResults.find((r) => !r.passed && !r.escalates);
  const escalation = ruleResults.find((r) => !r.passed && r.escalates);

  let decision: Decision;
  let deniedByRule: RuleName | null;

  if (hardFailure) {
    decision = 'DENY';
    deniedByRule = hardFailure.rule;
  } else if (escalation) {
    decision = 'ESCALATE';
    deniedByRule = escalation.rule;
  } else {
    decision = 'ALLOW';
    deniedByRule = null;
  }

  return { decision, ruleResults, deniedByRule };
}

/** Compact one-line-per-rule rendering for the decision log and the UI. */
export function formatEvaluation(evaluation: PolicyEvaluation): string {
  const lines = evaluation.ruleResults.map((r) => {
    const mark = r.passed ? 'PASS' : r.escalates ? 'ESC ' : 'FAIL';
    return `  [${mark}] ${r.rule}: ${r.reason}`;
  });
  const head = `decision=${evaluation.decision}` +
    (evaluation.deniedByRule ? ` (${evaluation.deniedByRule})` : '');
  return [head, ...lines].join('\n');
}
