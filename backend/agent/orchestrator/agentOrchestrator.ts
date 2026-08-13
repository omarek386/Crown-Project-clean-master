/**
 * Runs one autonomous procurement cycle.
 *
 * Lifecycle (plan §9):
 *   1. Open an agent_runs row as RUNNING.
 *   2. Check the kill switch. If off, close the run as ABORTED without calling
 *      Gemini at all — no tokens spent, no wallet touched.
 *   3. Load the active policy.
 *   4. Drive the Gemini function-calling loop, bounded by AGENT_MAX_TURNS.
 *   5. Any unhandled exception marks the run FAILED and writes an ERROR
 *      decision. A payment row is never left without a terminal state.
 *   6. Close the run and roll up counters from what actually happened in the
 *      database — not from what the model claimed.
 */
import { GoogleGenAI } from '@google/genai';
import { pool } from '../../db';
import { DEFAULT_GEMINI_MODEL, buildGoogleGenAIOptions, throttleGeminiRequest } from '../../geminiConfig';
import { loadActivePolicy } from '../policy/contextLoader';
import { AGENT_TOOL_DECLARATIONS, AGENT_SYSTEM_PROMPT, AGENT_TEMPERATURE } from '../tools/geminiTools';
import { executeAgentTool, logDecision, AgentToolContext } from '../tools/toolHandlers';

export type TriggerType = 'SCHEDULED' | 'MANUAL' | 'WEBHOOK';

export interface RunSummary {
  runId: number | null;
  status: 'COMPLETED' | 'FAILED' | 'ABORTED';
  itemsScanned: number;
  posCreated: number;
  paymentsMade: number;
  escalations: number;
  totalSpentUsdc: number;
  finalMessage: string;
  error?: string;
}

const SPENT_STATES = ['COMPLETE', 'SENT', 'CONFIRMED'];

function agentEnabled(): boolean {
  return String(process.env.AGENT_ENABLED || '').toLowerCase() === 'true';
}

/** Reads back what actually landed in the database for this run. */
async function rollUpCounters(runId: number, shopId: number) {
  const inStates = SPENT_STATES.map(() => '?').join(',');
  const [[payRows], [escRows], [poRows], [scanRows]] = await Promise.all([
    pool.execute(
      `SELECT COUNT(*) AS cnt, COALESCE(SUM(amount_usdc), 0) AS spent
       FROM agent_payments WHERE run_id = ? AND shop_id = ? AND state IN (${inStates})`,
      [runId, shopId, ...SPENT_STATES]
    ),
    pool.execute('SELECT COUNT(*) AS cnt FROM agent_escalations WHERE run_id = ? AND shop_id = ?', [runId, shopId]),
    pool.execute(
      `SELECT COUNT(*) AS cnt FROM agent_decisions WHERE run_id = ? AND shop_id = ? AND step_type = 'CREATE_PO'`,
      [runId, shopId]
    ),
    pool.execute(
      `SELECT output_json FROM agent_decisions
       WHERE run_id = ? AND shop_id = ? AND step_type = 'SCAN' ORDER BY step_no ASC LIMIT 1`,
      [runId, shopId]
    ),
  ]);

  let itemsScanned = 0;
  const scanOut = (scanRows as any[])[0]?.output_json;
  if (scanOut) {
    try {
      const parsed = typeof scanOut === 'string' ? JSON.parse(scanOut) : scanOut;
      if (Array.isArray(parsed)) itemsScanned = parsed.length;
    } catch { /* leave at 0 */ }
  }

  return {
    itemsScanned,
    posCreated: Number((poRows as any[])[0]?.cnt || 0),
    paymentsMade: Number((payRows as any[])[0]?.cnt || 0),
    escalations: Number((escRows as any[])[0]?.cnt || 0),
    totalSpentUsdc: Number((payRows as any[])[0]?.spent || 0),
  };
}

export async function runAgentCycle(params: {
  shopId: number;
  triggerType: TriggerType;
  triggeredBy?: number | null;
}): Promise<RunSummary> {
  const { shopId, triggerType } = params;
  const triggeredBy = params.triggeredBy ?? null;

  const empty = { itemsScanned: 0, posCreated: 0, paymentsMade: 0, escalations: 0, totalSpentUsdc: 0 };

  // The kill switch is checked before the run row exists, so a disabled agent
  // does not litter the log with aborted runs on every scheduler tick.
  if (!agentEnabled()) {
    return {
      runId: null, status: 'ABORTED', ...empty,
      finalMessage: 'Agent is disabled (AGENT_ENABLED is not true). Nothing was run.',
    };
  }

  const policy = await loadActivePolicy(shopId);
  if (!policy) {
    return {
      runId: null, status: 'FAILED', ...empty,
      finalMessage: '', error: `No active policy for shop ${shopId}. Seed one first.`,
    };
  }

  const [runIns] = await pool.execute(
    `INSERT INTO agent_runs (shop_id, trigger_type, triggered_by, status, policy_id)
     VALUES (?, ?, ?, 'RUNNING', ?)`,
    [shopId, triggerType, triggeredBy, policy.id]
  );
  const runId = (runIns as any).insertId;

  const ctx: AgentToolContext = {
    shopId, runId, policy,
    step: { n: 0 },
    paymentsThisRun: { n: 0 },
  };

  let finalMessage = '';
  let status: RunSummary['status'] = 'COMPLETED';
  let error: string | undefined;

  try {
    const apiKey = process.env.GEMINI_API_KEY || '';
    if (!apiKey) throw new Error('GEMINI_API_KEY is not set');
    const client = new GoogleGenAI(buildGoogleGenAIOptions(apiKey));
    const model = process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL;
    let turnsLeft = Math.max(1, Number(process.env.AGENT_MAX_TURNS || 25));

    const contents: any[] = [{
      role: 'user',
      parts: [{ text: 'Begin the procurement cycle. Start by scanning for low-stock items.' }],
    }];

    while (turnsLeft > 0) {
      turnsLeft--;
      await throttleGeminiRequest();
      console.log(`[agent] run=${runId} calling gemini, turns_left=${turnsLeft}`);

      const res: any = await client.models.generateContent({
        model,
        config: {
          temperature: AGENT_TEMPERATURE,
          systemInstruction: AGENT_SYSTEM_PROMPT,
          tools: [{ functionDeclarations: AGENT_TOOL_DECLARATIONS }],
        },
        contents,
      });

      // Collect every function call in this turn, not just the first — the
      // model routinely batches, and taking only [0] silently drops work.
      const calls: Array<{ name: string; args: any; id?: string }> = [];
      if (Array.isArray(res?.functionCalls) && res.functionCalls.length) {
        for (const fc of res.functionCalls) calls.push({ name: fc.name, args: fc.args || {}, id: fc.id });
      } else {
        for (const p of res?.candidates?.[0]?.content?.parts || []) {
          if (p.functionCall) {
            calls.push({ name: p.functionCall.name, args: p.functionCall.args || {}, id: p.functionCall.id });
          }
        }
      }

      if (calls.length) {
        const modelParts: any[] = [];
        const responseParts: any[] = [];
        for (const call of calls) {
          console.log(`[agent] run=${runId} tool=${call.name}`);
          const result = await executeAgentTool(call.name, call.args, ctx);
          const fcObj: any = { name: call.name, args: call.args };
          const frObj: any = { name: call.name, response: result };
          if (call.id) { fcObj.id = call.id; frObj.id = call.id; }
          modelParts.push({ functionCall: fcObj });
          responseParts.push({ functionResponse: frObj });
        }
        contents.push({ role: 'model', parts: modelParts });
        contents.push({ role: 'user', parts: responseParts });
        continue;
      }

      const text = res?.text
        || (res?.candidates?.[0]?.content?.parts || []).filter((p: any) => p.text).map((p: any) => p.text).join('');
      finalMessage = text || '';
      break;
    }

    if (turnsLeft <= 0 && !finalMessage) {
      // Exhausting the turn budget is not a clean finish — the agent never
      // said it was done, so items may be unhandled. Recording it as COMPLETED
      // would hide that.
      status = 'FAILED';
      error = `Run stopped at the ${process.env.AGENT_MAX_TURNS || 25}-turn limit before finishing.`;
      finalMessage = error;
      await logDecision(ctx, 'ERROR', error);
    }
  } catch (e: any) {
    status = 'FAILED';
    error = e?.message || String(e);
    console.error(`[agent] run=${runId} FAILED:`, error);
    // Best effort — if the decision log itself is unavailable we still close
    // the run below rather than leaving it RUNNING forever.
    try {
      await logDecision(ctx, 'ERROR', `Run failed: ${error}`.slice(0, 512));
    } catch { /* fall through to close the run */ }
  }

  // Any payment still mid-flight when the run ends is marked, never left blank.
  await pool.execute(
    `UPDATE agent_payments SET state = 'UNKNOWN',
       failure_reason = COALESCE(failure_reason, 'Run ended before the transaction settled')
     WHERE run_id = ? AND shop_id = ? AND state = 'INITIATED'`,
    [runId, shopId]
  ).catch(() => { /* non-fatal */ });

  const counters = await rollUpCounters(runId, shopId);

  await pool.execute(
    `UPDATE agent_runs
     SET status = ?, items_scanned = ?, pos_created = ?, payments_made = ?,
         escalations = ?, total_spent_usdc = ?, error_message = ?, final_message = ?,
         finished_at = NOW()
     WHERE id = ?`,
    [status, counters.itemsScanned, counters.posCreated, counters.paymentsMade,
     counters.escalations, counters.totalSpentUsdc, error ?? null,
     finalMessage ? finalMessage.slice(0, 4000) : null, runId]
  );

  console.log(
    `[agent] run=${runId} ${status} — scanned=${counters.itemsScanned} pos=${counters.posCreated} ` +
    `paid=${counters.paymentsMade} escalated=${counters.escalations} spent=${counters.totalSpentUsdc}`
  );

  return { runId, status, ...counters, finalMessage, error };
}
