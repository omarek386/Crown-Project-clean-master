/**
 * Cron scheduler for the procurement agent.
 *
 * Gated twice: the scheduler refuses to register at all when AGENT_ENABLED is
 * not true, and runAgentCycle() re-checks the switch on every tick. Flipping
 * AGENT_ENABLED=false stops work even if the process is left running.
 *
 * Runs are serialised per shop. A cycle can take minutes (on-chain settlement),
 * and overlapping runs would race on the per-run circuit breaker.
 */
import cron, { ScheduledTask } from 'node-cron';
import { pool } from '../../db';
import { runAgentCycle } from './agentOrchestrator';

let task: ScheduledTask | null = null;
const inFlight = new Set<number>();

/** Shops that have an active policy — the agent has nothing to do without one. */
async function shopsWithActivePolicy(): Promise<number[]> {
  const [rows] = await pool.execute(
    'SELECT DISTINCT shop_id FROM agent_policies WHERE is_active = 1'
  );
  return (rows as any[]).map((r) => Number(r.shop_id));
}

export async function runScheduledCycleForShop(shopId: number): Promise<void> {
  if (inFlight.has(shopId)) {
    console.warn(`[agent-scheduler] shop ${shopId} still running; skipping this tick.`);
    return;
  }
  inFlight.add(shopId);
  try {
    await runAgentCycle({ shopId, triggerType: 'SCHEDULED', triggeredBy: null });
  } catch (e: any) {
    // runAgentCycle already records failures; this only stops one bad shop
    // from killing the tick for the others.
    console.error(`[agent-scheduler] shop ${shopId} threw:`, e?.message || e);
  } finally {
    inFlight.delete(shopId);
  }
}

export function startAgentScheduler(): void {
  if (String(process.env.AGENT_ENABLED || '').toLowerCase() !== 'true') {
    console.log('[agent-scheduler] AGENT_ENABLED is not true — scheduler not registered.');
    return;
  }
  if (String(process.env.AGENT_NETWORK_MODE || '').toUpperCase() !== 'TESTNET') {
    console.warn('[agent-scheduler] AGENT_NETWORK_MODE is not TESTNET — scheduler not registered.');
    return;
  }

  const expression = process.env.AGENT_CRON || '0 */6 * * *';
  if (!cron.validate(expression)) {
    console.error(`[agent-scheduler] invalid AGENT_CRON "${expression}" — scheduler not registered.`);
    return;
  }

  task = cron.schedule(expression, async () => {
    try {
      const shops = await shopsWithActivePolicy();
      console.log(`[agent-scheduler] tick — ${shops.length} shop(s) with an active policy.`);
      for (const shopId of shops) {
        await runScheduledCycleForShop(shopId);
      }
    } catch (e: any) {
      console.error('[agent-scheduler] tick failed:', e?.message || e);
    }
  });

  console.log(`[agent-scheduler] registered with cron "${expression}".`);
}

export function stopAgentScheduler(): void {
  if (task) {
    task.stop();
    task = null;
    console.log('[agent-scheduler] stopped.');
  }
}
