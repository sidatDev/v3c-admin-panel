'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/providers/auth-provider';
import {
  ShieldCheck,
  Users,
  Building2,
  Search,
  RefreshCw,
  Lock,
  SlidersHorizontal,
  X,
  MessageSquare,
  Mic,
  Trash2,
  AlertTriangle,
  Plus,
  History,
} from 'lucide-react';
import { toast } from 'sonner';

interface ModeTokenStatus {
  used: number;
  limit: number | null;
  remaining: number | null;
  percent: number;
  depleted: boolean;
}

interface AccountRow {
  id: number;
  name: string;
  email: string;
  role: string;
  status: string;
  createdAt: string;
  lastLogin: string | null;
  Tenant: {
    id: string;
    name: string;
    slug: string;
    status: string;
  } | null;
  tokenUsage?: {
    tenantId: string;
    text: ModeTokenStatus;
    voice: ModeTokenStatus;
  };
}

function TokenCell({ status }: { status?: ModeTokenStatus }) {
  const used = status?.used ?? 0;
  const limit = status?.limit ?? null;
  const percent = status?.percent ?? 0;

  const isZero = limit === 0;
  const isAllocated = limit !== null && limit > 0;

  const containerClass = isZero
    ? 'rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5'
    : isAllocated
    ? 'rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5'
    : 'px-1 py-1';

  const textClass = isZero
    ? 'font-bold text-red-700'
    : isAllocated
    ? 'font-semibold text-emerald-700'
    : 'text-slate-500';

  const barClass = isZero
    ? 'bg-red-500'
    : isAllocated
    ? 'bg-emerald-500'
    : 'bg-slate-400';

  return (
    <div className={`min-w-[140px] space-y-1 ${containerClass}`}>
      <div className="flex items-center justify-between text-[11px] font-medium">
        <span className={isZero ? 'text-red-800' : isAllocated ? 'text-emerald-900' : 'text-slate-900'}>
          {used.toLocaleString()}
        </span>
        <span className={textClass}>
          / {limit !== null ? limit.toLocaleString() : 'Unlimited'}
        </span>
      </div>
      {limit !== null && (
        <div className={`h-1.5 w-full overflow-hidden rounded-full ${isZero ? 'bg-red-100' : 'bg-emerald-100'}`}>
          <div
            className={`h-full rounded-full transition-all ${barClass}`}
            style={{ width: `${Math.min(100, percent)}%` }}
          />
        </div>
      )}
    </div>
  );
}

export default function AllAccountsPage() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const isAllowed = user?.email?.toLowerCase() === 'admin@example.com';

  const [accounts, setAccounts] = useState<AccountRow[]>([]);
  const [totalTenants, setTotalTenants] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  // Allocation / Top-Up Modal State
  const [editing, setEditing] = useState<AccountRow | null>(null);
  const [allocMode, setAllocMode] = useState<'topup' | 'set'>('topup');
  const [textLimitInput, setTextLimitInput] = useState('');
  const [voiceLimitInput, setVoiceLimitInput] = useState('');
  const [topupNote, setTopupNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [topupHistory, setTopupHistory] = useState<
    Array<{ id: number; textTokens: number; voiceTokens: number; note: string | null; allocatedBy: string | null; createdAt: string }>
  >([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Delete Modal State
  const [deleting, setDeleting] = useState<AccountRow | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (!isLoading && isAuthenticated && isAllowed) {
      loadAccounts();
    } else if (!isLoading) {
      setLoading(false);
    }
  }, [isAuthenticated, isLoading, isAllowed]);

  async function loadAccounts() {
    try {
      setLoading(true);
      setError(null);
      const res = await api.get<{
        status: string;
        data: { users: AccountRow[]; totalUsers: number; totalTenants: number };
      }>('/api/super-admin/all-accounts');
      setAccounts(res.data?.users || []);
      setTotalTenants(res.data?.totalTenants || 0);
    } catch (err: any) {
      setError(err?.message || 'Failed to load accounts.');
    } finally {
      setLoading(false);
    }
  }

  async function openAllocationModal(acc: AccountRow) {
    setEditing(acc);
    setAllocMode('topup');
    setTextLimitInput('');
    setVoiceLimitInput('');
    setTopupNote('');
    setTopupHistory([]);

    if (acc.Tenant?.id) {
      try {
        setLoadingHistory(true);
        const res = await api.get<{
          status: string;
          data: { topups: Array<{ id: number; textTokens: number; voiceTokens: number; note: string | null; allocatedBy: string | null; createdAt: string }> };
        }>(`/api/super-admin/tenants/${acc.Tenant.id}/token-topups`);
        setTopupHistory(res.data?.topups || []);
      } catch {
        setTopupHistory([]);
      } finally {
        setLoadingHistory(false);
      }
    }
  }

  function switchAllocMode(next: 'topup' | 'set') {
    setAllocMode(next);
    if (!editing) return;
    if (next === 'set') {
      const tLim = editing.tokenUsage?.text?.limit;
      const vLim = editing.tokenUsage?.voice?.limit;
      setTextLimitInput(tLim !== null && tLim !== undefined ? String(tLim) : '');
      setVoiceLimitInput(vLim !== null && vLim !== undefined ? String(vLim) : '');
    } else {
      setTextLimitInput('');
      setVoiceLimitInput('');
      setTopupNote('');
    }
  }

  async function handleSaveAllocation(e: React.FormEvent) {
    e.preventDefault();
    if (!editing?.Tenant?.id) return;

    const textTokenLimit = textLimitInput.trim() === '' ? (allocMode === 'topup' ? 0 : null) : Number(textLimitInput.trim());
    const voiceTokenLimit = voiceLimitInput.trim() === '' ? (allocMode === 'topup' ? 0 : null) : Number(voiceLimitInput.trim());

    if (
      (textTokenLimit !== null && (!Number.isFinite(textTokenLimit) || textTokenLimit < 0)) ||
      (voiceTokenLimit !== null && (!Number.isFinite(voiceTokenLimit) || voiceTokenLimit < 0))
    ) {
      toast.error('Please enter valid non-negative numbers.');
      return;
    }

    if (allocMode === 'topup' && (textTokenLimit || 0) === 0 && (voiceTokenLimit || 0) === 0) {
      toast.error('Enter at least one Text or Voice token amount to top up.');
      return;
    }

    try {
      setSaving(true);
      const tenantId = editing.Tenant.id;
      const res = await api.put<{
        status: string;
        data: {
          tenantId: string;
          text: ModeTokenStatus;
          voice: ModeTokenStatus;
          topups?: Array<{ id: number; textTokens: number; voiceTokens: number; note: string | null; allocatedBy: string | null; createdAt: string }>;
        };
      }>(`/api/super-admin/tenants/${tenantId}/token-allocation`, {
        mode: allocMode,
        textTokenLimit,
        voiceTokenLimit,
        note: allocMode === 'topup' ? topupNote.trim() || undefined : undefined,
      });

      setAccounts((prev) =>
        prev.map((row) =>
          row.Tenant?.id === tenantId
            ? { ...row, tokenUsage: { tenantId: res.data.tenantId, text: res.data.text, voice: res.data.voice } }
            : row
        )
      );
      setEditing((prev) =>
        prev
          ? { ...prev, tokenUsage: { tenantId: res.data.tenantId, text: res.data.text, voice: res.data.voice } }
          : null
      );
      if (res.data.topups) setTopupHistory(res.data.topups);
      if (allocMode === 'topup') {
        setTextLimitInput('');
        setVoiceLimitInput('');
        setTopupNote('');
      }

      toast.success(
        allocMode === 'topup'
          ? `Tokens topped up for ${editing.Tenant.name}!`
          : `Token limits updated for ${editing.Tenant.name}!`
      );
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save token allocation.');
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleting) return;
    try {
      setIsDeleting(true);
      const deletedTenantId = deleting.Tenant?.id;
      await api.delete(`/api/super-admin/accounts/${deleting.id}`);

      setAccounts((prev) =>
        deletedTenantId
          ? prev.filter((row) => row.Tenant?.id !== deletedTenantId && row.id !== deleting.id)
          : prev.filter((row) => row.id !== deleting.id)
      );
      if (deletedTenantId) {
        setTotalTenants((prev) => Math.max(0, prev - 1));
      }

      toast.success(
        `Deleted account ${deleting.email} and workspace ${deleting.Tenant?.name || ''}`
      );
      setDeleting(null);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to delete account.');
    } finally {
      setIsDeleting(false);
    }
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return accounts;
    return accounts.filter(
      (a) =>
        a.name?.toLowerCase().includes(q) ||
        a.email?.toLowerCase().includes(q) ||
        a.role?.toLowerCase().includes(q) ||
        a.Tenant?.name?.toLowerCase().includes(q) ||
        a.Tenant?.slug?.toLowerCase().includes(q)
    );
  }, [accounts, search]);

  if (!isLoading && !isAllowed) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center rounded-2xl border border-red-200 bg-red-50 p-10 text-center">
        <Lock className="h-10 w-10 text-red-500" />
        <h1 className="mt-3 text-xl font-bold text-red-800">Access Restricted</h1>
        <p className="mt-1 text-sm text-red-600">
          This page is only accessible to <span className="font-semibold">admin@example.com</span>.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
            <ShieldCheck className="h-7 w-7 text-indigo-600" />
            All User Accounts &amp; Token Control
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Allocate separate Text LLM and Voice LLM token limits for any workspace. Limits are enforced live on chat and voice requests.
          </p>
        </div>

        <button
          onClick={loadAccounts}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl bg-white border border-slate-200 shadow-xs px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Total User Accounts</p>
            <p className="text-2xl font-bold text-slate-900">{loading ? '—' : accounts.length}</p>
          </div>
        </div>
        <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Total Tenants / Workspaces</p>
            <p className="text-2xl font-bold text-slate-900">{loading ? '—' : totalTenants}</p>
          </div>
        </div>
      </div>

      {/* Search Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, role, or company workspace..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Accounts Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Tenant / Workspace</th>
                <th className="px-4 py-3">Text Tokens (Used / Limit)</th>
                <th className="px-4 py-3">Voice Tokens (Used / Limit)</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    Loading accounts...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    No matching accounts found.
                  </td>
                </tr>
              ) : (
                filtered.map((acc) => (
                  <tr key={acc.id} className="hover:bg-slate-50 transition">
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">{acc.id}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{acc.name}</div>
                      <div className="text-xs text-slate-500">{acc.email}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                        {acc.role}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-800">{acc.Tenant?.name || '—'}</div>
                      <div className="font-mono text-[11px] text-slate-400">
                        {acc.Tenant?.slug || ''}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <TokenCell status={acc.tokenUsage?.text} />
                    </td>
                    <td className="px-4 py-3">
                      <TokenCell status={acc.tokenUsage?.voice} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        {acc.Tenant?.id && (
                          <button
                            onClick={() => openAllocationModal(acc)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition whitespace-nowrap"
                          >
                            <SlidersHorizontal className="h-3.5 w-3.5" />
                            Allocate
                          </button>
                        )}
                        {acc.email.toLowerCase() !== 'admin@example.com' && (
                          <button
                            onClick={() => setDeleting(acc)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 transition whitespace-nowrap"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Token Top-Up & Allocation Modal */}
      {editing && editing.Tenant && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Manage Company Tokens</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Workspace: <span className="font-semibold text-slate-700">{editing.Tenant.name}</span>
                </p>
              </div>
              <button
                onClick={() => setEditing(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Mode Tabs */}
            <div className="mt-4 flex gap-1 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => switchAllocMode('topup')}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
                  allocMode === 'topup' ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Plus className="h-3.5 w-3.5" />
                Top Up (Add Tokens)
              </button>
              <button
                type="button"
                onClick={() => switchAllocMode('set')}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
                  allocMode === 'set' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Set Fixed Limit
              </button>
            </div>

            <form onSubmit={handleSaveAllocation} className="mt-4 space-y-4">
              {/* Text Limit */}
              <div className="space-y-1.5">
                <label className="flex items-center justify-between text-xs font-semibold text-slate-700">
                  <span className="flex items-center gap-1.5">
                    <MessageSquare className="h-3.5 w-3.5 text-indigo-600" />
                    {allocMode === 'topup' ? 'Add Text Tokens (+)' : 'Text LLM Token Limit'}
                  </span>
                  <span className="font-normal text-slate-500">
                    Current: {editing.tokenUsage?.text?.limit !== null && editing.tokenUsage?.text?.limit !== undefined ? editing.tokenUsage.text.limit.toLocaleString() : 'Unlimited'} (Used: {(editing.tokenUsage?.text?.used ?? 0).toLocaleString()})
                  </span>
                </label>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={textLimitInput}
                  onChange={(e) => setTextLimitInput(e.target.value)}
                  placeholder={allocMode === 'topup' ? 'e.g. 50000' : 'Leave blank for Unlimited (or 0 to block)'}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                />
                {allocMode === 'topup' && Number(textLimitInput) > 0 && (
                  <p className="text-[11px] font-medium text-emerald-700">
                    New total Text limit: {((editing.tokenUsage?.text?.limit ?? 0) + Number(textLimitInput)).toLocaleString()} tokens
                  </p>
                )}
              </div>

              {/* Voice Limit */}
              <div className="space-y-1.5">
                <label className="flex items-center justify-between text-xs font-semibold text-slate-700">
                  <span className="flex items-center gap-1.5">
                    <Mic className="h-3.5 w-3.5 text-purple-600" />
                    {allocMode === 'topup' ? 'Add Voice Tokens (+)' : 'Voice LLM Token Limit'}
                  </span>
                  <span className="font-normal text-slate-500">
                    Current: {editing.tokenUsage?.voice?.limit !== null && editing.tokenUsage?.voice?.limit !== undefined ? editing.tokenUsage.voice.limit.toLocaleString() : 'Unlimited'} (Used: {(editing.tokenUsage?.voice?.used ?? 0).toLocaleString()})
                  </span>
                </label>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={voiceLimitInput}
                  onChange={(e) => setVoiceLimitInput(e.target.value)}
                  placeholder={allocMode === 'topup' ? 'e.g. 20000' : 'Leave blank for Unlimited (or 0 to block)'}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-purple-500 focus:bg-white focus:outline-none"
                />
                {allocMode === 'topup' && Number(voiceLimitInput) > 0 && (
                  <p className="text-[11px] font-medium text-purple-700">
                    New total Voice limit: {((editing.tokenUsage?.voice?.limit ?? 0) + Number(voiceLimitInput)).toLocaleString()} tokens
                  </p>
                )}
              </div>

              {allocMode === 'topup' && (
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">Top-Up Note (optional)</label>
                  <input
                    type="text"
                    value={topupNote}
                    onChange={(e) => setTopupNote(e.target.value)}
                    placeholder="e.g. Monthly recharge, Bonus package"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
                  />
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className={`rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-60 ${
                    allocMode === 'topup'
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-indigo-600 hover:bg-indigo-700'
                  }`}
                >
                  {saving ? 'Saving...' : allocMode === 'topup' ? 'Top Up Tokens' : 'Save Fixed Limits'}
                </button>
              </div>
            </form>

            {/* Top-Up History Table */}
            <div className="mt-6 border-t border-slate-200 pt-4">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500 mb-2">
                <History className="h-3.5 w-3.5" />
                Top-Up History ({topupHistory.length})
              </div>
              {loadingHistory ? (
                <p className="text-xs text-slate-400 py-3">Loading history...</p>
              ) : topupHistory.length === 0 ? (
                <p className="text-xs text-slate-400 py-3">No top-ups recorded yet for this company.</p>
              ) : (
                <div className="max-h-44 overflow-y-auto rounded-xl border border-slate-200">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                      <tr>
                        <th className="px-3 py-2">Date</th>
                        <th className="px-3 py-2">Text</th>
                        <th className="px-3 py-2">Voice</th>
                        <th className="px-3 py-2">Note</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {topupHistory.map((t) => (
                        <tr key={t.id}>
                          <td className="px-3 py-2 font-mono text-slate-500 whitespace-nowrap">
                            {new Date(t.createdAt).toLocaleString('en-US', { dateStyle: 'short', timeStyle: 'short' })}
                          </td>
                          <td className="px-3 py-2 font-mono font-semibold text-emerald-700">
                            {t.textTokens > 0 ? `+${t.textTokens.toLocaleString()}` : '—'}
                          </td>
                          <td className="px-3 py-2 font-mono font-semibold text-purple-700">
                            {t.voiceTokens > 0 ? `+${t.voiceTokens.toLocaleString()}` : '—'}
                          </td>
                          <td className="px-3 py-2 text-slate-600">{t.note || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-red-200 bg-white p-6 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900">Delete Account &amp; Workspace?</h2>
                <p className="mt-1 text-sm text-slate-600">
                  This will permanently delete both the user account and its associated workspace
                  from the live database:
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
              <div>
                <span className="font-semibold text-slate-700">User Account:</span>{' '}
                <span className="text-slate-900">{deleting.name} ({deleting.email})</span>
              </div>
              <div>
                <span className="font-semibold text-slate-700">Workspace / Tenant:</span>{' '}
                <span className="text-slate-900">
                  {deleting.Tenant?.name || '—'} {deleting.Tenant?.slug ? `(${deleting.Tenant.slug})` : ''}
                </span>
              </div>
            </div>

            {deleting.Tenant?.id &&
              accounts.filter((a) => a.Tenant?.id === deleting.Tenant?.id).length > 1 && (
                <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  Warning: This workspace has{' '}
                  {accounts.filter((a) => a.Tenant?.id === deleting.Tenant?.id).length} user
                  accounts. Deleting it will remove all of them.
                </p>
              )}

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleting(null)}
                disabled={isDeleting}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {isDeleting ? 'Deleting...' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
