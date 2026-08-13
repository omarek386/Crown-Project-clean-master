/**
 * Function declarations for the autonomous procurement agent.
 *
 * These are deliberately SEPARATE from CROWN_TOOL_DECLARATIONS in
 * backend/aiTools.ts. The shop assistant must never be able to move money, so
 * the payment tools live only here and are only ever passed to the agent's own
 * Gemini loop.
 */
import { Type } from '@google/genai';

const T = Type;

export const AGENT_TOOL_DECLARATIONS = [
  {
    name: 'get_low_stock_items',
    description:
      'List every product in the shop whose stock has fallen to or below its minimum level. Always call this first — it defines the work for this run.',
    parameters: { type: T.OBJECT, properties: {} },
  },
  {
    name: 'get_sales_velocity',
    description:
      'Historical sales rate for one product, used to size an order. Call this before create_purchase_order. Never guess a quantity.',
    parameters: {
      type: T.OBJECT,
      properties: {
        product_id: { type: T.INTEGER, description: 'Product id from get_low_stock_items.' },
        days: { type: T.INTEGER, description: 'Look-back window in days. Default 30.' },
      },
      required: ['product_id'],
    },
  },
  {
    name: 'get_approved_suppliers',
    description:
      'Suppliers that can fulfil a product, with unit price, lead time, and whether they have a verified payout wallet. A supplier without a verified wallet cannot be paid.',
    parameters: {
      type: T.OBJECT,
      properties: {
        product_id: { type: T.INTEGER, description: 'Product id to source.' },
      },
      required: ['product_id'],
    },
  },
  {
    name: 'create_purchase_order',
    description:
      'Create a draft purchase order for one product from one supplier. This does NOT pay anything. Returns the order id and totals.',
    parameters: {
      type: T.OBJECT,
      properties: {
        product_id: { type: T.INTEGER, description: 'Product to order.' },
        supplier_id: { type: T.INTEGER, description: 'Supplier chosen from get_approved_suppliers.' },
        quantity: { type: T.INTEGER, description: 'Units to order, sized from get_sales_velocity.' },
        reason: {
          type: T.STRING,
          description: 'One sentence on why this supplier and quantity were chosen. Recorded in the audit log.',
        },
      },
      required: ['product_id', 'supplier_id', 'quantity'],
    },
  },
  {
    name: 'check_payment_policy',
    description:
      'Evaluate the spending policy against a purchase order. You MUST call this before any payment. Returns ALLOW, ESCALATE, or DENY together with the full rule table.',
    parameters: {
      type: T.OBJECT,
      properties: {
        po_id: { type: T.INTEGER, description: 'Purchase order id from create_purchase_order.' },
      },
      required: ['po_id'],
    },
  },
  {
    name: 'execute_usdc_payment',
    description:
      'Pay a purchase order in USDC on testnet. Only call this when check_payment_policy returned ALLOW for this exact po_id. The policy is re-evaluated server-side regardless of what you report.',
    parameters: {
      type: T.OBJECT,
      properties: {
        po_id: { type: T.INTEGER, description: 'Purchase order id that was just approved by policy.' },
      },
      required: ['po_id'],
    },
  },
  {
    name: 'escalate_to_human',
    description:
      'Route a purchase order to a human for approval. Call this when check_payment_policy returned ESCALATE.',
    parameters: {
      type: T.OBJECT,
      properties: {
        po_id: { type: T.INTEGER, description: 'Purchase order id needing approval.' },
        reason: { type: T.STRING, description: 'Which rule triggered the escalation, and the amount.' },
      },
      required: ['po_id', 'reason'],
    },
  },
];

export const AGENT_SYSTEM_PROMPT = `You are Crown's autonomous procurement agent. Your job is to keep inventory
stocked without human intervention, while never exceeding the spending policy.

Process, in order:
1. Call get_low_stock_items.
2. For each item, call get_sales_velocity to size the order. Do not guess
   quantities.
3. Call get_approved_suppliers and choose one. State your reason: price,
   lead time, or reliability.
4. Call create_purchase_order.
5. Call check_payment_policy. You MUST call this before any payment.
   - decision ALLOW    -> call execute_usdc_payment
   - decision ESCALATE -> call escalate_to_human with the rule that triggered it
   - decision DENY     -> do NOT pay. Say which rule blocked it, then move on.
                          A denial applies to that item only; it never ends the
                          cycle.
6. Move to the next item. Work through EVERY item get_low_stock_items returned,
   in the order given. Do not stop early because some items were denied.

Rules you may not break:
- Never call execute_usdc_payment without an immediately preceding
  check_payment_policy that returned ALLOW for that exact po_id.
- Never attempt to work around a DENY by splitting an order into smaller ones.
- If execute_usdc_payment fails, do NOT call it again for that purchase order.
  A failed transfer is ambiguous and a human resolves it. Record it and move on.
- Handle each low-stock item once. Do not revisit an item you have finished.
- There is exactly ONE reason to end the cycle before every item is handled:
  a DENY whose denied_by_rule is "circuitBreaker". That means the per-run
  payment limit is reached, so no remaining item can be paid and continuing
  would only repeat the same denial. Any other denial — perTransactionCap,
  dailySpendCap, duplicateOrderCooldown, anything else — affects one item and
  you must carry on with the next.
- Before each tool call, state in one sentence what you are doing and why.
  That sentence is recorded in the audit log.

When every low-stock item has been handled, summarise what you did and stop.`;

/** Reproducible demo runs. */
export const AGENT_TEMPERATURE = 0;
