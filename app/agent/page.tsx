'use client';

/**
 * Agent Log — the autonomous procurement agent's audit trail.
 *
 * Plan §11: one page, readable in about ninety seconds. The policy-check table
 * is the centrepiece — it is the thing that shows the agent is governed rather
 * than merely clever.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Sidebar } from '@/components/Sidebar';
import { apiRequest, useAuth } from '../contexts/AuthContext';
import { useRouteGuard } from '../guards/useRouteGuard';
import {
  Search, BarChart3, Truck, FileText, ShieldCheck, Coins, UserCheck,
  AlertTriangle, Copy, Check, Play, ExternalLink, ChevronDown, ChevronRight,
  RefreshCw, Wallet,
} from 'lucide-react';

/* ------------------------------------------------------------------ types */

interface RuleResult {
  rule: string;
  passed: boolean;
  escalates?: boolean;
  observed: string | number | boolean | null;
  limit: string | number | boolean | null;
  reason: string;
}
interface Decision {
  step_no: number;
  step_type: string;
  summary: string;
  reasoning: string | null;
  input_json: any;
  output_json: any;
  duration_ms: number | null;
  created_at: string;
}
interface PolicyCheck {
  id: number;
  purchase_order_id: number | null;
  decision: 'ALLOW' | 'DENY' | 'ESCALATE';
  amount_usdc: string | number;
  rule_results: any;
  denied_by_rule: string | null;
}
interface Payment {
  id: number;
  purchase_order_id: number;
  supplier_id: number;
  supplier_name?: string | null;
  amount_usdc: string | number;
  tx_hash: string | null;
  explorer_url: string | null;
  state: string;
  failure_reason: string | null;
  settled_at: string | null;
}
interface Escalation {
  id: number;
  purchase_order_id: number | null;
  reason: string;
  amount_usdc: string | number | null;
  status: string;
}
interface Run {
  id: number;
  trigger_type: string;
  status: string;
  items_scanned: number;
  pos_created: number;
  payments_made: number;
  escalations: number;
  total_spent_usdc: string | number;
  error_message: string | null;
  started_at: string;
  finished_at: string | null;
}

/* -------------------------------------------------------------- utilities */

/** MySQL JSON columns arrive parsed or as a string depending on driver mood. */
function asJson(v: any): any {
  if (v === null || v === undefined) return null;
  if (typeof v === 'string') {
    try { return JSON.parse(v); } catch { return v; }
  }
  return v;
}

const num = (v: any) => Number(v ?? 0);
const truncate = (a: string, head = 6, tail = 4) =>
  a && a.length > head + tail + 2 ? `${a.slice(0, head)}…${a.slice(-tail)}` : a;

const STEP_META: Record<string, { icon: React.ElementType; tint: string; ring: string }> = {
  SCAN:            { icon: Search,        tint: 'text-sky-300',     ring: 'ring-sky-500/30 bg-sky-500/10' },
  ANALYZE:         { icon: BarChart3,     tint: 'text-violet-300',  ring: 'ring-violet-500/30 bg-violet-500/10' },
  SELECT_SUPPLIER: { icon: Truck,         tint: 'text-amber-300',   ring: 'ring-amber-500/30 bg-amber-500/10' },
  CREATE_PO:       { icon: FileText,      tint: 'text-cyan-300',    ring: 'ring-cyan-500/30 bg-cyan-500/10' },
  POLICY_CHECK:    { icon: ShieldCheck,   tint: 'text-emerald-300', ring: 'ring-emerald-500/30 bg-emerald-500/10' },
  PAYMENT:         { icon: Coins,         tint: 'text-green-300',   ring: 'ring-green-500/30 bg-green-500/10' },
  ESCALATE:        { icon: UserCheck,     tint: 'text-orange-300',  ring: 'ring-orange-500/30 bg-orange-500/10' },
  ERROR:           { icon: AlertTriangle, tint: 'text-rose-300',    ring: 'ring-rose-500/30 bg-rose-500/10' },
};

const DECISION_STYLE: Record<string, string> = {
  ALLOW:    'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/40',
  ESCALATE: 'bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/40',
  DENY:     'bg-rose-500/15 text-rose-300 ring-1 ring-rose-500/40',
};

/* ------------------------------------------------------------- components */

function CopyButton({ value }: { value: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        } catch { /* clipboard blocked; nothing useful to do */ }
      }}
      className="p-1 rounded hover:bg-white/10 transition-colors"
      title="Copy"
    >
      {done ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} className="text-slate-400" />}
    </button>
  );
}

/** The persuasive bit: every rule, what it observed, and what the limit was. */
function PolicyCheckCard({ check }: { check: PolicyCheck }) {
  const rules: RuleResult[] = useMemo(() => {
    const parsed = asJson(check.rule_results);
    return Array.isArray(parsed) ? parsed : [];
  }, [check.rule_results]);

  return (
    <div className="rounded-xl border border-slate-700/60 bg-slate-900/60 overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 px-4 py-3 border-b border-slate-700/60 bg-slate-800/40">
        <ShieldCheck size={16} className="text-emerald-300 shrink-0" />
        <span className="text-sm text-slate-300">
          Policy check{check.purchase_order_id ? ` · PO #${check.purchase_order_id}` : ''}
        </span>
        <span className="text-sm font-semibold text-slate-100 tabular-nums">
          {num(check.amount_usdc).toFixed(2)} USDC
        </span>
        <span className={`ms-auto px-2.5 py-1 rounded-md text-xs font-bold tracking-wide ${DECISION_STYLE[check.decision] || ''}`}>
          {check.decision}
          {check.denied_by_rule ? ` · ${check.denied_by_rule}` : ''}
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm min-w-[560px]">
          <thead>
            <tr className="text-slate-400 text-xs uppercase tracking-wider">
              <th className="text-start font-medium px-4 py-2 w-8"> </th>
              <th className="text-start font-medium px-2 py-2">Rule</th>
              <th className="text-start font-medium px-2 py-2">Observed</th>
              <th className="text-start font-medium px-2 py-2">Limit</th>
            </tr>
          </thead>
          <tbody>
            {rules.map((r) => {
              const failed = !r.passed;
              const isEsc = failed && r.escalates;
              return (
                <tr
                  key={r.rule}
                  className={`border-t border-slate-800 ${
                    failed ? (isEsc ? 'bg-amber-500/5' : 'bg-rose-500/5') : ''
                  }`}
                >
                  <td className="px-4 py-2 align-top">
                    {r.passed
                      ? <Check size={15} className="text-emerald-400" />
                      : isEsc
                        ? <UserCheck size={15} className="text-amber-400" />
                        : <AlertTriangle size={15} className="text-rose-400" />}
                  </td>
                  <td className="px-2 py-2 align-top">
                    <div className="font-medium text-slate-200">{r.rule}</div>
                    <div className="text-xs text-slate-400 mt-0.5 max-w-xl">{r.reason}</div>
                  </td>
                  <td className="px-2 py-2 align-top text-slate-300 tabular-nums whitespace-nowrap">
                    {String(r.observed ?? '—')}
                  </td>
                  <td className="px-2 py-2 align-top text-slate-400 tabular-nums whitespace-nowrap">
                    {String(r.limit ?? '—')}
                  </td>
                </tr>
              );
            })}
            {!rules.length && (
              <tr><td colSpan={4} className="px-4 py-4 text-slate-500">No rule detail recorded.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function PaymentCard({ p }: { p: Payment }) {
  const settled = ['COMPLETE', 'CONFIRMED', 'SENT'].includes(p.state);
  return (
    <div className={`rounded-xl border p-4 ${settled ? 'border-emerald-600/40 bg-emerald-500/5' : 'border-rose-600/40 bg-rose-500/5'}`}>
      <div className="flex flex-wrap items-center gap-3">
        <Coins size={16} className={settled ? 'text-emerald-300' : 'text-rose-300'} />
        <span className="text-lg font-bold text-slate-100 tabular-nums">
          {num(p.amount_usdc).toFixed(2)} <span className="text-sm font-medium text-slate-400">USDC</span>
        </span>
        <span className="text-sm text-slate-400">
          → {p.supplier_name || `supplier #${p.supplier_id}`} · PO #{p.purchase_order_id}
        </span>
        <span className={`ms-auto px-2 py-1 rounded text-xs font-semibold ${settled ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'}`}>
          {p.state}
        </span>
      </div>

      {p.tx_hash ? (
        <a
          href={p.explorer_url || '#'}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-flex items-center gap-2 text-sm text-cyan-300 hover:text-cyan-200 hover:underline font-mono break-all"
        >
          {truncate(p.tx_hash, 14, 10)}
          <ExternalLink size={13} className="shrink-0" />
        </a>
      ) : (
        <div className="mt-2 text-sm text-rose-300/90">
          {p.failure_reason || 'No transaction hash.'}
        </div>
      )}
    </div>
  );
}

function DecisionCard({
  d, checks, payments,
}: { d: Decision; checks: PolicyCheck[]; payments: Payment[] }) {
  const [open, setOpen] = useState(false);
  const meta = STEP_META[d.step_type] || STEP_META.ERROR;
  const Icon = meta.icon;

  const input = asJson(d.input_json);
  const output = asJson(d.output_json);
  const hasPayload = input !== null || output !== null;

  // Attach the matching policy-check / payment detail to its own step.
  const poId = input?.po_id ?? output?.po_id ?? null;
  const check = d.step_type === 'POLICY_CHECK' && poId
    ? checks.find((c) => c.purchase_order_id === poId) : undefined;
  const payment = d.step_type === 'PAYMENT' && poId
    ? payments.find((p) => p.purchase_order_id === poId) : undefined;

  return (
    <div className="relative ps-12 pb-5">
      <div className={`absolute start-0 top-0 w-9 h-9 rounded-full grid place-items-center ring-1 ${meta.ring}`}>
        <Icon size={16} className={meta.tint} />
      </div>

      <div className="rounded-xl border border-slate-700/60 bg-slate-900/40 p-4">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-mono text-slate-500">#{d.step_no}</span>
              <span className={`text-[11px] font-semibold tracking-wider ${meta.tint}`}>{d.step_type}</span>
              {d.duration_ms !== null && (
                <span className="text-[11px] text-slate-500 tabular-nums">{d.duration_ms} ms</span>
              )}
            </div>
            <p className="text-sm text-slate-200 mt-1 leading-relaxed">{d.summary}</p>
            {d.reasoning && (
              <p className="text-sm text-slate-400 mt-2 italic border-s-2 border-slate-700 ps-3">
                {d.reasoning}
              </p>
            )}
          </div>
          {hasPayload && (
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              className="shrink-0 p-1 rounded hover:bg-white/10 text-slate-400"
              title={open ? 'Hide payload' : 'Show payload'}
            >
              {open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
            </button>
          )}
        </div>

        {check && <div className="mt-3"><PolicyCheckCard check={check} /></div>}
        {payment && <div className="mt-3"><PaymentCard p={payment} /></div>}

        {open && hasPayload && (
          <pre className="mt-3 text-[11px] leading-relaxed bg-slate-950/70 border border-slate-800 rounded-lg p-3 overflow-x-auto text-slate-300">
{JSON.stringify({ input, output }, null, 2)}
          </pre>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------- the page */

export default function AgentLogPage() {
  const { user, loading: authLoading } = useAuth();
  useRouteGuard(user as any, authLoading, { feature: 'dashboard' });

  const [status, setStatus] = useState<any>(null);
  const [balance, setBalance] = useState<{ usdc: number; error?: string } | null>(null);
  const [runs, setRuns] = useState<Run[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<any>(null);
  const [running, setRunning] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    try { setStatus(await apiRequest('/agent/status')); }
    catch (e: any) { setError(e?.message || 'Failed to load agent status'); }
  }, []);

  const loadBalance = useCallback(async () => {
    try {
      const r = await apiRequest('/agent/wallet/balance');
      setBalance({ usdc: num(r?.usdc) });
    } catch (e: any) {
      // Circle's transport is flaky — say so rather than showing a false zero.
      setBalance({ usdc: 0, error: e?.message || 'unreachable' });
    }
  }, []);

  const loadRuns = useCallback(async () => {
    try {
      const r = await apiRequest('/agent/runs?limit=25');
      const list: Run[] = r?.runs || [];
      setRuns(list);
      setSelectedId((cur) => cur ?? (list[0]?.id ?? null));
    } catch (e: any) { setError(e?.message || 'Failed to load runs'); }
  }, []);

  useEffect(() => {
    (async () => {
      setLoading(true);
      await Promise.all([loadStatus(), loadBalance(), loadRuns()]);
      setLoading(false);
    })();
  }, [loadStatus, loadBalance, loadRuns]);

  useEffect(() => {
    if (selectedId === null) { setDetail(null); return; }
    let cancelled = false;
    (async () => {
      try {
        const d = await apiRequest(`/agent/runs/${selectedId}`);
        if (!cancelled) setDetail(d);
      } catch (e: any) {
        if (!cancelled) setError(e?.message || 'Failed to load run detail');
      }
    })();
    return () => { cancelled = true; };
  }, [selectedId]);

  const triggerRun = async () => {
    setRunning(true);
    setError(null);
    try {
      const r = await apiRequest('/agent/run', { method: 'POST' });
      await Promise.all([loadRuns(), loadStatus(), loadBalance()]);
      if (r?.runId) setSelectedId(r.runId);
      if (r?.status === 'ABORTED') setError(r.finalMessage || 'Run aborted.');
      if (r?.error) setError(r.error);
    } catch (e: any) {
      setError(e?.message || 'Run failed');
    } finally {
      setRunning(false);
    }
  };

  const togglePolicy = async (enabled: boolean) => {
    try {
      await apiRequest('/agent/kill-switch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled }),
      });
      await loadStatus();
    } catch (e: any) { setError(e?.message || 'Failed to toggle the policy'); }
  };

  const wallet = status?.wallet;
  const policy = status?.policy;
  const policyActive = !!policy;
  const decisions: Decision[] = detail?.decisions || [];
  const checks: PolicyCheck[] = detail?.policyChecks || [];
  const payments: Payment[] = detail?.payments || [];
  const escalations: Escalation[] = detail?.escalations || [];

  // Payments whose step never made it into the timeline still deserve to show.
  const shownPoIds = new Set(
    decisions.filter((d) => d.step_type === 'PAYMENT')
      .map((d) => asJson(d.output_json)?.po_id).filter(Boolean)
  );
  const orphanPayments = payments.filter((p) => !shownPoIds.has(p.purchase_order_id));

  return (
    <div className="flex min-h-screen bg-slate-950 text-slate-100">
      <Sidebar />
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">

        {/* ---------------------------------------------------- top bar */}
        <div className="rounded-2xl border border-slate-700/60 bg-slate-900/60 p-4 sm:p-5 mb-6">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <div>
              <h1 className="text-xl font-bold tracking-tight">Procurement Agent</h1>
              <p className="text-xs text-slate-400 mt-0.5">Autonomous reordering, governed by policy</p>
            </div>

            <span className="px-2.5 py-1 rounded-md text-[11px] font-bold tracking-wider bg-indigo-500/15 text-indigo-300 ring-1 ring-indigo-500/40">
              {(status?.blockchain || 'BASE-SEPOLIA').replace('-', ' ')} · {status?.networkMode || 'TESTNET'}
            </span>

            {wallet && (
              <div className="flex items-center gap-1.5 text-sm">
                <Wallet size={14} className="text-slate-400" />
                <span className="font-mono text-slate-300">{truncate(wallet.address, 8, 6)}</span>
                <CopyButton value={wallet.address} />
              </div>
            )}

            <div className="flex items-center gap-2 text-sm">
              <span className="text-slate-400">Balance</span>
              {balance?.error ? (
                <span className="text-amber-300" title={balance.error}>unavailable</span>
              ) : (
                <span className="font-bold tabular-nums text-emerald-300">
                  {(balance?.usdc ?? 0).toFixed(2)} USDC
                </span>
              )}
              <button onClick={loadBalance} className="p-1 rounded hover:bg-white/10 text-slate-400" title="Refresh balance">
                <RefreshCw size={13} />
              </button>
            </div>

            <div className="ms-auto flex items-center gap-3">
              <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
                <span className="text-slate-400">Policy</span>
                <input
                  type="checkbox"
                  className="sr-only peer"
                  checked={policyActive}
                  onChange={(e) => togglePolicy(e.target.checked)}
                />
                <span className="relative w-10 h-5 rounded-full bg-slate-700 peer-checked:bg-emerald-500/80 transition-colors">
                  <span className={`absolute top-0.5 start-0.5 w-4 h-4 rounded-full bg-white transition-transform ${policyActive ? 'translate-x-5 rtl:-translate-x-5' : ''}`} />
                </span>
              </label>

              <button
                type="button"
                onClick={triggerRun}
                disabled={running}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 disabled:cursor-not-allowed text-slate-950 font-semibold text-sm transition-colors"
              >
                {running ? <RefreshCw size={15} className="animate-spin" /> : <Play size={15} />}
                {running ? 'Running…' : 'Run Agent Now'}
              </button>
            </div>
          </div>

          {status && !status.enabled && (
            <div className="mt-3 text-xs text-amber-300 bg-amber-500/10 ring-1 ring-amber-500/30 rounded-lg px-3 py-2">
              AGENT_ENABLED is not set to true on the server — runs will abort without doing anything.
            </div>
          )}
          {policy && (
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-400">
              <span>Per tx <b className="text-slate-200 tabular-nums">{num(policy.per_transaction_cap_usdc).toFixed(0)}</b></span>
              <span>Daily <b className="text-slate-200 tabular-nums">{num(policy.daily_cap_usdc).toFixed(0)}</b></span>
              <span>Monthly <b className="text-slate-200 tabular-nums">{num(policy.monthly_cap_usdc).toFixed(0)}</b></span>
              <span>Approval above <b className="text-slate-200 tabular-nums">{num(policy.human_approval_above_usdc).toFixed(0)}</b></span>
              <span>Max/run <b className="text-slate-200 tabular-nums">{policy.max_payments_per_run}</b></span>
              <span>Max/day <b className="text-slate-200 tabular-nums">{policy.max_payments_per_day}</b></span>
            </div>
          )}
        </div>

        {error && (
          <div className="mb-5 rounded-lg bg-rose-500/10 ring-1 ring-rose-500/30 text-rose-200 px-4 py-3 text-sm flex items-start gap-2">
            <AlertTriangle size={16} className="shrink-0 mt-0.5" />
            <span className="flex-1">{error}</span>
            <button onClick={() => setError(null)} className="text-rose-300/70 hover:text-rose-200">✕</button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-[260px_minmax(0,1fr)] gap-6">

          {/* ------------------------------------------------ run list */}
          <aside className="space-y-2">
            <h2 className="text-xs uppercase tracking-wider text-slate-500 font-semibold px-1">Runs</h2>
            {loading && <div className="text-sm text-slate-500 px-1">Loading…</div>}
            {!loading && !runs.length && (
              <div className="text-sm text-slate-500 px-1">No runs yet. Press “Run Agent Now”.</div>
            )}
            {runs.map((r) => {
              const active = r.id === selectedId;
              const tone = r.status === 'COMPLETED' ? 'text-emerald-300'
                : r.status === 'FAILED' ? 'text-rose-300'
                : r.status === 'ABORTED' ? 'text-slate-400' : 'text-cyan-300';
              return (
                <button
                  key={r.id}
                  onClick={() => setSelectedId(r.id)}
                  className={`w-full text-start rounded-xl border p-3 transition-colors ${
                    active ? 'border-cyan-500/60 bg-cyan-500/10' : 'border-slate-700/60 bg-slate-900/40 hover:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold">Run #{r.id}</span>
                    <span className={`text-[11px] font-bold ${tone}`}>{r.status}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    {r.trigger_type} · {new Date(r.started_at).toLocaleString()}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1.5 tabular-nums">
                    {r.payments_made} paid · {r.escalations} escalated · {num(r.total_spent_usdc).toFixed(0)} USDC
                  </div>
                </button>
              );
            })}
          </aside>

          {/* ------------------------------------------------- timeline */}
          <section>
            {detail?.run && (
              <div className="mb-5 grid grid-cols-2 sm:grid-cols-5 gap-3">
                {[
                  ['Scanned', detail.run.items_scanned],
                  ['POs', detail.run.pos_created],
                  ['Paid', detail.run.payments_made],
                  ['Escalated', detail.run.escalations],
                  ['Spent', `${num(detail.run.total_spent_usdc).toFixed(0)} USDC`],
                ].map(([label, value]) => (
                  <div key={String(label)} className="rounded-xl border border-slate-700/60 bg-slate-900/40 px-3 py-2.5">
                    <div className="text-[11px] uppercase tracking-wider text-slate-500">{label}</div>
                    <div className="text-lg font-bold tabular-nums mt-0.5">{String(value)}</div>
                  </div>
                ))}
              </div>
            )}

            {detail?.run?.error_message && (
              <div className="mb-5 rounded-lg bg-rose-500/10 ring-1 ring-rose-500/30 text-rose-200 px-4 py-3 text-sm">
                {detail.run.error_message}
              </div>
            )}

            {escalations.length > 0 && (
              <div className="mb-5 rounded-xl border border-amber-600/40 bg-amber-500/5 p-4">
                <div className="flex items-center gap-2 mb-2">
                  <UserCheck size={16} className="text-amber-300" />
                  <h3 className="text-sm font-semibold text-amber-200">Awaiting a human</h3>
                </div>
                <ul className="space-y-1.5">
                  {escalations.map((e) => (
                    <li key={e.id} className="text-sm text-slate-300 flex flex-wrap gap-2">
                      <span className="tabular-nums font-semibold">{num(e.amount_usdc).toFixed(2)} USDC</span>
                      <span className="text-slate-400">PO #{e.purchase_order_id}</span>
                      <span className="text-slate-500">— {e.reason}</span>
                      <span className="ms-auto text-xs text-amber-300">{e.status}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="relative">
              {decisions.length > 1 && (
                <div className="absolute start-[18px] top-4 bottom-4 w-px bg-slate-800" aria-hidden />
              )}
              {decisions.map((d) => (
                <DecisionCard key={d.step_no} d={d} checks={checks} payments={payments} />
              ))}
            </div>

            {orphanPayments.length > 0 && (
              <div className="space-y-3 mt-2">
                <h3 className="text-xs uppercase tracking-wider text-slate-500 font-semibold">Payments</h3>
                {orphanPayments.map((p) => <PaymentCard key={p.id} p={p} />)}
              </div>
            )}

            {!loading && selectedId && !decisions.length && (
              <div className="text-sm text-slate-500">This run recorded no steps.</div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
