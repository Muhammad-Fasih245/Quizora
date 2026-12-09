import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Ban,
  CheckCircle2,
  Clock,
  Info,
  MessageSquareText,
  ShieldAlert,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import {
  InstructorAttemptReviewResponse,
  ReviewQueueAttempt,
} from '../types';
import { QuestionImage } from './QuestionImage';
import { AttemptStatusBadge, DifficultyBadge, ModeBadge } from './StatusBadge';

export type ReviewModalAction = 'APPROVE' | 'ESCALATE' | 'INVALIDATE';

interface IntegrityInspectModalProps {
  open: boolean;
  mode: 'instructor' | 'admin';
  queueAttempt: ReviewQueueAttempt | null;
  detail: InstructorAttemptReviewResponse | null;
  detailLoading: boolean;
  submittingAction: ReviewModalAction | null;
  onClose: () => void;
  onDecision: (action: ReviewModalAction, note: string) => void | Promise<void>;
}

const VIOLATION_EVENTS = new Set([
  'TAB_SWITCH',
  'WINDOW_BLUR',
  'FULLSCREEN_EXIT',
  'PROLONGED_ABSENCE_5S',
  'PROLONGED_ABSENCE_10S',
  'ATTEMPT_FLAGGED',
]);

export const IntegrityInspectModal: React.FC<IntegrityInspectModalProps> = ({
  open,
  mode,
  queueAttempt,
  detail,
  detailLoading,
  submittingAction,
  onClose,
  onDecision,
}) => {
  const [note, setNote] = useState('');

  useEffect(() => {
    if (open) {
      setNote('');
    }
  }, [open, queueAttempt?.attempt_id]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submittingAction) {
        onClose();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, submittingAction, onClose]);

  if (!open || !queueAttempt) return null;

  const student = detail?.student ?? queueAttempt.student;
  const quizTitle = detail?.quiz?.title ?? queueAttempt.quiz_title;
  const quizMode = detail?.quiz?.mode ?? queueAttempt.mode;
  const score = detail?.score ?? queueAttempt.score;
  const totalMarks = detail?.total_marks ?? queueAttempt.total_marks;
  const percentage = detail?.percentage ?? queueAttempt.percentage;
  const passed = detail?.passed ?? queueAttempt.passed;
  const violationCount = detail?.violation_count ?? queueAttempt.violation_count;
  const status = detail?.status ?? queueAttempt.status;
  const proctoringLogs =
    detail?.proctoring_logs ?? queueAttempt.proctoring_logs ?? [];
  const instructorName =
    queueAttempt.instructor_name ?? detail?.quiz?.instructor?.full_name;
  const instructorNote = queueAttempt.review_note ?? detail?.review_note;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-4xl w-full p-6 shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-lg font-bold text-slate-900 truncate">
                {student?.full_name ?? 'Student Submission'} — Integrity Inspection
              </h3>
              <AttemptStatusBadge status={status} />
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
              <span>{student?.email}</span>
              <span>•</span>
              <span className="font-semibold text-slate-800">{quizTitle}</span>
              <ModeBadge mode={quizMode} />
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                <AlertTriangle className="h-3 w-3" />
                {violationCount} violation{violationCount === 1 ? '' : 's'}
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={Boolean(submittingAction)}
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 disabled:opacity-40 p-1 rounded-full hover:bg-slate-100 transition-colors shrink-0"
            aria-label="Close inspection modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto py-4 space-y-5 pr-1 flex-1">
          {/* Internal Graded Score Strip + Submission Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Internal Graded Score
              </p>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-xl font-extrabold text-slate-900 tabular-nums">
                  {Number(percentage ?? 0).toFixed(1)}%
                </span>
                <span className="text-xs font-medium text-slate-600 tabular-nums">
                  ({score}/{totalMarks} marks)
                </span>
              </div>
              <p className="text-[11px] text-amber-700 font-medium mt-1">
                Withheld from student • Would be{' '}
                <span className="font-bold">{passed ? 'PASSED' : 'FAILED'}</span>
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Submitted At
              </p>
              <p className="mt-1 text-sm font-bold text-slate-900">
                {queueAttempt.submitted_at
                  ? new Date(queueAttempt.submitted_at).toLocaleString()
                  : 'Auto-submitted'}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                Started {new Date(queueAttempt.started_at).toLocaleTimeString()}
              </p>
            </div>

            <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-rose-700">
                Proctoring Threshold
              </p>
              <p className="mt-1 text-xl font-extrabold text-rose-800 tabular-nums">
                {violationCount} Events
              </p>
              <p className="text-[11px] text-rose-700 font-medium mt-1">
                Triggered 3+ violation hold rule
              </p>
            </div>
          </div>

          {/* Admin View: Instructor Escalation Remark Callout */}
          {mode === 'admin' && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-bold uppercase tracking-wide text-amber-900 flex items-center gap-1.5">
                  <UserCheck className="h-4 w-4 text-amber-700" />
                  Instructor Escalation Remark
                </h4>
                {instructorName && (
                  <span className="text-xs font-semibold text-amber-900 bg-white/80 px-2.5 py-0.5 rounded-full border border-amber-200">
                    Escalated by {instructorName}
                  </span>
                )}
              </div>
              <p className="text-sm text-amber-950 font-medium">
                {instructorNote && instructorNote.trim().length > 0
                  ? instructorNote
                  : 'Instructor escalated this attempt to Admin without an additional remark.'}
              </p>
            </div>
          )}

          {/* Proctoring Timeline */}
          <div className="rounded-2xl border border-rose-200/80 bg-rose-50/40 p-4">
            <h4 className="text-xs font-bold uppercase tracking-wide text-rose-900 flex items-center gap-1.5 mb-3">
              <ShieldAlert className="h-4 w-4 text-rose-600" />
              Proctoring Violation &amp; Audit Timeline ({proctoringLogs.length})
            </h4>
            {proctoringLogs.length === 0 ? (
              <p className="text-xs text-slate-500">
                No proctoring event timestamps were recorded for this attempt.
              </p>
            ) : (
              <div className="space-y-2">
                {proctoringLogs.map((log, idx) => {
                  const isViolation = VIOLATION_EVENTS.has(log.action_type);
                  return (
                    <div
                      key={log.log_id}
                      className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs ${
                        isViolation
                          ? 'bg-white border-rose-200 text-rose-900'
                          : 'bg-white/80 border-slate-200 text-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-2 font-semibold">
                        <span
                          className={`inline-flex items-center justify-center h-5 w-5 rounded-full text-[10px] font-bold ${
                            isViolation
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <span>{log.action_type.replace(/_/g, ' ')}</span>
                        {log.metadata &&
                          typeof log.metadata.violationCount === 'number' && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                              Count #{log.metadata.violationCount}
                            </span>
                          )}
                      </div>
                      <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                        {new Date(log.created_at).toLocaleString()}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Answer Breakdown */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wide text-slate-600">
              Question &amp; Answer Breakdown
            </h4>
            {detailLoading || !detail ? (
              <div className="space-y-3 animate-pulse">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-24 rounded-2xl bg-slate-100" />
                ))}
              </div>
            ) : detail.answers.length === 0 ? (
              <p className="text-xs text-slate-500 rounded-2xl border border-slate-200 p-4">
                No answer records were saved for this attempt.
              </p>
            ) : (
              detail.answers.map((ans, idx) => (
                <div
                  key={ans.answer_id}
                  className="rounded-2xl border border-slate-200 p-4 bg-slate-50/40"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-700">
                        Q{idx + 1}
                      </span>
                      {ans.declared_difficulty && (
                        <DifficultyBadge difficulty={ans.declared_difficulty} />
                      )}
                      <span className="text-xs text-slate-500 inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {ans.time_spent_seconds}s
                      </span>
                    </div>

                    {ans.is_correct ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Correct (+{ans.marks})
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-700 bg-rose-50 px-2.5 py-0.5 rounded-full border border-rose-200">
                        <XCircle className="h-3.5 w-3.5" />
                        {ans.selected_option === null
                          ? 'Skipped (0)'
                          : 'Incorrect (0)'}
                      </span>
                    )}
                  </div>

                  <p className="text-sm font-semibold text-slate-900">
                    {ans.question_text}
                  </p>

                  {ans.image_url && (
                    <div className="mt-2.5">
                      <QuestionImage
                        src={ans.image_url}
                        alt="Question visual"
                        className="max-h-36 rounded-lg border border-slate-200 bg-white p-2 object-contain"
                      />
                    </div>
                  )}

                  <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div className="rounded-xl border border-slate-200 bg-white p-3">
                      <p className="text-[11px] font-bold uppercase text-slate-500">
                        Student Selected
                      </p>
                      <p
                        className={`mt-1 font-semibold ${
                          ans.is_correct ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {ans.selected_option?.option_text ??
                          'No answer selected (Skipped)'}
                      </p>
                    </div>
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
                      <p className="text-[11px] font-bold uppercase text-emerald-800">
                        Correct Answer
                      </p>
                      <p className="mt-1 font-semibold text-emerald-900">
                        {ans.correct_option?.option_text ?? '—'}
                      </p>
                    </div>
                  </div>

                  {ans.explanation && (
                    <div className="mt-2.5 rounded-xl bg-neutral-50 border border-neutral-200 p-2.5 flex items-start gap-2 text-xs text-neutral-900">
                      <Info className="h-4 w-4 text-neutral-700 shrink-0 mt-0.5" />
                      <span>
                        <strong>Explanation:</strong> {ans.explanation}
                      </span>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          {/* Decision Remark Box */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
            <label
              htmlFor="integrity-review-note"
              className="text-xs font-bold uppercase tracking-wide text-slate-700 flex items-center gap-1.5"
            >
              <MessageSquareText className="h-4 w-4 text-slate-500" />
              {mode === 'instructor'
                ? 'Instructor Review / Escalation Remark'
                : 'Admin Final Ruling Note'}
            </label>
            <textarea
              id="integrity-review-note"
              rows={3}
              value={note}
              disabled={Boolean(submittingAction)}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                mode === 'instructor'
                  ? 'Add context for approval or explain why you are escalating to Admin...'
                  : 'Record your final integrity decision note (visible in audit log and on invalidated attempts)...'
              }
              className="w-full rounded-2xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-300"
            />
          </div>
        </div>

        {/* Decision Footer */}
        <div className="pt-4 border-t border-black/[0.06] flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            disabled={Boolean(submittingAction)}
            onClick={onClose}
            className="px-4 py-2 rounded-full text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 transition-colors"
          >
            Cancel
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            {mode === 'instructor' ? (
              <button
                type="button"
                disabled={Boolean(submittingAction)}
                onClick={() => void onDecision('ESCALATE', note)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold bg-amber-50 hover:bg-rose-50 text-rose-800 border border-amber-300 hover:border-rose-300 disabled:opacity-50 transition-colors"
              >
                <ArrowUpRight className="h-4 w-4 text-rose-600" />
                {submittingAction === 'ESCALATE'
                  ? 'Escalating...'
                  : 'Escalate to Admin'}
              </button>
            ) : (
              <button
                type="button"
                disabled={Boolean(submittingAction)}
                onClick={() => void onDecision('INVALIDATE', note)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-xs disabled:opacity-50 transition-colors"
              >
                <Ban className="h-4 w-4" />
                {submittingAction === 'INVALIDATE'
                  ? 'Invalidating...'
                  : 'Invalidate Attempt (0 Marks)'}
              </button>
            )}

            <button
              type="button"
              disabled={Boolean(submittingAction)}
              onClick={() => void onDecision('APPROVE', note)}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs disabled:opacity-50 transition-colors"
            >
              <CheckCircle2 className="h-4 w-4" />
              {submittingAction === 'APPROVE'
                ? 'Releasing Marks...'
                : 'Approve & Release Marks'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
