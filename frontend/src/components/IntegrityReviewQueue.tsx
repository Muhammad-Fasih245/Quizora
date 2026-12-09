import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  Eye,
  MessageSquareText,
  RefreshCw,
  Search,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import { api, extractErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import {
  InstructorAttemptReviewResponse,
  ReviewQueueAttempt,
} from '../types';
import {
  IntegrityInspectModal,
  ReviewModalAction,
} from './IntegrityInspectModal';
import { AttemptStatusBadge, ModeBadge } from './StatusBadge';

export const REVIEW_QUEUE_UPDATED_EVENT = 'quizora:review-updated';

interface IntegrityReviewQueueProps {
  mode: 'instructor' | 'admin';
  title: string;
  subtitle: string;
  emptyTitle: string;
  emptyDescription: string;
}

const VIOLATION_EVENT_TYPES = new Set([
  'TAB_SWITCH',
  'WINDOW_BLUR',
  'FULLSCREEN_EXIT',
  'PROLONGED_ABSENCE_5S',
  'PROLONGED_ABSENCE_10S',
  'ATTEMPT_FLAGGED',
]);

export const IntegrityReviewQueue: React.FC<IntegrityReviewQueueProps> = ({
  mode,
  title,
  subtitle,
  emptyTitle,
  emptyDescription,
}) => {
  const { showToast } = useToast();

  const [items, setItems] = useState<ReviewQueueAttempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [activeAttempt, setActiveAttempt] =
    useState<ReviewQueueAttempt | null>(null);
  const [detail, setDetail] = useState<InstructorAttemptReviewResponse | null>(
    null,
  );
  const [detailLoading, setDetailLoading] = useState(false);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [submittingAction, setSubmittingAction] =
    useState<ReviewModalAction | null>(null);

  const fetchEndpoint =
    mode === 'instructor'
      ? '/attempts/instructor/flagged'
      : '/attempts/admin/escalated';

  const loadQueue = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<ReviewQueueAttempt[]>(fetchEndpoint);
      setItems(data);
    } catch (err) {
      showToast(
        'error',
        'Failed to load integrity queue',
        extractErrorMessage(err),
      );
    } finally {
      setLoading(false);
    }
  }, [fetchEndpoint, showToast]);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => {
      const hay = [
        item.student?.full_name,
        item.student?.email,
        item.quiz_title,
        item.instructor_name,
        item.review_note,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [items, search]);

  const handleOpenInspect = async (attempt: ReviewQueueAttempt) => {
    setActiveAttempt(attempt);
    setDetail(null);
    setDetailLoading(true);
    try {
      const { data } = await api.get<InstructorAttemptReviewResponse>(
        `/attempts/${attempt.attempt_id}/instructor-review`,
      );
      setDetail(data);
    } catch (err) {
      showToast(
        'error',
        'Failed to load submission breakdown',
        extractErrorMessage(err),
      );
    } finally {
      setDetailLoading(false);
    }
  };

  const handleDecision = async (
    attemptId: string,
    action: ReviewModalAction,
    note?: string,
  ) => {
    setSubmittingId(attemptId);
    setSubmittingAction(action);
    try {
      const endpoint =
        mode === 'instructor'
          ? `/attempts/instructor/${attemptId}/review`
          : `/attempts/admin/${attemptId}/review`;

      const trimmedNote = note?.trim();
      await api.patch(endpoint, {
        action,
        ...(trimmedNote ? { note: trimmedNote } : {}),
      });

      const toastMeta: Record<
        ReviewModalAction,
        { title: string; msg: string }
      > = {
        APPROVE: {
          title: 'Result approved & released',
          msg: 'Student marks and scorecard PDF are now unlocked.',
        },
        ESCALATE: {
          title: 'Escalated to Admin',
          msg: 'Attempt forwarded to Admin Integrity Escalations.',
        },
        INVALIDATE: {
          title: 'Attempt invalidated',
          msg: 'Attempt score has been zeroed and marked as invalidated.',
        },
      };

      showToast('success', toastMeta[action].title, toastMeta[action].msg);
      setItems((prev) => prev.filter((item) => item.attempt_id !== attemptId));
      setActiveAttempt(null);
      setDetail(null);
      window.dispatchEvent(new Event(REVIEW_QUEUE_UPDATED_EVENT));
    } catch (err) {
      showToast(
        'error',
        'Failed to submit review decision',
        extractErrorMessage(err),
      );
    } finally {
      setSubmittingId(null);
      setSubmittingAction(null);
    }
  };

  const totalViolations = useMemo(
    () => items.reduce((sum, item) => sum + (item.violation_count ?? 0), 0),
    [items],
  );

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="q-card p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            {title}
          </h1>
          <p className="text-sm text-slate-600">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="rounded-2xl border border-slate-200 bg-slate-50/80 px-4 py-2.5 text-center min-w-[110px]">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Pending Cases
            </p>
            <p className="text-xl font-extrabold text-slate-900 tabular-nums">
              {items.length}
            </p>
          </div>
          <div className="rounded-2xl border border-rose-200 bg-rose-50/70 px-4 py-2.5 text-center min-w-[110px]">
            <p className="text-[10px] font-bold uppercase tracking-wider text-rose-700">
              Violations
            </p>
            <p className="text-xl font-extrabold text-rose-800 tabular-nums">
              {totalViolations}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadQueue()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-semibold bg-[#F3F4F3] hover:bg-[#EAECEB] text-neutral-800 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Search Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative max-w-md w-full">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              mode === 'instructor'
                ? 'Search by student name, email, or quiz title...'
                : 'Search by student, quiz, instructor, or remark...'
            }
            className="w-full pl-10 pr-9 py-2.5 rounded-full border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-300"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <p className="text-xs text-slate-500 font-medium">
          Showing {filteredItems.length} of {items.length} withheld attempt
          {items.length === 1 ? '' : 's'}
        </p>
      </div>

      {/* Queue List */}
      {loading && items.length === 0 ? (
        <div className="space-y-4 animate-pulse">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-36 rounded-3xl bg-slate-200/70" />
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="q-card p-12 text-center space-y-3">
          <div className="h-12 w-12 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h3 className="text-base font-bold text-slate-900">
            {search ? 'No matching cases found' : emptyTitle}
          </h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            {search
              ? 'Try clearing or broadening your search filter.'
              : emptyDescription}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredItems.map((attempt) => {
            const initials = (attempt.student?.full_name || 'ST')
              .split(' ')
              .map((p) => p[0])
              .join('')
              .slice(0, 2)
              .toUpperCase();

            const violationLogs = (attempt.proctoring_logs ?? []).filter((l) =>
              VIOLATION_EVENT_TYPES.has(l.action_type),
            );
            const displayLogs =
              violationLogs.length > 0
                ? violationLogs
                : attempt.proctoring_logs ?? [];
            const isBusy = submittingId === attempt.attempt_id;

            return (
              <div
                key={attempt.attempt_id}
                className="q-card p-5 sm:p-6 transition-all hover:shadow-md space-y-4"
              >
                <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                  {/* Student + Quiz Metadata */}
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div
                      className="h-11 w-11 rounded-full text-white font-bold text-sm flex items-center justify-center shrink-0"
                      style={{ backgroundColor: 'var(--q-accent)' }}
                    >
                      {initials}
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900 truncate">
                          {attempt.student?.full_name}
                        </h3>
                        <AttemptStatusBadge status={attempt.status} />
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                          <AlertTriangle className="h-3 w-3 shrink-0" />
                          {attempt.violation_count} Violation
                          {attempt.violation_count === 1 ? '' : 's'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500">
                        {attempt.student?.email}
                      </p>

                      <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-slate-700">
                        <span className="font-semibold text-slate-900">
                          {attempt.quiz_title}
                        </span>
                        <ModeBadge mode={attempt.mode} />
                        {attempt.submitted_at && (
                          <span className="inline-flex items-center gap-1 text-slate-500">
                            <Clock className="h-3 w-3" />
                            Submitted{' '}
                            {new Date(attempt.submitted_at).toLocaleString()}
                          </span>
                        )}
                        <span className="font-semibold text-slate-800 tabular-nums">
                          • Internal Score: {Number(attempt.percentage ?? 0).toFixed(1)}% ({attempt.score}/{attempt.total_marks})
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleOpenInspect(attempt)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold q-accent-btn text-white shadow-xs disabled:opacity-50"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Inspect &amp; Decide
                    </button>

                    {mode === 'admin' && (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void handleDecision(attempt.attempt_id, 'APPROVE')
                          }
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs disabled:opacity-50 transition-colors"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Approve &amp; Release Marks
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void handleDecision(attempt.attempt_id, 'INVALIDATE')
                          }
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-xs disabled:opacity-50 transition-colors"
                        >
                          <Ban className="h-3.5 w-3.5" />
                          Invalidate Attempt (0 Marks)
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Admin Escalation Context: Instructor Name & Remark */}
                {mode === 'admin' && (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50/60 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div className="flex items-start gap-2 text-amber-950">
                      <MessageSquareText className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold">Instructor Remark: </span>
                        <span className="font-medium">
                          {attempt.review_note &&
                            attempt.review_note.trim().length > 0
                            ? attempt.review_note
                            : 'Escalated without additional remark.'}
                        </span>
                      </div>
                    </div>
                    {attempt.instructor_name && (
                      <span className="inline-flex items-center gap-1 font-semibold text-amber-900 bg-white/90 px-2.5 py-1 rounded-full border border-amber-200 shrink-0">
                        <UserCheck className="h-3.5 w-3.5 text-amber-700" />
                        {attempt.instructor_name}
                      </span>
                    )}
                  </div>
                )}

                {/* Violation Timestamps Strip */}
                <div className="rounded-2xl bg-slate-50/80 border border-slate-200/80 px-4 py-3">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                    Violation History &amp; Timestamps
                  </p>
                  {displayLogs.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No violation timestamps recorded.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {displayLogs.map((log) => (
                        <span
                          key={log.log_id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border border-rose-200 bg-white text-xs font-medium text-rose-800"
                        >
                          <span className="font-bold">
                            {log.action_type.replace(/_/g, ' ')}
                          </span>
                          <span className="text-slate-400">•</span>
                          <span className="text-slate-600 tabular-nums">
                            {new Date(log.created_at).toLocaleString()}
                          </span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Inspect & Decide Modal */}
      <IntegrityInspectModal
        open={Boolean(activeAttempt)}
        mode={mode}
        queueAttempt={activeAttempt}
        detail={detail}
        detailLoading={detailLoading}
        submittingAction={submittingAction}
        onClose={() => {
          if (!submittingAction) {
            setActiveAttempt(null);
            setDetail(null);
          }
        }}
        onDecision={(action, note) => {
          if (activeAttempt) {
            return handleDecision(activeAttempt.attempt_id, action, note);
          }
        }}
      />
    </div>
  );
};
