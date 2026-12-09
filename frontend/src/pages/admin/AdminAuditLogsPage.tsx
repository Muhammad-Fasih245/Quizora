import React, { useCallback, useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import { api, extractErrorMessage } from '../../api/client';
import { RoleBadge } from '../../components/StatusBadge';
import { useToast } from '../../context/ToastContext';
import { AuditActionType, AuditLog, PaginatedResponse } from '../../types';

const ACTION_TYPES: AuditActionType[] = [
  'LOGIN',
  'QUIZ_STARTED',
  'TAB_SWITCH',
  'WINDOW_BLUR',
  'FULLSCREEN_EXIT',
  'PROLONGED_ABSENCE_5S',
  'PROLONGED_ABSENCE_10S',
  'QUIZ_SUBMITTED',
  'ATTEMPT_FLAGGED',
  'INSTRUCTOR_APPROVED',
  'ESCALATED_TO_ADMIN',
  'ADMIN_APPROVED',
  'ADMIN_INVALIDATED',
  'ROLE_UPDATED',
  'PASSWORD_UPDATED',
];

export const AdminAuditLogsPage: React.FC = () => {
  const { showToast } = useToast();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [actionType, setActionType] = useState<'' | AuditActionType>('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number> = { page, limit: 20 };
      if (actionType) params.actionType = actionType;
      if (search.trim()) params.search = search.trim();

      const { data } = await api.get<PaginatedResponse<AuditLog>>(
        '/admin/audit-logs',
        { params },
      );
      setLogs(data.items);
      setTotal(data.total);
      setTotalPages(data.totalPages);
    } catch (err) {
      showToast('error', 'Failed to load audit logs', extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, actionType, search, showToast]);

  useEffect(() => {
    const t = setTimeout(() => void loadLogs(), 200);
    return () => clearTimeout(t);
  }, [loadLogs]);

  const badgeStyle = (type: AuditActionType) => {
    if (
      [
        'TAB_SWITCH',
        'WINDOW_BLUR',
        'FULLSCREEN_EXIT',
        'PROLONGED_ABSENCE_5S',
        'PROLONGED_ABSENCE_10S',
        'ATTEMPT_FLAGGED',
        'ADMIN_INVALIDATED',
      ].includes(type)
    ) {
      return 'bg-rose-50 text-rose-700 border-rose-200';
    }
    if (type === 'ESCALATED_TO_ADMIN') {
      return 'bg-amber-50 text-amber-800 border-amber-200';
    }
    if (type === 'ROLE_UPDATED') {
      return 'bg-[#E5D5F8] text-[#4C1D95] border-transparent';
    }
    if (type === 'PASSWORD_UPDATED') {
      return 'bg-amber-50 text-amber-800 border-amber-200';
    }
    if (
      ['QUIZ_SUBMITTED', 'INSTRUCTOR_APPROVED', 'ADMIN_APPROVED'].includes(
        type,
      )
    ) {
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    }
    return 'bg-slate-100 text-slate-700 border-slate-200';
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">System Audit Logs</h1>
        <p className="text-sm text-slate-500">
          Immutable security, authentication, grading, and proctoring trail ({total} events).
        </p>
      </div>

      <div className="q-card p-4 grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-8 relative">
          <Search className="h-4 w-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by user name, email, or quiz title..."
            className="q-input w-full pl-10 pr-9 py-2.5 text-sm"
          />
          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setPage(1);
              }}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-neutral-400 hover:text-neutral-600 hover:bg-black/[0.05]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <div className="sm:col-span-4">
          <select
            value={actionType}
            onChange={(e) => {
              setActionType(e.target.value as '' | AuditActionType);
              setPage(1);
            }}
            className="q-input w-full px-4 py-2.5 text-sm"
          >
            <option value="">All Event Types</option>
            {ACTION_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="q-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50/90 text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 sm:px-5 py-3.5 whitespace-nowrap">Event</th>
                <th className="px-4 sm:px-5 py-3.5 whitespace-nowrap">Actor</th>
                <th className="px-4 sm:px-5 py-3.5 whitespace-nowrap">Context / Metadata</th>
                <th className="px-4 sm:px-5 py-3.5 whitespace-nowrap">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td className="px-4 sm:px-5 py-3.5">
                      <div className="h-6 w-28 bg-slate-200 rounded-full" />
                    </td>
                    <td className="px-4 sm:px-5 py-3.5">
                      <div className="h-4 w-32 bg-slate-200 rounded mb-1.5" />
                      <div className="h-3 w-40 bg-slate-100 rounded" />
                    </td>
                    <td className="px-4 sm:px-5 py-3.5">
                      <div className="h-4 w-56 bg-slate-200 rounded" />
                    </td>
                    <td className="px-4 sm:px-5 py-3.5">
                      <div className="h-4 w-32 bg-slate-200 rounded" />
                    </td>
                  </tr>
                ))
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-5 py-10 text-center text-slate-500">
                    No audit log entries match your filters.
                  </td>
                </tr>
              ) : (
                logs.map((log) => {
                  const metadataEntries = log.metadata
                    ? Object.entries(log.metadata)
                    : [];
                  return (
                    <tr
                      key={log.log_id}
                      className="hover:bg-slate-50/80 transition-colors align-top"
                    >
                      <td className="px-4 sm:px-5 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold border whitespace-nowrap ${badgeStyle(log.action_type)}`}
                        >
                          {log.action_type}
                        </span>
                      </td>
                      <td className="px-4 sm:px-5 py-3.5 min-w-[190px] max-w-[240px]">
                        <div className="flex items-center gap-2 min-w-0">
                          <p
                            className="text-xs font-bold text-slate-900 truncate"
                            title={log.user?.full_name ?? 'User'}
                          >
                            {log.user?.full_name ?? 'User'}
                          </p>
                          {log.user?.role && <RoleBadge role={log.user.role} />}
                        </div>
                        {log.user?.email && (
                          <p
                            className="text-[11px] text-slate-500 truncate mt-0.5"
                            title={log.user.email}
                          >
                            {log.user.email}
                          </p>
                        )}
                      </td>
                      <td className="px-4 sm:px-5 py-3.5 text-xs text-slate-600 min-w-[220px] max-w-md">
                        {log.attempt?.quiz?.title && (
                          <p
                            className="font-semibold text-slate-800 mb-1 truncate"
                            title={log.attempt.quiz.title}
                          >
                            Quiz: {log.attempt.quiz.title}
                          </p>
                        )}
                        {metadataEntries.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {metadataEntries.map(([key, value]) => {
                              const formatted =
                                typeof value === 'object' && value !== null
                                  ? JSON.stringify(value)
                                  : String(value);
                              return (
                                <span
                                  key={key}
                                  title={`${key}: ${formatted}`}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200/80 text-[11px] text-slate-700 max-w-[220px]"
                                >
                                  <span className="font-semibold text-slate-500 shrink-0">
                                    {key}:
                                  </span>
                                  <span className="truncate font-mono text-slate-800">
                                    {formatted}
                                  </span>
                                </span>
                              );
                            })}
                          </div>
                        ) : (
                          !log.attempt?.quiz?.title && (
                            <span className="text-slate-400">—</span>
                          )
                        )}
                      </td>
                      <td className="px-4 sm:px-5 py-3.5 text-xs text-slate-500 whitespace-nowrap tabular-nums">
                        {new Date(log.created_at).toLocaleString()}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <span className="text-xs text-slate-500">
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold disabled:opacity-40"
            >
              Previous
            </button>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
