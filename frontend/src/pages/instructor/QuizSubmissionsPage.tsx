import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Clock,
  Eye,
  Info,
  Lock,
  Search,
  ShieldAlert,
  TrendingUp,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { api, extractErrorMessage } from '../../api/client';
import { CategoryIcon } from '../../components/CategoryIcon';
import { QuestionImage } from '../../components/QuestionImage';
import {
  AttemptStatusBadge,
  DifficultyBadge,
  ModeBadge,
} from '../../components/StatusBadge';
import { useToast } from '../../context/ToastContext';
import {
  InstructorAttemptReviewResponse,
  QuizAttemptListItem,
  QuizSubmissionsResponse,
} from '../../types';
import { formatDeadline, isDeadlinePassed } from '../../utils/deadline';

type SubmissionFilter = 'ALL' | 'PASSED' | 'FAILED' | 'FLAGGED';

export const QuizSubmissionsPage: React.FC = () => {
  const { quizId } = useParams<{ quizId: string }>();
  const { showToast } = useToast();

  const [data, setData] = useState<QuizSubmissionsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<SubmissionFilter>('ALL');

  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewData, setReviewData] =
    useState<InstructorAttemptReviewResponse | null>(null);

  const loadSubmissions = useCallback(async () => {
    if (!quizId) return;
    setLoading(true);
    try {
      const res = await api.get<QuizSubmissionsResponse>(
        `/quizzes/${quizId}/attempts`,
      );
      setData(res.data);
    } catch (err) {
      showToast('error', 'Failed to load submissions', extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [quizId, showToast]);

  useEffect(() => {
    void loadSubmissions();
  }, [loadSubmissions]);

  const handleInspectAttempt = async (attemptId: string) => {
    setReviewOpen(true);
    setReviewLoading(true);
    setReviewData(null);
    try {
      const res = await api.get<InstructorAttemptReviewResponse>(
        `/attempts/${attemptId}/instructor-review`,
      );
      setReviewData(res.data);
    } catch (err) {
      showToast(
        'error',
        'Could not inspect answers',
        extractErrorMessage(err),
      );
      setReviewOpen(false);
    } finally {
      setReviewLoading(false);
    }
  };

  const attempts = useMemo(() => data?.attempts ?? [], [data]);

  const isFlaggedStatus = (status: string) =>
    [
      'FLAGGED',
      'FLAGGED_FOR_INSTRUCTOR',
      'ESCALATED_TO_ADMIN',
    ].includes(status);

  const counts = useMemo(
    () => ({
      ALL: attempts.length,
      PASSED: attempts.filter((a) => a.passed).length,
      FAILED: attempts.filter((a) => !a.passed).length,
      FLAGGED: attempts.filter((a) => isFlaggedStatus(a.status)).length,
    }),
    [attempts],
  );

  const filteredAttempts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return attempts.filter((a) => {
      if (statusFilter === 'PASSED' && !a.passed) return false;
      if (statusFilter === 'FAILED' && a.passed) return false;
      if (statusFilter === 'FLAGGED' && !isFlaggedStatus(a.status)) {
        return false;
      }
      if (q) {
        const hay = `${a.student.full_name} ${a.student.email}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [attempts, search, statusFilter]);

  const getOutcomeBadge = (attempt: QuizAttemptListItem) => {
    if (isFlaggedStatus(attempt.status) || attempt.status === 'INVALIDATED') {
      return <AttemptStatusBadge status={attempt.status} />;
    }
    if (attempt.passed) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap shrink-0">
          <CheckCircle2 className="h-3 w-3 shrink-0" />
          Passed
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap shrink-0">
        <XCircle className="h-3 w-3 shrink-0" />
        Failed
      </span>
    );
  };

  if (loading && !data) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-16 rounded-2xl bg-slate-200/70" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-slate-200/70" />
          ))}
        </div>
        <div className="h-80 rounded-2xl bg-slate-200/70" />
      </div>
    );
  }

  const summary = data?.summary ?? {
    totalAttempts: 0,
    uniqueStudentsCount: 0,
    averageScore: 0,
    averagePercentage: 0,
    passRate: 0,
    flaggedCount: 0,
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3">
        <Link
          to="/instructor/quizzes"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-900 hover:underline self-start"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Quiz Builder</span>
        </Link>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap mb-1.5">
              {data?.quiz.category && (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
                  <CategoryIcon
                    icon={data.quiz.category.icon}
                    className="h-3.5 w-3.5"
                  />
                  {data.quiz.category.name}
                </span>
              )}
              {data?.quiz.mode && <ModeBadge mode={data.quiz.mode} />}
              {data?.quiz.deadline_at && (
                <span
                  className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full border ${
                    isDeadlinePassed(data.quiz.deadline_at)
                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                      : 'bg-amber-50 text-amber-800 border-amber-200'
                  }`}
                >
                  {isDeadlinePassed(data.quiz.deadline_at) ? (
                    <Lock className="h-3 w-3" />
                  ) : (
                    <CalendarClock className="h-3 w-3" />
                  )}
                  {isDeadlinePassed(data.quiz.deadline_at)
                    ? `Closed ${formatDeadline(data.quiz.deadline_at)}`
                    : `Deadline: ${formatDeadline(data.quiz.deadline_at)}`}
                </span>
              )}
              {summary.flaggedCount > 0 && (
                <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  {summary.flaggedCount} Flagged Attempt
                  {summary.flaggedCount === 1 ? '' : 's'}
                </span>
              )}
            </div>
            <h1 className="text-2xl font-bold text-slate-900">
              {data?.quiz.title ?? 'Quiz Submissions'}
            </h1>
            <p className="text-sm text-slate-500">
              Review student participation, scores, integrity violations, and answer breakdowns.
            </p>
          </div>
        </div>
      </div>

      {/* 4 Top KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white border border-neutral-100 p-6 shadow-sm">
          <div className="flex items-start gap-3.5">
            <div className="h-10 w-10 rounded-xl bg-blue-50 border border-blue-200/70 text-blue-600 flex items-center justify-center shrink-0">
              <ClipboardList className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-xs font-bold uppercase tracking-wider text-neutral-400">
                Total Attempts
              </span>
              <p className="text-2xl font-extrabold text-neutral-950 mt-1 tabular-nums">
                {summary.totalAttempts}
              </p>
            </div>
          </div>
          <p className="text-xs text-neutral-500 mt-3">
            {summary.flaggedCount} flagged for proctoring review
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-neutral-100 p-6 shadow-sm">
          <div className="flex items-start gap-3.5">
            <div className="h-10 w-10 rounded-xl bg-violet-50 border border-violet-200/70 text-violet-600 flex items-center justify-center shrink-0">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-xs font-bold uppercase tracking-wider text-neutral-400">
                Unique Students
              </span>
              <p className="text-2xl font-extrabold text-neutral-950 mt-1 tabular-nums">
                {summary.uniqueStudentsCount}
              </p>
            </div>
          </div>
          <p className="text-xs text-neutral-500 mt-3">
            Distinct registered test-takers
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-neutral-100 p-6 shadow-sm">
          <div className="flex items-start gap-3.5">
            <div className="h-10 w-10 rounded-xl bg-amber-50 border border-amber-200/70 text-amber-600 flex items-center justify-center shrink-0">
              <TrendingUp className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-xs font-bold uppercase tracking-wider text-neutral-400">
                Average Score
              </span>
              <p className="text-2xl font-extrabold text-neutral-950 mt-1 tabular-nums">
                {summary.averagePercentage.toFixed(1)}%
              </p>
            </div>
          </div>
          <p className="text-xs text-neutral-500 mt-3">
            Mean raw marks: {summary.averageScore}
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-neutral-100 p-6 shadow-sm">
          <div className="flex items-start gap-3.5">
            <div className="h-10 w-10 rounded-xl bg-emerald-50 border border-emerald-200/70 text-emerald-600 flex items-center justify-center shrink-0">
              <Award className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-xs font-bold uppercase tracking-wider text-neutral-400">
                Pass Rate
              </span>
              <p className="text-2xl font-extrabold text-neutral-950 mt-1 tabular-nums">
                {summary.passRate.toFixed(1)}%
              </p>
            </div>
          </div>
          <p className="text-xs text-neutral-500 mt-3">
            Threshold ≥ {data?.quiz.passing_score ?? 60}%
          </p>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="rounded-2xl bg-white border border-neutral-200/80 p-4 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by student name or email..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-900/20 focus:border-neutral-900"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['ALL', 'PASSED', 'FAILED', 'FLAGGED'] as const).map((status) => {
            const active = statusFilter === status;
            return (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all ${
                  active
                    ? status === 'FLAGGED'
                      ? 'bg-rose-600 text-white'
                      : 'q-accent-pill text-white'
                    : 'bg-[#F3F4F3] text-neutral-700 hover:bg-[#EAECEB]'
                }`}
              >
                {status} ({counts[status]})
              </button>
            );
          })}
        </div>
      </div>

      {/* Student Roster Table */}
      <div className="q-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50/90 text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 sm:px-5 py-3.5 whitespace-nowrap">Student</th>
                <th className="px-4 sm:px-5 py-3.5 whitespace-nowrap">Score / Marks</th>
                <th className="px-4 sm:px-5 py-3.5 whitespace-nowrap">Outcome</th>
                <th className="px-4 sm:px-5 py-3.5 whitespace-nowrap">Violations</th>
                <th className="px-4 sm:px-5 py-3.5 whitespace-nowrap">Submitted</th>
                <th className="px-4 sm:px-5 py-3.5 whitespace-nowrap text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredAttempts.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-10 text-center text-sm text-slate-500"
                  >
                    No student submissions match your current filters.
                  </td>
                </tr>
              ) : (
                filteredAttempts.map((attempt) => {
                  const initials = attempt.student.full_name
                    .split(' ')
                    .map((p) => p[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase();
                  return (
                    <tr
                      key={attempt.attempt_id}
                      onClick={() => void handleInspectAttempt(attempt.attempt_id)}
                      className="group cursor-pointer hover:bg-neutral-50 transition-colors"
                    >
                      <td className="px-4 sm:px-5 py-3.5 min-w-[200px] max-w-[250px]">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="h-8 w-8 rounded-full text-white font-bold text-xs flex items-center justify-center shrink-0"
                            style={{ backgroundColor: 'var(--q-accent)' }}
                          >
                            {initials || 'ST'}
                          </div>
                          <div className="min-w-0">
                            <p
                              className="font-semibold text-neutral-950 group-hover:underline transition-colors truncate"
                              title={attempt.student.full_name}
                            >
                              {attempt.student.full_name}
                            </p>
                            <p
                              className="text-xs text-slate-500 truncate"
                              title={attempt.student.email}
                            >
                              {attempt.student.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 sm:px-5 py-3.5 font-semibold text-slate-900 whitespace-nowrap tabular-nums">
                        {attempt.percentage.toFixed(1)}%{' '}
                        <span className="text-xs font-normal text-slate-500">
                          ({attempt.score}/{attempt.total_marks})
                        </span>
                      </td>
                      <td className="px-4 sm:px-5 py-3.5 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 flex-nowrap">
                          {getOutcomeBadge(attempt)}
                          {attempt.status === 'AUTO_SUBMITTED' && (
                            <AttemptStatusBadge status={attempt.status} />
                          )}
                        </div>
                      </td>
                      <td className="px-4 sm:px-5 py-3.5 whitespace-nowrap tabular-nums">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap ${
                            attempt.violation_count >= 3
                              ? 'bg-rose-100 text-rose-700'
                              : attempt.violation_count > 0
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {attempt.violation_count}
                        </span>
                      </td>
                      <td className="px-4 sm:px-5 py-3.5 text-xs text-slate-500 whitespace-nowrap tabular-nums">
                        {attempt.submitted_at
                          ? new Date(attempt.submitted_at).toLocaleString()
                          : 'Not submitted'}
                      </td>
                      <td className="px-4 sm:px-5 py-3.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleInspectAttempt(attempt.attempt_id);
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F3F4F3] hover:bg-[#EAECEB] text-neutral-900 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                        >
                          <Eye className="h-3.5 w-3.5 shrink-0" />
                          <span>Inspect Answers</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inspect Answers Modal */}
      {reviewOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-4xl w-full p-6 shadow-2xl border border-slate-200 max-h-[90vh] flex flex-col">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {reviewData?.student?.full_name ?? 'Student Submission'} — Answer Breakdown
                </h3>
                {reviewData && (
                  <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-slate-600">
                    <span>{reviewData.student?.email}</span>
                    <span>•</span>
                    <span className="font-semibold text-slate-900">
                      {reviewData.percentage.toFixed(1)}% ({reviewData.score}/
                      {reviewData.total_marks})
                    </span>
                    <AttemptStatusBadge status={reviewData.status} />
                    {reviewData.violation_count > 0 && (
                      <span className="inline-flex items-center gap-1 font-semibold text-rose-700">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        {reviewData.violation_count} violation(s)
                      </span>
                    )}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setReviewOpen(false)}
                className="text-slate-400 hover:text-slate-600"
                aria-label="Close inspection modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="overflow-y-auto py-4 space-y-5 pr-1 flex-1">
              {reviewLoading || !reviewData ? (
                <div className="space-y-3 animate-pulse">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="h-28 rounded-2xl bg-slate-100" />
                  ))}
                </div>
              ) : (
                <>
                  {/* Proctoring Audit Timestamps */}
                  {reviewData.proctoring_logs.length > 0 && (
                    <div className="rounded-2xl bg-amber-50/70 border border-amber-200 p-4">
                      <h4 className="text-xs font-bold uppercase tracking-wide text-amber-900 flex items-center gap-1.5 mb-2.5">
                        <ShieldAlert className="h-4 w-4 text-amber-600" />
                        Proctoring &amp; Session Audit Log
                      </h4>
                      <div className="flex flex-wrap gap-2">
                        {reviewData.proctoring_logs.map((log) => {
                          const isViolation = [
                            'TAB_SWITCH',
                            'WINDOW_BLUR',
                            'FULLSCREEN_EXIT',
                            'PROLONGED_ABSENCE_5S',
                            'PROLONGED_ABSENCE_10S',
                          ].includes(log.action_type);
                          return (
                            <span
                              key={log.log_id}
                              className={`px-2.5 py-1 rounded-lg border text-xs font-medium ${
                                isViolation
                                  ? 'bg-rose-50 border-rose-200 text-rose-800'
                                  : 'bg-white border-amber-200 text-slate-700'
                              }`}
                            >
                              {log.action_type} •{' '}
                              {new Date(log.created_at).toLocaleString()}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Per-Question Breakdown */}
                  <div className="space-y-4">
                    {reviewData.answers.map((ans, idx) => (
                      <div
                        key={ans.answer_id}
                        className="rounded-2xl border border-slate-200 p-5 bg-slate-50/40"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                          <div className="flex items-center gap-2">
                            <span className="px-2.5 py-0.5 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-700">
                              Q{idx + 1}
                            </span>
                            {ans.declared_difficulty && (
                              <DifficultyBadge
                                difficulty={ans.declared_difficulty}
                              />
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
                          <div className="mt-3">
                            <QuestionImage
                              src={ans.image_url}
                              alt="Question visual"
                              className="max-h-40 rounded-lg border border-slate-200 bg-white p-2 object-contain"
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
                                ans.is_correct
                                  ? 'text-emerald-700'
                                  : 'text-rose-700'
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
                          <div className="mt-3 rounded-xl bg-neutral-50 border border-neutral-200 p-3 flex items-start gap-2 text-xs text-neutral-900">
                            <Info className="h-4 w-4 text-neutral-900 shrink-0 mt-0.5" />
                            <span>
                              <strong>Explanation:</strong> {ans.explanation}
                            </span>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>

            <div className="flex justify-end pt-4 border-t border-black/[0.06]">
              <button
                type="button"
                onClick={() => setReviewOpen(false)}
                className="q-accent-btn px-5 py-2 text-white text-xs font-semibold"
              >
                Close Breakdown
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
