'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ColumnDef, PaginationState } from '@tanstack/react-table';
import { MessageSquare, Eye, Calendar, User, ArrowRight, RefreshCw, Trash2, Download, Mic, Filter, X, Globe, Monitor, MapPin, Link2 } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { DataTable } from '@/components/ui/data-table';
import { RowActionsMenu } from '@/components/ui/row-actions-menu';
import { useAuth } from '@/providers/auth-provider';

interface ConversationItem {
  id: number;
  message: string;
  sender: string;
  createdAt: string;
  Lead?: {
    id: number;
    name: string;
    email: string | null;
    phone: string | null;
    status: string;
  } | null;
  Agent?: {
    id: string;
    name: string;
  } | null;
  VisitorSession?: {
    id: number;
    channel?: string | null;
    referrer: string | null;
    landingPage: string | null;
    startedAt: string;
    status: string;
    ipAddress?: string | null;
    country?: string | null;
    browser?: string | null;
    device?: string | null;
    utmSource?: string | null;
    utmMedium?: string | null;
    utmCampaign?: string | null;
    utmTerm?: string | null;
    utmContent?: string | null;
  } | null;
}

interface PaginatedConversations {
  data: ConversationItem[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export default function ConversationsPage() {
  const { isAuthenticated, isLoading: isLoadingAuth } = useAuth();
  const queryClient = useQueryClient();
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: 50,
  });
  const [search, setSearch] = useState('');
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const [period, setPeriod] = useState<string>('3d');
  const [channelFilter, setChannelFilter] = useState<string>('');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [exporting, setExporting] = useState(false);
  const [selectedLeadItem, setSelectedLeadItem] = useState<ConversationItem | null>(null);

  const {
    data: conversationsResponse,
    isLoading,
    isRefetching,
    refetch,
  } = useQuery<PaginatedConversations>({
    queryKey: ['conversations', pagination.pageIndex, pagination.pageSize, search, period, channelFilter, startDate, endDate],
    queryFn: async () => {
      const params = new URLSearchParams();
      params.append('page', (pagination.pageIndex + 1).toString());
      params.append('limit', pagination.pageSize.toString());
      if (search) params.append('search', search);
      if (channelFilter) params.append('channel', channelFilter);

      if (period !== 'custom') {
        params.append('period', period);
      } else {
        if (startDate) params.append('startDate', new Date(startDate).toISOString());
        if (endDate) params.append('endDate', new Date(endDate).toISOString());
      }

      const res = await api.get<PaginatedConversations>(`/api/conversations?${params.toString()}`);
      return res;
    },
    enabled: !isLoadingAuth && isAuthenticated,
  });

  async function handleExportCsv() {
    try {
      setExporting(true);
      const params = new URLSearchParams();
      if (channelFilter) params.append('channel', channelFilter);
      if (period !== 'custom') {
        params.append('period', period);
      } else {
        if (startDate) params.append('startDate', new Date(startDate).toISOString());
        if (endDate) params.append('endDate', new Date(endDate).toISOString());
      }

      const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
      const res = await fetch(`${baseUrl}/api/conversations/export-csv?${params.toString()}`, {
        credentials: 'include',
      });

      if (!res.ok) {
        throw new Error(`Export failed with status ${res.status}`);
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `v3c-conversations-usage-${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast.success('CSV usage report downloaded successfully!');
    } catch (err: any) {
      console.error('CSV Export failed:', err);
      toast.error(err.message || 'Failed to export CSV report');
    } finally {
      setExporting(false);
    }
  }

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/api/conversations/${id}`);
    },
    onSuccess: () => {
      toast.success('Conversation deleted successfully!');
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      setDeletingId(null);
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to delete conversation');
      setDeletingId(null);
    },
  });

  const handleDelete = (id: number) => {
    if (window.confirm(`Are you sure you want to delete conversation #${id}?`)) {
      setDeletingId(id);
      deleteMutation.mutate(id);
    }
  };

  const columns: ColumnDef<ConversationItem, any>[] = [
    {
      accessorKey: 'id',
      header: 'ID',
      cell: ({ row }) => (
        <span className="font-mono text-xs font-semibold text-slate-500">
          {pagination.pageIndex * pagination.pageSize + row.index + 1}
        </span>
      ),
    },
    {
      id: 'channel',
      header: 'Channel',
      cell: ({ row }) => {
        const isVoice = row.original.VisitorSession?.channel === 'voice';
        return isVoice ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 border border-emerald-200">
            <Mic className="h-3 w-3 text-emerald-600" />
            Realtime Voice
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 border border-indigo-200">
            <MessageSquare className="h-3 w-3 text-indigo-600" />
            Text Chat
          </span>
        );
      },
    },
    {
      accessorKey: 'Lead',
      header: 'Lead / Visitor',
      cell: ({ row }) => {
        const lead = row.original.Lead;
        return (
          <div className="flex flex-col items-start">
            <button
              type="button"
              onClick={() => setSelectedLeadItem(row.original)}
              className="font-medium text-indigo-600 hover:text-indigo-800 hover:underline text-left cursor-pointer"
              title="Click to view visitor & device details"
            >
              {lead?.name || 'Anonymous Visitor'}
            </button>
            <span className="text-xs text-slate-400">
              {lead?.email || 'No email collected'}
            </span>
          </div>
        );
      },
    },
    {
      accessorKey: 'message',
      header: 'Latest Message',
      cell: ({ row }) => (
        <p className="max-w-xs truncate text-xs text-slate-600" title={row.original.message}>
          <span className="font-semibold text-slate-800 capitalize">{row.original.sender}: </span>
          {row.original.message}
        </p>
      ),
    },
    {
      accessorKey: 'Agent',
      header: 'Assigned Agent',
      cell: ({ row }) => (
        <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
          {row.original.Agent?.name || 'V3C AI Assistant'}
        </span>
      ),
    },
    {
      accessorKey: 'createdAt',
      header: 'Date & Time',
      cell: ({ row }) => (
        <span className="text-xs text-slate-500 whitespace-nowrap">
          {new Date(row.original.createdAt).toLocaleString('en-US', {
            dateStyle: 'short',
            timeStyle: 'short',
          })}
        </span>
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      cell: ({ row }) => {
        const isDeleting = deletingId === row.original.id;
        return (
          <RowActionsMenu
            ariaLabel={`Actions for conversation #${row.original.id}`}
            items={[
              {
                label: 'View',
                icon: <Eye className="h-3.5 w-3.5 text-indigo-600" />,
                href: `/conversations/${row.original.id}`,
              },
              {
                label: isDeleting ? 'Deleting...' : 'Delete',
                icon: isDeleting ? (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" />
                ),
                onClick: () => handleDelete(row.original.id),
                disabled: isDeleting,
                variant: 'danger',
              },
            ]}
          />
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
            <MessageSquare className="h-6 w-6 text-indigo-600" />
            Conversations
          </h1>
          <p className="text-sm text-slate-500">
            View interaction logs, channel differentiation (Text Chat vs Realtime Voice), and transcripts.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleExportCsv}
            disabled={exporting}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-500 transition disabled:opacity-50"
          >
            {exporting ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
            CSV Usage Export
          </button>

          <button
            onClick={() => refetch()}
            disabled={isRefetching}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefetching ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Filter Toolbar: Period + Channel Filter + Custom Date-Time Picker */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-4">
          {/* Period Selector */}
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-slate-400" />
            <span className="text-xs font-semibold text-slate-700">Time Filter:</span>
            <div className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
              {[
                { label: 'Past 24h', value: '24h' },
                { label: 'Past 3 Days', value: '3d' },
                { label: 'Past 7 Days', value: '7d' },
                { label: 'Past 30 Days', value: '30d' },
                { label: 'All Time', value: 'all' },
                { label: 'Custom Range', value: 'custom' },
              ].map((item) => (
                <button
                  key={item.value}
                  onClick={() => setPeriod(item.value)}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                    period === item.value
                      ? 'bg-white text-indigo-600 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Channel Dropdown Filter */}
          <div className="flex items-center gap-2 border-l border-slate-200 pl-4">
            <Filter className="h-4 w-4 text-slate-400" />
            <span className="text-xs font-semibold text-slate-700">Channel:</span>
            <select
              value={channelFilter}
              onChange={(e) => setChannelFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 focus:outline-indigo-500"
            >
              <option value="">All Channels</option>
              <option value="chat">Text Chat</option>
              <option value="voice">Realtime Voice</option>
            </select>
          </div>
        </div>

        {/* Custom Date-Time Inputs */}
        {period === 'custom' && (
          <div className="flex items-center gap-3">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase">Start Date &amp; Time</label>
              <input
                type="datetime-local"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="mt-0.5 rounded-lg border border-slate-300 px-2.5 py-1 text-xs text-slate-800 focus:outline-indigo-500"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase">End Date &amp; Time</label>
              <input
                type="datetime-local"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="mt-0.5 rounded-lg border border-slate-300 px-2.5 py-1 text-xs text-slate-800 focus:outline-indigo-500"
              />
            </div>
          </div>
        )}
      </div>

      {/* Conversations Table */}
      <DataTable
        columns={columns}
        data={conversationsResponse?.data || []}
        isLoading={isLoading}
        pageCount={conversationsResponse?.meta?.totalPages || 1}
        pagination={pagination}
        onPaginationChange={setPagination}
        searchQuery={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by message or lead name..."
      />

      {/* Lead / Visitor Details Modal */}
      {selectedLeadItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setSelectedLeadItem(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <User className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    {selectedLeadItem.Lead?.name || 'Anonymous Visitor'}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Session #{selectedLeadItem.VisitorSession?.id ?? selectedLeadItem.id} •{' '}
                    <span className="uppercase font-semibold">
                      {selectedLeadItem.VisitorSession?.channel || 'chat'}
                    </span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLeadItem(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              {/* Contact */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
                <div className="font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
                  <User className="h-3.5 w-3.5" /> Contact Info
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div>
                    <span className="text-slate-400 block">Email</span>
                    <span className="font-medium text-slate-800">{selectedLeadItem.Lead?.email || '—'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Phone</span>
                    <span className="font-medium text-slate-800">{selectedLeadItem.Lead?.phone || '—'}</span>
                  </div>
                </div>
              </div>

              {/* Network & Location */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
                <div className="font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5" /> Network &amp; Location
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div>
                    <span className="text-slate-400 block">IP Address</span>
                    <span className="font-mono font-semibold text-slate-900">
                      {selectedLeadItem.VisitorSession?.ipAddress || '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Approx. Location</span>
                    <span className="font-medium text-slate-800">
                      {selectedLeadItem.VisitorSession?.country || '—'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Device & Browser */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
                <div className="font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
                  <Monitor className="h-3.5 w-3.5" /> Device &amp; Browser
                </div>
                <div className="space-y-2 pt-1">
                  <div>
                    <span className="text-slate-400 block">Browser &amp; Language</span>
                    <span className="font-medium text-slate-800">
                      {selectedLeadItem.VisitorSession?.browser || '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Device / OS / Screen / Timezone</span>
                    <span className="font-medium text-slate-800">
                      {selectedLeadItem.VisitorSession?.device || '—'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Source & Tracking */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
                <div className="font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
                  <Link2 className="h-3.5 w-3.5" /> Source &amp; Tracking
                </div>
                <div className="space-y-2 pt-1">
                  <div>
                    <span className="text-slate-400 block">Landing Page</span>
                    <span className="font-medium text-slate-800 break-all">
                      {selectedLeadItem.VisitorSession?.landingPage || '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Referrer</span>
                    <span className="font-medium text-slate-800 break-all">
                      {selectedLeadItem.VisitorSession?.referrer || '—'}
                    </span>
                  </div>
                  {(selectedLeadItem.VisitorSession?.utmSource ||
                    selectedLeadItem.VisitorSession?.utmMedium ||
                    selectedLeadItem.VisitorSession?.utmCampaign ||
                    selectedLeadItem.VisitorSession?.utmTerm ||
                    selectedLeadItem.VisitorSession?.utmContent) && (
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <div>
                        <span className="text-slate-400 block">UTM Source</span>
                        <span className="font-medium text-slate-800">{selectedLeadItem.VisitorSession?.utmSource || '—'}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">UTM Medium</span>
                        <span className="font-medium text-slate-800">{selectedLeadItem.VisitorSession?.utmMedium || '—'}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">UTM Campaign</span>
                        <span className="font-medium text-slate-800">{selectedLeadItem.VisitorSession?.utmCampaign || '—'}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">UTM Term / Content</span>
                        <span className="font-medium text-slate-800">
                          {[selectedLeadItem.VisitorSession?.utmTerm, selectedLeadItem.VisitorSession?.utmContent]
                            .filter(Boolean)
                            .join(' / ') || '—'}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedLeadItem(null)}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
