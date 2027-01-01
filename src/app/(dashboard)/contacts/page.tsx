'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ColumnDef, PaginationState } from '@tanstack/react-table';
import { Users, RefreshCw, Trash2, X, User, MapPin, Monitor, Link2, AlertTriangle, Filter } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { DataTable } from '@/components/ui/data-table';
import { useAuth } from '@/providers/auth-provider';

interface ContactRow {
  id: number;
  tenantId: string;
  name: string;
  email: string | null;
  phone: string | null;
  message: string | null;
  ipAddress: string | null;
  location: string | null;
  browser: string | null;
  device: string | null;
  screenResolution: string | null;
  timezone: string | null;
  browserLanguage: string | null;
  referrer: string | null;
  landingPage: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  utmTerm: string | null;
  utmContent: string | null;
  visitorSessionId: number | null;
  createdAt: string;
}

interface PaginatedContacts {
  data: ContactRow[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export default function ContactsPage() {
  const { isAuthenticated, isLoading: isLoadingAuth } = useAuth();
  const queryClient = useQueryClient();
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: 50,
  });
  const [search, setSearch] = useState('');
  const [filterField, setFilterField] = useState<string>('');
  const [filterValue, setFilterValue] = useState<string>('');
  const [deviceType, setDeviceType] = useState<string>('');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');
  const [selectedContact, setSelectedContact] = useState<ContactRow | null>(null);
  const [deletingContact, setDeletingContact] = useState<ContactRow | null>(null);

  const resetToFirstPage = () => setPagination((prev) => ({ ...prev, pageIndex: 0 }));

  const clearFilters = () => {
    setFilterField('');
    setFilterValue('');
    setDeviceType('');
    setDateFrom('');
    setDateTo('');
    resetToFirstPage();
  };

  const hasActiveFilter = Boolean(filterField && (filterValue || deviceType || dateFrom || dateTo));

  const {
    data: contactsResponse,
    isLoading,
    isRefetching,
    refetch,
  } = useQuery<PaginatedContacts>({
    queryKey: ['contacts', pagination.pageIndex, pagination.pageSize, search, filterField, filterValue, deviceType, dateFrom, dateTo],
    queryFn: async () => {
      const params = new URLSearchParams();
      params.append('page', (pagination.pageIndex + 1).toString());
      params.append('limit', pagination.pageSize.toString());
      if (search) params.append('search', search);
      if (filterField) params.append('filterField', filterField);
      if (filterValue) params.append('filterValue', filterValue);
      if (deviceType) params.append('deviceType', deviceType);
      if (dateFrom) params.append('dateFrom', dateFrom);
      if (dateTo) params.append('dateTo', dateTo);
      return api.get<PaginatedContacts>(`/api/contacts?${params.toString()}`);
    },
    enabled: !isLoadingAuth && isAuthenticated,
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/api/contacts/${id}`);
    },
    onSuccess: () => {
      toast.success('Contact permanently deleted from database.');
      setDeletingContact(null);
      queryClient.invalidateQueries({ queryKey: ['contacts'] });
    },
    onError: (err: any) => {
      toast.error(err?.message || 'Failed to delete contact.');
    },
  });

  const columns: ColumnDef<ContactRow, any>[] = [
    {
      id: 'serial',
      header: 'ID',
      cell: ({ row }) => (
        <span className="font-mono text-xs font-semibold text-slate-500">
          {pagination.pageIndex * pagination.pageSize + row.index + 1}
        </span>
      ),
    },
    {
      accessorKey: 'name',
      header: 'Contact',
      cell: ({ row }) => (
        <div className="flex flex-col items-start">
          <button
            type="button"
            onClick={() => setSelectedContact(row.original)}
            className="font-medium text-indigo-600 hover:text-indigo-800 hover:underline text-left cursor-pointer"
          >
            {row.original.name}
          </button>
          <span className="text-xs text-slate-400">{row.original.email || 'No email'}</span>
        </div>
      ),
    },
    {
      accessorKey: 'phone',
      header: 'Phone',
      cell: ({ row }) => (
        <span className="text-xs text-slate-700">{row.original.phone || '—'}</span>
      ),
    },
    {
      accessorKey: 'ipAddress',
      header: 'IP Address',
      cell: ({ row }) => (
        <span className="font-mono text-xs text-slate-700">{row.original.ipAddress || '—'}</span>
      ),
    },
    {
      accessorKey: 'location',
      header: 'Location',
      cell: ({ row }) => (
        <span className="text-xs text-slate-700">{row.original.location || '—'}</span>
      ),
    },
    {
      id: 'deviceBrowser',
      header: 'Device / Browser',
      cell: ({ row }) => (
        <div className="flex flex-col text-xs">
          <span className="text-slate-800">{row.original.browser || '—'}</span>
          <span className="text-slate-400">{row.original.device || '—'}</span>
        </div>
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
      header: '',
      cell: ({ row }) => (
        <button
          type="button"
          onClick={() => setDeletingContact(row.original)}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 transition cursor-pointer"
          title="Delete contact"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
            <Users className="h-7 w-7 text-indigo-600" />
            Contacts
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Directory of everyone who submitted the pre-chat form, including silently captured network, location, and device metadata.
          </p>
        </div>

        <button
          onClick={() => refetch()}
          disabled={isRefetching}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isRefetching ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Dynamic Field Filter Bar */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
          <Filter className="h-4 w-4 text-slate-400" />
          <span>Filter by:</span>
        </div>

        <select
          value={filterField}
          onChange={(e) => {
            setFilterField(e.target.value);
            setFilterValue('');
            setDeviceType('');
            setDateFrom('');
            setDateTo('');
            resetToFirstPage();
          }}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
        >
          <option value="">Select column...</option>
          <option value="contact">Contact</option>
          <option value="phone">Phone</option>
          <option value="ipAddress">IP Address</option>
          <option value="location">Location</option>
          <option value="deviceBrowser">Device / Browser</option>
          <option value="date">Date &amp; Time</option>
        </select>

        {['contact', 'phone', 'ipAddress', 'location'].includes(filterField) && (
          <input
            type="text"
            value={filterValue}
            onChange={(e) => {
              setFilterValue(e.target.value);
              resetToFirstPage();
            }}
            placeholder={
              filterField === 'contact'
                ? 'Type name or email...'
                : filterField === 'phone'
                ? 'Type phone number...'
                : filterField === 'ipAddress'
                ? 'Type IP address...'
                : 'Type city, region, or country...'
            }
            className="min-w-[220px] flex-1 max-w-sm rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
          />
        )}

        {filterField === 'deviceBrowser' && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={deviceType}
              onChange={(e) => {
                setDeviceType(e.target.value);
                resetToFirstPage();
              }}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
            >
              <option value="">All Devices</option>
              <option value="Desktop">Desktop</option>
              <option value="Mobile">Mobile</option>
              <option value="Tablet">Tablet</option>
            </select>

            <input
              type="text"
              value={filterValue}
              onChange={(e) => {
                setFilterValue(e.target.value);
                resetToFirstPage();
              }}
              placeholder="Browser or OS (e.g. Chrome, Windows)..."
              className="min-w-[200px] rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
            />
          </div>
        )}

        {filterField === 'date' && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <span>From</span>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  resetToFirstPage();
                }}
                className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <span>To</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => {
                  setDateTo(e.target.value);
                  resetToFirstPage();
                }}
                className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>
        )}

        {(filterField || hasActiveFilter) && (
          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition"
          >
            <X className="h-3.5 w-3.5" />
            Clear
          </button>
        )}
      </div>

      <DataTable
        columns={columns}
        data={contactsResponse?.data || []}
        isLoading={isLoading}
        pageCount={contactsResponse?.meta?.totalPages || 1}
        pagination={pagination}
        onPaginationChange={setPagination}
        searchQuery={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by name, email, phone, location, or IP..."
      />

      {selectedContact && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setSelectedContact(null)}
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
                  <h2 className="text-lg font-bold text-slate-900">{selectedContact.name}</h2>
                  <p className="text-xs text-slate-500">
                    {new Date(selectedContact.createdAt).toLocaleString()}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedContact(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
                <div className="font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
                  <User className="h-3.5 w-3.5" /> Form Info
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div>
                    <span className="text-slate-400 block">Email</span>
                    <span className="font-medium text-slate-800">{selectedContact.email || '—'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Phone</span>
                    <span className="font-medium text-slate-800">{selectedContact.phone || '—'}</span>
                  </div>
                </div>
                {selectedContact.message && (
                  <div className="pt-1">
                    <span className="text-slate-400 block">Message</span>
                    <span className="font-medium text-slate-800">{selectedContact.message}</span>
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
                <div className="font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5" /> Network &amp; Location
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div>
                    <span className="text-slate-400 block">IP Address</span>
                    <span className="font-mono font-semibold text-slate-900">
                      {selectedContact.ipAddress || '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Approx. Location</span>
                    <span className="font-medium text-slate-800">{selectedContact.location || '—'}</span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
                <div className="font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
                  <Monitor className="h-3.5 w-3.5" /> Device &amp; Browser
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div>
                    <span className="text-slate-400 block">Browser</span>
                    <span className="font-medium text-slate-800">{selectedContact.browser || '—'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Device / OS</span>
                    <span className="font-medium text-slate-800">{selectedContact.device || '—'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Screen Resolution</span>
                    <span className="font-medium text-slate-800">{selectedContact.screenResolution || '—'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Timezone / Language</span>
                    <span className="font-medium text-slate-800">
                      {[selectedContact.timezone, selectedContact.browserLanguage].filter(Boolean).join(' • ') || '—'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
                <div className="font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
                  <Link2 className="h-3.5 w-3.5" /> Source &amp; Tracking
                </div>
                <div className="space-y-2 pt-1">
                  <div>
                    <span className="text-slate-400 block">Landing Page</span>
                    <span className="font-medium text-slate-800 break-all">
                      {selectedContact.landingPage || '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Referrer</span>
                    <span className="font-medium text-slate-800 break-all">
                      {selectedContact.referrer || '—'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedContact(null)}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Center Screen Delete Confirmation Modal */}
      {deletingContact && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => !deleteMutation.isPending && setDeletingContact(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-red-200 bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900">Delete Contact?</h2>
                <p className="mt-1 text-sm text-slate-600">
                  This will permanently remove this contact record from the database.
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-1 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
              <div>
                <span className="font-semibold text-slate-700">Name:</span>{' '}
                <span className="text-slate-900">{deletingContact.name}</span>
              </div>
              {deletingContact.email && (
                <div>
                  <span className="font-semibold text-slate-700">Email:</span>{' '}
                  <span className="text-slate-900">{deletingContact.email}</span>
                </div>
              )}
              {deletingContact.phone && (
                <div>
                  <span className="font-semibold text-slate-700">Phone:</span>{' '}
                  <span className="text-slate-900">{deletingContact.phone}</span>
                </div>
              )}
            </div>

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingContact(null)}
                disabled={deleteMutation.isPending}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => deleteMutation.mutate(deletingContact.id)}
                disabled={deleteMutation.isPending}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {deleteMutation.isPending ? 'Deleting...' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
