/** Shared types for the policy engine. Kept separate so tests can import them
 *  without pulling in the database. */

export type Decision = 'ALLOW' | 'DENY' | 'ESCALATE';

export type RuleName =
  | 'agentEnabled'
  | 'supplierAllowlist'
  | 'perTransactionCap'
  | 'dailySpendCap'
  | 'stockJustification'
  | 'duplicateOrderCooldown'
  | 'circuitBreaker'
  | 'humanApprovalThreshold';

export interface RuleResult {
  rule: RuleName;
  passed: boolean;
  /** ESCALATE rules can fail without denying. */
  escalates?: boolean;
  observed: number | string | boolean | null;
  limit: number | string | boolean | null;
  reason: string;
}

export interface AgentPolicy {
  id: number;
  shopId: number;
  isActive: boolean;
  perTransactionCapUsdc: number;
  dailyCapUsdc: number;
  monthlyCapUsdc: number;
  humanApprovalAboveUsdc: number;
  allowedSupplierIds: number[];
  allowedProductIds: number[] | null;
  reorderCooldownHours: number;
  maxPaymentsPerRun: number;
  maxPaymentsPerDay: number;
  activeHoursStart: number | null;
  activeHoursEnd: number | null;
}

/**
 * Everything the engine needs, already gathered. The engine itself performs no
 * I/O — that is what makes it deterministic and unit-testable.
 */
export interface PolicyContext {
  policy: AgentPolicy;
  /** Process-level kill switch, read from AGENT_ENABLED. */
  agentEnabled: boolean;

  supplierId: number;
  productId: number;
  amountUsdc: number;

  /** Supplier has an is_verified wallet on the target chain. */
  supplierHasVerifiedWallet: boolean;

  /** Live stock figures for the product being reordered. */
  currentStock: number;
  minStockLevel: number;

  /** Sum of agent_payments in COMPLETE/SENT/CONFIRMED created today. */
  spentTodayUsdc: number;
  /** Count of those same payments today. */
  paymentsToday: number;
  /** Payments already made in the current run. */
  paymentsThisRun: number;

  /** Hours since the last paid PO for this product, or null if there is none. */
  hoursSinceLastPaidOrderForProduct: number | null;
}

export interface PolicyEvaluation {
  decision: Decision;
  ruleResults: RuleResult[];
  deniedByRule: RuleName | null;
}
