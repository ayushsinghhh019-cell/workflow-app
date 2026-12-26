'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Coins,
  Brain,
  AlertTriangle,
  ThumbsUp,
  Download,
  RefreshCw,
  Sliders,
  Check,
  Clock,
} from 'lucide-react';

interface AdminAiPayload {
  schemaReady: boolean;
  dailySpendCapUsd: number;
  totalSpendUsd: number;
  totalCallsLogged: number;
  satisfactionPct: number | null;
  totalFeedback: number;
  featureBreakdown: {
    feature: string;
    calls: number;
    creditsUsed: number;
    estimatedUsd: number;
    avgLatencyMs: number | null;
  }[];
  topMisunderstoodTopics: { topic: string; count: number }[];
  issueBreakdown: { category: string; count: number }[];
  recentIssues: {
    id: string;
    feature: string;
    rating: string;
    issue_category: string;
    topic: string;
    note: string;
    created_at: string;
  }[];
  consentedEvalSamples: {
    id: string;
    feature: string;
    rating: string;
    issue_category: string;
    topic: string;
    prompt: string;
    response: string;
    note: string;
    created_at: string;
  }[];
  tiers: { id: string; name: string; price_inr: number; monthly_credits: number; yaar_daily_sessions: number; yaar_max_minutes: number }[];
  costs: { feature: string; credits: number; estimated_usd: number; description: string }[];
}

export default function FounderAiDashboard({ accessToken }: { accessToken: string }) {
  const [data, setData] = useState<AdminAiPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savingFeature, setSavingFeature] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [draftCosts, setDraftCosts] = useState<Record<string, number>>({});

  const loadAiStats = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/ai', {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: 'no-store',
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'Could not load AI telemetry.');
      setData(json);
      const nextDraft: Record<string, number> = {};
      for (const c of json.costs || []) nextDraft[c.feature] = c.credits;
      setDraftCosts(nextDraft);
    } catch (e: any) {
      setError(e?.message || 'Error loading telemetry');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void loadAiStats();
  }, [loadAiStats]);

  const handleSaveCost = async (feature: string) => {
    setSavingFeature(feature);
    setSavedNotice(null);
    try {
      const res = await fetch('/api/admin/ai', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          action: 'update_cost',
          feature,
          credits: draftCosts[feature] ?? 2,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'Update failed');
      setSavedNotice(`Updated ${feature} to ${draftCosts[feature]} FC`);
      void loadAiStats();
    } catch (e: any) {
      setError(e?.message || 'Could not update credit cost');
    } finally {
      setSavingFeature(null);
    }
  };

  const handleExportEvalJsonl = () => {
    if (!data?.consentedEvalSamples?.length) return;
    const jsonl = data.consentedEvalSamples.map((s) => JSON.stringify(s)).join('\n');
    const blob = new Blob([jsonl], { type: 'application/x-ndjson' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `studyflow-consented-eval-${new Date().toISOString().slice(0, 10)}.jsonl`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading && !data) {
    return <div className="card p-8 text-center text-sm" style={{ color: 'var(--text-3)' }}>Loading AI quality telemetry...</div>;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold" style={{ color: 'var(--text-1)' }}>
            AI Quality, Flow Credits &amp; Cost Telemetry
          </h2>
          <p className="text-xs" style={{ color: 'var(--text-3)' }}>
            Monitor misunderstood topics, student satisfaction, API cost safety cap, and live credit pricing.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadAiStats()}
            className="btn-secondary text-xs h-9 px-3.5"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
          <button
            type="button"
            disabled={!data?.consentedEvalSamples?.length}
            onClick={handleExportEvalJsonl}
            className="btn-primary text-xs h-9 px-3.5 disabled:opacity-50"
          >
            <Download size={13} /> Export Consented Eval ({data?.consentedEvalSamples?.length ?? 0})
          </button>
        </div>
      </div>

      {data && !data.schemaReady && (
        <div className="p-4 rounded-2xl border text-xs" style={{ background: 'rgba(217,119,6,0.08)', borderColor: 'rgba(217,119,6,0.25)', color: 'var(--color-warning)' }}>
          Run <code className="font-mono">supabase/ai_monetization_quality_schema.sql</code> in Supabase SQL Editor to persist ledger, live wallet mutations, and admin cost edits across deployments.
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-xl border text-xs font-medium" style={{ background: 'rgba(220,38,38,0.08)', borderColor: 'rgba(220,38,38,0.25)', color: 'var(--color-danger)' }}>
          {error}
        </div>
      )}
      {savedNotice && (
        <div className="p-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5" style={{ background: 'rgba(5,150,105,0.08)', borderColor: 'rgba(5,150,105,0.25)', color: 'var(--color-success)' }}>
          <Check size={14} /> {savedNotice}
        </div>
      )}

      {data && (
        <>
          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="card p-4">
              <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-3)' }}>
                Est. Spend vs Cap
              </div>
              <div className="text-xl font-black mt-1 tabular-nums" style={{ color: 'var(--text-1)' }}>
                ${data.totalSpendUsd.toFixed(3)} / ${data.dailySpendCapUsd.toFixed(2)}
              </div>
              <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-3)' }}>
                {data.totalCallsLogged} billed requests logged
              </div>
            </div>

            <div className="card p-4">
              <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-3)' }}>
                Student Satisfaction
              </div>
              <div className="text-xl font-black mt-1 tabular-nums flex items-center gap-1.5" style={{ color: 'var(--color-success)' }}>
                <ThumbsUp size={18} />
                {data.satisfactionPct !== null ? `${data.satisfactionPct}%` : '—'}
              </div>
              <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-3)' }}>
                {data.totalFeedback} total ratings received
              </div>
            </div>

            <div className="card p-4">
              <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-3)' }}>
                Flagged Issues
              </div>
              <div className="text-xl font-black mt-1 tabular-nums flex items-center gap-1.5" style={{ color: 'var(--color-warning)' }}>
                <AlertTriangle size={18} />
                {data.recentIssues.length}
              </div>
              <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-3)' }}>
                Across clarity, accuracy &amp; language
              </div>
            </div>

            <div className="card p-4">
              <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-3)' }}>
                Consented Eval Pool
              </div>
              <div className="text-xl font-black mt-1 tabular-nums flex items-center gap-1.5" style={{ color: 'var(--accent)' }}>
                <Brain size={18} />
                {data.consentedEvalSamples.length}
              </div>
              <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-3)' }}>
                PII-stripped &amp; opt-in only
              </div>
            </div>
          </div>

          {/* Usage Breakdown + Weak Topics */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="card p-5 space-y-3">
              <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--text-1)' }}>
                <Clock size={15} style={{ color: 'var(--accent)' }} /> Feature Usage &amp; Latency
              </h3>
              {data.featureBreakdown.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--text-3)' }}>No feature usage logged in DB yet.</p>
              ) : (
                <div className="space-y-2">
                  {data.featureBreakdown.map((f) => (
                    <div key={f.feature} className="p-3 rounded-xl border flex items-center justify-between text-xs" style={{ background: 'var(--surface-0)', borderColor: 'var(--border-subtle)' }}>
                      <div>
                        <span className="font-bold font-mono" style={{ color: 'var(--text-1)' }}>{f.feature}</span>
                        <span className="block text-[11px]" style={{ color: 'var(--text-3)' }}>
                          {f.calls} calls · {f.avgLatencyMs !== null ? `${f.avgLatencyMs}ms avg` : 'no latency sample'}
                        </span>
                      </div>
                      <div className="text-right tabular-nums">
                        <div className="font-bold" style={{ color: 'var(--accent)' }}>{f.creditsUsed} FC</div>
                        <div className="text-[11px]" style={{ color: 'var(--text-3)' }}>${f.estimatedUsd.toFixed(4)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card p-5 space-y-3">
              <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--text-1)' }}>
                <AlertTriangle size={15} style={{ color: 'var(--color-warning)' }} /> Frequently Misunderstood Topics &amp; Issues
              </h3>
              {data.topMisunderstoodTopics.length === 0 && data.recentIssues.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--text-3)' }}>No negative ratings or topic flags logged yet.</p>
              ) : (
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-1.5">
                    {data.topMisunderstoodTopics.map((t) => (
                      <span key={t.topic} className="text-xs px-2.5 py-1 rounded-full border font-semibold" style={{ background: 'rgba(217,119,6,0.08)', borderColor: 'rgba(217,119,6,0.25)', color: 'var(--color-warning)' }}>
                        {t.topic} ({t.count})
                      </span>
                    ))}
                  </div>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto pt-1">
                    {data.recentIssues.slice(0, 6).map((iss) => (
                      <div key={iss.id} className="p-2.5 rounded-xl border text-xs" style={{ background: 'var(--surface-0)', borderColor: 'var(--border-subtle)' }}>
                        <div className="flex items-center justify-between font-bold">
                          <span>{iss.feature} · {iss.issue_category}</span>
                          <span className="uppercase text-[10px]" style={{ color: 'var(--color-danger)' }}>{iss.rating}</span>
                        </div>
                        {iss.note && <p className="mt-1 text-[11px]" style={{ color: 'var(--text-2)' }}>{iss.note}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Dynamic Flow Credit Configurator */}
          <div className="card p-5 space-y-3">
            <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--text-1)' }}>
              <Sliders size={15} style={{ color: 'var(--accent)' }} /> Dynamic Flow Credit Pricing (Zero-Deploy Config)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {data.costs.map((c) => (
                <div key={c.feature} className="p-3.5 rounded-2xl border space-y-2" style={{ background: 'var(--surface-0)', borderColor: 'var(--border-subtle)' }}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold font-mono" style={{ color: 'var(--text-1)' }}>{c.feature}</span>
                    <Coins size={13} style={{ color: 'var(--color-warning)' }} />
                  </div>
                  <p className="text-[11px]" style={{ color: 'var(--text-3)' }}>{c.description}</p>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={draftCosts[c.feature] ?? c.credits}
                      onChange={(e) =>
                        setDraftCosts((prev) => ({ ...prev, [c.feature]: Number(e.target.value) }))
                      }
                      className="input-premium text-xs w-20"
                      style={{ height: 34 }}
                    />
                    <span className="text-xs font-semibold" style={{ color: 'var(--text-2)' }}>FC</span>
                    <button
                      type="button"
                      disabled={!data.schemaReady || savingFeature === c.feature}
                      onClick={() => void handleSaveCost(c.feature)}
                      className="btn-secondary text-[11px] h-[34px] px-3 ml-auto disabled:opacity-50"
                    >
                      {savingFeature === c.feature ? 'Saving...' : 'Update'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
