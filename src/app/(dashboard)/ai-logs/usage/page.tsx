'use client';

import React, { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/providers/auth-provider';
import { Gauge, RefreshCw, MessageSquare, Mic, AlertTriangle } from 'lucide-react';

interface ModeTokenStatus {
  used: number;
  limit: number | null;
  remaining: number | null;
  percent: number;
  depleted: boolean;
}

interface TenantUsageResponse {
  tenantId: string;
  text: ModeTokenStatus;
  voice: ModeTokenStatus;
}

function UsageCard({
  title,
  subtitle,
  icon,
  status,
  accent,
  loading,
}: {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  status: ModeTokenStatus;
  accent: 'indigo' | 'purple';
  loading: boolean;
}) {
  const hasLimit = status.limit !== null;
  const clampedPercent = hasLimit ? Math.min(100, Math.max(0, status.percent)) : 0;

  const barColor = status.depleted
    ? 'bg-red-500'
    : clampedPercent >= 80
    ? 'bg-amber-500'
    : accent === 'indigo'
    ? 'bg-indigo-600'
    : 'bg-purple-600';

  const badgeClass =
    accent === 'indigo' ? 'text-indigo-600' : 'text-purple-600';

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className={`flex h-10 w-10 items-center justify-center rounded-xl ${
              accent === 'indigo' ? 'bg-indigo-50 text-indigo-600' : 'bg-purple-50 text-purple-600'
            }`}
          >
            {icon}
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">{title}</h2>
            <p className="text-xs text-slate-500">{subtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!loading && status.depleted && (
            <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700 border border-red-200">
              <AlertTriangle className="h-3.5 w-3.5" />
              Limit Reached
            </span>
          )}
          <span className={`text-sm font-bold ${status.depleted ? 'text-red-600' : badgeClass}`}>
            {loading ? '...' : hasLimit ? `${clampedPercent.toFixed(1)}%` : 'Unlimited'}
          </span>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="space-y-2">
        <div className="h-4 w-full overflow-hidden rounded-full bg-slate-100 border border-slate-200">
          <div
            className={`h-full rounded-full transition-all duration-500 ${barColor}`}
            style={{ width: `${loading ? 0 : hasLimit ? clampedPercent : 0}%` }}
          />
        </div>

        <div className="flex items-center justify-between text-xs font-medium text-slate-600">
          <span>0 tokens</span>
          <span className="font-semibold text-slate-900">
            {loading ? 'Loading...' : `${status.used.toLocaleString()} tokens used`}
          </span>
          <span>{hasLimit ? `${status.limit!.toLocaleString()} tokens` : 'Unlimited'}</span>
        </div>
      </div>

      {/* Counters */}
      <div className="grid grid-cols-1 gap-4 pt-1 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-xs font-medium text-slate-500">Used Tokens</p>
          <p className="mt-1 text-xl font-bold text-slate-900">
            {loading ? '—' : status.used.toLocaleString()}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-xs font-medium text-slate-500">Remaining Tokens</p>
          <p className={`mt-1 text-xl font-bold ${status.depleted ? 'text-red-600' : 'text-emerald-600'}`}>
            {loading ? '—' : status.remaining !== null ? status.remaining.toLocaleString() : 'Unlimited'}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-xs font-medium text-slate-500">Allocated Limit</p>
          <p className="mt-1 text-xl font-bold text-slate-900">
            {loading ? '—' : hasLimit ? status.limit!.toLocaleString() : 'Unlimited'}
          </p>
        </div>
      </div>
    </div>
  );
}

const EMPTY_STATUS: ModeTokenStatus = {
  used: 0,
  limit: null,
  remaining: null,
  percent: 0,
  depleted: false,
};

export default function AiUsagePage() {
  const { isAuthenticated, isLoading } = useAuth();
  const [loading, setLoading] = useState(true);
  const [usage, setUsage] = useState<TenantUsageResponse>({
    tenantId: '',
    text: EMPTY_STATUS,
    voice: EMPTY_STATUS,
  });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      loadUsage();
    } else if (!isLoading && !isAuthenticated) {
      setLoading(false);
    }
  }, [isAuthenticated, isLoading]);

  async function loadUsage() {
    try {
      setLoading(true);
      setError(null);
      const res = await api.get<{ status: string; data: TenantUsageResponse }>('/api/ai-logs/usage');
      if (res?.data) {
        setUsage(res.data);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load AI usage data.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
            <Gauge className="h-7 w-7 text-indigo-600" />
            AI Usage
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Track your workspace&apos;s separate Text LLM and Voice LLM token consumption against allocated limits.
          </p>
        </div>

        <button
          onClick={loadUsage}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl bg-white border border-slate-200 shadow-xs px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Usage
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <UsageCard
        title="Text LLM Token Usage"
        subtitle="Chat completions (gpt-4o-mini / OpenRouter)"
        icon={<MessageSquare className="h-5 w-5" />}
        status={usage.text}
        accent="indigo"
        loading={loading}
      />

      <UsageCard
        title="Voice LLM Token Usage"
        subtitle="Realtime voice sessions (gpt-realtime-mini)"
        icon={<Mic className="h-5 w-5" />}
        status={usage.voice}
        accent="purple"
        loading={loading}
      />
    </div>
  );
}
